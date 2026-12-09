import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';

const env = (typeof import.meta !== 'undefined' && import.meta.env) || {};
const SUPABASE_URL = env.VITE_SUPABASE_URL?.trim() || '';

const ALLOWED_AVATAR_MIME = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

export function formatSavedRouteRow(row) {
  return {
    id: row.id,
    name: row.name,
    from: row.from_name,
    to: row.to_name,
    fromLocation:
      row.from_lat != null && row.from_lng != null
        ? { name: row.from_name, lat: Number(row.from_lat), lng: Number(row.from_lng) }
        : null,
    toLocation:
      row.to_lat != null && row.to_lng != null
        ? { name: row.to_name, lat: Number(row.to_lat), lng: Number(row.to_lng) }
        : null,
    busNumber: row.bus_number || 'Bus 56',
    boardingStop: row.boarding_stop || row.from_name,
    summary: row.summary || '',
    journeyData: row.journey_data || null,
    isDefault: Boolean(row.is_default),
    createdAt: row.created_at,
  };
}

export async function fetchUserProfile(userId) {
  if (!isSupabaseConfigured || !supabase || !userId) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/**
 * Ensures a row exists in `public.profiles` for an authenticated Supabase user
 * and synchronizes non-privileged metadata (name, avatar, email, phone, provider,
 * verification timestamps) without modifying `role`.
 * Gracefully supports both pre-006 and post-006 schemas.
 */
export async function ensureUserProfile(supaUser) {
  if (!isSupabaseConfigured || !supabase || !supaUser?.id) return null;

  const meta = supaUser.user_metadata || {};
  const appMeta = supaUser.app_metadata || {};

  const resolvedName =
    String(meta.full_name || meta.name || '').trim() ||
    (supaUser.email ? supaUser.email.split('@')[0].replace(/[._-]+/g, ' ') : '') ||
    'Commuter';

  const resolvedAvatar = String(meta.avatar_url || meta.picture || '').trim().slice(0, 500) || null;
  const resolvedProvider =
    String(appMeta.provider || (supaUser.phone && !supaUser.email ? 'phone' : 'email'))
      .trim()
      .slice(0, 40) || 'email';

  const existing = await fetchUserProfile(supaUser.id);
  if (existing) {
    const patch = {};
    if (!existing.avatar_url && resolvedAvatar) {
      patch.avatar_url = resolvedAvatar;
    }
    if (
      (!existing.full_name || existing.full_name === 'Commuter') &&
      resolvedName &&
      resolvedName !== 'Commuter'
    ) {
      patch.full_name = resolvedName.slice(0, 100);
    }
    if ('email' in existing && supaUser.email && existing.email !== supaUser.email) {
      patch.email = supaUser.email.slice(0, 255);
    }
    if ('phone' in existing && supaUser.phone && existing.phone !== supaUser.phone) {
      patch.phone = supaUser.phone.slice(0, 32);
    }
    if ('auth_provider' in existing && resolvedProvider && existing.auth_provider !== resolvedProvider) {
      patch.auth_provider = resolvedProvider;
    }
    if ('email_verified_at' in existing && supaUser.email_confirmed_at && !existing.email_verified_at) {
      patch.email_verified_at = supaUser.email_confirmed_at;
    }
    if ('phone_verified_at' in existing && supaUser.phone_confirmed_at && !existing.phone_verified_at) {
      patch.phone_verified_at = supaUser.phone_confirmed_at;
    }

    if (Object.keys(patch).length > 0) {
      const { data: updated, error: updateErr } = await supabase
        .from('profiles')
        .update(patch)
        .eq('id', supaUser.id)
        .select('*')
        .maybeSingle();
      if (!updateErr && updated) {
        return updated;
      }
    }

    return existing;
  }

  const fullInsertPayload = {
    id: supaUser.id,
    full_name: resolvedName.slice(0, 100),
    avatar_url: resolvedAvatar,
    email: supaUser.email ? supaUser.email.slice(0, 255) : null,
    phone: supaUser.phone ? supaUser.phone.slice(0, 32) : null,
    auth_provider: resolvedProvider,
    email_verified_at: supaUser.email_confirmed_at || null,
    phone_verified_at: supaUser.phone_confirmed_at || null,
    role: 'commuter',
  };

  let created;
  const { data: upsertFull, error: upsertFullErr } = await supabase
    .from('profiles')
    .upsert(fullInsertPayload, { onConflict: 'id', ignoreDuplicates: true })
    .select('*')
    .maybeSingle();

  if (upsertFullErr) {
    // Fallback when migration 006 columns are not yet applied in Supabase
    const { data: upsertBase, error: upsertBaseErr } = await supabase
      .from('profiles')
      .upsert(
        {
          id: supaUser.id,
          full_name: resolvedName.slice(0, 100),
          avatar_url: resolvedAvatar,
          role: 'commuter',
        },
        { onConflict: 'id', ignoreDuplicates: true }
      )
      .select('*')
      .maybeSingle();
    if (upsertBaseErr) throw upsertBaseErr;
    created = upsertBase;
  } else {
    created = upsertFull;
  }

  // Ensure default notification preferences row also exists non-blockingly
  try {
    await supabase
      .from('notification_preferences')
      .upsert({ user_id: supaUser.id }, { onConflict: 'user_id', ignoreDuplicates: true });
  } catch {
    // Non-blocking fallback
  }

  return created || (await fetchUserProfile(supaUser.id));
}

/**
 * Updates allowed profile/preference fields only.
 * Never includes `role` in the update payload (also enforced by DB trigger + RLS).
 */
export async function updateUserProfileDb(userId, updates) {
  if (!isSupabaseConfigured || !supabase || !userId) return null;

  const payload = {};
  if (updates.full_name !== undefined) {
    payload.full_name = String(updates.full_name).trim().slice(0, 100) || 'Commuter';
  }
  if (updates.home_area !== undefined) {
    payload.home_area = String(updates.home_area).trim().slice(0, 100) || 'Kolkata';
  }
  if (updates.avatar_url !== undefined) {
    payload.avatar_url = updates.avatar_url ? String(updates.avatar_url).slice(0, 500) : null;
  }
  if (
    updates.preferred_language !== undefined &&
    ['English', 'Bengali', 'Hindi'].includes(updates.preferred_language)
  ) {
    payload.preferred_language = updates.preferred_language;
  }
  if (Array.isArray(updates.preferred_modes)) {
    payload.preferred_modes = updates.preferred_modes;
  }
  if (typeof updates.dark_mode === 'boolean') {
    payload.dark_mode = updates.dark_mode;
  }

  if (Object.keys(payload).length === 0) return null;

  const { data, error } = await supabase
    .from('profiles')
    .update(payload)
    .eq('id', userId)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function uploadAvatarDb(userId, file) {
  if (!isSupabaseConfigured || !supabase || !userId) {
    throw new Error('Supabase storage is not configured.');
  }
  if (!file) {
    throw new Error('Please choose an image file.');
  }
  if (!ALLOWED_AVATAR_MIME.includes(file.type)) {
    throw new Error('Only JPEG, PNG, or WebP images are allowed.');
  }
  if (file.size > MAX_AVATAR_BYTES) {
    throw new Error('Avatar image must be 2 MB or smaller.');
  }

  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const filePath = `${userId}/avatar.${ext}`;

  const { error: uploadErr } = await supabase.storage.from('avatars').upload(filePath, file, {
    cacheControl: '3600',
    upsert: true,
    contentType: file.type,
  });

  if (uploadErr) throw uploadErr;

  const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(filePath);
  const publicUrl = `${urlData.publicUrl}?t=${Date.now()}`;

  await updateUserProfileDb(userId, { avatar_url: publicUrl });
  return publicUrl;
}

export async function fetchSavedRoutesDb(userId) {
  if (!isSupabaseConfigured || !supabase || !userId) return [];
  const { data, error } = await supabase
    .from('saved_routes')
    .select('*')
    .eq('user_id', userId)
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map(formatSavedRouteRow);
}

export async function createSavedRouteDb(userId, routeData, makeDefault = false) {
  if (!isSupabaseConfigured || !supabase || !userId) return null;

  const { data, error } = await supabase
    .from('saved_routes')
    .insert({
      user_id: userId,
      name: String(routeData.name || 'Saved Trip')
        .trim()
        .slice(0, 80),
      from_name: String(routeData.from || 'Origin')
        .trim()
        .slice(0, 160),
      from_lat: routeData.fromLocation?.lat ?? null,
      from_lng: routeData.fromLocation?.lng ?? null,
      to_name: String(routeData.to || 'Destination')
        .trim()
        .slice(0, 160),
      to_lat: routeData.toLocation?.lat ?? null,
      to_lng: routeData.toLocation?.lng ?? null,
      bus_number: routeData.busNumber ? String(routeData.busNumber).slice(0, 80) : null,
      boarding_stop: routeData.boardingStop ? String(routeData.boardingStop).slice(0, 160) : null,
      summary: routeData.summary ? String(routeData.summary).slice(0, 240) : null,
      journey_data: routeData.journeyData || null,
      is_default: false,
    })
    .select('*')
    .single();

  if (error) throw error;

  if (makeDefault && data?.id) {
    await setDefaultSavedRouteDb(data.id);
    return formatSavedRouteRow({ ...data, is_default: true });
  }

  return formatSavedRouteRow(data);
}

export async function deleteSavedRouteDb(userId, routeId) {
  if (!isSupabaseConfigured || !supabase || !userId) return true;
  const { error } = await supabase
    .from('saved_routes')
    .delete()
    .eq('id', routeId)
    .eq('user_id', userId);
  if (error) throw error;
  return true;
}

export async function setDefaultSavedRouteDb(routeId) {
  if (!isSupabaseConfigured || !supabase) return true;
  const { error } = await supabase.rpc('set_default_saved_route', { p_route_id: routeId });
  if (error) throw error;
  return true;
}

export async function exportUserDataBundle(userId, email = null) {
  if (!isSupabaseConfigured || !supabase || !userId) {
    throw new Error('Supabase account required for database export.');
  }

  const [profileRes, savedRes, tripsRes, prefsRes, notifsRes, reportsRes, trustRes] =
    await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabase.from('saved_routes').select('*').eq('user_id', userId),
      supabase.from('tracked_trips').select('*').eq('user_id', userId),
      supabase.from('notification_preferences').select('*').eq('user_id', userId).maybeSingle(),
      supabase.from('notifications').select('*').eq('user_id', userId),
      supabase.from('community_reports').select('*').eq('user_id', userId),
      supabase.from('user_trust').select('*').eq('user_id', userId).maybeSingle(),
    ]);

  return {
    exportedAt: new Date().toISOString(),
    app: 'CommuteBuddy',
    account: {
      id: userId,
      email,
    },
    profile: profileRes.data || null,
    trust: trustRes.data || null,
    savedRoutes: savedRes.data || [],
    trackedTrips: tripsRes.data || [],
    notificationPreferences: prefsRes.data || null,
    notifications: notifsRes.data || [],
    communityReports: reportsRes.data || [],
  };
}

