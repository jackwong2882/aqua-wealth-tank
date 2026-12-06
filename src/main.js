import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  TANK_BOUNDS,
  FISH_SPECIES,
  EQUIPMENT_CATALOG,
  FOOD_UPGRADES,
  createInitialState,
  loadState,
  saveState,
  clearSavedState,
  hasMeaningfulProgress,
  areSavesEquivalent,
  getFoodMultiplier,
  getReefMultiplier,
  getDigestionSpeed,
  getPelletsPerClick,
} from './state.js';
import { sound } from './audio.js';
import { AquariumTank } from './tank.js';
import { FishEntity } from './fish.js';
import { ItemManager } from './items.js';
import { ShopUI, MAX_FISH } from './shop.js';
import {
  isCloudEnvironment,
  subscribeAuth,
  signInWithGoogle,
  signOutGoogle,
} from './auth.js';
import { loadCloudState, CloudSyncManager } from './cloudSave.js';
import { setLang, t } from './i18n.js';
import { loadPrefs, savePrefs } from './prefs.js';

const LIGHT_MODES = {
  daylight: {
    labelKey: 'light.daylight',
    bg: 0x05192b,
    ambient: 0xa6e3ff,
    ambientInt: 1.15,
    keyColor: 0xffffff,
    keyInt: 1.55,
  },
  sunset: {
    labelKey: 'light.sunset',
    bg: 0x1e1326,
    ambient: 0xffb38a,
    ambientInt: 1.05,
    keyColor: 0xffc68f,
    keyInt: 1.5,
  },
  abyss: {
    labelKey: 'light.abyss',
    bg: 0x020916,
    ambient: 0x4578ff,
    ambientInt: 0.9,
    keyColor: 0x5ef0ff,
    keyInt: 1.35,
  },
};

