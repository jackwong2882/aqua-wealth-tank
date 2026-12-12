export const TANK_BOUNDS = {
  width: 14,
  height: 8.2,
  depth: 8,
  get halfW() { return this.width / 2; },
  get halfH() { return this.height / 2; },
  get halfD() { return this.depth / 2; },
  sandY: -3.65,
  waterTopY: 3.75,
};

export const MAX_FISH = 48;
export const FISH_COST_GROWTH = 1.16;

export const FISH_SPECIES = {
  guppy: {
    id: 'guppy',
    dexNo: '001',
    name: 'Golden Guppy',
    emoji: '🐠',
    cost: 40,
    baseCoin: 3,
    speed: 2.35,
    scale: 0.72,
    sizeClass: 'small',
    agility: 1.35,
    wagFreqMult: 1.35,
    wagAmpMult: 1.15,
    bodyColor: 0xff8a2b,
    finColor: 0xffd15c,
    accentColor: 0xfff0b3,
    coinStyle: 'gold',
    habitatCoords: [
      { x: 108, y: 105, r: 13 }, // Northern South America / Trinidad
      { x: 96, y: 92, r: 9 },   // Caribbean
    ],
    desc: 'Cheerful starter swimmer. Eats eagerly and drops Gold Coins ($3 base).',
  },
  tetra: {
    id: 'tetra',
    dexNo: '002',
    name: 'Neon Tetra',
    emoji: '🐟',
    cost: 110,
    baseCoin: 5,
    speed: 3.1,
    scale: 0.62,
    sizeClass: 'small',
    agility: 1.4,
    wagFreqMult: 1.42,
    wagAmpMult: 1.15,
    bodyColor: 0x16c8ff,
    finColor: 0xff3b7f,
    accentColor: 0xa6f7ff,
    coinStyle: 'silver',
    habitatCoords: [
      { x: 103, y: 118, r: 15 }, // Amazon Basin
    ],
    desc: 'Fast glowing reef swimmer. Drops Radiant Silver Coins ($5 base).',
  },
  betta: {
    id: 'betta',
    dexNo: '003',
    name: 'Siamese Betta',
    emoji: '🟣',
    cost: 240,
    baseCoin: 8,
    speed: 1.75,
    scale: 0.92,
    sizeClass: 'medium',
    agility: 0.78,
    wagFreqMult: 0.65,
    wagAmpMult: 0.9,
    bodyColor: 0x5c24b8,
    finColor: 0xff3ca0,
    accentColor: 0x58e5ff,
    coinStyle: 'silver',
    habitatCoords: [
      { x: 268, y: 92, r: 12 }, // Thailand / Mekong Basin
    ],
    desc: 'Graceful fighter fish with flowing 3D silk veil fins ($7 base).',
  },
  clownfish: {
    id: 'clownfish',
    dexNo: '004',
    name: 'Reef Clownfish',
    emoji: '🐡',
    cost: 420,
    baseCoin: 12,
    speed: 2.5,
    scale: 0.88,
    sizeClass: 'medium',
    agility: 1.0,
    wagFreqMult: 1.0,
    wagAmpMult: 1.0,
    bodyColor: 0xff5a1f,
    finColor: 0xffffff,
    accentColor: 0x1f1f24,
    coinStyle: 'gold',
    habitatCoords: [
      { x: 292, y: 112, r: 14 }, // Coral Triangle / Indonesia
      { x: 316, y: 132, r: 12 }, // Great Barrier Reef
    ],
    desc: 'Bold striped favorite. Produces hefty Gold Coins ($9 base).',
  },
  puffer: {
    id: 'puffer',
    dexNo: '005',
    name: 'Green Spotted Puffer',
    emoji: '🐡',
    cost: 680,
    baseCoin: 16,
    speed: 1.95,
    scale: 0.56,
    sizeClass: 'small',
    agility: 1.05,
    wagFreqMult: 1.25,
    wagAmpMult: 1.05,
    bodyColor: 0x2e541f,
    finColor: 0x58762c,
    accentColor: 0xefeee0,
    coinStyle: 'gold',
    habitatCoords: [
      { x: 280, y: 84, r: 11 }, // South China Sea / Hong Kong brackish mangroves
      { x: 278, y: 102, r: 12 }, // Southeast Asia estuaries
    ],
    desc: 'Tiny spotted goofball! Poke it to puff up with long spines (20s cooldown, $12 base).',
  },
  angelfish: {
    id: 'angelfish',
    dexNo: '006',
    name: 'Royal Angelfish',
    emoji: '🪸',
    cost: 1100,
    baseCoin: 22,
    speed: 2.05,
    scale: 1.05,
    sizeClass: 'medium',
    agility: 0.92,
    wagFreqMult: 0.9,
    wagAmpMult: 0.95,
    bodyColor: 0xf7d060,
    finColor: 0x2a3142,
    accentColor: 0xfff5c7,
    coinStyle: 'emerald',
    habitatCoords: [
      { x: 105, y: 114, r: 14 }, // Amazon & Orinoco rivers
    ],
    desc: 'Graceful tall fins. Digests gourmet pellets into Emerald Coins ($16 base).',
  },
  discus: {
    id: 'discus',
    dexNo: '007',
    name: 'Sapphire Discus',
    emoji: '💎',
    cost: 1850,
    baseCoin: 32,
    speed: 2.2,
    scale: 1.12,
    sizeClass: 'large',
    agility: 0.72,
    wagFreqMult: 0.65,
    wagAmpMult: 0.8,
    bodyColor: 0x2f7dff,
    finColor: 0x45ffd2,
    accentColor: 0xa3d8ff,
    coinStyle: 'gem',
    habitatCoords: [
      { x: 110, y: 120, r: 13 }, // Central Amazon floodplains
    ],
    desc: 'Luminous jewel fish. Drops shimmering Aqua Gems ($27 base).',
  },
  arowana: {
    id: 'arowana',
    dexNo: '008',
    name: 'Golden Arowana',
    emoji: '🐉',
    cost: 3200,
    baseCoin: 48,
    speed: 2.65,
    scale: 1.38,
    sizeClass: 'large',
    agility: 0.65,
    wagFreqMult: 0.58,
    wagAmpMult: 0.75,
    bodyColor: 0xffbe2e,
    finColor: 0xff6238,
    accentColor: 0xfff6bd,
    coinStyle: 'diamond',
    habitatCoords: [
      { x: 278, y: 102, r: 15 }, // Southeast Asia / Mekong & Sumatra
    ],
    desc: 'Legendary dragon fish. Drops Star Diamonds ($50 base)!',
  },
};

