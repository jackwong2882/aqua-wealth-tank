/**
 * Public Firebase Web App configuration for AquaWealth 3D.
 * Note: These client identifiers are intentionally public for browser apps.
 * Data protection is enforced by Firestore Security Rules and API key referrer restrictions.
 */
export const firebaseConfig = {
  apiKey: 'AIzaSyDEMhWXhRtlnp3ZB7yZE2sGaBHDr8fjtUk',
  authDomain: 'fishtank-c7874.firebaseapp.com',
  projectId: 'fishtank-c7874',
  storageBucket: 'fishtank-c7874.firebasestorage.app',
  messagingSenderId: '311711801929',
  appId: '1:311711801929:web:8b993b38b7f8f65c761598',
};

/**
 * Google OAuth popup login only works on http://localhost or https:// origins,
 * not when opening index.html directly via file://.
 */
export function isCloudAuthSupported() {
  if (typeof window === 'undefined' || !window.location) return false;
  const { protocol, hostname } = window.location;
  if (protocol === 'https:') return true;
  if (protocol === 'http:' && (hostname === 'localhost' || hostname === '127.0.0.1')) {
    return true;
  }
  return false;
}
