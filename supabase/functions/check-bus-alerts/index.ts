import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

/**
 * CommuteBuddy Edge Function: check-bus-alerts
 * ---------------------------------------------------------------------------
 * Evaluates active `tracked_trips` against `latest_bus_locations`, calculates
 * route-snapped ETA, enforces quiet hours + daily deduplication (`notification_log`),
 * writes in-app alerts into `notifications` (broadcast via Realtime), and sends
 * browser Web Push notifications to all active `push_subscriptions` for the user.
 *
 * Security:
 * - Restricts CORS to `ALLOWED_ORIGIN` (falls back to `APP_URL` if set).
 * - Requires a valid Bearer token (`CRON_SECRET` or `SUPABASE_SERVICE_ROLE_KEY`).
 * - Never leaks internal stack traces or secrets in HTTP responses.
 */

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const VAPID_PUBLIC_KEY = Deno.env.get('VAPID_PUBLIC_KEY') ?? '';
const VAPID_PRIVATE_KEY = Deno.env.get('VAPID_PRIVATE_KEY') ?? '';
const VAPID_SUBJECT = Deno.env.get('VAPID_SUBJECT') ?? 'mailto:alerts@commutebuddy.app';
const APP_TIMEZONE = Deno.env.get('APP_TIMEZONE') ?? 'Asia/Kolkata';
const ALLOWED_ORIGIN = Deno.env.get('ALLOWED_ORIGIN') ?? Deno.env.get('APP_URL') ?? '';
const CRON_SECRET = Deno.env.get('CRON_SECRET') ?? '';

const FALLBACK_SPEED_KMH = 15;
const PASSED_STOP_TOLERANCE_M = 60;

if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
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

interface LatLng {
  lat: number;
  lng: number;
}

function haversineDistanceM(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function projectPointOnSegment(p: LatLng, a: LatLng, b: LatLng) {
  const cosLat = Math.cos(((a.lat + b.lat) / 2) * (Math.PI / 180));
  const toXY = (pt: LatLng) => ({
    x: (pt.lng - a.lng) * 111320 * cosLat,
    y: (pt.lat - a.lat) * 110540,
  });

  const P = toXY(p);
  const B = toXY(b);
  const lenSq = B.x * B.x + B.y * B.y;
  const t = lenSq > 0 ? Math.max(0, Math.min(1, (P.x * B.x + P.y * B.y) / lenSq)) : 0;

  const projLat = a.lat + t * (b.lat - a.lat);
  const projLng = a.lng + t * (b.lng - a.lng);
  return {
    t,
    distToSegmentM: haversineDistanceM(p.lat, p.lng, projLat, projLng),
  };
}

function computeStopEta(
  busPos: LatLng,
  speedKmh: number | null,
  orderedStops: Array<{ id: string; name: string; latitude: number; longitude: number }>,
  targetStopId: string
) {
  if (orderedStops.length < 2) return null;

  const cumDist: number[] = [0];
  for (let i = 0; i < orderedStops.length - 1; i += 1) {
    cumDist.push(
      cumDist[i] +
        haversineDistanceM(
          orderedStops[i].latitude,
          orderedStops[i].longitude,
          orderedStops[i + 1].latitude,
          orderedStops[i + 1].longitude
        )
    );
  }

  let bestSeg = 0;
  let bestT = 0;
  let bestDist = Infinity;

  for (let i = 0; i < orderedStops.length - 1; i += 1) {
    const proj = projectPointOnSegment(
      busPos,
      { lat: orderedStops[i].latitude, lng: orderedStops[i].longitude },
      { lat: orderedStops[i + 1].latitude, lng: orderedStops[i + 1].longitude }
    );
    if (proj.distToSegmentM < bestDist) {
      bestDist = proj.distToSegmentM;
      bestSeg = i;
      bestT = proj.t;
    }
  }

  const segLen = cumDist[bestSeg + 1] - cumDist[bestSeg];
  const busRouteDistM = cumDist[bestSeg] + bestT * segLen;

  const targetIdx = orderedStops.findIndex((s) => s.id === targetStopId);
  if (targetIdx === -1) return null;

  const remainingM = cumDist[targetIdx] - busRouteDistM;
  if (remainingM < -PASSED_STOP_TOLERANCE_M) {
    return {
      passedStop: true,
      distanceMetersAway: Math.abs(Math.round(remainingM)),
      minutesAway: null,
    };
  }

  const distM = Math.max(0, Math.round(remainingM));
  const effectiveSpeed = speedKmh && speedKmh >= 5 ? speedKmh : FALLBACK_SPEED_KMH;
  const minutesAway =
    distM <= 60 ? 0 : Math.max(1, Math.round(((distM / 1000) / effectiveSpeed) * 60));

  return { passedStop: false, distanceMetersAway: distM, minutesAway };
}

function getLocalClock(timeZone: string) {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    weekday: 'short',
  }).formatToParts(now);

  const lookup: Record<string, string> = {};
  for (const p of parts) {
    lookup[p.type] = p.value;
  }

  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };

  return {
    tripDate: `${lookup.year}-${lookup.month}-${lookup.day}`,
    timeHHMM: `${lookup.hour}:${lookup.minute}`,
    weekday: weekdayMap[lookup.weekday] ?? now.getDay(),
    nowMs: now.getTime(),
  };
}