export const ACHIEVEMENTS = [
  { id: 'first_feed', emoji: '🍤', reward: 15 },
  { id: 'first_sell', emoji: '🤝', reward: 25 },
  { id: 'school_10', emoji: '🐟', reward: 80 },
  { id: 'school_25', emoji: '🌊', reward: 250 },
  { id: 'species_all', emoji: '📖', reward: 600 },
  { id: 'level_5', emoji: '⭐', reward: 200 },
  { id: 'earned_1k', emoji: '🪙', reward: 120 },
  { id: 'earned_10k', emoji: '👑', reward: 800 },
  { id: 'equip_5', emoji: '⚙️', reward: 180 },
  { id: 'equip_all', emoji: '🏆', reward: 750 },
];

export const EQUIPMENT_CATALOG = [
  {
    id: 'airStone',
    name: 'Bubble Filter & Air Stone',
    emoji: '🫧',
    maxTier: 3,
    costs: [160, 520, 1450],
    desc: 'Adds a 3D filter tower & air stone stream. Fish digest food 15% faster per tier.',
  },
  {
    id: 'reefDecor',
    name: 'Coral Reef & Kelp Forest',
    emoji: '🌿',
    maxTier: 3,
    costs: [220, 680, 1900],
    desc: 'Grows swaying kelp & glowing corals in the tank. +12% money value per tier.',
  },
  {
    id: 'ledLamp',
    name: 'Full-Spectrum LED Hood',
    emoji: '💡',
    maxTier: 3,
    costs: [280, 820, 2200],
    desc: 'Mounts an overhead reef light bar with bright water caustics. +10% coin value & faster leveling.',
  },
  {
    id: 'treasureChest',
    name: 'Sunken Treasure Chest',
    emoji: '🪙',
    maxTier: 2,
    costs: [550, 1800],
    desc: 'Animated chest on the sandbed that periodically opens and ejects bonus coins & gems.',
  },
  {
    id: 'collectorCrab',
    name: 'Robo-Hermit Collector',
    emoji: '🦀',
    maxTier: 2,
    costs: [750, 2400],
    desc: 'Scuttles along the sandbed automatically collecting fallen money for you!',
  },
  {
    id: 'heater',
    name: 'Thermal Glass Heater',
    emoji: '🌡️',
    maxTier: 2,
    costs: [320, 950],
    desc: 'Keeps water cozy: dropped coins last 50% longer on the sandbed and fish swim livelier.',
  },
];

