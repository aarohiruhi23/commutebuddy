import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';

const VAPID_PUBLIC_KEY =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_VAPID_PUBLIC_KEY?.trim()) || '';

export function isIOSDevice() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent.toLowerCase();
  return /iphone|ipad|ipod/.test(ua) || (ua.includes('macintosh') && navigator.maxTouchPoints > 1);
}

export function isStandalonePWA() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

/**
 * Inspects browser support, permission status, iOS standalone state, and VAPID config
 * WITHOUT prompting the user for notification permission.
 */
export function getPushEnvironmentStatus() {
  const hasServiceWorker = typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
  const hasNotification = typeof window !== 'undefined' && 'Notification' in window;
  const hasPushManager = typeof window !== 'undefined' && 'PushManager' in window;
  const isIOS = isIOSDevice();
  const isStandalone = isStandalonePWA();
  const isSupported = hasServiceWorker && hasNotification;

  let permission = 'unsupported';
  if (hasNotification) {
    permission = window.Notification.permission; // 'default' | 'granted' | 'denied'
  }

  return {
    isSupported,
    hasPushManager,
    permission,
    isIOS,
    isStandalone,
    hasVapidKey: Boolean(VAPID_PUBLIC_KEY),
    isSupabaseConfigured,
  };
}

export function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function arrayBufferToBase64(buffer) {
  if (!buffer) return '';
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

export async function registerServiceWorker() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  await navigator.serviceWorker.ready;
  return registration;
}

export async function getExistingPushSubscription() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const registration = await navigator.serviceWorker.getRegistration('/');
    if (!registration?.pushManager) return null;
    return await registration.pushManager.getSubscription();
  } catch {
    return null;
  }
}

/**
 * Call ONLY after a deliberate user action (e.g. clicking "Enable alerts").
 * Registers /sw.js, requests permission, subscribes with VAPID key if configured,
 * and saves the subscription to Supabase `push_subscriptions`.
 */
export async function enablePushNotifications({ userId } = {}) {
  const env = getPushEnvironmentStatus();
  if (!env.isSupported) {
    return {
      ok: false,
      permission: 'unsupported',
      reason: 'Browser notifications or service workers are not supported on this device.',
    };
  }

  const registration = await registerServiceWorker();
  const permission = await window.Notification.requestPermission();

  if (permission !== 'granted') {
    return {
      ok: false,
      permission,
      reason:
        permission === 'denied'
          ? 'Notifications are blocked in your browser settings.'
          : 'Notification permission prompt was dismissed.',
    };
  }

  let subscription = null;
  let savedToSupabase = false;

  if (env.hasPushManager && registration?.pushManager && VAPID_PUBLIC_KEY) {
    subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      });
    }

    if (subscription && isSupabaseConfigured && supabase && userId) {
      const p256dh = arrayBufferToBase64(subscription.getKey('p256dh'));
      const auth = arrayBufferToBase64(subscription.getKey('auth'));

      const { error } = await supabase.from('push_subscriptions').upsert(
        {
          user_id: userId,
          endpoint: subscription.endpoint,
          p256dh,
          auth,
          user_agent: navigator.userAgent,
          last_used_at: new Date().toISOString(),
        },
        { onConflict: 'endpoint' }
      );

      if (error) {
        throw error;
      }
      savedToSupabase = true;
    }
  }

  return {
    ok: true,
    permission,
    subscription,
    savedToSupabase,
    mode: savedToSupabase ? 'web-push' : 'local-demo',
  };
}

/**
 * Unsubscribes browser PushManager and deletes the row from Supabase `push_subscriptions`.
 */
export async function disablePushNotifications({ userId } = {}) {
  const subscription = await getExistingPushSubscription();
  const endpoint = subscription?.endpoint || null;

  if (subscription) {
    await subscription.unsubscribe();
  }

  if (endpoint && isSupabaseConfigured && supabase && userId) {
    const { error } = await supabase
      .from('push_subscriptions')
      .delete()
      .eq('endpoint', endpoint)
      .eq('user_id', userId);
    if (error) throw error;
  }

  return { ok: true, removedEndpoint: endpoint };
}

/**
 * Shows an immediate local notification via the Service Worker (useful in Demo mode
 * or for verifying device notification delivery after granting permission).
 */
export async function showLocalBusNotification({
  title = 'Bus 56 is 5 mins away',
  body = 'Get ready at Salkia School Road — Bus 56 is approaching.',
  url = '/track',
} = {}) {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    throw new Error('Notifications are not supported in this browser.');
  }
  if (window.Notification.permission !== 'granted') {
    throw new Error('Enable alert permissions before sending a test alert.');
  }

  const registration = await registerServiceWorker();
  if (registration?.showNotification) {
    await registration.showNotification(title, {
      body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: 'commutebuddy-test-alert',
      vibrate: [150, 80, 150],
      data: { url },
    });
    return true;
  }

  new window.Notification(title, { body, icon: '/pwa-192x192.png' });
  return true;
}
