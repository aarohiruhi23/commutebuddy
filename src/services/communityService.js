import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { validateCoordinates, validateReportNote } from '../utils/validators';
import { haversineDistanceM } from './routingEngine';

/**
 * Community Reports, Verification & Disruptions Service (Phase 5)
 * ---------------------------------------------------------------------------
 * Handles timestamped commuter reports, confirm/dispute voting, flagging,
 * trust-tier formatting, and live GPS cross-verification.
 * Community reports NEVER modify Official GPS coordinates or ETA calculations.
 */

export const REPORT_TYPE_META = {
  bus_arrived: { label: 'Bus arrived', shortLabel: 'Arrived', tone: 'emerald' },
  bus_delayed: { label: 'Bus is delayed', shortLabel: 'Delayed', tone: 'orange' },
  overcrowded: { label: 'Bus is overcrowded', shortLabel: 'Crowded', tone: 'orange' },
  not_operating: { label: 'Bus not operating', shortLabel: 'Not running', tone: 'red' },
  road_blocked: { label: 'Road blocked', shortLabel: 'Road blocked', tone: 'red' },
  other: { label: 'Other update', shortLabel: 'Update', tone: 'slate' },
};

export const CROWD_LEVEL_META = {
  seats_available: 'Seats available',
  standing_room: 'Standing room',
  very_crowded: 'Very crowded',
};

export function formatTrustLevel(score = 0) {
  if (score >= 10) return 'Trusted';
  if (score >= 3) return 'Regular';
  return 'New';
}

export function formatReportAge(createdAt) {
  if (!createdAt) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  return `${diffHr}h ago`;
}

export function isWithinEditWindow(createdAt) {
  if (!createdAt) return false;
  return Date.now() - new Date(createdAt).getTime() <= 5 * 60 * 1000;
}

/**
 * Computes honest verification badge for a community report by comparing it
 * against Official GPS telemetry (if available) and community votes.
 */
export function evaluateReportVerification(report, liveTelemetry = null) {
  const confirmCount = Number(report.confirmCount ?? report.confirm_count ?? 0);
  const disputeCount = Number(report.disputeCount ?? report.dispute_count ?? 0);

  if (liveTelemetry && liveTelemetry.currentPosition) {
    const {
      liveStatus,
      busActive = true,
      secondsAgo = 0,
      currentSpeedKmh = 20,
      currentPosition,
      stops = [],
    } = liveTelemetry;

    const signalIsFresh = secondsAgo <= 120;
    const isDelayedLive =
      liveStatus === 'Delayed signal' ||
      liveStatus === 'Delayed' ||
      (signalIsFresh && busActive && currentSpeedKmh > 0 && currentSpeedKmh < 10);

    // 1. Check for direct match with official GPS telemetry
    if (report.reportType === 'bus_delayed' && isDelayedLive) {
      return 'Matches live data';
    }
    if (report.reportType === 'not_operating' && (!busActive || liveStatus === 'Not operating')) {
      return 'Matches live data';
    }

    const reportStop =
      stops.find((s) => s.id === report.stopId || s.name === report.stopName) || null;
    const stopCoords =
      reportStop?.coords ||
      (reportStop?.latitude != null ? [reportStop.latitude, reportStop.longitude] : null);

    if (report.reportType === 'bus_arrived' && stopCoords && signalIsFresh && busActive) {
      const distM = haversineDistanceM(
        currentPosition[0],
        currentPosition[1],
        stopCoords[0],
        stopCoords[1]
      );
      if (distM <= 350) {
        return 'Matches live data';
      }
      if (distM > 1000) {
        return 'Contradicts live data';
      }
    }

    if (
      report.reportType === 'not_operating' &&
      busActive &&
      secondsAgo <= 30 &&
      currentSpeedKmh >= 8
    ) {
      return 'Contradicts live data';
    }
  }

  // 2. Community vote consensus
  if (confirmCount >= 3 && confirmCount > disputeCount) {
    return 'Community confirmed';
  }
  if (disputeCount > confirmCount) {
    return 'Disputed';
  }
  return 'Unverified';
}

/**
 * Checks whether active community reports indicate the bus is delayed,
 * very crowded, or disrupted (used to trigger backup route suggestions).
 */
export function detectCommunityDisruptionSignal(reports = []) {
  const active = reports.filter((r) => r.status === 'active');
  const severe = active.find(
    (r) =>
      r.reportType === 'not_operating' ||
      r.reportType === 'road_blocked' ||
      r.reportType === 'bus_delayed' ||
      (r.reportType === 'overcrowded' && r.crowdLevel === 'very_crowded')
  );
  if (!severe) return null;

  if (severe.reportType === 'not_operating') {
    return { reason: 'not_running', label: 'Community reports say this bus may not be running' };
  }
  if (severe.reportType === 'road_blocked') {
    return { reason: 'road_blocked', label: 'Road blockage reported along this route' };
  }
  if (severe.reportType === 'overcrowded') {
    return { reason: 'crowded', label: 'Bus reported very crowded — backup options ready' };
  }
  return { reason: 'delayed', label: 'Commuters reported delays on this bus' };
}

