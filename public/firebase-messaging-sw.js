/**
 * Firebase Cloud Messaging Service Worker
 * ─────────────────────────────────────────────────────────────────────────────
 * Handles background push notifications when the GramSchool Flow app is
 * closed or not in focus.
 *
 * This file MUST be served from the root of the domain (/firebase-messaging-sw.js).
 * It is placed in /public/ so Vite copies it to /dist/ unchanged.
 *
 * SETUP: Replace the firebaseConfig values with your real project credentials
 * (same values you put in .env.local), then redeploy.
 */

importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

// ── Firebase config (must match src/firebase.js) ────────────────────────────
// In a production build pipeline, inject these via a build script.
// For now, update these manually when deploying.
firebase.initializeApp({
  apiKey:            'YOUR_VITE_FIREBASE_API_KEY',
  authDomain:        'YOUR_PROJECT_ID.firebaseapp.com',
  projectId:         'YOUR_PROJECT_ID',
  storageBucket:     'YOUR_PROJECT_ID.appspot.com',
  messagingSenderId: 'YOUR_MESSAGING_SENDER_ID',
  appId:             'YOUR_APP_ID',
});

const messaging = firebase.messaging();

/**
 * Handle background messages (app not in foreground).
 * Displays a system notification via the Notifications API.
 */
messaging.onBackgroundMessage((payload) => {
  console.log('[SW] Background push received:', payload);

  const { title, body, icon, data } = payload.notification || {};
  const notifTitle = title || '📅 GramSchool Flow';
  const notifOptions = {
    body:    body   || 'You have a new lesson plan notification.',
    icon:    icon   || '/favicon.ico',
    badge:   '/favicon.ico',
    tag:     data?.planId || 'gramschool-notif',
    data:    data   || {},
    actions: [
      { action: 'view',    title: 'View Schedule' },
      { action: 'dismiss', title: 'Dismiss' }
    ],
    requireInteraction: false,
    vibrate: [200, 100, 200]
  };

  self.registration.showNotification(notifTitle, notifOptions);
});

/**
 * Handle notification click (user taps the system notification).
 */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'dismiss') return;

  const planId = event.notification.data?.planId;
  const urlToOpen = planId
    ? `/?planId=${planId}&screen=Schedule`
    : '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        // Focus existing tab if open
        for (const client of clientList) {
          if (client.url.startsWith(self.location.origin) && 'focus' in client) {
            client.postMessage({ type: 'OPEN_PLAN', planId });
            return client.focus();
          }
        }
        // Otherwise open a new tab
        if (clients.openWindow) return clients.openWindow(urlToOpen);
      })
  );
});
