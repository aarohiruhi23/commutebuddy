/**
 * Privacy-first Error Reporting & Lightweight Analytics (Phase 7)
 * ---------------------------------------------------------------------------
 * Active only when VITE_SENTRY_DSN or VITE_ANALYTICS_ID is configured.
 * Strictly scrubs emails, tokens, phone numbers, and exact lat/lng coordinates
 * before storing or dispatching any telemetry event.
 */

const env = (typeof import.meta !== 'undefined' && import.meta.env) || {};
const SENTRY_DSN = env.VITE_SENTRY_DSN || '';
const ANALYTICS_ID = env.VITE_ANALYTICS_ID || '';

const MAX_RECENT_ERRORS = 25;
const recentErrors = [];
let initialized = false;

export function scrubSensitiveString(input) {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email-redacted]')
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [token-redacted]')
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*/g, '[jwt-redacted]')
    .replace(/(-?\d{1,3}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})/g, '[coords-redacted]')
    .replace(/(?:\+?\d[\d\s\-()]{6,}\d)/g, '[phone-redacted]');
}

export function sanitizeContext(context = {}) {
  const safe = {};
  const blockedKeys = new Set([
    'email',
    'user',
    'name',
    'fullName',
    'token',
    'password',
    'lat',
    'lng',
    'latitude',
    'longitude',
    'coords',
    'endpoint',
    'p256dh',
    'auth',
  ]);

  Object.entries(context || {}).forEach(([key, value]) => {
    if (blockedKeys.has(key)) return;
    if (typeof value === 'string') {
      safe[key] = scrubSensitiveString(value);
    } else if (typeof value === 'number' || typeof value === 'boolean') {
      safe[key] = value;
    }
  });
  return safe;
}

function parseSentryIngestUrl(dsn) {
  try {
    const parsed = new URL(dsn);
    const projectId = parsed.pathname.replace(/^\/+/, '');
    const publicKey = parsed.username;
    if (!projectId || !publicKey) return null;
    return {
      url: `${parsed.protocol}//${parsed.host}/api/${projectId}/envelope/`,
      authHeader: `Sentry sentry_version=7, sentry_key=${publicKey}, sentry_client=commutebuddy-web/1.0`,
    };
  } catch {
    return null;
  }
}

export function reportError(error, context = {}) {
  const rawMessage = error instanceof Error ? error.message : String(error || 'Unknown error');
  const safeMessage = scrubSensitiveString(rawMessage);
  const safeStack =
    error instanceof Error && error.stack
      ? scrubSensitiveString(error.stack.split('\n').slice(0, 6).join('\n'))
      : '';
  const safeContext = sanitizeContext(context);

  const entry = {
    id: `err_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    message: safeMessage,
    context: safeContext,
    timestamp: new Date().toISOString(),
  };

  recentErrors.unshift(entry);
  if (recentErrors.length > MAX_RECENT_ERRORS) {
    recentErrors.length = MAX_RECENT_ERRORS;
  }

  if (!SENTRY_DSN || typeof fetch === 'undefined') {
    return entry;
  }

  const target = parseSentryIngestUrl(SENTRY_DSN);
  if (!target) return entry;

  const eventPayload = {
    event_id: crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '') : `${Date.now()}`,
    timestamp: entry.timestamp,
    platform: 'javascript',
    level: 'error',
    environment: env.MODE || 'production',
    message: safeMessage,
    extra: {
      ...safeContext,
      stackPreview: safeStack,
    },
  };

  const envelope = `${JSON.stringify({ sent_at: entry.timestamp })}\n${JSON.stringify({
    type: 'event',
  })}\n${JSON.stringify(eventPayload)}`;

  fetch(target.url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-sentry-envelope',
      'X-Sentry-Auth': target.authHeader,
    },
    body: envelope,
    keepalive: true,
  }).catch(() => {});

  return entry;
}

export function trackEvent(eventName, props = {}) {
  if (!ANALYTICS_ID || typeof window === 'undefined') return;
  const safeProps = sanitizeContext(props);
  // Privacy-friendly analytics hook: no cookies, no user IDs, no GPS coordinates
  if (typeof navigator !== 'undefined' && navigator.sendBeacon && ANALYTICS_ID.startsWith('http')) {
    const payload = JSON.stringify({
      event: scrubSensitiveString(String(eventName)),
      props: safeProps,
      path: window.location.pathname,
      ts: Date.now(),
    });
    navigator.sendBeacon(ANALYTICS_ID, payload);
  }
}

export function initMonitoring() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  window.addEventListener('error', (event) => {
    reportError(event.error || event.message, {
      source: 'window.error',
      route: window.location.pathname,
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    reportError(event.reason, {
      source: 'unhandledrejection',
      route: window.location.pathname,
    });
  });
}

export function getRecentClientErrors() {
  return [...recentErrors];
}

export function getMonitoringConfigStatus() {
  return {
    sentryEnabled: Boolean(SENTRY_DSN),
    analyticsEnabled: Boolean(ANALYTICS_ID),
  };
}
