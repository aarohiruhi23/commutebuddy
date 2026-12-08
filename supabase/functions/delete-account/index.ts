import { createClient } from 'npm:@supabase/supabase-js@2';

/**
 * CommuteBuddy Edge Function: delete-account
 * ---------------------------------------------------------------------------
 * Allows a user to permanently delete their account after verifying their
 * password and typing "DELETE". Cleans up storage objects and calls
 * `auth.admin.deleteUser(user.id)` using the server-side service role key.
 */

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ALLOWED_ORIGIN = Deno.env.get('ALLOWED_ORIGIN') ?? Deno.env.get('APP_URL') ?? '';

const attemptMap = new Map<string, number[]>();

function isRateLimited(userId: string): boolean {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const recent = (attemptMap.get(userId) ?? []).filter((ts) => now - ts < windowMs);
  if (recent.length >= 5) {
    attemptMap.set(userId, recent);
    return true;
  }
  recent.push(now);
  attemptMap.set(userId, recent);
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

    if (isRateLimited(user.id)) {
      return Response.json(
        { error: 'Too many account deletion attempts. Please wait 15 minutes.' },
        { status: 429, headers: corsHeaders }
      );
    }

    const body = await req.json().catch(() => ({}));
    const confirmation = typeof body?.confirmation === 'string' ? body.confirmation.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (confirmation !== 'DELETE') {
      return Response.json(
        { error: 'Type DELETE to confirm permanent account removal.' },
        { status: 400, headers: corsHeaders }
      );
    }

    // Re-authenticate password when user has email/password credentials
    const hasEmailProvider = user.app_metadata?.providers?.includes('email') ?? Boolean(user.email);
    if (hasEmailProvider && user.email) {
      if (!password) {
        return Response.json(
          { error: 'Enter your current password to confirm account deletion.' },
          { status: 400, headers: corsHeaders }
        );
      }
      const { error: signInErr } = await authClient.auth.signInWithPassword({
        email: user.email,
        password,
      });
      if (signInErr) {
        return Response.json(
          { error: 'Password verification failed. Account was not deleted.' },
          { status: 403, headers: corsHeaders }
        );
      }
    }

    const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });

    // Clean up user-owned storage files in avatars and report-photos
    for (const bucket of ['avatars', 'report-photos']) {
      const { data: files } = await adminClient.storage.from(bucket).list(user.id);
      if (files && files.length > 0) {
        const paths = files.map((f) => `${user.id}/${f.name}`);
        await adminClient.storage.from(bucket).remove(paths);
      }
    }

    const { error: deleteErr } = await adminClient.auth.admin.deleteUser(user.id);
    if (deleteErr) {
      throw deleteErr;
    }

    return Response.json({ ok: true, deletedUserId: user.id }, { headers: corsHeaders });
  } catch (err) {
    console.error('delete-account error:', err);
    return Response.json(
      { error: 'Could not delete account right now. Please try again later.' },
      { status: 500, headers: corsHeaders }
    );
  }
});
