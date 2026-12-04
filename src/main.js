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

const LIGHT_MODES = {
  daylight: {
    label: '☀️ Daylight',
    bg: 0x05192b,
    ambient: 0xa6e3ff,
    ambientInt: 1.15,
    keyColor: 0xffffff,
    keyInt: 1.55,
  },
  sunset: {
    label: '🌅 Sunset Reef',
    bg: 0x1e1326,
    ambient: 0xffb38a,
    ambientInt: 1.05,
    keyColor: 0xffc68f,
    keyInt: 1.5,
  },
  abyss: {
    label: '🌌 Abyssal Neon',
    bg: 0x020916,
    ambient: 0x4578ff,
    ambientInt: 0.9,
    keyColor: 0x5ef0ff,
    keyInt: 1.35,
  },
};

class FishTankGame {
  constructor() {
    this.state = loadState();
    sound.setMuted(Boolean(this.state.muted));

    this.container = document.getElementById('canvas-container');
    this.floatingLayer = document.getElementById('floating-layer');

    this._initScene();
    this._initLighting();

    this.tank = new AquariumTank(this.scene);
    this.tank.syncEquipment(this.state.equipment);

    this.items = new ItemManager(this.scene);
    this.fishEntities = [];
    this._spawnSavedFish();

    this.shop = new ShopUI({
      onBuyFish: (id) => this.buyFish(id),
      onBuyEquipment: (id) => this.buyEquipment(id),
      onBuyFoodUpgrade: (id) => this.buyFoodUpgrade(id),
    });
    this.shop.render(this.state);

    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2(-99, -99);
    this.magnetTargetWorld = null;
    this.tankBox = new THREE.Box3(
      new THREE.Vector3(-TANK_BOUNDS.halfW, TANK_BOUNDS.sandY, -TANK_BOUNDS.halfD),
      new THREE.Vector3(TANK_BOUNDS.halfW, TANK_BOUNDS.waterTopY + 0.3, TANK_BOUNDS.halfD)
    );

    this._bindControls();
    this._applyLightMode(this.state.lightMode || 'daylight');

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
      saveState(this.state);
    });

    // Sound mute
    const soundBtn = document.getElementById('btn-sound');
    soundBtn.textContent = this.state.muted ? '🔇' : '🔊';
    soundBtn.addEventListener('click', () => {
      this.state.muted = !this.state.muted;
      sound.setMuted(this.state.muted);
      soundBtn.textContent = this.state.muted ? '🔇' : '🔊';
      saveState(this.state);
    });

    // Hint dismiss
    document.getElementById('btn-dismiss-hint').addEventListener('click', () => {
      document.getElementById('hint-banner').classList.add('hidden');
    });

    // Reset Tank
    document.getElementById('btn-reset').addEventListener('click', () => {
      clearSavedState();
      this.state = createInitialState();
      this.items.pellets.forEach((p) => this.scene.remove(p.mesh));
      this.items.pellets = [];
      this.items.coins.forEach((c) => this.scene.remove(c.mesh));
      this.items.coins = [];
      this.tank.syncEquipment(this.state.equipment);
      this._spawnSavedFish();
      this._applyLightMode(this.state.lightMode);
      this.shop.render(this.state);
      this.shop.showToast('Aquarium reset to starter tank!');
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
    document.getElementById('btn-light-mode').textContent = cfg.label;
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
    sound.playCollectCoin(coin.isGem);

    this._spawnFloatingText(worldPos, `+$${coin.value}`, coin.isGem ? 'bonus' : 'money');
    this.shop.updateHud(this.state);
  }

  _spawnFloatingText(worldPos, text, kind = 'money') {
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
    if (this.state.fish.length >= MAX_FISH) {
      sound.playError();
      this.shop.showToast('Tank is at maximum capacity (24 fish)!', true);
      return;
    }
    if (this.state.money < sp.cost) {
      sound.playError();
      this.shop.showToast(`Need $${sp.cost} for ${sp.name}!`, true);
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
    this.shop.showToast(`Added ${sp.name} to your tank!`);
    saveState(this.state);
  }

  buyEquipment(eqId) {
    const eq = EQUIPMENT_CATALOG.find((item) => item.id === eqId);
    if (!eq) return;
    const currentTier = this.state.equipment[eqId] || 0;
    if (currentTier >= eq.maxTier) return;
    const cost = eq.costs[currentTier];

    if (this.state.money < cost) {
      sound.playError();
      this.shop.showToast(`Need $${cost} to install ${eq.name}!`, true);
      return;
    }

    this.state.money -= cost;
    this.state.equipment[eqId] = currentTier + 1;
    this.tank.syncEquipment(this.state.equipment);
    sound.playPurchase();
    this.shop.render(this.state);
    this.shop.showToast(`${eq.name} upgraded to Tier ${currentTier + 1}!`);
    saveState(this.state);
  }

  buyFoodUpgrade(upId) {
    const up = FOOD_UPGRADES.find((item) => item.id === upId);
    if (!up) return;
    const currentTier = this.state.upgrades[upId] || 1;
    if (currentTier >= up.maxTier) return;
    const cost = up.costs[currentTier];

    if (this.state.money < cost) {
      sound.playError();
      this.shop.showToast(`Need $${cost} for ${up.name}!`, true);
      return;
    }

    this.state.money -= cost;
    this.state.upgrades[upId] = currentTier + 1;
    sound.playPurchase();
    this.shop.render(this.state);
    this.shop.showToast(`Unlocked ${up.tierNames[currentTier]}!`);
    saveState(this.state);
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

    // Periodic save
    this._saveTimer += dt;
    if (this._saveTimer >= 4.0) {
      this._saveTimer = 0;
      saveState(this.state);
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
