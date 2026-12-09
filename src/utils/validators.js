/**
 * CommuteBuddy Input Validators (Phase 7)
 * ---------------------------------------------------------------------------
 * Validates coordinates, community report notes (blocking links, phone numbers,
 * and HTML/scripts), authentication inputs, and pilot feedback submissions.
 */

const URL_PATTERN =
  /(?:https?:\/\/|www\.|[a-z0-9-]+\.(?:com|net|org|in|co|io|app|me|xyz|info|biz|gov|edu)(?:\/|\b))/i;
const PHONE_PATTERN = /(?:\+?\d[\d\s\-().]{6,}\d)/;
const HTML_TAG_PATTERN = /<[^>]+>/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateCoordinates(lat, lng) {
  const numLat = Number(lat);
  const numLng = Number(lng);
  if (
    lat === null ||
    lat === undefined ||
    lng === null ||
    lng === undefined ||
    lat === '' ||
    lng === '' ||
    Number.isNaN(numLat) ||
    Number.isNaN(numLng)
  ) {
    return { valid: false, error: 'Latitude and longitude are required.' };
  }
  if (numLat < -90 || numLat > 90) {
    return { valid: false, error: 'Latitude must be between -90 and 90 degrees.' };
  }
  if (numLng < -180 || numLng > 180) {
    return { valid: false, error: 'Longitude must be between -180 and 180 degrees.' };
  }
  return { valid: true, lat: numLat, lng: numLng };
}

export function validateReportNote(rawNote = '') {
  const note = String(rawNote ?? '').trim();
  if (!note) {
    return { valid: true, value: '' };
  }
  if (note.length > 200) {
    return { valid: false, error: 'Report note must be 200 characters or fewer.' };
  }
  if (HTML_TAG_PATTERN.test(note)) {
    return { valid: false, error: 'HTML tags are not allowed in community reports.' };
  }
  if (URL_PATTERN.test(note)) {
    return { valid: false, error: 'Links and website URLs are not allowed in report notes.' };
  }
  if (PHONE_PATTERN.test(note)) {
    return { valid: false, error: 'Phone numbers are not allowed in public report notes.' };
  }
  return { valid: true, value: note };
}

export function validateEmail(email = '') {
  const cleaned = String(email).trim();
  if (!cleaned) {
    return { valid: false, error: 'Please enter your email address.' };
  }
  if (!EMAIL_PATTERN.test(cleaned)) {
    return { valid: false, error: 'Enter a valid email format (e.g., name@example.com).' };
  }
  return { valid: true, value: cleaned };
}

export function validatePassword(password = '') {
  const str = String(password || '');
  if (!str) {
    return { valid: false, error: 'Please enter your password.' };
  }
  if (str.length < 6) {
    return { valid: false, error: 'Password must be at least 6 characters long.' };
  }
  return { valid: true };
}

export function validateFeedbackPayload({ etaRating, notificationRating, bugs = '', ideas = '' }) {
  const eta = Number(etaRating);
  const notif = Number(notificationRating);

  if (!Number.isInteger(eta) || eta < 1 || eta > 5) {
    return { valid: false, error: 'Please rate ETA accuracy from 1 to 5.' };
  }
  if (!Number.isInteger(notif) || notif < 1 || notif > 5) {
    return { valid: false, error: 'Please rate notification usefulness from 1 to 5.' };
  }

  const cleanBugs = String(bugs || '').trim();
  const cleanIdeas = String(ideas || '').trim();

  if (cleanBugs.length > 1000) {
    return { valid: false, error: 'Bug description must be under 1000 characters.' };
  }
  if (cleanIdeas.length > 1000) {
    return { valid: false, error: 'Feature ideas must be under 1000 characters.' };
  }

  return {
    valid: true,
    value: {
      etaRating: eta,
      notificationRating: notif,
      bugs: cleanBugs,
      ideas: cleanIdeas,
    },
  };
}

export function sanitizeAuthRedirectPath(rawPath, fallback = '/dashboard') {
  if (typeof rawPath !== 'string') return fallback;
  const trimmed = rawPath.trim();
  if (
    !trimmed ||
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    trimmed.includes('@')
  ) {
    return fallback;
  }
  // eslint-disable-next-line no-control-regex
  if (/[\x00-\x1f\x7f]/.test(trimmed)) {
    return fallback;
  }
  try {
    const parsed = new URL(trimmed, 'https://commutebuddy.local');
    if (parsed.origin !== 'https://commutebuddy.local') {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

export function validateOtpCode(rawCode = '') {
  const digits = String(rawCode ?? '').replace(/\s+/g, '');
  if (!digits) {
    return { valid: false, error: 'Please enter the 6-digit verification code.' };
  }
  if (!/^\d{6}$/.test(digits)) {
    return { valid: false, error: 'Enter a valid 6-digit numeric code.' };
  }
  return { valid: true, value: digits };
}

export function formatAuthError(err, fallback = 'Authentication failed. Please try again.') {
  const raw = String(err?.message || err?.error_description || '').trim();
  if (!raw) return fallback;

  const lower = raw.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Incorrect email or password. Please check your credentials and try again.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Your email is not verified yet. Enter your 6-digit verification code or resend the email.';
  }
  if (lower.includes('user already registered') || lower.includes('already exists')) {
    return 'An account with this email already exists. Please log in or reset your password.';
  }
  if (lower.includes('otp_expired') || lower.includes('token has expired') || lower.includes('invalid token')) {
    return 'This 6-digit code is invalid or has expired. Please request a new code.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests') || lower.includes('security purposes')) {
    return 'Too many attempts. Please wait a minute before trying again.';
  }
  if (lower.includes('different from the old password')) {
    return 'Your new password must be different from your previous password.';
  }
  if (lower.includes('provider is not enabled')) {
    return 'Google Sign-In is not enabled in your Supabase Auth provider settings yet.';
  }
  return raw;
}


