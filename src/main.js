import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  TANK_BOUNDS,
  FISH_SPECIES,
  ACHIEVEMENTS,
  EQUIPMENT_CATALOG,
  FOOD_UPGRADES,
  MAX_FISH,
  createInitialState,
  loadState,
  saveState,
  clearSavedState,
  hasMeaningfulProgress,
  areSavesEquivalent,
  getFishSellPrice,
  getFishSellPercent,
  getFishBuyCost,
  getFoodMultiplier,
  getReefMultiplier,
  getDigestionSpeed,
  getPelletsPerClick,
  getFoodCostPerPellet,
  sanitizeFishName,
} from './state.js';
import { sound } from './audio.js';
import { AquariumTank } from './tank.js';
import { CozyRoomBackdrop } from './room.js';
import { FishEntity } from './fish.js';
import { ItemManager } from './items.js';
import { ShopUI } from './shop.js';
import { FishpediaUI } from './fishpedia.js';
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
    bg: 0x0e6394,
    ambient: 0xd6f6ff,
    ambientInt: 1.55,
    keyColor: 0xfffdf2,
    keyInt: 1.95,
    hemiSky: 0xbef6ff,
    hemiGround: 0x3b8ea8,
  },
  sunset: {
    labelKey: 'light.sunset',
    bg: 0x261a33,
    ambient: 0xffc49e,
    ambientInt: 1.25,
    keyColor: 0xffcf9b,
    keyInt: 1.65,
    hemiSky: 0xffcaa6,
    hemiGround: 0x3d2444,
  },
  abyss: {
    labelKey: 'light.abyss',
    bg: 0x05152b,
    ambient: 0x6194ff,
    ambientInt: 1.05,
    keyColor: 0x73f3ff,
    keyInt: 1.5,
    hemiSky: 0x5ea6ff,
    hemiGround: 0x0a2142,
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
    this.inspectMode = false;
    this.selectedFishId = null;
    this._inspectorTimer = 0;
    this._fpsFrameCount = 0;
    this._fpsSampleStart = performance.now();
    this._currentFps = 0;
    this._currentFrameMs = 0;
    this.state = loadState(null);
    sound.setVolume(this.prefs.volume);
    sound.setBgmEnabled(this.prefs.bgmEnabled);
    sound.setBgmVolume(this.prefs.bgmVolume);
    sound.setMuted(Boolean(this.state.muted));

    this.container = document.getElementById('canvas-container');
    this.floatingLayer = document.getElementById('floating-layer');
    this.fishLabelsLayer = document.getElementById('fish-labels-layer');
    this._fishLabelEls = new Map();
    this._tmpLabelPos = new THREE.Vector3();
    this._labelFrameCounter = 0;

    this._initScene();
    this._initLighting();

    this.room = new CozyRoomBackdrop(this.scene);
    this.tank = new AquariumTank(this.scene);
    this.tank.syncEquipment(this.state.equipment);
    this._applyGraphicsQuality(this.prefs.graphicsQuality);

    this.items = new ItemManager(this.scene);
    this.fishEntities = [];
    this._spawnSavedFish();
    this._syncFishLabelElements();

    this.shop = new ShopUI({
      onBuyFish: (id) => this.buyFish(id),
      onBuyEquipment: (id) => this.buyEquipment(id),
      onBuyFoodUpgrade: (id) => this.buyFoodUpgrade(id),
    });
    this.fishpedia = new FishpediaUI();
    this.fishpedia.render(this.state);

    this.cloudSync = new CloudSyncManager({
      onStatusChange: (status) => this._renderSyncBadge(status),
    });
    this.cloudSync.setStateGetter(() => {
      this._syncFishAgesToState();
      return this.state;
    });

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
    this._initInspectorUI();
    this._applyLanguage();
    this._applyHintVisibility();
    this._checkAchievements();

    this.clock = new THREE.Clock();
    this._saveTimer = 0;
    this._animate();
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0e6394);
    this.scene.fog = new THREE.FogExp2(0x0e6394, 0.008);

    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.1, 100);
    this.camera.position.set(0, 1.4, 15.2);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.prefs.graphicsQuality === 'low' ? 1.04 : 0.96;
    this.container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this._roomEnvTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.scene.environment = this.prefs.graphicsQuality === 'low' ? null : this._roomEnvTex;
    this.scene.environmentIntensity = 0.22;

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.target.set(0, -0.35, 0);
    this.controls.minDistance = 8.5;
    this.controls.maxDistance = 20;
    this.controls.minPolarAngle = 0.25;
    this.controls.maxPolarAngle = Math.PI * 0.54;
    this.controls.minAzimuthAngle = -Math.PI * 0.36;
    this.controls.maxAzimuthAngle = Math.PI * 0.36;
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
    this.ambientLight = new THREE.AmbientLight(0xd6f6ff, 1.55);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(0xbef6ff, 0x3b8ea8, 0.9);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfffdf2, 1.95);
    this.keyLight.position.set(4, 12, 7);
    this.keyLight.castShadow = true;
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.PointLight(0x66e8ff, 1.05, 28);
    this.fillLight.position.set(-6, 3, 6);
    this.scene.add(this.fillLight);
  }

  _spawnSavedFish() {
    for (const f of this.fishEntities) f.dispose();
    this.fishEntities = [];
    for (const fData of this.state.fish) {
      const entity = new FishEntity(this.scene, fData);
      entity.pushOutOfObstacles(this.tank?.swimObstacles);
      this.fishEntities.push(entity);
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
      sound.unlockAudio();
      if (e.button !== 0) return;
      const rect = dom.getBoundingClientRect();
      this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this._handlePrimaryClick();
    });

    window.addEventListener('pointerdown', () => sound.unlockAudio(), { once: true });
    document.addEventListener('visibilitychange', () => {
      sound.setTabHidden(document.visibilityState === 'hidden');
    });

    // Toggle Fish Info Inspect Mode (prevents accidental fish clicks while feeding)
    this.btnInspectMode = document.getElementById('btn-inspect-mode');
    this.btnInspectMode?.addEventListener('click', () => {
      this.setInspectMode(!this.inspectMode);
    });

    // Light cycle
    const lightBtn = document.getElementById('btn-light-mode');
    const modeOrder = ['daylight', 'sunset', 'abyss'];
    lightBtn?.addEventListener('click', () => {
      const nextIdx = (modeOrder.indexOf(this.state.lightMode) + 1) % modeOrder.length;
      const nextMode = modeOrder[nextIdx];
      this.state.lightMode = nextMode;
      this._applyLightMode(nextMode);
      this._persistState({ immediateCloud: false });
    });

    // Hint dismiss
    document.getElementById('btn-dismiss-hint')?.addEventListener('click', () => {
      this.prefs.showHints = false;
      savePrefs(this.prefs);
      this._applyHintVisibility();
      this._renderSettingsUI();
    });
  }

  _applyState(newState) {
    this.state = newState;
    this.items.pellets.forEach((p) => this.scene.remove(p.mesh));
    this.items.pellets = [];
    this.items.coins.forEach((c) => this.scene.remove(c.mesh));
    this.items.coins = [];
    this.selectFish(null);

    sound.setMuted(Boolean(this.state.muted));
    this._renderSettingsUI();

    this.tank.syncEquipment(this.state.equipment);
    this.tank.setGraphicsQuality(this.prefs.graphicsQuality);
    this._spawnSavedFish();
    this._syncFishLabelElements();
    this._applyLightMode(this.state.lightMode || 'daylight');
    this.shop.render(this.state);
    this.fishpedia?.render(this.state);
  }

  _applyGraphicsQuality(quality) {
    this.prefs.graphicsQuality = quality === 'low' ? 'low' : 'high';
    const isLow = this.prefs.graphicsQuality === 'low';
    if (this.renderer) {
      this.renderer.setPixelRatio(isLow ? 1 : Math.min(window.devicePixelRatio, 2));
      this.renderer.shadowMap.enabled = !isLow;
      this.renderer.toneMappingExposure = isLow ? 1.04 : 0.96;
    }
    if (this.keyLight) {
      this.keyLight.castShadow = !isLow;
    }
    if (this.tank) {
      this.tank.setGraphicsQuality(this.prefs.graphicsQuality);
    }
    if (this.room) {
      this.room.setGraphicsQuality(this.prefs.graphicsQuality);
    }
    if (this.scene && this._roomEnvTex) {
      this.scene.environment = isLow ? null : this._roomEnvTex;
      this.scene.environmentIntensity = 0.22;
    }
    if (this.ambientLight && this.state) {
      this._applyLightMode(this.state.lightMode || 'daylight');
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
    const fishpediaBtn = document.getElementById('btn-fishpedia');
    if (fishpediaBtn) fishpediaBtn.setAttribute('aria-label', t('btn.fishpediaTitle'));
    const closeFishpediaBtn = document.getElementById('btn-close-fishpedia');
    if (closeFishpediaBtn) closeFishpediaBtn.setAttribute('aria-label', t('dex.closeLabel'));
    const closeInspectorBtn = document.getElementById('btn-close-inspector');
    if (closeInspectorBtn) closeInspectorBtn.setAttribute('aria-label', t('inspector.closeLabel'));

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
    this._updateInspectorUI();
    this.shop.render(this.state);
    this.fishpedia?.render(this.state);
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
    this.btnSettingBgm = document.getElementById('btn-setting-bgm');
    this.inputBgmVolume = document.getElementById('input-bgm-volume');
    this.bgmVolumeLabel = document.getElementById('bgm-volume-label');
    this.btnQualityHigh = document.getElementById('btn-quality-high');
    this.btnQualityLow = document.getElementById('btn-quality-low');
    this.btnSettingFloating = document.getElementById('btn-setting-floating');
    this.btnSettingHints = document.getElementById('btn-setting-hints');
    this.btnSettingFishNames = document.getElementById('btn-setting-fish-names');
    this.btnReset = document.getElementById('btn-reset');
    this.resetConfirmBox = document.getElementById('reset-confirm-box');
    this.resetConfirmText = document.getElementById('reset-confirm-text');
    this.btnResetCancel = document.getElementById('btn-reset-cancel');
    this.btnResetConfirm = document.getElementById('btn-reset-confirm');
    this.settingsFpsPill = document.getElementById('settings-fps-pill');
    this.settingsFpsValue = document.getElementById('settings-fps-value');
    this.settingsFpsMs = document.getElementById('settings-fps-ms');
    this.settingsFpsStatus = document.getElementById('settings-fps-status');

    const closeSettings = () => {
      this.settingsModal.classList.add('hidden');
      this.resetConfirmBox?.classList.add('hidden');
    };
    this._closeSettingsModal = closeSettings;

    this.btnSettings.addEventListener('click', () => {
      if (this._closeAccountDropdown) this._closeAccountDropdown();
      this._renderSettingsUI();
      this._renderFpsDisplay();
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

    this.btnSettingBgm.addEventListener('click', () => {
      sound.unlockAudio();
      this.prefs.bgmEnabled = !this.prefs.bgmEnabled;
      sound.setBgmEnabled(this.prefs.bgmEnabled);
      savePrefs(this.prefs);
      this._renderSettingsUI();
    });

    this.inputBgmVolume.addEventListener('input', () => {
      sound.unlockAudio();
      const pct = Number(this.inputBgmVolume.value);
      this.prefs.bgmVolume = Math.max(0, Math.min(1, pct / 100));
      sound.setBgmVolume(this.prefs.bgmVolume);
      this.bgmVolumeLabel.textContent = `${Math.round(this.prefs.bgmVolume * 100)}%`;
    });

    this.inputBgmVolume.addEventListener('change', () => {
      savePrefs(this.prefs);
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

    this.btnSettingFishNames?.addEventListener('click', () => {
      this.prefs.showFishNames = !this.prefs.showFishNames;
      savePrefs(this.prefs);
      this._syncFishLabelElements();
      this._renderSettingsUI();
    });

    this.btnReset?.addEventListener('click', () => {
      if (!this.resetConfirmBox || !this.resetConfirmText) return;
      this.resetConfirmText.textContent = this.currentUser
        ? t('settings.resetWarnCloud')
        : t('settings.resetWarnLocal');
      this.resetConfirmBox.classList.remove('hidden');
      this.resetConfirmBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

    this.btnResetCancel?.addEventListener('click', () => {
      this.resetConfirmBox?.classList.add('hidden');
    });

    this.btnResetConfirm?.addEventListener('click', () => {
      const activeUid = this.currentUser ? this.currentUser.uid : null;
      clearSavedState(activeUid);
      this._applyState(createInitialState());
      this._persistState({ immediateCloud: true });
      this.resetConfirmBox?.classList.add('hidden');
      closeSettings();
      this.shop.showToast(t('toast.resetDone'));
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

    if (this.btnSettingBgm) {
      const bgmOn = Boolean(this.prefs.bgmEnabled);
      this.btnSettingBgm.classList.toggle('on', bgmOn);
      this.btnSettingBgm.setAttribute('aria-pressed', String(bgmOn));
      this.btnSettingBgm.textContent = bgmOn ? onLabel : offLabel;

      const bgmPct = Math.round(this.prefs.bgmVolume * 100);
      this.inputBgmVolume.value = String(bgmPct);
      this.inputBgmVolume.disabled = !soundOn || !bgmOn;
      this.bgmVolumeLabel.textContent = `${bgmPct}%`;
    }

    this.btnQualityHigh.classList.toggle('active', this.prefs.graphicsQuality === 'high');
    this.btnQualityLow.classList.toggle('active', this.prefs.graphicsQuality === 'low');

    this.btnSettingFloating.classList.toggle('on', this.prefs.showFloatingText);
    this.btnSettingFloating.setAttribute('aria-pressed', String(this.prefs.showFloatingText));
    this.btnSettingFloating.textContent = this.prefs.showFloatingText ? onLabel : offLabel;

    this.btnSettingHints.classList.toggle('on', this.prefs.showHints);
    this.btnSettingHints.setAttribute('aria-pressed', String(this.prefs.showHints));
    this.btnSettingHints.textContent = this.prefs.showHints ? onLabel : offLabel;

    if (this.btnSettingFishNames) {
      this.btnSettingFishNames.classList.toggle('on', this.prefs.showFishNames);
      this.btnSettingFishNames.setAttribute('aria-pressed', String(this.prefs.showFishNames));
      this.btnSettingFishNames.textContent = this.prefs.showFishNames ? onLabel : offLabel;
    }

    this._renderFpsDisplay();
  }

  _renderFpsDisplay() {
    if (!this.settingsFpsPill || !this.settingsFpsValue || !this.settingsFpsMs || !this.settingsFpsStatus) return;

    if (!Number.isFinite(this._currentFps) || this._currentFps <= 0 || !Number.isFinite(this._currentFrameMs)) {
      this.settingsFpsPill.className = 'fps-pill';
      this.settingsFpsValue.textContent = '-- FPS';
      this.settingsFpsMs.textContent = '-- ms';
      this.settingsFpsStatus.textContent = t('settings.fpsMeasuring');
      return;
    }

    const roundedFps = Math.round(this._currentFps);
    this.settingsFpsValue.textContent = `${roundedFps} FPS`;
    this.settingsFpsMs.textContent = `${this._currentFrameMs.toFixed(1)} ms`;

    if (roundedFps >= 50) {
      this.settingsFpsPill.className = 'fps-pill fps-stable';
      this.settingsFpsStatus.textContent = t('settings.fpsStable');
    } else if (roundedFps >= 30) {
      this.settingsFpsPill.className = 'fps-pill fps-moderate';
      this.settingsFpsStatus.textContent = t('settings.fpsModerate');
    } else {
      this.settingsFpsPill.className = 'fps-pill fps-laggy';
      this.settingsFpsStatus.textContent = t('settings.fpsLaggy');
    }
  }

  _persistState({ immediateCloud = false } = {}) {
    this._syncFishAgesToState();
    const activeUid = this.currentUser ? this.currentUser.uid : null;
    saveState(this.state, activeUid);
    this._localDirty = false;
    this.cloudSync.markDirty({ immediate: immediateCloud });
  }

  _syncFishAgesToState() {
    for (const entity of this.fishEntities) {
      const saved = this.state.fish.find((sf) => sf.id === entity.id);
      if (saved) {
        saved.ageSec = Math.floor(entity.ageSec);
        saved.level = entity.level;
        saved.xp = entity.xp;
        if (entity.name) {
          saved.name = entity.name;
        } else {
          delete saved.name;
        }
      }
    }
  }

  _initInspectorUI() {
    this.inspectorCard = document.getElementById('fish-inspector');
    this.inspectorCounter = document.getElementById('inspector-counter');
    this.btnPrevFish = document.getElementById('btn-prev-fish');
    this.btnNextFish = document.getElementById('btn-next-fish');
    this.inspectorEmoji = document.getElementById('inspector-emoji');
    this.inspectorName = document.getElementById('inspector-name');
    this.inspectorSpeciesSub = document.getElementById('inspector-species-sub');
    this.btnRenameFish = document.getElementById('btn-rename-fish');
    this.inspectorRenameRow = document.getElementById('inspector-rename-row');
    this.inspectorRenameInput = document.getElementById('inspector-rename-input');
    this.btnSaveFishName = document.getElementById('btn-save-fish-name');
    this.btnCancelFishName = document.getElementById('btn-cancel-fish-name');
    this.inspectorLevel = document.getElementById('inspector-level');
    this.inspectorStatus = document.getElementById('inspector-status');
    this.inspectorFullnessBar = document.getElementById('inspector-fullness-bar');
    this.inspectorFullnessText = document.getElementById('inspector-fullness-text');
    this.inspectorXpBar = document.getElementById('inspector-xp-bar');
    this.inspectorXpText = document.getElementById('inspector-xp-text');
    this.inspectorAge = document.getElementById('inspector-age');
    this.inspectorDrop = document.getElementById('inspector-drop');
    this.inspectorSellPurpose = document.getElementById('inspector-sell-purpose');
    this.btnSellFish = document.getElementById('btn-sell-fish');

    document.getElementById('btn-close-inspector').addEventListener('click', () => {
      this.setInspectMode(false);
    });

    const cycleFish = (dir) => {
      if (this.fishEntities.length === 0) return;
      const curIdx = this.fishEntities.findIndex((f) => f.id === this.selectedFishId);
      const baseIdx = curIdx === -1 ? 0 : curIdx;
      const nextIdx = (baseIdx + dir + this.fishEntities.length) % this.fishEntities.length;
      this.selectFish(this.fishEntities[nextIdx]);
    };

    this.btnPrevFish?.addEventListener('click', () => cycleFish(-1));
    this.btnNextFish?.addEventListener('click', () => cycleFish(1));

    const closeRenameRow = () => {
      this.inspectorRenameRow?.classList.add('hidden');
    };

    const commitRename = () => {
      if (!this.selectedFishId) return;
      const entity = this.fishEntities.find((f) => f.id === this.selectedFishId);
      if (!entity) return;
      const cleanName = sanitizeFishName(this.inspectorRenameInput?.value || '');
      entity.name = cleanName;
      const saved = this.state.fish.find((sf) => sf.id === entity.id);
      if (saved) {
        if (cleanName) saved.name = cleanName;
        else delete saved.name;
      }
      closeRenameRow();
      this._updateInspectorUI();
      this._syncFishLabelElements();
      this._persistState({ immediateCloud: true });
      this.shop.showToast(
        cleanName ? t('inspector.renameSaved', { name: cleanName }) : t('inspector.renameCleared')
      );
    };

    this.btnRenameFish?.addEventListener('click', () => {
      const entity = this.fishEntities.find((f) => f.id === this.selectedFishId);
      if (!entity || !this.inspectorRenameRow || !this.inspectorRenameInput) return;
      const isOpen = !this.inspectorRenameRow.classList.contains('hidden');
      if (isOpen) {
        closeRenameRow();
        return;
      }
      this.inspectorRenameInput.placeholder = t('inspector.renamePlaceholder');
      this.inspectorRenameInput.value = entity.name || '';
      this.inspectorRenameRow.classList.remove('hidden');
      this.inspectorRenameInput.focus();
      this.inspectorRenameInput.select();
    });

    this.btnSaveFishName?.addEventListener('click', commitRename);
    this.btnCancelFishName?.addEventListener('click', closeRenameRow);
    this.inspectorRenameInput?.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        commitRename();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closeRenameRow();
      }
    });

    this.btnSellFish.addEventListener('click', () => {
      if (this.selectedFishId) {
        this.sellFish(this.selectedFishId);
      }
    });
  }

  setInspectMode(enabled) {
    this.inspectMode = Boolean(enabled);
    if (this.btnInspectMode) {
      this.btnInspectMode.classList.toggle('active', this.inspectMode);
      this.btnInspectMode.setAttribute('aria-pressed', String(this.inspectMode));
    }
    this.container.classList.toggle('inspect-mode', this.inspectMode);
    if (!this.inspectMode) {
      this.selectFish(null);
    } else if (!this.selectedFishId && this.fishEntities.length > 0) {
      this.selectFish(this.fishEntities[0]);
    }
  }

  selectFish(fishEntity) {
    this.selectedFishId = fishEntity ? fishEntity.id : null;
    this.inspectorRenameRow?.classList.add('hidden');
    for (const f of this.fishEntities) {
      f.setSelected(f.id === this.selectedFishId);
    }
    this._syncFishLabelElements();
    if (fishEntity) {
      sound.playSelectFish();
      this.inspectorCard.classList.remove('hidden');
      this._updateInspectorUI();
    } else if (this.inspectorCard) {
      this.inspectorCard.classList.add('hidden');
    }
  }

  _formatDuration(secTotal) {
    const total = Math.max(0, Math.floor(secTotal));
    const hrs = Math.floor(total / 3600);
    const mins = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    if (hrs > 0) return `${hrs}h ${mins}m`;
    return `${mins}m ${String(secs).padStart(2, '0')}s`;
  }

  _updateInspectorUI() {
    if (!this.selectedFishId || !this.inspectorCard) return;
    const idx = this.fishEntities.findIndex((f) => f.id === this.selectedFishId);
    const entity = idx !== -1 ? this.fishEntities[idx] : null;
    if (!entity) {
      this.selectFish(null);
      return;
    }

    const totalFish = this.fishEntities.length;
    if (this.inspectorCounter) {
      this.inspectorCounter.textContent = `${idx + 1} / ${totalFish}`;
    }
    if (this.btnPrevFish) this.btnPrevFish.disabled = totalFish <= 1;
    if (this.btnNextFish) this.btnNextFish.disabled = totalFish <= 1;

    const sp = entity.species;
    const spName = t(`fish.${sp.id}.name`);
    this.inspectorEmoji.textContent = sp.emoji;
    this.inspectorName.textContent = entity.name || spName;
    if (this.inspectorSpeciesSub) {
      this.inspectorSpeciesSub.textContent = spName;
      this.inspectorSpeciesSub.classList.toggle('hidden', !entity.name);
    }
    if (this.inspectorRenameInput) {
      this.inspectorRenameInput.placeholder = t('inspector.renamePlaceholder');
    }
    this.inspectorLevel.textContent = t('inspector.level', { level: entity.level });

    const fullnessPct = Math.round(entity.fullness * 100);
    this.inspectorFullnessText.textContent = `${fullnessPct}%`;
    this.inspectorFullnessBar.style.width = `${fullnessPct}%`;

    const isSickly = entity.fullness < 0.32;
    const isHungry = !isSickly && entity.fullness < 0.65;
    this.inspectorFullnessBar.classList.toggle('sickly', isSickly);
    this.inspectorStatus.className = `inspector-status ${isSickly ? 'sickly' : isHungry ? 'hungry' : 'healthy'}`;
    this.inspectorStatus.textContent = isSickly
      ? t('inspector.statusSickly')
      : isHungry
        ? t('inspector.statusHungry')
        : t('inspector.statusHealthy');

    const maxLevel = entity.level >= 5;
    const xpNeeded = entity.level * 6;
    const xpPct = maxLevel ? 100 : Math.min(100, Math.round((entity.xp / xpNeeded) * 100));
    this.inspectorXpBar.style.width = `${xpPct}%`;
    this.inspectorXpText.textContent = maxLevel ? 'MAX' : `${entity.xp}/${xpNeeded}`;

    this.inspectorAge.textContent = this._formatDuration(entity.ageSec);

    const levelBonus = 1 + (entity.level - 1) * 0.15;
    const estDrop = Math.round(sp.baseCoin * levelBonus * getReefMultiplier(this.state) * getFoodMultiplier(this.state));
    this.inspectorDrop.textContent = `$${estDrop}`;

    if (this.inspectorSellPurpose) {
      this.inspectorSellPurpose.textContent = t('inspector.sellPurpose', {
        count: totalFish,
        max: MAX_FISH,
      });
    }

    const canSell = this.state.fish.length > 1;
    const fishSnap = { species: entity.speciesId, level: entity.level, ageSec: entity.ageSec };
    const sellPrice = getFishSellPrice(fishSnap);
    const sellPct = getFishSellPercent(fishSnap);
    this.btnSellFish.disabled = !canSell;
    this.btnSellFish.textContent = canSell
      ? t('inspector.sellBtn', { price: sellPrice, pct: sellPct })
      : t('inspector.keepOne');
  }

  sellFish(fishId) {
    if (this.state.fish.length <= 1) {
      sound.playError();
      this.shop.showToast(t('toast.lastFish'), true);
      return;
    }

    const idx = this.fishEntities.findIndex((f) => f.id === fishId);
    const stateIdx = this.state.fish.findIndex((f) => f.id === fishId);
    if (idx === -1 || stateIdx === -1) return;

    const entity = this.fishEntities[idx];
    const sellPrice = getFishSellPrice({ species: entity.speciesId, level: entity.level, ageSec: entity.ageSec });
    const worldPos = entity.position.clone();
    const spName = entity.name || t(`fish.${entity.speciesId}.name`);

    this.selectFish(null);
    entity.dispose();
    this.fishEntities.splice(idx, 1);
    this.state.fish.splice(stateIdx, 1);
    if (this.inspectMode && this.fishEntities.length > 0) {
      const nextFish = this.fishEntities[Math.min(idx, this.fishEntities.length - 1)];
      this.selectFish(nextFish);
    } else {
      this._syncFishLabelElements();
    }

    this.state.money += sellPrice;
    this.state.totalEarned += sellPrice;
    sound.playSellFish();
    this.items.spawnBurst(worldPos, 0xffd147, 14);
    this._spawnFloatingText(worldPos, `+$${sellPrice}`, 'money');
    this.shop.render(this.state);
    this.shop.showToast(t('toast.soldFish', { name: spName, price: sellPrice }));

    this._checkAchievements({ soldFish: true });
    this.fishpedia?.render(this.state);
    this._persistState({ immediateCloud: true });
  }

  _checkAchievements({ fed = false, soldFish = false } = {}) {
    const unlocked = new Set(this.state.achievements || []);
    const eqTotalTiers = EQUIPMENT_CATALOG.reduce(
      (sum, eq) => sum + (this.state.equipment?.[eq.id] || 0),
      0
    );
    const hasAllEq = EQUIPMENT_CATALOG.every(
      (eq) => (this.state.equipment?.[eq.id] || 0) >= 1
    );
    const discoveredCount = new Set(this.state.discoveredSpecies || []).size;
    const hasLevel5 = this.state.fish.some((f) => f.level >= 5);

    const conditions = {
      first_feed: fed,
      first_sell: soldFish,
      school_10: this.state.fish.length >= 10,
      school_25: this.state.fish.length >= 25,
      species_all: discoveredCount >= Object.keys(FISH_SPECIES).length,
      level_5: hasLevel5,
      earned_1k: this.state.totalEarned >= 1000,
      earned_10k: this.state.totalEarned >= 10000,
      equip_5: eqTotalTiers >= 5,
      equip_all: hasAllEq,
    };

    let newlyUnlocked = false;
    for (const ach of ACHIEVEMENTS) {
      if (!unlocked.has(ach.id) && conditions[ach.id]) {
        unlocked.add(ach.id);
        this.state.achievements = Array.from(unlocked);
        this.state.money += ach.reward;
        this.state.totalEarned += ach.reward;
        newlyUnlocked = true;
        sound.playAchievement();
        this.shop.showToast(
          t('toast.achievement', { name: t(`ach.${ach.id}.name`), reward: ach.reward })
        );
      }
    }

    if (newlyUnlocked) {
      this._localDirty = true;
      this.shop.render(this.state);
      if (this.fishpedia) {
        if (!this.fishpedia.isOpen()) {
          this.fishpedia.setUnreadBadge(true);
        }
        this.fishpedia.render(this.state);
      }
      this.cloudSync?.markDirty({ immediate: false });
    }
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
    const lightScale = this.prefs.graphicsQuality === 'low' ? 1.0 : 0.86;
    this.scene.background.setHex(cfg.bg);
    this.scene.fog.color.setHex(cfg.bg);
    this.ambientLight.color.setHex(cfg.ambient);
    this.ambientLight.intensity = cfg.ambientInt * lightScale;
    this.keyLight.color.setHex(cfg.keyColor);
    this.keyLight.intensity = cfg.keyInt * lightScale;
    if (this.hemiLight) {
      this.hemiLight.color.setHex(cfg.hemiSky);
      this.hemiLight.groundColor.setHex(cfg.hemiGround);
    }
    if (this.room) {
      this.room.setLightMode(modeKey);
    }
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
      }
    } else if (this.inspectMode) {
      const fishHitboxes = this.fishEntities.map((f) => f.hitbox).filter(Boolean);
      const fishHits = this.raycaster.intersectObjects(fishHitboxes, false);
      this.container.classList.toggle('hover-coin', fishHits.length > 0);
    } else {
      const pufferHitboxes = this.fishEntities
        .filter((f) => f.speciesId === 'puffer' && f.hitbox)
        .map((f) => f.hitbox);
      const pufferHits = pufferHitboxes.length > 0 ? this.raycaster.intersectObjects(pufferHitboxes, false) : [];
      this.container.classList.toggle('hover-coin', pufferHits.length > 0);
    }

    this.magnetTargetWorld = null;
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

    // 2. Inspect fish when Fish Info mode is toggled ON
    if (this.inspectMode) {
      const fishHitboxes = this.fishEntities.map((f) => f.hitbox).filter(Boolean);
      const fishHits = this.raycaster.intersectObjects(fishHitboxes, false);
      if (fishHits.length > 0) {
        const fish = fishHits[0].object.userData.fishRef;
        if (fish) {
          this.selectFish(fish);
          return;
        }
      }
    } else {
      // 3. Fun interaction: poking a pufferfish puffs it up (Mode B: 5s + 20s cooldown, zero money)
      const pufferHitboxes = this.fishEntities
        .filter((f) => f.speciesId === 'puffer' && f.hitbox)
        .map((f) => f.hitbox);
      if (pufferHitboxes.length > 0) {
        const pufferHits = this.raycaster.intersectObjects(pufferHitboxes, false);
        if (pufferHits.length > 0) {
          const fish = pufferHits[0].object.userData.fishRef;
          const res = fish ? fish.triggerPufferPoke() : null;
          if (res) {
            if (res.status === 'inflated') {
              sound.playPufferInflate();
              for (let i = 0; i < 6; i++) {
                this.tank.spawnBubble(
                  fish.position.x + (Math.random() - 0.5) * 0.7,
                  fish.position.y + (Math.random() - 0.5) * 0.4,
                  fish.position.z + (Math.random() - 0.5) * 0.5,
                  0.5,
                  1.2
                );
              }
              this._spawnFloatingText(fish.position, '🐡!', 'info');
            } else if (res.status === 'cooldown') {
              this._spawnFloatingText(fish.position, `😤 ${res.remaining}s`, 'info');
            }
            return;
          }
        }
      }
    }

    // 4. Otherwise drop food pellets at the clicked 3D tank location
    const dropPos = this._getTankClickWorldPoint();
    if (dropPos) {
      this.dropFoodAt(dropPos, getPelletsPerClick(this.state));
    }
  }

  dropFoodAt(pos, count = 1, { silent = false } = {}) {
    // Limit active food clutter to 40 pellets
    if (this.items.pellets.length >= 40) return;

    let foodTier = this.state.upgrades.foodQuality;
    let dropCount = count;

    if (!silent) {
      const costPerPellet = getFoodCostPerPellet(this.state);
      if (this.state.money < costPerPellet) {
        if (this.items.coins.length === 0 && this.items.pellets.length === 0) {
          foodTier = 1;
          dropCount = 1;
          this.items.spawnFoodPellet(pos.clone(), 1);
          this.tank.spawnBubble(pos.x, pos.y + 0.1, pos.z, 0.55, 1.3);
          sound.playDropFood();
          this._spawnFloatingText(pos, t('floating.rescueFood'), 'info');
          this._checkAchievements({ fed: true });
          return;
        }
        sound.playError();
        this.shop.showToast(t('toast.needMoneyFood', { cost: costPerPellet }), true);
        return;
      }

      dropCount = Math.min(count, Math.floor(this.state.money / costPerPellet));
      const totalCost = dropCount * costPerPellet;
      this.state.money -= totalCost;
      this._localDirty = true;
      this.cloudSync.markDirty({ immediate: false });
      this.shop.updateHud(this.state);
      this._spawnFloatingText(pos, `-$${totalCost}`, 'cost');
    }

    for (let i = 0; i < dropCount; i++) {
      const offset = dropCount === 1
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
    if (!silent) {
      sound.playDropFood();
      this._checkAchievements({ fed: true });
    }
  }

  collectCoin(coin, { fromCrab = false } = {}) {
    if (!coin || coin.collected) return;
    const worldPos = coin.mesh.position.clone();
    this.items.removeCoin(coin);
    this.items.spawnBurst(worldPos, coin.isGem ? 0x5ef8ff : 0xffd147, 10);

    this.state.money += coin.value;
    this.state.totalEarned += coin.value;
    this._localDirty = true;
    this.cloudSync.markDirty({ immediate: false });
    if (fromCrab) {
      sound.playCrabGrab();
    } else {
      sound.playCollectCoin(coin.isGem);
    }

    this._spawnFloatingText(worldPos, `+$${coin.value}`, coin.isGem ? 'bonus' : 'money');
    this.shop.updateHud(this.state);
    this._checkAchievements();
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
    const owned = this.state.fish.filter((f) => f.species === speciesId).length;
    const buyCost = getFishBuyCost(speciesId, owned);
    if (this.state.money < buyCost) {
      sound.playError();
      this.shop.showToast(t('toast.needMoneyFish', { cost: buyCost, name: spName }), true);
      return;
    }

    this.state.money -= buyCost;
    const fishData = {
      id: `f${this.state.nextFishSeq++}`,
      species: speciesId,
      level: 1,
      xp: 0,
      ageSec: 0,
    };
    this.state.fish.push(fishData);
    if (!Array.isArray(this.state.discoveredSpecies)) {
      this.state.discoveredSpecies = [];
    }
    if (!this.state.discoveredSpecies.includes(speciesId)) {
      this.state.discoveredSpecies.push(speciesId);
      this.fishpedia?.setUnreadBadge(true);
    }
    const entity = new FishEntity(this.scene, fishData);
    entity.pushOutOfObstacles(this.tank?.swimObstacles);
    this.fishEntities.push(entity);
    this._syncFishLabelElements();

    this.items.spawnBurst(entity.position.clone(), sp.bodyColor, 12);
    sound.playPurchase();
    this.shop.render(this.state);
    this.shop.showToast(t('toast.addedFish', { name: spName }));
    this._checkAchievements();
    this.fishpedia?.render(this.state);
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
    this.tank.setGraphicsQuality(this.prefs.graphicsQuality);
    sound.playPurchase();
    this.shop.render(this.state);
    this.shop.showToast(t('toast.upgradedEq', { name: eqName, tier: currentTier + 1 }));
    this._checkAchievements();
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

  _syncFishLabelElements() {
    if (!this.fishLabelsLayer) return;
    const show = Boolean(this.prefs.showFishNames);
    const activeIds = new Set();

    if (show) {
      for (const fish of this.fishEntities) {
        if (!fish.name) continue;
        activeIds.add(fish.id);
        let el = this._fishLabelEls.get(fish.id);
        if (!el) {
          el = document.createElement('div');
          el.className = 'fish-name-tag';
          this.fishLabelsLayer.appendChild(el);
          this._fishLabelEls.set(fish.id, el);
        }
        el.textContent = fish.name;
        el.classList.toggle('selected', fish.id === this.selectedFishId);
      }
    }

    for (const [id, el] of this._fishLabelEls.entries()) {
      if (!activeIds.has(id)) {
        el.remove();
        this._fishLabelEls.delete(id);
      }
    }
  }

  _updateFishLabelPositions() {
    if (!this.prefs.showFishNames || this._fishLabelEls.size === 0) return;
    if (this.prefs.graphicsQuality === 'low') {
      this._labelFrameCounter = (this._labelFrameCounter + 1) % 2;
      if (this._labelFrameCounter !== 0) return;
    }

    const w = window.innerWidth;
    const h = window.innerHeight;
    for (const fish of this.fishEntities) {
      const el = this._fishLabelEls.get(fish.id);
      if (!el) continue;
      this._tmpLabelPos.copy(fish.position);
      this._tmpLabelPos.y += 0.68 * fish.group.scale.y;
      this._tmpLabelPos.project(this.camera);
      if (this._tmpLabelPos.z > 1) {
        el.style.transform = 'translate3d(-9999px, -9999px, 0)';
        continue;
      }
      const x = (this._tmpLabelPos.x * 0.5 + 0.5) * w;
      const y = (-this._tmpLabelPos.y * 0.5 + 0.5) * h;
      el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) translate(-50%, -100%)`;
    }
  }

  _animate() {
    requestAnimationFrame(() => this._animate());

    // Sample live FPS in a throttled 400ms window; update DOM only when Settings modal is open
    this._fpsFrameCount += 1;
    const nowMs = performance.now();
    const fpsElapsedMs = nowMs - this._fpsSampleStart;
    if (fpsElapsedMs >= 400) {
      this._currentFps = (this._fpsFrameCount * 1000) / fpsElapsedMs;
      this._currentFrameMs = fpsElapsedMs / Math.max(1, this._fpsFrameCount);
      this._fpsFrameCount = 0;
      this._fpsSampleStart = nowMs;
      if (this.settingsModal && !this.settingsModal.classList.contains('hidden')) {
        this._renderFpsDisplay();
      }
    }

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    const digestionSpeed = getDigestionSpeed(this.state);
    const reefMult = getReefMultiplier(this.state);
    const foodMult = getFoodMultiplier(this.state);
    const coinLifetimeMult = 1 + this.state.equipment.heater * 0.5;

    // Update fish AI, eating, and pooing money
    let hungryCount = 0;
    for (const fish of this.fishEntities) {
      if (fish.isHungry()) hungryCount++;

      fish.update(dt, elapsed, {
        pellets: this.items.pellets,
        allFish: this.fishEntities,
        obstacles: this.tank.swimObstacles,
        digestionSpeed,
        heaterTier: this.state.equipment.heater,
        onEatPellet: (f, pellet, onLvlUp) => {
          this.items.removePellet(pellet);
          sound.playEat();
          f.eatPellet(pellet, digestionSpeed, onLvlUp);
        },
        onPooMoney: (f, pelletBonus) => {
          const tailPos = f.getTailWorldPosition();
          const levelBonus = 1 + (f.level - 1) * 0.15;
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
          this._checkAchievements();
        },
        onPufferDeflate: (f) => {
          sound.playPufferDeflate();
          for (let i = 0; i < 6; i++) {
            this.tank.spawnBubble(
              f.position.x + (Math.random() - 0.5) * 0.7,
              f.position.y + (Math.random() - 0.5) * 0.4,
              f.position.z + (Math.random() - 0.5) * 0.5,
              0.5,
              1.2
            );
          }
        },
      });
    }

    // Update tank environment & cozy room backdrop
    this.room?.update(dt, elapsed, {
      fishEntities: this.fishEntities,
      onDipWater: (x, y, z) => this.tank?.spawnBubble(x, y, z, 0.45, 1.0),
      onCatSound: (kind) => {
        if (kind === 'meow') sound.playCatMeow();
        else if (kind === 'trill') sound.playCatTrill();
        else if (kind === 'purr') sound.playCatPurr();
        else if (kind === 'tap_glass') sound.playCatGlassTap();
        else if (kind === 'water_dip') sound.playCatWaterDip();
      },
    });
    this.tank.update(dt, elapsed, {
      equipment: this.state.equipment,
      coins: this.items.coins,
      hungryCount,
      onAirBubbleSound: () => {
        sound.playAirBubble();
      },
      onSpawnChestBonus: (pos, tier) => {
        const count = 2;
        for (let i = 0; i < count; i++) {
          const val = (5 + tier * 4) * reefMult;
          // Eject bonus coins radially outward onto clear open sandbed in front/sides of chest
          const angle = Math.PI * 0.2 + (i - (count - 1) / 2) * 0.65 + (Math.random() - 0.5) * 0.25;
          const outX = Math.sin(angle);
          const outZ = Math.cos(angle);
          const spawnPos = pos.clone().add(new THREE.Vector3(outX * 1.15, 0.35, outZ * 1.15));
          this.items.spawnMoneyDrop(
            spawnPos,
            val,
            tier >= 2 && i === 0 ? 'gem' : 'gold',
            coinLifetimeMult,
            { vx: outX * 1.65, vy: 1.75, vz: outZ * 1.65 }
          );
        }
        this.items.spawnBurst(pos, 0xffd147, 14);
        sound.playChestOpen();
      },
      onCollectCoin: (coin, fromCrab = false) => {
        this.collectCoin(coin, { fromCrab });
      },
    });

    // Update pellets, money drops, and particles
    this.items.update(dt, elapsed, this.tank.floorObstacles);

    // Throttled Fish Inspector refresh (4 Hz)
    if (this.selectedFishId) {
      this._inspectorTimer += dt;
      if (this._inspectorTimer >= 0.25) {
        this._inspectorTimer = 0;
        this._updateInspectorUI();
      }
    }

    // Periodic local save (only writes when state changed)
    this._saveTimer += dt;
    if (this._saveTimer >= 4.0) {
      this._saveTimer = 0;
      if (this._localDirty) {
        this._syncFishAgesToState();
        const activeUid = this.currentUser ? this.currentUser.uid : null;
        saveState(this.state, activeUid);
        this._localDirty = false;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this._updateFishLabelPositions();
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
