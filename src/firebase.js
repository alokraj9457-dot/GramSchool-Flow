/**
 * GramSchool Flow — Firebase App Initialisation
 * ─────────────────────────────────────────────────────────────────────────────
 * Initialises Firebase with project credentials and exports the Messaging
 * instance for use across the app.
 *
 * CREDENTIALS: Copy your Firebase project config from:
 *   Firebase Console → Project Settings → General → Your Apps → Web app
 *
 * Then create src/.env.local (or set VITE_ env vars) with the values below.
 * NEVER hardcode real credentials in this file.
 */

import { initializeApp }          from 'firebase/app';
import { getMessaging, isSupported } from 'firebase/messaging';

/**
 * Firebase project configuration.
 * All values are read from Vite environment variables (VITE_ prefix).
 * Set these in a .env.local file in the project root — see .env.example.
 */
const firebaseConfig = {
  apiKey:            import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain:        import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId:         import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket:     import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId:             import.meta.env.VITE_FIREBASE_APP_ID,
};

// Guard: skip initialisation if credentials are missing (dev without Firebase)
const credentialsPresent = Object.values(firebaseConfig).every(Boolean);

let firebaseApp  = null;
let messaging    = null;

if (credentialsPresent) {
  firebaseApp = initializeApp(firebaseConfig);

  // Messaging is only available in browsers that support service workers
  isSupported()
    .then(supported => {
      if (supported) {
        messaging = getMessaging(firebaseApp);
      } else {
        console.warn('[Firebase] Push messaging not supported in this browser.');
      }
    })
    .catch(err => {
      console.warn('[Firebase] isSupported() error:', err.message);
    });
} else {
  console.info(
    '[Firebase] Credentials not configured. ' +
    'Set VITE_FIREBASE_* env vars to enable push notifications. ' +
    'App runs in offline-notification-only mode.'
  );
}

export { firebaseApp, messaging };
export const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY || null;