export async function deleteAccountViaEdge(accessToken, { password, confirmation }) {
  if (!SUPABASE_URL || !accessToken) {
    throw new Error('Authentication session is required to delete your account.');
  }

  const res = await fetch(`${SUPABASE_URL}/functions/v1/delete-account`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ password, confirmation }),
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(payload?.error || 'Could not delete account.');
  }
  return payload;
}

export async function sendTestNotificationViaEdge(accessToken, { busNumber, stopName }) {
  if (!SUPABASE_URL || !accessToken) {
    throw new Error('Authentication session is required for server push tests.');
  }

  const res = await fetch(`${SUPABASE_URL}/functions/v1/send-test-notification`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ busNumber, stopName }),
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(payload?.error || 'Failed to send test push notification.');
  }
  return payload;
}

// =============================================================================
// Admin Operations (protected by Supabase RLS `is_admin()`)
// =============================================================================

export async function fetchAdminOverview() {
  if (!isSupabaseConfigured || !supabase) return null;

  const [reportsRes, flagsRes, disruptionsRes, busesRes, profilesRes] = await Promise.all([
    supabase
      .from('community_reports')
      .select(
        'id, user_id, bus_id, stop_id, report_type, crowd_level, note, status, created_at, expires_at'
      )
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('report_flags')
      .select('id, report_id, user_id, reason, created_at')
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('disruptions')
      .select(
        'id, bus_id, route_id, title, description, severity, source, is_active, starts_at, created_at'
      )
      .order('created_at', { ascending: false })
      .limit(30),
    supabase
      .from('buses')
      .select('id, bus_number, operator, driver_id, is_active')
      .order('bus_number'),
    supabase
      .from('profiles')
      .select('id, full_name, role')
      .in('role', ['driver', 'admin'])
      .order('full_name'),
  ]);

  if (reportsRes.error) throw reportsRes.error;
  if (flagsRes.error) throw flagsRes.error;
  if (disruptionsRes.error) throw disruptionsRes.error;
  if (busesRes.error) throw busesRes.error;
  if (profilesRes.error) throw profilesRes.error;

  const flagsByReport = {};
  for (const flag of flagsRes.data || []) {
    if (!flagsByReport[flag.report_id]) {
      flagsByReport[flag.report_id] = [];
    }
    flagsByReport[flag.report_id].push(flag);
  }

  const enrichedReports = (reportsRes.data || []).map((r) => ({
    ...r,
    flags: flagsByReport[r.id] || [],
    flagCount: (flagsByReport[r.id] || []).length,
  }));

  return {
    reports: enrichedReports,
    disruptions: disruptionsRes.data || [],
    buses: busesRes.data || [],
    driverProfiles: profilesRes.data || [],
  };
}

export async function moderateReportStatus(reportId, status) {
  if (!isSupabaseConfigured || !supabase) return null;
  const { error } = await supabase.from('community_reports').update({ status }).eq('id', reportId);
  if (error) throw error;
  return true;
}

export async function createOfficialDisruption({
  busId,
  title,
  description,
  severity = 'warning',
}) {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data, error } = await supabase
    .from('disruptions')
    .insert({
      bus_id: busId || null,
      title: title.trim().slice(0, 120),
      description: description.trim().slice(0, 500),
      severity,
      source: 'official',
      is_active: true,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function toggleDisruptionActive(disruptionId, isActive) {
  if (!isSupabaseConfigured || !supabase) return null;
  const { error } = await supabase
    .from('disruptions')
    .update({ is_active: isActive })
    .eq('id', disruptionId);
  if (error) throw error;
  return true;
}

export async function assignBusDriver(busId, driverId) {
  if (!isSupabaseConfigured || !supabase) return null;
  const { error } = await supabase
    .from('buses')
    .update({ driver_id: driverId || null })
    .eq('id', busId);
  if (error) throw error;
  return true;
}