export function normalizeReportRow(row) {
  return {
    id: row.id,
    userId: row.user_id,
    busId: row.bus_id,
    routeId: row.route_id,
    stopId: row.stop_id,
    busNumber: row.bus_number || 'Bus 56',
    stopName: row.stop_name || 'Salkia School Road',
    reportType: row.report_type,
    crowdLevel: row.crowd_level || null,
    note: row.note || '',
    latitude: row.latitude ?? null,
    longitude: row.longitude ?? null,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    status: row.status || 'active',
    confirmCount: Number(row.confirm_count ?? 0),
    disputeCount: Number(row.dispute_count ?? 0),
    verificationLevel: row.verification_level || 'Unverified',
    reporterScore: Number(row.reporter_score ?? 0),
    reporterTrustLevel: row.reporter_trust_level || formatTrustLevel(row.reporter_score ?? 0),
    source: 'community',
  };
}

export async function fetchCommunityData(userId = null) {
  if (!isSupabaseConfigured || !supabase) return null;

  const [reportsRes, disruptionsRes, votesRes, flagsRes] = await Promise.all([
    supabase.from('report_summary').select('*').order('created_at', { ascending: false }).limit(30),
    supabase
      .from('disruptions')
      .select(
        'id, route_id, bus_id, title, description, severity, starts_at, ends_at, source, is_active, created_at'
      )
      .eq('is_active', true)
      .order('starts_at', { ascending: false })
      .limit(10),
    userId
      ? supabase.from('report_votes').select('report_id, vote').eq('user_id', userId)
      : Promise.resolve({ data: [] }),
    userId
      ? supabase.from('report_flags').select('report_id').eq('user_id', userId)
      : Promise.resolve({ data: [] }),
  ]);

  const userVotes = {};
  for (const v of votesRes.data || []) {
    userVotes[v.report_id] = v.vote;
  }
  const userFlags = new Set((flagsRes.data || []).map((f) => f.report_id));

  return {
    reports: (reportsRes.data || []).map(normalizeReportRow),
    disruptions: disruptionsRes.data || [],
    userVotes,
    userFlags: [...userFlags],
  };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function toValidUuidOrNull(value) {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  return UUID_RE.test(trimmed) ? trimmed : null;
}

export async function createCommunityReportDb(userId, payload) {
  if (!isSupabaseConfigured || !supabase || !userId) return null;

  const noteCheck = validateReportNote(payload.note);
  if (!noteCheck.valid) {
    throw new Error(noteCheck.error);
  }
  if (payload.latitude != null || payload.longitude != null) {
    const coordCheck = validateCoordinates(payload.latitude, payload.longitude);
    if (!coordCheck.valid) {
      throw new Error(coordCheck.error);
    }
  }

  const { data, error } = await supabase
    .from('community_reports')
    .insert({
      user_id: userId,
      bus_id: toValidUuidOrNull(payload.busId),
      route_id: toValidUuidOrNull(payload.routeId),
      stop_id: toValidUuidOrNull(payload.stopId),
      report_type: payload.reportType,
      crowd_level:
        payload.reportType === 'overcrowded' ? payload.crowdLevel || 'standing_room' : null,
      note: noteCheck.value || null,
      latitude: payload.latitude ?? null,
      longitude: payload.longitude ?? null,
    })
    .select('*')
    .single();

  if (error) throw error;
  return data;
}

export async function updateCommunityReportDb(userId, reportId, updates) {
  if (!isSupabaseConfigured || !supabase || !userId) return null;

  const noteCheck = validateReportNote(updates.note);
  if (!noteCheck.valid) {
    throw new Error(noteCheck.error);
  }

  const { data, error } = await supabase
    .from('community_reports')
    .update({
      report_type: updates.reportType,
      crowd_level:
        updates.reportType === 'overcrowded' ? updates.crowdLevel || 'standing_room' : null,
      note: noteCheck.value || null,
    })
    .eq('id', reportId)
    .eq('user_id', userId)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteCommunityReportDb(userId, reportId) {
  if (!isSupabaseConfigured || !supabase || !userId) return null;
  const { error } = await supabase
    .from('community_reports')
    .delete()
    .eq('id', reportId)
    .eq('user_id', userId);
  if (error) throw error;
  return true;
}

export async function voteOnReportDb(userId, reportId, vote) {
  if (!isSupabaseConfigured || !supabase || !userId) return null;
  const { error } = await supabase.from('report_votes').upsert(
    {
      report_id: reportId,
      user_id: userId,
      vote,
    },
    { onConflict: 'report_id,user_id' }
  );
  if (error) throw error;
  return true;
}

export async function flagReportDb(userId, reportId, reason = 'inaccurate') {
  if (!isSupabaseConfigured || !supabase || !userId) return null;
  const { error } = await supabase.from('report_flags').insert({
    report_id: reportId,
    user_id: userId,
    reason: reason.slice(0, 200),
  });
  if (error) throw error;
  return true;
}
