import { getFirestore, doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { getFirebaseApp, isCloudEnvironment } from './auth.js';
import { buildCloudPayload, sanitizeState } from './state.js';

const USERS_COLLECTION = 'users';
const MIN_WRITE_GAP_MS = 4500; // Safely above Firestore rule's 3s write rate limit
const AUTO_SYNC_DELAY_MS = 30000; // Throttle periodic cloud syncs to 30s

let dbInstance = null;

function ensureDb() {
  if (!isCloudEnvironment()) return null;
  if (!dbInstance) {
    const app = getFirebaseApp();
    if (!app) return null;
    dbInstance = getFirestore(app);
  }
  return dbInstance;
}

/**
 * Loads the signed-in user's aquarium save from Cloud Firestore.
 */
export async function loadCloudState(uid) {
  const db = ensureDb();
  if (!db || !uid) {
    return { exists: false, state: null, updatedAtMs: 0 };
  }

  const ref = doc(db, USERS_COLLECTION, uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    return { exists: false, state: null, updatedAtMs: 0 };
  }

  const data = snap.data() || {};
  const updatedAtMs =
    data.updatedAt && typeof data.updatedAt.toMillis === 'function'
      ? data.updatedAt.toMillis()
      : 0;

  return {
    exists: true,
    state: sanitizeState({ ...data, updatedAtMs }),
    updatedAtMs,
  };
}

/**
 * Writes the signed-in user's aquarium save to Cloud Firestore.
 */
export async function saveCloudState(uid, state) {
  const db = ensureDb();
  if (!db || !uid) return false;

  const payload = {
    ...buildCloudPayload(state),
    updatedAt: serverTimestamp(),
  };

  const ref = doc(db, USERS_COLLECTION, uid);
  try {
    await setDoc(ref, payload);
  } catch (err) {
    // Graceful fallback if Firestore rules in Console haven't been updated to allow fish `name` yet
    if (err?.code === 'permission-denied' && Array.isArray(payload.fish)) {
      const legacyPayload = {
        ...payload,
        fish: payload.fish.map(({ name: _unused, ...rest }) => rest),
      };
      await setDoc(ref, legacyPayload);
    } else {
      throw err;
    }
  }
  return true;
}

/**
 * Coordinates dirty-flag tracking and throttled asynchronous writes to Firestore
 * so cloud saves never block the 60 FPS WebGL render loop or burn free-tier quota.
 */
export class CloudSyncManager {
  constructor({ onStatusChange } = {}) {
    this.onStatusChange = onStatusChange || (() => {});
    this.uid = null;
    this.dirty = false;
    this.saving = false;
    this.lastWriteMs = 0;
    this.timerId = null;
    this.latestStateGetter = null;
    this.status = isCloudEnvironment() ? 'guest' : 'offline';
  }

  setStateGetter(fn) {
    this.latestStateGetter = fn;
  }

  _setStatus(status, detail = '') {
    if (this.status === status && !detail) return;
    this.status = status;
    this.onStatusChange(status, detail);
  }

  attachUser(uid) {
    this.clearTimers();
    this.uid = uid || null;
    this.dirty = false;
    this.saving = false;
    this.lastWriteMs = 0;
    if (!isCloudEnvironment()) {
      this._setStatus('offline');
    } else if (this.uid) {
      this._setStatus('synced');
    } else {
      this._setStatus('guest');
    }
  }

  clearTimers() {
    if (this.timerId !== null) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  /**
   * Marks state as modified and schedules a throttled Firestore write.
   * Pass immediate=true after important actions (buying fish/equipment, reset, manual save).
   */
  markDirty({ immediate = false } = {}) {
    if (!this.uid || !isCloudEnvironment()) return;
    this.dirty = true;

    const elapsed = Date.now() - this.lastWriteMs;
    const minWait = Math.max(0, MIN_WRITE_GAP_MS - elapsed);

    if (immediate) {
      this.clearTimers();
      this._setStatus('pending');
      this.timerId = setTimeout(() => {
        this.timerId = null;
        this.flush();
      }, minWait);
      return;
    }

    if (this.timerId === null) {
      this._setStatus('pending');
      const delay = Math.max(AUTO_SYNC_DELAY_MS, minWait);
      this.timerId = setTimeout(() => {
        this.timerId = null;
        this.flush();
      }, delay);
    }
  }

  async flush({ force = false } = {}) {
    if (!this.uid || !isCloudEnvironment()) return false;
    if (!force && !this.dirty) return true;
    if (this.saving) return false;

    const elapsed = Date.now() - this.lastWriteMs;
    if (elapsed < MIN_WRITE_GAP_MS) {
      this.dirty = true;
      this.clearTimers();
      this.timerId = setTimeout(() => {
        this.timerId = null;
        this.flush();
      }, MIN_WRITE_GAP_MS - elapsed);
      return false;
    }

    const state = this.latestStateGetter ? this.latestStateGetter() : null;
    if (!state) return false;

    this.clearTimers();
    this.saving = true;
    this.dirty = false;
    this._setStatus('syncing');

    const activeUid = this.uid;
    try {
      await saveCloudState(activeUid, state);
      // Only update status if user didn't sign out mid-flight
      if (this.uid === activeUid) {
        this.lastWriteMs = Date.now();
        this._setStatus(this.dirty ? 'pending' : 'synced');
      }
      return true;
    } catch (err) {
      if (this.uid === activeUid) {
        this.dirty = true;
        this._setStatus('error', err?.code || 'sync-failed');
      }
      return false;
    } finally {
      this.saving = false;
      if (this.dirty && this.uid === activeUid && this.timerId === null) {
        this.timerId = setTimeout(() => {
          this.timerId = null;
          this.flush();
        }, AUTO_SYNC_DELAY_MS);
      }
    }
  }
}
