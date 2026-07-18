/**
 * GramSchool Flow — Push Notification Service
 * ─────────────────────────────────────────────────────────────────────────────
 * Manages Firebase Cloud Messaging (FCM) token registration, permission
 * requests, and foreground message handling.
 *
 * Architecture:
 *   1. requestPermissionAndGetToken()  — asks browser permission + gets FCM token
 *   2. saveFcmToken()                  — persists token to localStorage + backend
 *   3. onForegroundMessage()           — listens for push while app is open
 *   4. unregisterPushNotifications()   — clean up on logout
 */

import { getToken, onMessage } from 'firebase/messaging';
import { messaging, VAPID_KEY } from '../firebase';

const FCM_TOKEN_KEY  = 'gramschool_fcm_token';
const PERM_STATE_KEY = 'gramschool_push_permission';

// ─── Permission state helpers ────────────────────────────────────────────────

/** Returns the cached permission state ('granted' | 'denied' | 'default' | null) */
export const getCachedPermissionState = () =>
  localStorage.getItem(PERM_STATE_KEY);

/** Saves permission state to localStorage */
const cachePermissionState = (state) =>
  localStorage.setItem(PERM_STATE_KEY, state);

/** Returns the stored FCM token (or null) */
export const getStoredFcmToken = () =>
  localStorage.getItem(FCM_TOKEN_KEY);

// ─── Token registration ──────────────────────────────────────────────────────

/**
 * Requests notification permission from the browser and retrieves the FCM token.
 *
 * @returns {Promise<{ success: boolean, token: string|null, permission: string, error?: string }>}
 */
export async function requestPermissionAndGetToken() {
  // Guard: FCM messaging not initialised (missing Firebase credentials)
  if (!messaging) {
    console.info('[Push] Firebase not configured — running in local-only mode.');
    return { success: false, token: null, permission: 'unavailable', error: 'Firebase not configured' };
  }

  // Guard: service worker required for push
  if (!('serviceWorker' in navigator)) {
    return { success: false, token: null, permission: 'unavailable', error: 'Service Workers not supported' };
  }

  try {
    // 1. Request browser permission
    const permission = await Notification.requestPermission();
    cachePermissionState(permission);

    if (permission !== 'granted') {
      console.warn('[Push] Notification permission:', permission);
      return { success: false, token: null, permission };
    }

    // 2. Register the service worker (if not already registered)
    const swReg = await navigator.serviceWorker.register('/firebase-messaging-sw.js', {
      scope: '/'
    });
    console.info('[Push] Service worker registered:', swReg.scope);

    // 3. Get FCM registration token
    const token = await getToken(messaging, {
      vapidKey:            VAPID_KEY,
      serviceWorkerRegistration: swReg
    });

    if (!token) {
      return { success: false, token: null, permission, error: 'No token returned from FCM' };
    }

    // 4. Persist token locally
    saveFcmToken(token);
    console.info('[Push] FCM token obtained:', token.slice(0, 20) + '...');

    return { success: true, token, permission };
  } catch (err) {
    console.error('[Push] Token registration error:', err);
    return { success: false, token: null, permission: Notification.permission, error: err.message };
  }
}

// ─── Token persistence ───────────────────────────────────────────────────────

/**
 * Saves FCM token to localStorage.
 * In production: also POST to backend /api/teachers/:id/fcm-token
 * so the server can send targeted pushes.
 *
 * @param {string} token
 */
export function saveFcmToken(token) {
  localStorage.setItem(FCM_TOKEN_KEY, token);
  // TODO (production): POST token to your MERN backend
  // fetch('/api/teachers/me/fcm-token', {
  //   method: 'PUT',
  //   body: JSON.stringify({ fcmToken: token }),
  //   headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getAuthToken()}` }
  // });
}

// ─── Foreground message listener ─────────────────────────────────────────────

/**
 * Registers a foreground push handler.
 * Called when the app IS open and receives a push.
 * FCM does NOT auto-show a notification when the app is in foreground —
 * you must handle it manually here.
 *
 * @param {function} onNotification — callback({ title, body, planId, data })
 * @returns {function} unsubscribe — call to remove the listener
 */
export function onForegroundMessage(onNotification) {
  if (!messaging) return () => {}; // no-op if Firebase not configured

  const unsubscribe = onMessage(messaging, (payload) => {
    console.info('[Push] Foreground message received:', payload);

    const { title, body } = payload.notification || {};
    const data = payload.data || {};

    onNotification({
      title:  title  || '📅 New Lesson Plan Ready',
      body:   body   || 'Your weekly lesson plan has been generated.',
      planId: data.planId,
      data
    });
  });

  return unsubscribe;
}

// ─── Cleanup ─────────────────────────────────────────────────────────────────

/**
 * Clears stored FCM token and permission state.
 * Call on logout or when teacher revokes notification permission.
 */
export function unregisterPushNotifications() {
  localStorage.removeItem(FCM_TOKEN_KEY);
  localStorage.removeItem(PERM_STATE_KEY);

  // Unregister service worker if needed
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then(regs => {
      regs
        .filter(r => r.active?.scriptURL?.includes('firebase-messaging-sw'))
        .forEach(r => r.unregister());
    });
  }
}

// ─── Push availability check ──────────────────────────────────────────────────

/**
 * Returns true if push notifications are possible in this environment.
 */
export function isPushAvailable() {
  return !!(
    messaging &&
    'serviceWorker' in navigator &&
    'Notification' in window &&
    VAPID_KEY
  );
}