function toMinutes(timeStr: string | null | undefined): number | null {
  if (!timeStr) return null;
  const [h, m] = timeStr.slice(0, 5).split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

function isWithinWindow(currentHHMM: string, start: string | null, end: string | null): boolean {
  const cur = toMinutes(currentHHMM);
  const s = toMinutes(start);
  const e = toMinutes(end);
  if (cur === null || s === null || e === null) return false;
  if (s <= e) return cur >= s && cur <= e;
  return cur >= s || cur <= e;
}

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405, headers: corsHeaders });
  }

  // Require valid cron/service-role authorization header
  const authHeader = req.headers.get('authorization') ?? '';
  const bearer = authHeader.replace(/^Bearer\s+/i, '').trim();
  const validToken =
    (CRON_SECRET && bearer === CRON_SECRET) ||
    (SUPABASE_SERVICE_ROLE_KEY && bearer === SUPABASE_SERVICE_ROLE_KEY);

  if (!validToken) {
    return Response.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders });
  }

  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });

    const clock = getLocalClock(APP_TIMEZONE);

    const { data: trips, error: tripsErr } = await supabase
      .from('tracked_trips')
      .select(`
        id,
        user_id,
        bus_id,
        stop_id,
        active_days,
        alert_window_start,
        alert_window_end,
        buses ( id, bus_number, is_active ),
        bus_stops ( id, name, latitude, longitude )
      `)
      .eq('is_active', true);

    if (tripsErr) throw tripsErr;
    if (!trips || trips.length === 0) {
      return Response.json(
        { checked: 0, alertsSent: 0, note: 'No active tracked trips.' },
        { headers: corsHeaders }
      );
    }

    const busIds = [...new Set(trips.map((t) => t.bus_id))];
    const userIds = [...new Set(trips.map((t) => t.user_id))];

    const [{ data: latestRows }, { data: prefRows }, { data: subRows }] = await Promise.all([
      supabase.from('latest_bus_locations').select('*').in('bus_id', busIds),
      supabase.from('notification_preferences').select('*').in('user_id', userIds),
      supabase.from('push_subscriptions').select('*').in('user_id', userIds),
    ]);

    const latestByBus = new Map((latestRows ?? []).map((r) => [r.bus_id, r]));
    const prefsByUser = new Map((prefRows ?? []).map((p) => [p.user_id, p]));
    const subsByUser = new Map<string, typeof subRows>();
    for (const s of subRows ?? []) {
      const list = subsByUser.get(s.user_id) ?? [];
      list.push(s);
      subsByUser.set(s.user_id, list);
    }

    const { data: routesData } = await supabase
      .from('bus_routes')
      .select('id, bus_id')
      .in('bus_id', busIds);

    const routeIds = (routesData ?? []).map((r) => r.id);
    const { data: routeStopsData } = routeIds.length
      ? await supabase
          .from('route_stops')
          .select('route_id, stop_order, bus_stops ( id, name, latitude, longitude )')
          .in('route_id', routeIds)
          .order('stop_order', { ascending: true })
      : { data: [] };

    const stopsByBus = new Map<
      string,
      Array<{ id: string; name: string; latitude: number; longitude: number }>
    >();
    for (const route of routesData ?? []) {
      const ordered = (routeStopsData ?? [])
        .filter((rs) => rs.route_id === route.id && rs.bus_stops)
        .map(
          (rs) =>
            rs.bus_stops as unknown as {
              id: string;
              name: string;
              latitude: number;
              longitude: number;
            }
        );
      if (ordered.length > 0 && route.bus_id) {
        stopsByBus.set(route.bus_id, ordered);
      }
    }

    let alertsSent = 0;

    for (const trip of trips) {
      const activeDays: number[] = trip.active_days ?? [];
      if (!activeDays.includes(clock.weekday)) continue;
      if (!isWithinWindow(clock.timeHHMM, trip.alert_window_start, trip.alert_window_end)) continue;

      const prefs = prefsByUser.get(trip.user_id) ?? {
        notify_15_min: true,
        notify_5_min: true,
        notify_approaching: true,
        notify_delay: true,
        notify_tracking_unavailable: true,
        quiet_hours_start: null,
        quiet_hours_end: null,
      };

      if (
        prefs.quiet_hours_start &&
        prefs.quiet_hours_end &&
        isWithinWindow(clock.timeHHMM, prefs.quiet_hours_start, prefs.quiet_hours_end)
      ) {
        continue;
      }

      const bus = trip.buses as unknown as { id: string; bus_number: string; is_active: boolean } | null;
      const stop = trip.bus_stops as unknown as { id: string; name: string } | null;
      if (!bus || !stop || !bus.is_active) continue;

      const latest = latestByBus.get(bus.id);
      if (!latest) continue;

      const signalAgeSec = Math.max(
        0,
        Math.floor((clock.nowMs - new Date(latest.recorded_at).getTime()) / 1000)
      );

      const candidateAlerts: Array<{
        type: 'minutes_15' | 'minutes_5' | 'approaching' | 'delay' | 'tracking_unavailable';
        title: string;
        body: string;
      }> = [];

      if (signalAgeSec > 120) {
        if (prefs.notify_tracking_unavailable) {
          candidateAlerts.push({
            type: 'tracking_unavailable',
            title: `${bus.bus_number} GPS signal unavailable`,
            body: `Live GPS from ${bus.bus_number} has not updated for over 2 minutes. Check scheduled times for ${stop.name}.`,
          });
        }
      } else {
        const orderedStops = stopsByBus.get(bus.id) ?? [];
        const eta = computeStopEta(
          { lat: latest.latitude, lng: latest.longitude },
          latest.speed,
          orderedStops,
          stop.id
        );

        if ((signalAgeSec > 45 || (latest.speed !== null && latest.speed < 8)) && prefs.notify_delay) {
          candidateAlerts.push({
            type: 'delay',
            title: `${bus.bus_number} may be delayed`,
            body: `${bus.bus_number} is moving slowly or experiencing signal delay en route to ${stop.name}.`,
          });
        }

        if (eta && !eta.passedStop) {
          if (
            (eta.distanceMetersAway <= 500 || (eta.minutesAway !== null && eta.minutesAway <= 2)) &&
            prefs.notify_approaching
          ) {
            candidateAlerts.push({
              type: 'approaching',
              title: `${bus.bus_number} is approaching ${stop.name}`,
              body: `${bus.bus_number} is ${eta.distanceMetersAway} m away and will arrive shortly.`,
            });
          } else if (eta.minutesAway !== null && eta.minutesAway <= 5 && prefs.notify_5_min) {
            candidateAlerts.push({
              type: 'minutes_5',
              title: `${bus.bus_number} is ${eta.minutesAway} mins away`,
              body: `Head to ${stop.name} — ${bus.bus_number} is about ${eta.minutesAway} minutes from your stop.`,
            });
          } else if (eta.minutesAway !== null && eta.minutesAway <= 15 && prefs.notify_15_min) {
            candidateAlerts.push({
              type: 'minutes_15',
              title: `${bus.bus_number} arrives in ~${eta.minutesAway} mins`,
              body: `Get ready for ${bus.bus_number} at ${stop.name} (${eta.distanceMetersAway} m away).`,
            });
          }
        }
      }

      for (const alert of candidateAlerts) {
        const { error: logErr } = await supabase.from('notification_log').insert({
          user_id: trip.user_id,
          bus_id: bus.id,
          stop_id: stop.id,
          type: alert.type,
          trip_date: clock.tripDate,
        });

        if (logErr) {
          if (logErr.code === '23505') continue;
          console.error('notification_log insert error:', logErr.code);
          continue;
        }

        const { error: notifErr } = await supabase.from('notifications').insert({
          user_id: trip.user_id,
          type: alert.type,
          title: alert.title,
          body: alert.body,
          bus_id: bus.id,
          stop_id: stop.id,
        });

        if (notifErr) {
          console.error('notifications insert error:', notifErr.code);
        }

        const userSubs = subsByUser.get(trip.user_id) ?? [];
        if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY && userSubs.length > 0) {
          for (const sub of userSubs) {
            try {
              await webpush.sendNotification(
                {
                  endpoint: sub.endpoint,
                  keys: {
                    p256dh: sub.p256dh,
                    auth: sub.auth,
                  },
                },
                JSON.stringify({
                  title: alert.title,
                  body: alert.body,
                  url: '/track',
                  type: alert.type,
                  busId: bus.id,
                  stopId: stop.id,
                  tag: `${bus.id}-${stop.id}-${alert.type}`,
                })
              );

              await supabase
                .from('push_subscriptions')
                .update({ last_used_at: new Date().toISOString() })
                .eq('id', sub.id);
            } catch (pushErr: unknown) {
              const statusCode = (pushErr as { statusCode?: number })?.statusCode;
              if (statusCode === 404 || statusCode === 410) {
                await supabase.from('push_subscriptions').delete().eq('id', sub.id);
              } else {
                console.error('webpush send error:', statusCode ?? 'unknown');
              }
            }
          }
        }

        alertsSent += 1;
      }
    }

    return Response.json(
      {
        checked: trips.length,
        alertsSent,
        checkedAt: new Date().toISOString(),
      },
      { headers: corsHeaders }
    );
  } catch (err) {
    console.error('check-bus-alerts error:', err);
    return Response.json(
      { error: 'Unable to process bus alerts right now.' },
      { status: 500, headers: corsHeaders }
    );
  }
});
