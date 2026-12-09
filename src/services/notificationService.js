import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';

/**
 * Smart Notification Service (Phase 4)
 * ---------------------------------------------------------------------------
 * Reads & updates `notifications`, `notification_preferences`, and
 * `tracked_trips` in Supabase when configured and authenticated.
 * Falls back transparently to in-memory state in Demo mode.
 */

export function mapPrefsToDb(prefs, quietHours, userId) {
  return {
    user_id: userId,
    notify_15_min: Boolean(prefs.before15),
    notify_5_min: Boolean(prefs.before5),
    notify_approaching: Boolean(prefs.busApproaching),
    notify_delay: Boolean(prefs.delayAlerts),
    notify_tracking_unavailable: Boolean(prefs.trackingUnavailable),
    quiet_hours_start: quietHours?.start || null,
    quiet_hours_end: quietHours?.end || null,
    updated_at: new Date().toISOString(),
  };
}

export function mapDbToPrefs(row) {
  if (!row) return null;
  return {
    prefs: {
      before15: row.notify_15_min ?? true,
      before5: row.notify_5_min ?? true,
      busApproaching: row.notify_approaching ?? true,
      delayAlerts: row.notify_delay ?? true,
      trackingUnavailable: row.notify_tracking_unavailable ?? true,
    },
    quietHours: {
      start: row.quiet_hours_start ? row.quiet_hours_start.slice(0, 5) : '',
      end: row.quiet_hours_end ? row.quiet_hours_end.slice(0, 5) : '',
    },
  };
}

export function formatNotificationRow(row, lookups = {}) {
  const created = row.created_at ? new Date(row.created_at) : new Date();
  const diffMin = Math.max(0, Math.floor((Date.now() - created.getTime()) / 60000));
  const timestamp =
    diffMin < 1
      ? 'Just now'
      : diffMin < 60
        ? `${diffMin}m ago`
        : created.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const resolvedBusNumber =
    row.buses?.bus_number || (row.bus_id && lookups.busesById?.get(row.bus_id)) || 'Bus alert';
  const resolvedStopName =
    row.bus_stops?.name || (row.stop_id && lookups.stopsById?.get(row.stop_id)) || '';

  return {
    id: row.id,
    type: row.type,
    title: row.title,
    message: row.body,
    body: row.body,
    timestamp,
    read: Boolean(row.is_read),
    busNumber: resolvedBusNumber,
    stopName: resolvedStopName,
    createdAt: row.created_at,
  };
}

export async function fetchUserNotificationData(userId) {
  if (!isSupabaseConfigured || !supabase || !userId) return null;

  const [notifRes, prefsRes, tripsRes, busesRes, stopsRes] = await Promise.all([
    supabase
      .from('notifications')
      .select(
        'id, type, title, body, bus_id, stop_id, is_read, created_at, buses(bus_number), bus_stops(name)'
      )
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(40),
    supabase.from('notification_preferences').select('*').eq('user_id', userId).maybeSingle(),
    supabase
      .from('tracked_trips')
      .select(
        'id, bus_id, stop_id, active_days, alert_window_start, alert_window_end, is_active, buses(bus_number), bus_stops(name)'
      )
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    supabase.from('buses').select('id, bus_number, operator').order('bus_number'),
    supabase.from('bus_stops').select('id, name, latitude, longitude').order('name'),
  ]);

  return {
    notifications: (notifRes.data || []).map(formatNotificationRow),
    preferencesData: mapDbToPrefs(prefsRes.data),
    trackedTrips: (tripsRes.data || []).map((t) => ({
      id: t.id,
      busId: t.bus_id,
      stopId: t.stop_id,
      busNumber: t.buses?.bus_number || 'Bus 56',
      stopName: t.bus_stops?.name || 'Stop',
      activeDays: t.active_days || [1, 2, 3, 4, 5],
      windowStart: (t.alert_window_start || '07:30').slice(0, 5),
      windowEnd: (t.alert_window_end || '09:30').slice(0, 5),
      isActive: Boolean(t.is_active),
    })),
    buses: busesRes.data || [],
    stops: stopsRes.data || [],
  };
}

export async function saveNotificationPreferencesDb(userId, prefs, quietHours) {
  if (!isSupabaseConfigured || !supabase || !userId) return null;
  const payload = mapPrefsToDb(prefs, quietHours, userId);
  const { error } = await supabase
    .from('notification_preferences')
    .upsert(payload, { onConflict: 'user_id' });
  if (error) throw error;
  return true;
}

export async function createTrackedTripDb(userId, trip) {
  if (!isSupabaseConfigured || !supabase || !userId) return null;
  const { data, error } = await supabase
    .from('tracked_trips')
    .insert({
      user_id: userId,
      bus_id: trip.busId,
      stop_id: trip.stopId,
      active_days: trip.activeDays,
      alert_window_start: trip.windowStart,
      alert_window_end: trip.windowEnd,
      is_active: trip.isActive ?? true,
    })
    .select(
      'id, bus_id, stop_id, active_days, alert_window_start, alert_window_end, is_active, buses(bus_number), bus_stops(name)'
    )
    .single();
  if (error) throw error;
  return {
    id: data.id,
    busId: data.bus_id,
    stopId: data.stop_id,
    busNumber: data.buses?.bus_number || trip.busNumber,
    stopName: data.bus_stops?.name || trip.stopName,
    activeDays: data.active_days,
    windowStart: data.alert_window_start.slice(0, 5),
    windowEnd: data.alert_window_end.slice(0, 5),
    isActive: Boolean(data.is_active),
  };
}

export async function updateTrackedTripDb(userId, tripId, updates) {
  if (!isSupabaseConfigured || !supabase || !userId) return null;
  const { error } = await supabase
    .from('tracked_trips')
    .update(updates)
    .eq('id', tripId)
    .eq('user_id', userId);
  if (error) throw error;
  return true;
}

export async function deleteTrackedTripDb(userId, tripId) {
  if (!isSupabaseConfigured || !supabase || !userId) return null;
  const { error } = await supabase
    .from('tracked_trips')
    .delete()
    .eq('id', tripId)
    .eq('user_id', userId);
  if (error) throw error;
  return true;
}

export async function markNotificationReadDb(userId, notifId) {
  if (!isSupabaseConfigured || !supabase || !userId) return null;
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notifId)
    .eq('user_id', userId);
  if (error) throw error;
  return true;
}

export async function markAllNotificationsReadDb(userId) {
  if (!isSupabaseConfigured || !supabase || !userId) return null;
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false);
  if (error) throw error;
  return true;
}