export const FOOD_UPGRADES = [
  {
    id: 'foodQuality',
    name: 'Food Quality',
    emoji: '🍤',
    maxTier: 4,
    costs: [0, 180, 620, 1850],
    tierNames: ['Basic Flakes', 'Shrimp Pellets', 'Spirulina Feast', 'Golden Caviar'],
    desc: 'Richer pellets boost coin value by +16% per tier and fill fish faster.',
  },
  {
    id: 'multiDrop',
    name: 'Feeder Pinch Size',
    emoji: '✨',
    maxTier: 4,
    costs: [0, 150, 480, 1350],
    tierNames: ['1 Pellet / Click', '2 Pellets / Click', '3 Pellets / Click', '5 Pellets / Click'],
    desc: 'Drop multiple food pellets with every click to feed a whole school at once.',
  },
];

export const SAVE_SCHEMA_VERSION = 1;
const GUEST_SAVE_KEY = 'aquawealth_3d_save_v1';
const USER_SAVE_PREFIX = 'aquawealth_3d_save_uid_';
const VALID_LIGHT_MODES = new Set(['daylight', 'sunset', 'abyss']);
const VALID_SPECIES_IDS = new Set(Object.keys(FISH_SPECIES));
const VALID_ACHIEVEMENT_IDS = new Set(ACHIEVEMENTS.map((a) => a.id));
const MAX_FISH_COUNT = MAX_FISH;
const MAX_MONEY = 1000000000;
const FULL_SELL_AGE_SEC = 1200; // 20 minutes reaches max +12% age bonus
const FOOD_COSTS_BY_TIER = [1, 1, 2, 4, 8];
const MAX_FISH_NAME_LEN = 16;

function getStorageKey(uid = null) {
  return uid ? `${USER_SAVE_PREFIX}${uid}` : GUEST_SAVE_KEY;
}

function clampInt(val, min, max, fallback) {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(num)));
}

export function sanitizeFishName(raw) {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, MAX_FISH_NAME_LEN);
}

function getFishSellRatio(fishData) {
  const level = clampInt(fishData?.level, 1, 5, 1);
  const ageSec = Math.max(0, Number(fishData?.ageSec) || 0);
  const ageRatio = Math.min(1, ageSec / FULL_SELL_AGE_SEC);
  const ratio = 0.25 + (level - 1) * 0.12 + ageRatio * 0.12;
  return Math.max(0.25, Math.min(0.85, ratio));
}

/**
 * Exponential fish buy price scaling (1.16^owned) to prevent late-game inflation.
 */
export function getFishBuyCost(speciesId, ownedCount = 0) {
  const sp = FISH_SPECIES[speciesId] || FISH_SPECIES.guppy;
  const n = Math.max(0, Math.floor(Number(ownedCount) || 0));
  return Math.round(sp.cost * Math.pow(FISH_COST_GROWTH, n));
}

/**
 * Computes fish resale price (25% at Lv.1 -> up to 85% at Lv.5 & 20m tank time).
 */
export function getFishSellPrice(fishData) {
  const sp = FISH_SPECIES[fishData?.species] || FISH_SPECIES.guppy;
  const ratio = getFishSellRatio(fishData);
  return Math.max(1, Math.round(sp.cost * ratio));
}

