import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

/**
 * CommuteBuddy Edge Function: send-test-notification
 * ---------------------------------------------------------------------------
 * Allows a verified authenticated user to send a test Web Push alert strictly
 * to their own registered push subscriptions. Rate-limited per user.
 */

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const VAPID_PUBLIC_KEY = Deno.env.get('VAPID_PUBLIC_KEY') ?? '';
const VAPID_PRIVATE_KEY = Deno.env.get('VAPID_PRIVATE_KEY') ?? '';
const VAPID_SUBJECT = Deno.env.get('VAPID_SUBJECT') ?? 'mailto:alerts@commutebuddy.app';
const ALLOWED_ORIGIN = Deno.env.get('ALLOWED_ORIGIN') ?? Deno.env.get('APP_URL') ?? '';

if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
}

// Per-isolate burst rate limiter (max 5 requests per 10 minutes per user)
const rateMap = new Map<string, number[]>();

function isRateLimited(userId: string): boolean {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const recent = (rateMap.get(userId) ?? []).filter((ts) => now - ts < windowMs);
  if (recent.length >= 5) {
    rateMap.set(userId, recent);
    return true;
  }
  recent.push(now);
  rateMap.set(userId, recent);
  return false;
}

function getCorsHeaders(req: Request): Record<string, string> {
  const reqOrigin = req.headers.get('origin') ?? '';
  const allowedList = ALLOWED_ORIGIN.split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  const allowOrigin =
    allowedList.length > 0 && allowedList.includes(reqOrigin)
      ? reqOrigin
      : allowedList[0] ?? 'https://commutebuddy.app';

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    Vary: 'Origin',
  };
}

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405, headers: corsHeaders });
  }

  const authHeader = req.headers.get('authorization') ?? '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return Response.json({ error: 'Missing authorization token' }, { status: 401, headers: corsHeaders });
  }

  try {
    const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false },
    });
    const {
      data: { user },
      error: authErr,
    } = await authClient.auth.getUser(token);

    if (authErr || !user) {
      return Response.json({ error: 'Invalid or expired session' }, { status: 401, headers: corsHeaders });
    }

    if (!user.email_confirmed_at) {
      return Response.json(
        { error: 'Please verify your email address before sending push alerts.' },
        { status: 403, headers: corsHeaders }
      );
    }

    if (isRateLimited(user.id)) {
      return Response.json(
        { error: 'Rate limit exceeded. Try again in a few minutes.' },
        { status: 429, headers: corsHeaders }
      );
    }

    const body = await req.json().catch(() => ({}));
    const busNumber =
      typeof body?.busNumber === 'string' && body.busNumber.trim()
        ? body.busNumber.trim().slice(0, 40)
        : 'Bus 56';
    const stopName =
      typeof body?.stopName === 'string' && body.stopName.trim()
        ? body.stopName.trim().slice(0, 80)
        : 'Salkia School Road';

    const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });

    const title = `${busNumber} test arrival alert`;
    const alertBody = `Background push verified for ${stopName}.`;

    await adminClient.from('notifications').insert({
      user_id: user.id,
      type: 'minutes_5',
      title,
      body: alertBody,
    });

    const { data: subs } = await adminClient
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .eq('user_id', user.id);

    let delivered = 0;
    if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY && subs && subs.length > 0) {
      for (const sub of subs) {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            },
            JSON.stringify({
              title,
              body: alertBody,
              url: '/notifications',
              tag: `test-${user.id}`,
            })
          );
          delivered += 1;
        } catch (err: unknown) {
          const code = (err as { statusCode?: number })?.statusCode;
          if (code === 404 || code === 410) {
            await adminClient.from('push_subscriptions').delete().eq('id', sub.id);
          }
        }
      }
    }

    return Response.json({ ok: true, delivered }, { headers: corsHeaders });
  } catch (err) {
    console.error('send-test-notification error:', err);
    return Response.json(
      { error: 'Unable to send test notification right now.' },
      { status: 500, headers: corsHeaders }
    );
  }
});
