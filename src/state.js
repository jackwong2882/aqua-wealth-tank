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

export const FISH_SPECIES = {
  guppy: {
    id: 'guppy',
    name: 'Golden Guppy',
    emoji: '🐠',
    cost: 35,
    baseCoin: 14,
    speed: 2.35,
    scale: 0.72,
    bodyColor: 0xff8a2b,
    finColor: 0xffd15c,
    accentColor: 0xfff0b3,
    coinStyle: 'gold',
    desc: 'Cheerful starter swimmer. Eats eagerly and drops Gold Coins ($14 base).',
  },
  tetra: {
    id: 'tetra',
    name: 'Neon Tetra',
    emoji: '🐟',
    cost: 80,
    baseCoin: 26,
    speed: 3.1,
    scale: 0.62,
    bodyColor: 0x16c8ff,
    finColor: 0xff3b7f,
    accentColor: 0xa6f7ff,
    coinStyle: 'silver',
    desc: 'Fast glowing reef swimmer. Drops Radiant Silver Coins ($26 base).',
  },
  clownfish: {
    id: 'clownfish',
    name: 'Reef Clownfish',
    emoji: '🐡',
    cost: 150,
    baseCoin: 46,
    speed: 2.5,
    scale: 0.88,
    bodyColor: 0xff5a1f,
    finColor: 0xffffff,
    accentColor: 0x1f1f24,
    coinStyle: 'gold',
    desc: 'Bold striped favorite. Produces hefty Gold Coins ($46 base).',
  },
  angelfish: {
    id: 'angelfish',
    name: 'Royal Angelfish',
    emoji: '🪸',
    cost: 260,
    baseCoin: 78,
    speed: 2.05,
    scale: 1.05,
    bodyColor: 0xf7d060,
    finColor: 0x2a3142,
    accentColor: 0xfff5c7,
    coinStyle: 'emerald',
    desc: 'Graceful tall fins. Digests gourmet pellets into Emerald Coins ($78 base).',
  },
  discus: {
    id: 'discus',
    name: 'Sapphire Discus',
    emoji: '💎',
    cost: 440,
    baseCoin: 135,
    speed: 2.2,
    scale: 1.12,
    bodyColor: 0x2f7dff,
    finColor: 0x45ffd2,
    accentColor: 0xa3d8ff,
    coinStyle: 'gem',
    desc: 'Luminous jewel fish. Drops shimmering Aqua Gems ($135 base).',
  },
  arowana: {
    id: 'arowana',
    name: 'Golden Arowana',
    emoji: '🐉',
    cost: 820,
    baseCoin: 250,
    speed: 2.65,
    scale: 1.38,
    bodyColor: 0xffbe2e,
    finColor: 0xff6238,
    accentColor: 0xfff6bd,
    coinStyle: 'diamond',
    desc: 'Legendary dragon fish. Drops Star Diamonds ($250 base)!',
  },
};

export const EQUIPMENT_CATALOG = [
  {
    id: 'airStone',
    name: 'Bubble Filter & Air Stone',
    emoji: '🫧',
    maxTier: 3,
    costs: [90, 220, 480],
    desc: 'Adds a 3D filter tower & air stone stream. Fish digest food 22% faster per tier.',
  },
  {
    id: 'reefDecor',
    name: 'Coral Reef & Kelp Forest',
    emoji: '🌿',
    maxTier: 3,
    costs: [110, 260, 520],
    desc: 'Grows swaying kelp & glowing corals in the tank. +20% money value per tier.',
  },
  {
    id: 'ledLamp',
    name: 'Full-Spectrum LED Hood',
    emoji: '💡',
    maxTier: 3,
    costs: [130, 300, 600],
    desc: 'Mounts an overhead reef light bar with bright water caustics. +15% coin value & faster leveling.',
  },
  {
    id: 'treasureChest',
    name: 'Sunken Treasure Chest',
    emoji: '🪙',
    maxTier: 2,
    costs: [220, 540],
    desc: 'Animated chest on the sandbed that periodically opens and ejects bonus coins & gems.',
  },
  {
    id: 'collectorCrab',
    name: 'Robo-Hermit Collector',
    emoji: '🦀',
    maxTier: 2,
    costs: [260, 620],
    desc: 'Scuttles along the sandbed automatically collecting fallen money for you!',
  },
  {
    id: 'autoFeeder',
    name: 'Auto-Feeder Arm',
    emoji: '🦾',
    maxTier: 2,
    costs: [310, 700],
    desc: 'Tank-mounted dispenser that drops pellets automatically when fish are hungry.',
  },
  {
    id: 'heater',
    name: 'Thermal Glass Heater',
    emoji: '🌡️',
    maxTier: 2,
    costs: [160, 390],
    desc: 'Keeps water cozy: dropped coins last 60% longer on the sandbed and fish swim livelier.',
  },
];

export const FOOD_UPGRADES = [
  {
    id: 'foodQuality',
    name: 'Food Quality',
    emoji: '🍤',
    maxTier: 4,
    costs: [0, 85, 210, 460],
    tierNames: ['Basic Flakes', 'Shrimp Pellets', 'Spirulina Feast', 'Golden Caviar'],
    desc: 'Richer pellets boost coin value by +28% per tier and fill fish faster.',
  },
  {
    id: 'multiDrop',
    name: 'Feeder Pinch Size',
    emoji: '✨',
    maxTier: 4,
    costs: [0, 75, 190, 420],
    tierNames: ['1 Pellet / Click', '2 Pellets / Click', '3 Pellets / Click', '5 Pellets / Click'],
    desc: 'Drop multiple food pellets with every click to feed a whole school at once.',
  },
  {
    id: 'coinMagnet',
    name: 'Money Magnet Cursor',
    emoji: '🧲',
    maxTier: 3,
    costs: [0, 140, 360],
    tierNames: ['Click to Collect', 'Hover Collect', 'Wide Vacuum Magnet'],
    desc: 'Tier 2 collects coins on hover; Tier 3 pulls nearby coins right to your cursor!',
  },
];

const SAVE_KEY = 'aquawealth_3d_save_v1';

export function createInitialState() {
  return {
    money: 100,
    totalEarned: 0,
    fish: [
      { id: 'f1', species: 'guppy', level: 1, xp: 0 },
      { id: 'f2', species: 'guppy', level: 1, xp: 0 },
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
    lightMode: 'daylight',
    muted: false,
    nextFishSeq: 3,
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    const base = createInitialState();
    return {
      ...base,
      ...parsed,
      equipment: { ...base.equipment, ...(parsed.equipment || {}) },
      upgrades: { ...base.upgrades, ...(parsed.upgrades || {}) },
      fish: Array.isArray(parsed.fish) && parsed.fish.length > 0 ? parsed.fish : base.fish,
    };
  } catch {
    return createInitialState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSavedState() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore
  }
}

export function getFoodMultiplier(state) {
  return 1 + (state.upgrades.foodQuality - 1) * 0.28;
}

export function getReefMultiplier(state) {
  return 1 + state.equipment.reefDecor * 0.2 + state.equipment.ledLamp * 0.15;
}

export function getDigestionSpeed(state) {
  return 1 + state.equipment.airStone * 0.22 + state.equipment.heater * 0.1;
}

export function getPelletsPerClick(state) {
  const counts = [1, 1, 2, 3, 5];
  return counts[state.upgrades.multiDrop] || 1;
}
