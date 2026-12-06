import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth';
import { firebaseConfig, isCloudAuthSupported } from './firebaseConfig.js';

let firebaseApp = null;
let firebaseAuth = null;
let googleProvider = null;

function ensureFirebaseInit() {
  if (!isCloudAuthSupported()) return null;
  if (!firebaseApp) {
    firebaseApp = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  }
  if (!firebaseAuth) {
    firebaseAuth = getAuth(firebaseApp);
    googleProvider = new GoogleAuthProvider();
    // Always display Google's account picker so users can click & select an account effortlessly.
    googleProvider.setCustomParameters({ prompt: 'select_account' });
  }
  return firebaseApp;
}

export function getFirebaseApp() {
  return ensureFirebaseInit();
}

export function isCloudEnvironment() {
  return isCloudAuthSupported();
}

function sanitizeUser(user) {
  if (!user) return null;
  const safePhoto =
    typeof user.photoURL === 'string' && user.photoURL.startsWith('https://')
      ? user.photoURL
      : '';
  const safeName =
    typeof user.displayName === 'string' && user.displayName.trim()
      ? user.displayName.trim().slice(0, 48)
      : 'Aquarist';
  return {
    uid: user.uid,
    displayName: safeName,
    photoURL: safePhoto,
  };
}

/**
 * Subscribes to Firebase auth state changes.
 * In offline/file:// mode, immediately reports null user without network errors.
 */
export function subscribeAuth(callback) {
  const app = ensureFirebaseInit();
  if (!app || !firebaseAuth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(firebaseAuth, (rawUser) => {
    callback(sanitizeUser(rawUser));
  });
}

/**
 * Triggers one-click Google account picker popup sign-in.
 */
export async function signInWithGoogle() {
  const app = ensureFirebaseInit();
  if (!app || !firebaseAuth || !googleProvider) {
    throw new Error('UNSUPPORTED_ORIGIN');
  }

  try {
    const result = await signInWithPopup(firebaseAuth, googleProvider);
    return sanitizeUser(result.user);
  } catch (err) {
    const code = err?.code || '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error('POPUP_CLOSED');
    }
    if (code === 'auth/popup-blocked') {
      throw new Error('POPUP_BLOCKED');
    }
    if (code === 'auth/unauthorized-domain') {
      throw new Error('UNAUTHORIZED_DOMAIN');
    }
    if (code === 'auth/network-request-failed') {
      throw new Error('NETWORK_ERROR');
    }
    throw err;
  }
}

export async function signOutGoogle() {
  if (!firebaseAuth) return;
  await signOut(firebaseAuth);
}