class FishTankGame {
  constructor() {
    this.prefs = loadPrefs();
    setLang(this.prefs.lang);

    this.currentUser = null;
    this._authSeq = 0;
    this._localDirty = false;
    this._lastSyncStatus = 'synced';
    this.state = loadState(null);
    sound.setVolume(this.prefs.volume);
    sound.setMuted(Boolean(this.state.muted));

    this.container = document.getElementById('canvas-container');
    this.floatingLayer = document.getElementById('floating-layer');

    this._initScene();
    this._initLighting();

    this.tank = new AquariumTank(this.scene);
    this.tank.syncEquipment(this.state.equipment);
    this._applyGraphicsQuality(this.prefs.graphicsQuality);

    this.items = new ItemManager(this.scene);
    this.fishEntities = [];
    this._spawnSavedFish();

    this.shop = new ShopUI({
      onBuyFish: (id) => this.buyFish(id),
      onBuyEquipment: (id) => this.buyEquipment(id),
      onBuyFoodUpgrade: (id) => this.buyFoodUpgrade(id),
    });

    this.cloudSync = new CloudSyncManager({
      onStatusChange: (status) => this._renderSyncBadge(status),
    });
    this.cloudSync.setStateGetter(() => this.state);

    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2(-99, -99);
    this.magnetTargetWorld = null;
    this.tankBox = new THREE.Box3(
      new THREE.Vector3(-TANK_BOUNDS.halfW, TANK_BOUNDS.sandY, -TANK_BOUNDS.halfD),
      new THREE.Vector3(TANK_BOUNDS.halfW, TANK_BOUNDS.waterTopY + 0.3, TANK_BOUNDS.halfD)
    );

    this._bindControls();
    this._initAuthUI();
    this._initSettingsUI();
    this._applyLanguage();
    this._applyHintVisibility();

    this.clock = new THREE.Clock();
    this._saveTimer = 0;
    this._animate();
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x05192b);
    this.scene.fog = new THREE.FogExp2(0x05192b, 0.018);

    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.1, 100);
    this.camera.position.set(0, 1.4, 15.2);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.target.set(0, -0.35, 0);
    this.controls.minDistance = 8.5;
    this.controls.maxDistance = 24;
    this.controls.minPolarAngle = 0.15;
    this.controls.maxPolarAngle = Math.PI * 0.54;
    // Left click is exclusively for feeding fish & collecting money; right-drag orbits camera
    this.controls.mouseButtons = {
      LEFT: null,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.ROTATE,
    };

    window.addEventListener('resize', () => {
      const nw = window.innerWidth;
      const nh = window.innerHeight;
      this.camera.aspect = nw / nh;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(nw, nh);
    });
  }

  _initLighting() {
    this.ambientLight = new THREE.AmbientLight(0xa6e3ff, 1.15);
    this.scene.add(this.ambientLight);

    this.keyLight = new THREE.DirectionalLight(0xffffff, 1.55);
    this.keyLight.position.set(4, 12, 7);
    this.keyLight.castShadow = true;
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.PointLight(0x3be0ff, 0.9, 25);
    this.fillLight.position.set(-6, 3, 6);
    this.scene.add(this.fillLight);
  }

  _spawnSavedFish() {
    for (const f of this.fishEntities) f.dispose();
    this.fishEntities = [];
    for (const fData of this.state.fish) {
      this.fishEntities.push(new FishEntity(this.scene, fData));
    }
  }

  _bindControls() {
    const dom = this.renderer.domElement;

    dom.addEventListener('contextmenu', (e) => e.preventDefault());

    dom.addEventListener('pointermove', (e) => {
      const rect = dom.getBoundingClientRect();
      this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this._handleHover();
    });

    dom.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const rect = dom.getBoundingClientRect();
      this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this._handlePrimaryClick();
    });

    // Camera presets
    const presets = {
      'btn-camera-front': [0, 1.2, 15.2],
      'btn-camera-angle': [9.8, 4.4, 12.6],
      'btn-camera-top': [0, 14.5, 3.2],
    };
    Object.entries(presets).forEach(([btnId, pos]) => {
      document.getElementById(btnId).addEventListener('click', () => {
        document.querySelectorAll('#btn-camera-front, #btn-camera-angle, #btn-camera-top')
          .forEach((b) => b.classList.remove('active'));
        document.getElementById(btnId).classList.add('active');
        this.camera.position.set(...pos);
        this.controls.target.set(0, -0.35, 0);
        this.controls.update();
      });
    });

    // Light cycle
    const lightBtn = document.getElementById('btn-light-mode');
    const modeOrder = ['daylight', 'sunset', 'abyss'];
    lightBtn.addEventListener('click', () => {
      const nextIdx = (modeOrder.indexOf(this.state.lightMode) + 1) % modeOrder.length;
      const nextMode = modeOrder[nextIdx];
      this.state.lightMode = nextMode;
      this._applyLightMode(nextMode);
      this._persistState({ immediateCloud: false });
    });

    // Sound mute
    const soundBtn = document.getElementById('btn-sound');
    soundBtn.textContent = this.state.muted ? '🔇' : '🔊';
    soundBtn.addEventListener('click', () => {
      this.state.muted = !this.state.muted;
      sound.setMuted(this.state.muted);
      soundBtn.textContent = this.state.muted ? '🔇' : '🔊';
      this._renderSettingsUI();
      this._persistState({ immediateCloud: false });
    });

    // Hint dismiss
    document.getElementById('btn-dismiss-hint').addEventListener('click', () => {
      this.prefs.showHints = false;
      savePrefs(this.prefs);
      this._applyHintVisibility();
      this._renderSettingsUI();
    });

    // Reset Tank
    document.getElementById('btn-reset').addEventListener('click', () => {
      const msg = this.currentUser ? t('confirm.resetCloud') : t('confirm.resetLocal');
      if (!window.confirm(msg)) return;

      const activeUid = this.currentUser ? this.currentUser.uid : null;
      clearSavedState(activeUid);
      this._applyState(createInitialState());
      this._persistState({ immediateCloud: true });
      this.shop.showToast(t('toast.resetDone'));
    });
  }

  _applyState(newState) {
    this.state = newState;
    this.items.pellets.forEach((p) => this.scene.remove(p.mesh));
    this.items.pellets = [];
    this.items.coins.forEach((c) => this.scene.remove(c.mesh));
    this.items.coins = [];

    sound.setMuted(Boolean(this.state.muted));
    const soundBtn = document.getElementById('btn-sound');
    if (soundBtn) soundBtn.textContent = this.state.muted ? '🔇' : '🔊';
    this._renderSettingsUI();

    this.tank.syncEquipment(this.state.equipment);
    this._spawnSavedFish();
    this._applyLightMode(this.state.lightMode || 'daylight');
    this.shop.render(this.state);
  }

  _applyGraphicsQuality(quality) {
    this.prefs.graphicsQuality = quality === 'low' ? 'low' : 'high';
    const isLow = this.prefs.graphicsQuality === 'low';
    if (this.renderer) {
      this.renderer.setPixelRatio(isLow ? 1 : Math.min(window.devicePixelRatio, 2));
      this.renderer.shadowMap.enabled = !isLow;
    }
    if (this.keyLight) {
      this.keyLight.castShadow = !isLow;
    }
    if (this.tank) {
      this.tank.setGraphicsQuality(this.prefs.graphicsQuality);
    }
  }

  _applyHintVisibility() {
    const banner = document.getElementById('hint-banner');
    if (banner) {
      banner.classList.toggle('hidden', !this.prefs.showHints);
    }
  }

  _applyLanguage() {
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.dataset.i18n);
    });
    document.querySelectorAll('[data-i18n-title]').forEach((el) => {
      el.title = t(el.dataset.i18nTitle);
    });

    const settingsBtn = document.getElementById('btn-settings');
    if (settingsBtn) settingsBtn.setAttribute('aria-label', t('btn.settingsTitle'));
    const closeSettingsBtn = document.getElementById('btn-close-settings');
    if (closeSettingsBtn) closeSettingsBtn.setAttribute('aria-label', t('settings.closeLabel'));

    if (this.loginBtn && this.loginBtnLabel) {
      if (!isCloudEnvironment()) {
        this.loginBtnLabel.textContent = t('auth.localOnly');
        this.loginBtn.title = t('auth.localOnlyTitle');
      } else if (!this.loginBtn.disabled) {
        this.loginBtnLabel.textContent = t('auth.signIn');
        this.loginBtn.title = t('auth.signInTitle');
      }
    }

    this._applyLightMode(this.state.lightMode || 'daylight');
    this._renderSyncBadge(this._lastSyncStatus);
    this._renderSettingsUI();
    this.shop.render(this.state);
  }

  _initSettingsUI() {
    this.settingsModal = document.getElementById('settings-modal');
    this.btnSettings = document.getElementById('btn-settings');
    this.btnCloseSettings = document.getElementById('btn-close-settings');
    this.btnLangEn = document.getElementById('btn-lang-en');
    this.btnLangZh = document.getElementById('btn-lang-zh');
    this.btnSettingSound = document.getElementById('btn-setting-sound');
    this.inputVolume = document.getElementById('input-volume');
    this.volumeValueLabel = document.getElementById('volume-value-label');
    this.btnQualityHigh = document.getElementById('btn-quality-high');
    this.btnQualityLow = document.getElementById('btn-quality-low');
    this.btnSettingFloating = document.getElementById('btn-setting-floating');
    this.btnSettingHints = document.getElementById('btn-setting-hints');

    const closeSettings = () => {
      this.settingsModal.classList.add('hidden');
    };
    this._closeSettingsModal = closeSettings;

    this.btnSettings.addEventListener('click', () => {
      if (this._closeAccountDropdown) this._closeAccountDropdown();
      this._renderSettingsUI();
      this.settingsModal.classList.remove('hidden');
    });

    this.btnCloseSettings.addEventListener('click', closeSettings);
    this.settingsModal.addEventListener('click', (e) => {
      if (e.target === this.settingsModal) closeSettings();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !this.settingsModal.classList.contains('hidden')) {
        closeSettings();
      }
    });

    const switchLang = (lang) => {
      if (this.prefs.lang === lang) return;
      this.prefs.lang = setLang(lang);
      savePrefs(this.prefs);
      this._applyLanguage();
    };
    this.btnLangEn.addEventListener('click', () => switchLang('en'));
    this.btnLangZh.addEventListener('click', () => switchLang('zh-HK'));

    this.btnSettingSound.addEventListener('click', () => {
      this.state.muted = !this.state.muted;
      sound.setMuted(this.state.muted);
      const soundBtn = document.getElementById('btn-sound');
      if (soundBtn) soundBtn.textContent = this.state.muted ? '🔇' : '🔊';
      this._renderSettingsUI();
      this._persistState({ immediateCloud: false });
      if (!this.state.muted) sound.playVolumePreview();
    });

    this.inputVolume.addEventListener('input', () => {
      const pct = Number(this.inputVolume.value);
      this.prefs.volume = Math.max(0, Math.min(1, pct / 100));
      sound.setVolume(this.prefs.volume);
      this.volumeValueLabel.textContent = `${Math.round(this.prefs.volume * 100)}%`;
    });

    this.inputVolume.addEventListener('change', () => {
      savePrefs(this.prefs);
      if (!this.state.muted) sound.playVolumePreview();
    });

    const switchQuality = (q) => {
      this._applyGraphicsQuality(q);
      savePrefs(this.prefs);
      this._renderSettingsUI();
    };
    this.btnQualityHigh.addEventListener('click', () => switchQuality('high'));
    this.btnQualityLow.addEventListener('click', () => switchQuality('low'));

    this.btnSettingFloating.addEventListener('click', () => {
      this.prefs.showFloatingText = !this.prefs.showFloatingText;
      savePrefs(this.prefs);
      this._renderSettingsUI();
    });

    this.btnSettingHints.addEventListener('click', () => {
      this.prefs.showHints = !this.prefs.showHints;
      savePrefs(this.prefs);
      this._applyHintVisibility();
      this._renderSettingsUI();
    });
  }

  _renderSettingsUI() {
    if (!this.btnLangEn) return;
    const soundOn = !this.state.muted;
    const onLabel = t('settings.on');
    const offLabel = t('settings.off');

    this.btnLangEn.classList.toggle('active', this.prefs.lang === 'en');
    this.btnLangZh.classList.toggle('active', this.prefs.lang === 'zh-HK');

    this.btnSettingSound.classList.toggle('on', soundOn);
    this.btnSettingSound.setAttribute('aria-pressed', String(soundOn));
    this.btnSettingSound.textContent = soundOn ? onLabel : offLabel;

    const pct = Math.round(this.prefs.volume * 100);
    this.inputVolume.value = String(pct);
    this.inputVolume.disabled = !soundOn;
    this.volumeValueLabel.textContent = `${pct}%`;

    this.btnQualityHigh.classList.toggle('active', this.prefs.graphicsQuality === 'high');
    this.btnQualityLow.classList.toggle('active', this.prefs.graphicsQuality === 'low');

    this.btnSettingFloating.classList.toggle('on', this.prefs.showFloatingText);
    this.btnSettingFloating.setAttribute('aria-pressed', String(this.prefs.showFloatingText));
    this.btnSettingFloating.textContent = this.prefs.showFloatingText ? onLabel : offLabel;

    this.btnSettingHints.classList.toggle('on', this.prefs.showHints);
    this.btnSettingHints.setAttribute('aria-pressed', String(this.prefs.showHints));
    this.btnSettingHints.textContent = this.prefs.showHints ? onLabel : offLabel;
  }

  _persistState({ immediateCloud = false } = {}) {
    const activeUid = this.currentUser ? this.currentUser.uid : null;
    saveState(this.state, activeUid);
    this._localDirty = false;
    this.cloudSync.markDirty({ immediate: immediateCloud });
  }

  _initAuthUI() {
    this.loginBtn = document.getElementById('btn-google-login');
    this.loginBtnLabel = document.getElementById('btn-google-login-label');
    this.accountMenuWrap = document.getElementById('account-menu-wrap');
    this.accountMenuBtn = document.getElementById('btn-account-menu');
    this.accountDropdown = document.getElementById('account-dropdown');
    this.accountAvatar = document.getElementById('account-avatar');
    this.accountAvatarFallback = document.getElementById('account-avatar-fallback');
    this.accountSyncDot = document.getElementById('account-sync-dot');
    this.accountName = document.getElementById('account-name');
    this.accountSyncText = document.getElementById('account-sync-text');
    this.syncBadgeBtn = document.getElementById('btn-cloud-sync');
    this.logoutBtn = document.getElementById('btn-google-logout');
    this.syncModal = document.getElementById('sync-modal');
    this.cloudSaveSummary = document.getElementById('cloud-save-summary');
    this.cloudSaveTime = document.getElementById('cloud-save-time');
    this.localSaveSummary = document.getElementById('local-save-summary');
    this.localSaveTime = document.getElementById('local-save-time');
    this.chooseCloudBtn = document.getElementById('btn-choose-cloud');
    this.chooseLocalBtn = document.getElementById('btn-choose-local');

    const closeDropdown = () => {
      if (!this.accountDropdown) return;
      this.accountDropdown.classList.add('hidden');
      this.accountMenuBtn.setAttribute('aria-expanded', 'false');
    };
    this._closeAccountDropdown = closeDropdown;

    this.accountMenuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = this.accountDropdown.classList.contains('hidden');
      this.accountDropdown.classList.toggle('hidden', !willOpen);
      this.accountMenuBtn.setAttribute('aria-expanded', String(willOpen));
    });

    document.addEventListener('click', (e) => {
      if (this.accountMenuWrap && !this.accountMenuWrap.contains(e.target)) {
        closeDropdown();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeDropdown();
    });

    if (!isCloudEnvironment()) {
      this.loginBtn.classList.add('offline-mode');
      this.loginBtnLabel.textContent = t('auth.localOnly');
      this.loginBtn.title = t('auth.localOnlyTitle');
      this.loginBtn.addEventListener('click', () => {
        this.shop.showToast(t('toast.offlineCloudHint'), true);
      });
      return;
    }

    this.loginBtn.addEventListener('click', async () => {
      this.loginBtn.disabled = true;
      this.loginBtnLabel.textContent = t('auth.signingIn');
      try {
        await signInWithGoogle();
      } catch (err) {
        if (err.message === 'POPUP_BLOCKED') {
          this.shop.showToast(t('toast.popupBlocked'), true);
        } else if (err.message === 'UNAUTHORIZED_DOMAIN') {
          this.shop.showToast(t('toast.unauthorizedDomain'), true);
        } else if (err.message === 'NETWORK_ERROR') {
          this.shop.showToast(t('toast.networkError'), true);
        } else if (err.message !== 'POPUP_CLOSED') {
          this.shop.showToast(t('toast.signInFailed'), true);
        }
      } finally {
        this.loginBtn.disabled = false;
        this.loginBtnLabel.textContent = t('auth.signIn');
      }
    });

    this.syncBadgeBtn.addEventListener('click', async () => {
      if (!this.currentUser) return;
      saveState(this.state, this.currentUser.uid);
      const ok = await this.cloudSync.flush({ force: true });
      if (ok) {
        this.shop.showToast(t('toast.cloudSaved'));
      } else {
        this.shop.showToast(t('toast.syncScheduled'));
      }
      closeDropdown();
    });

    this.logoutBtn.addEventListener('click', async () => {
      this.logoutBtn.disabled = true;
      try {
        if (this.currentUser) {
          saveState(this.state, this.currentUser.uid);
          await this.cloudSync.flush();
        }
        closeDropdown();
        await signOutGoogle();
        this.shop.showToast(t('toast.signedOut'));
      } catch {
        this.shop.showToast(t('toast.signOutFailed'), true);
      } finally {
        this.logoutBtn.disabled = false;
      }
    });

    const flushOnLeave = () => {
      const activeUid = this.currentUser ? this.currentUser.uid : null;
      if (this._localDirty) {
        saveState(this.state, activeUid);
        this._localDirty = false;
      }
      if (this.currentUser) {
        this.cloudSync.flush();
      }
    };

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushOnLeave();
    });
    window.addEventListener('pagehide', flushOnLeave);

    subscribeAuth((user) => {
      this._handleAuthChange(user);
    });
  }

  _renderSyncBadge(status) {
    this._lastSyncStatus = status || 'synced';
    if (!this.accountSyncDot || !this.accountSyncText) return;
    this.accountSyncDot.className = 'sync-dot';
    this.accountSyncText.className = 'dropdown-sync-text';

    if (status === 'syncing') {
      this.accountSyncDot.classList.add('syncing');
      this.accountSyncText.classList.add('syncing');
      this.accountSyncText.textContent = t('auth.saving');
    } else if (status === 'pending') {
      this.accountSyncDot.classList.add('pending');
      this.accountSyncText.classList.add('pending');
      this.accountSyncText.textContent = t('auth.pending');
    } else if (status === 'error') {
      this.accountSyncDot.classList.add('error');
      this.accountSyncText.classList.add('error');
      this.accountSyncText.textContent = t('auth.syncError');
    } else {
      this.accountSyncDot.classList.add('synced');
      this.accountSyncText.textContent = t('auth.synced');
    }
  }

  async _handleAuthChange(user) {
    const seq = ++this._authSeq;
    const prevUid = this.currentUser ? this.currentUser.uid : null;
    this.currentUser = user;

    if (!user) {
      this.cloudSync.attachUser(null);
      if (this._closeAccountDropdown) this._closeAccountDropdown();
      this.accountMenuWrap.classList.add('hidden');
      this.loginBtn.classList.remove('hidden');
      this.syncModal.classList.add('hidden');
      if (prevUid) {
        this._applyState(loadState(null));
      }
      return;
    }

    this.loginBtn.classList.add('hidden');
    this.accountMenuWrap.classList.remove('hidden');
    this.accountName.textContent = user.displayName;
    if (user.photoURL) {
      this.accountAvatar.src = user.photoURL;
      this.accountAvatar.classList.remove('hidden');
      this.accountAvatarFallback.classList.add('hidden');
    } else {
      this.accountAvatar.classList.add('hidden');
      this.accountAvatarFallback.classList.remove('hidden');
    }

    this.cloudSync.attachUser(user.uid);
    this._renderSyncBadge('syncing');

    const localSnapshot = this.state;
    const cachedAccountState = loadState(user.uid);
    try {
      const cloudResult = await loadCloudState(user.uid);
      if (seq !== this._authSeq) return;

      if (!cloudResult.exists) {
        const bestInitial = hasMeaningfulProgress(localSnapshot)
          ? localSnapshot
          : cachedAccountState;
        if (bestInitial !== this.state) {
          this._applyState(bestInitial);
        }
        saveState(this.state, user.uid);
        clearSavedState(null);
        await this.cloudSync.flush({ force: true });
        this.shop.showToast(t('toast.signedInCreated', { name: user.displayName }));
        return;
      }

      if (!hasMeaningfulProgress(localSnapshot) || areSavesEquivalent(localSnapshot, cloudResult.state)) {
        this._applyState(cloudResult.state);
        saveState(this.state, user.uid);
        clearSavedState(null);
        this._renderSyncBadge('synced');
        this.shop.showToast(t('toast.welcomeBack', { name: user.displayName }));
        return;
      }

      const choice = await this._promptSaveConflict(
        cloudResult.state,
        cloudResult.updatedAtMs,
        localSnapshot
      );
      if (seq !== this._authSeq) return;

      if (choice === 'cloud') {
        this._applyState(cloudResult.state);
        saveState(this.state, user.uid);
        clearSavedState(null);
        this._renderSyncBadge('synced');
        this.shop.showToast(t('toast.loadedCloud'));
      } else {
        saveState(this.state, user.uid);
        clearSavedState(null);
        await this.cloudSync.flush({ force: true });
        this.shop.showToast(t('toast.keptLocal'));
      }
    } catch {
      if (seq !== this._authSeq) return;
      if (!hasMeaningfulProgress(localSnapshot) && hasMeaningfulProgress(cachedAccountState)) {
        this._applyState(cachedAccountState);
      }
      this._renderSyncBadge('error');
      this.shop.showToast(t('toast.cloudOffline'), true);
    }
  }

  _formatSaveSummary(st) {
    const eqTotal = Object.values(st.equipment || {}).reduce((sum, v) => sum + v, 0);
    return t('conflict.summary', {
      money: Math.floor(st.money).toLocaleString(),
      fish: st.fish.length,
      maxFish: MAX_FISH,
      eq: eqTotal,
      earned: Math.floor(st.totalEarned).toLocaleString(),
    });
  }

  _formatTimestamp(ms) {
    if (!ms) return t('conflict.savedUnknown');
    try {
      return t('conflict.savedTime', { time: new Date(ms).toLocaleString() });
    } catch {
      return t('conflict.savedUnknown');
    }
  }

  _promptSaveConflict(cloudState, cloudUpdatedMs, localState) {
    return new Promise((resolve) => {
      this.cloudSaveSummary.textContent = this._formatSaveSummary(cloudState);
      this.cloudSaveTime.textContent = this._formatTimestamp(cloudUpdatedMs);
      this.localSaveSummary.textContent = this._formatSaveSummary(localState);
      this.localSaveTime.textContent = this._formatTimestamp(localState.updatedAtMs);

      const finish = (choice) => {
        this.syncModal.classList.add('hidden');
        this.chooseCloudBtn.removeEventListener('click', onCloud);
        this.chooseLocalBtn.removeEventListener('click', onLocal);
        resolve(choice);
      };
      const onCloud = () => finish('cloud');
      const onLocal = () => finish('local');

      this.chooseCloudBtn.addEventListener('click', onCloud);
      this.chooseLocalBtn.addEventListener('click', onLocal);
      this.syncModal.classList.remove('hidden');
    });
  }

  _applyLightMode(modeKey) {
    const cfg = LIGHT_MODES[modeKey] || LIGHT_MODES.daylight;
    this.scene.background.setHex(cfg.bg);
    this.scene.fog.color.setHex(cfg.bg);
    this.ambientLight.color.setHex(cfg.ambient);
    this.ambientLight.intensity = cfg.ambientInt;
    this.keyLight.color.setHex(cfg.keyColor);
    this.keyLight.intensity = cfg.keyInt;
    document.getElementById('btn-light-mode').textContent = t(cfg.labelKey);
  }

  _getTankClickWorldPoint() {
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    if (!this.raycaster.ray.intersectsBox(this.tankBox)) {
      return null;
    }
    const camDir = new THREE.Vector3();
    this.camera.getWorldDirection(camDir);
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(
      camDir.negate(),
      new THREE.Vector3(0, 0, 0)
    );
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(plane, hit)) {
      return null;
    }
    hit.x = THREE.MathUtils.clamp(hit.x, -TANK_BOUNDS.halfW + 0.55, TANK_BOUNDS.halfW - 0.55);
    hit.y = THREE.MathUtils.clamp(hit.y, TANK_BOUNDS.sandY + 1.1, TANK_BOUNDS.waterTopY - 0.25);
    hit.z = THREE.MathUtils.clamp(hit.z, -TANK_BOUNDS.halfD + 0.55, TANK_BOUNDS.halfD - 0.55);
    return hit;
  }

  _handleHover() {
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hitboxes = this.items.coins.filter((c) => !c.collected).map((c) => c.hitbox);
    const hits = this.raycaster.intersectObjects(hitboxes, false);

    this.items.coins.forEach((c) => { c.hovered = false; });

    if (hits.length > 0) {
      const coin = hits[0].object.userData.coinRef;
      if (coin && !coin.collected) {
        coin.hovered = true;
        this.container.classList.add('hover-coin');
        if (this.state.upgrades.coinMagnet >= 2) {
          this.collectCoin(coin);
        }
      }
    } else {
      this.container.classList.remove('hover-coin');
    }

    if (this.state.upgrades.coinMagnet >= 3) {
      this.magnetTargetWorld = this._getTankClickWorldPoint();
    } else {
      this.magnetTargetWorld = null;
    }
  }

  _handlePrimaryClick() {
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);

    // 1. Prioritize collecting coins/gems under cursor
    const hitboxes = this.items.coins.filter((c) => !c.collected).map((c) => c.hitbox);
    const coinHits = this.raycaster.intersectObjects(hitboxes, false);
    if (coinHits.length > 0) {
      const coin = coinHits[0].object.userData.coinRef;
      if (coin && !coin.collected) {
        this.collectCoin(coin);
        return;
      }
    }

    // 2. Otherwise drop food pellets at the clicked 3D tank location
    const dropPos = this._getTankClickWorldPoint();
    if (dropPos) {
      this.dropFoodAt(dropPos, getPelletsPerClick(this.state));
    }
  }

  dropFoodAt(pos, count = 1) {
    // Limit active food clutter to 40 pellets
    if (this.items.pellets.length >= 40) return;

    const foodTier = this.state.upgrades.foodQuality;
    for (let i = 0; i < count; i++) {
      const offset = count === 1
        ? new THREE.Vector3()
        : new THREE.Vector3(
            (Math.random() - 0.5) * 0.85,
            (Math.random() - 0.5) * 0.25,
            (Math.random() - 0.5) * 0.85
          );
      const pPos = pos.clone().add(offset);
      this.items.spawnFoodPellet(pPos, foodTier);
    }
    this.tank.spawnBubble(pos.x, pos.y + 0.1, pos.z, 0.55, 1.3);
    sound.playDropFood();
  }

  collectCoin(coin) {
    if (!coin || coin.collected) return;
    const worldPos = coin.mesh.position.clone();
    this.items.removeCoin(coin);
    this.items.spawnBurst(worldPos, coin.isGem ? 0x5ef8ff : 0xffd147, 10);

    this.state.money += coin.value;
    this.state.totalEarned += coin.value;
    this._localDirty = true;
    this.cloudSync.markDirty({ immediate: false });
    sound.playCollectCoin(coin.isGem);

    this._spawnFloatingText(worldPos, `+$${coin.value}`, coin.isGem ? 'bonus' : 'money');
    this.shop.updateHud(this.state);
  }

  _spawnFloatingText(worldPos, text, kind = 'money') {
    if (!this.prefs.showFloatingText) return;
    const projected = worldPos.clone().project(this.camera);
    if (projected.z > 1) return;
    const x = (projected.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-projected.y * 0.5 + 0.5) * window.innerHeight;

    const el = document.createElement('div');
    el.className = `floating-text ${kind}`;
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    this.floatingLayer.appendChild(el);
    setTimeout(() => el.remove(), 1050);
  }

  buyFish(speciesId) {
    const sp = FISH_SPECIES[speciesId];
    if (!sp) return;
    const spName = t(`fish.${sp.id}.name`);
    if (this.state.fish.length >= MAX_FISH) {
      sound.playError();
      this.shop.showToast(t('toast.tankCap', { max: MAX_FISH }), true);
      return;
    }
    if (this.state.money < sp.cost) {
      sound.playError();
      this.shop.showToast(t('toast.needMoneyFish', { cost: sp.cost, name: spName }), true);
      return;
    }

    this.state.money -= sp.cost;
    const fishData = {
      id: `f${this.state.nextFishSeq++}`,
      species: speciesId,
      level: 1,
      xp: 0,
    };
    this.state.fish.push(fishData);
    const entity = new FishEntity(this.scene, fishData);
    this.fishEntities.push(entity);

    this.items.spawnBurst(entity.position.clone(), sp.bodyColor, 12);
    sound.playPurchase();
    this.shop.render(this.state);
    this.shop.showToast(t('toast.addedFish', { name: spName }));
    this._persistState({ immediateCloud: true });
  }

  buyEquipment(eqId) {
    const eq = EQUIPMENT_CATALOG.find((item) => item.id === eqId);
    if (!eq) return;
    const eqName = t(`eq.${eq.id}.name`);
    const currentTier = this.state.equipment[eqId] || 0;
    if (currentTier >= eq.maxTier) return;
    const cost = eq.costs[currentTier];

    if (this.state.money < cost) {
      sound.playError();
      this.shop.showToast(t('toast.needMoneyEq', { cost, name: eqName }), true);
      return;
    }

    this.state.money -= cost;
    this.state.equipment[eqId] = currentTier + 1;
    this.tank.syncEquipment(this.state.equipment);
    sound.playPurchase();
    this.shop.render(this.state);
    this.shop.showToast(t('toast.upgradedEq', { name: eqName, tier: currentTier + 1 }));
    this._persistState({ immediateCloud: true });
  }

  buyFoodUpgrade(upId) {
    const up = FOOD_UPGRADES.find((item) => item.id === upId);
    if (!up) return;
    const upName = t(`up.${up.id}.name`);
    const currentTier = this.state.upgrades[upId] || 1;
    if (currentTier >= up.maxTier) return;
    const cost = up.costs[currentTier];

    if (this.state.money < cost) {
      sound.playError();
      this.shop.showToast(t('toast.needMoneyUp', { cost, name: upName }), true);
      return;
    }

    this.state.money -= cost;
    this.state.upgrades[upId] = currentTier + 1;
    sound.playPurchase();
    this.shop.render(this.state);
    this.shop.showToast(t('toast.unlockedUp', { label: t(`up.${up.id}.t${currentTier}`) }));
    this._persistState({ immediateCloud: true });
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    const digestionSpeed = getDigestionSpeed(this.state);
    const reefMult = getReefMultiplier(this.state);
    const foodMult = getFoodMultiplier(this.state);
    const coinLifetimeMult = 1 + this.state.equipment.heater * 0.6;

    // Update fish AI, eating, and pooing money
    let hungryCount = 0;
    for (const fish of this.fishEntities) {
      if (fish.isHungry()) hungryCount++;

      fish.update(dt, elapsed, {
        pellets: this.items.pellets,
        digestionSpeed,
        heaterTier: this.state.equipment.heater,
        onEatPellet: (f, pellet, onLvlUp) => {
          this.items.removePellet(pellet);
          sound.playEat();
          f.eatPellet(pellet, digestionSpeed, onLvlUp);
        },
        onPooMoney: (f, pelletBonus) => {
          const tailPos = f.getTailWorldPosition();
          const levelBonus = 1 + (f.level - 1) * 0.25;
          const totalVal = f.species.baseCoin * levelBonus * reefMult * Math.max(pelletBonus, foodMult * 0.85);
          this.items.spawnMoneyDrop(tailPos, totalVal, f.species.coinStyle, coinLifetimeMult);
          this.tank.spawnBubble(tailPos.x, tailPos.y, tailPos.z, 0.5, 1.2);
          sound.playPooMoney();
        },
        onLevelUp: (f) => {
          const saved = this.state.fish.find((sf) => sf.id === f.id);
          if (saved) {
            saved.level = f.level;
            saved.xp = f.xp;
          }
          this._localDirty = true;
          this.cloudSync.markDirty({ immediate: false });
          this._spawnFloatingText(f.position, `Lv.${f.level}!`, 'info');
          this.items.spawnBurst(f.position, 0x38e2ff, 10);
        },
      });
    }

    // Update tank environment & equipment
    this.tank.update(dt, elapsed, {
      equipment: this.state.equipment,
      coins: this.items.coins,
      hungryCount,
      onSpawnChestBonus: (pos, tier) => {
        const count = tier >= 2 ? 3 : 2;
        for (let i = 0; i < count; i++) {
          const val = (25 + tier * 20) * reefMult;
          this.items.spawnMoneyDrop(
            pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.7, 0.2, (Math.random() - 0.5) * 0.5)),
            val,
            tier >= 2 && i === 0 ? 'gem' : 'gold',
            coinLifetimeMult
          );
        }
        this.items.spawnBurst(pos, 0xffd147, 14);
      },
      onAutoFeed: (pos, count) => {
        this.dropFoodAt(pos, count);
      },
      onCollectCoin: (coin) => {
        this.collectCoin(coin);
      },
    });

    // Update pellets, money drops, and particles
    this.items.update(dt, elapsed, this.magnetTargetWorld, this.state.upgrades.coinMagnet);

    // Periodic local save (only writes when state changed)
    this._saveTimer += dt;
    if (this._saveTimer >= 4.0) {
      this._saveTimer = 0;
      if (this._localDirty) {
        const activeUid = this.currentUser ? this.currentUser.uid : null;
        saveState(this.state, activeUid);
        this._localDirty = false;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

function startGame() {
  if (!window.__fishTankGame) {
    window.__fishTankGame = new FishTankGame();
  }
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', startGame);
} else {
  startGame();
}