export function getFishSellPercent(fishData) {
  return Math.round(getFishSellRatio(fishData) * 100);
}

export function createInitialState() {
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    money: 100,
    totalEarned: 0,
    fish: [
      { id: 'f1', species: 'guppy', level: 1, xp: 0, ageSec: 0 },
      { id: 'f2', species: 'guppy', level: 1, xp: 0, ageSec: 0 },
    ],
    equipment: {
      airStone: 0,
      reefDecor: 0,
      ledLamp: 0,
      treasureChest: 0,
      collectorCrab: 0,
      autoFeeder: 0,
      heater: 0,
    },
    upgrades: {
      foodQuality: 1,
      multiDrop: 1,
      coinMagnet: 1,
    },
    discoveredSpecies: ['guppy'],
    achievements: [],
    lightMode: 'daylight',
    muted: false,
    nextFishSeq: 3,
    updatedAtMs: 0,
  };
}

/**
 * Normalizes and clamps any loaded state (local or cloud) so all values
 * strictly satisfy both gameplay bounds and Firestore Security Rules.
 */
export function sanitizeState(raw) {
  const base = createInitialState();
  if (!raw || typeof raw !== 'object') return base;

  const rawMoney = clampInt(raw.money, 0, MAX_MONEY, base.money);
  const rawEarned = clampInt(raw.totalEarned, 0, MAX_MONEY, base.totalEarned);
  const totalEarned = Math.max(rawEarned, Math.max(0, rawMoney - 100));

  const rawFish = Array.isArray(raw.fish) ? raw.fish.slice(0, MAX_FISH_COUNT) : [];
  const fish = [];
  for (let i = 0; i < rawFish.length; i++) {
    const f = rawFish[i];
    if (!f || typeof f !== 'object') continue;
    const species = VALID_SPECIES_IDS.has(f.species) ? f.species : 'guppy';
    const id =
      typeof f.id === 'string' && f.id.trim().length > 0
        ? f.id.trim().slice(0, 32)
        : `f${i + 1}`;
    const cleanName = sanitizeFishName(f.name);
    const fishObj = {
      id,
      species,
      level: clampInt(f.level, 1, 5, 1),
      xp: clampInt(f.xp, 0, 100, 0),
      ageSec: clampInt(f.ageSec, 0, 100000000, 0),
    };
    if (cleanName) {
      fishObj.name = cleanName;
    }
    fish.push(fishObj);
  }
  const safeFish = fish.length > 0 ? fish : base.fish;

  const eq = raw.equipment && typeof raw.equipment === 'object' ? raw.equipment : {};
  const equipment = {
    airStone: clampInt(eq.airStone, 0, 3, 0),
    reefDecor: clampInt(eq.reefDecor, 0, 3, 0),
    ledLamp: clampInt(eq.ledLamp, 0, 3, 0),
    treasureChest: clampInt(eq.treasureChest, 0, 2, 0),
    collectorCrab: clampInt(eq.collectorCrab, 0, 2, 0),
    autoFeeder: 0,
    heater: clampInt(eq.heater, 0, 2, 0),
  };

  const up = raw.upgrades && typeof raw.upgrades === 'object' ? raw.upgrades : {};
  const upgrades = {
    foodQuality: clampInt(up.foodQuality, 1, 4, 1),
    multiDrop: clampInt(up.multiDrop, 1, 4, 1),
    coinMagnet: 1,
  };

  const discoveredSet = new Set();
  if (Array.isArray(raw.discoveredSpecies)) {
    for (const spId of raw.discoveredSpecies) {
      if (VALID_SPECIES_IDS.has(spId)) discoveredSet.add(spId);
    }
  }
  for (const f of safeFish) {
    discoveredSet.add(f.species);
  }
  const discoveredSpecies = Array.from(discoveredSet).slice(0, VALID_SPECIES_IDS.size);

  const achievementSet = new Set();
  if (Array.isArray(raw.achievements)) {
    for (const achId of raw.achievements) {
      if (VALID_ACHIEVEMENT_IDS.has(achId)) achievementSet.add(achId);
    }
  }
  const achievements = Array.from(achievementSet).slice(0, 20);

  const lightMode = VALID_LIGHT_MODES.has(raw.lightMode) ? raw.lightMode : base.lightMode;
  const muted = Boolean(raw.muted);
  const nextFishSeq = clampInt(raw.nextFishSeq, safeFish.length + 1, 1000000, safeFish.length + 1);
  const updatedAtMs = Number.isFinite(Number(raw.updatedAtMs)) ? Math.max(0, Number(raw.updatedAtMs)) : 0;

  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    money: rawMoney,
    totalEarned,
    fish: safeFish,
    equipment,
    upgrades,
    discoveredSpecies,
    achievements,
    lightMode,
    muted,
    nextFishSeq,
    updatedAtMs,
  };
}

/**
 * Builds the exact whitelisted JSON payload accepted by Firestore Security Rules.
 */
export function buildCloudPayload(state) {
  const clean = sanitizeState(state);
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    money: clean.money,
    totalEarned: clean.totalEarned,
    fish: clean.fish,
    equipment: clean.equipment,
    upgrades: clean.upgrades,
    discoveredSpecies: clean.discoveredSpecies,
    achievements: clean.achievements,
    lightMode: clean.lightMode,
    muted: clean.muted,
    nextFishSeq: clean.nextFishSeq,
  };
}

/**
 * Returns true if the save has progressed beyond the untouched starter tank.
 */
export function hasMeaningfulProgress(state) {
  if (!state) return false;
  if (state.totalEarned > 0 || state.money !== 100) return true;
  if (Array.isArray(state.fish) && state.fish.length > 2) return true;
  if (Array.isArray(state.fish) && state.fish.some((f) => f.level > 1 || f.xp > 0 || f.species !== 'guppy')) {
    return true;
  }
  if (Object.values(state.equipment || {}).some((tier) => tier > 0)) return true;
  if (Object.values(state.upgrades || {}).some((tier) => tier > 1)) return true;
  if (Array.isArray(state.achievements) && state.achievements.length > 0) return true;
  return false;
}

/**
 * Compares two game states (ignoring timestamps/audio/light preferences)
 * to check whether a local vs cloud conflict prompt is needed.
 */
export function areSavesEquivalent(a, b) {
  if (!a || !b) return false;
  const ca = buildCloudPayload(a);
  const cb = buildCloudPayload(b);
  return (
    ca.money === cb.money &&
    ca.totalEarned === cb.totalEarned &&
    ca.fish.length === cb.fish.length &&
    JSON.stringify(ca.fish) === JSON.stringify(cb.fish) &&
    JSON.stringify(ca.equipment) === JSON.stringify(cb.equipment) &&
    JSON.stringify(ca.upgrades) === JSON.stringify(cb.upgrades) &&
    JSON.stringify(ca.achievements) === JSON.stringify(cb.achievements)
  );
}

export function loadState(uid = null) {
  try {
    const raw = localStorage.getItem(getStorageKey(uid));
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    return sanitizeState(parsed);
  } catch {
    return createInitialState();
  }
}

export function saveState(state, uid = null) {
  try {
    const clean = sanitizeState(state);
    clean.updatedAtMs = Date.now();
    state.updatedAtMs = clean.updatedAtMs;
    localStorage.setItem(getStorageKey(uid), JSON.stringify(clean));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSavedState(uid = null) {
  try {
    localStorage.removeItem(getStorageKey(uid));
  } catch {
    // Ignore
  }
}

export function getFoodMultiplier(state) {
  return 1 + (state.upgrades.foodQuality - 1) * 0.16;
}

export function getReefMultiplier(state) {
  return 1 + state.equipment.reefDecor * 0.12 + state.equipment.ledLamp * 0.10;
}

export function getDigestionSpeed(state) {
  return 1 + state.equipment.airStone * 0.15 + state.equipment.heater * 0.08;
}

export function getPelletsPerClick(state) {
  const counts = [1, 1, 2, 3, 5];
  return counts[state.upgrades.multiDrop] || 1;
}

export function getFoodCostPerPellet(state) {
  return FOOD_COSTS_BY_TIER[state?.upgrades?.foodQuality] || 1;
}
