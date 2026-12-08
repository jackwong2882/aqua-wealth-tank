import { ACHIEVEMENTS, FISH_SPECIES } from './state.js';
import { t } from './i18n.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

// Stylized 2D equirectangular continent paths matching habitatCoords in 360x180 space
const WORLD_CONTINENT_PATHS = [
  // North America
  'M26,38 L66,26 L104,34 L94,58 L82,78 L92,92 L78,94 L66,80 L48,68 L34,54 Z',
  // Greenland
  'M114,14 L138,14 L132,32 L116,30 Z',
  // South America
  'M96,95 L120,98 L136,114 L126,138 L112,162 L103,160 L98,132 L92,110 Z',
  // Europe
  'M166,30 L196,24 L212,38 L206,56 L186,62 L168,58 L164,44 Z',
  // Africa
  'M164,66 L196,64 L216,80 L218,100 L204,128 L190,142 L180,124 L174,100 L160,86 Z',
  // Asia
  'M210,26 L268,22 L322,36 L312,62 L298,82 L284,104 L272,98 L266,80 L248,88 L234,76 L216,74 L208,52 Z',
  // Indonesia / Coral Triangle islands
  'M270,108 L286,108 L298,114 L288,118 L272,114 Z',
  'M300,110 L314,112 L310,119 L298,116 Z',
  // Australia
  'M288,126 L320,124 L334,140 L322,156 L294,152 L286,138 Z',
];

/**
 * Builds a cute stylized vector fish portrait for Fishpedia cards & detail preview.
 */
function buildSpeciesArtSvg(speciesId) {
  const sp = FISH_SPECIES[speciesId] || FISH_SPECIES.guppy;
  const bodyHex = `#${sp.bodyColor.toString(16).padStart(6, '0')}`;
  const finHex = `#${sp.finColor.toString(16).padStart(6, '0')}`;
  const accentHex = `#${sp.accentColor.toString(16).padStart(6, '0')}`;

  const svg = svgEl('svg', {
    viewBox: '0 0 120 90',
    class: 'dex-fish-svg',
    'aria-hidden': 'true',
  });

  // Tail fin
  if (speciesId === 'guppy') {
    svg.appendChild(svgEl('path', { d: 'M36,45 L10,22 Q16,45 10,68 Z', fill: finHex }));
  } else if (speciesId === 'betta') {
    svg.appendChild(svgEl('path', { d: 'M38,45 L6,12 Q18,45 6,78 Z', fill: finHex, opacity: 0.9 }));
    svg.appendChild(svgEl('path', { d: 'M38,45 L12,20 Q20,45 12,70 Z', fill: accentHex, opacity: 0.42 }));
  } else if (speciesId === 'puffer') {
    svg.appendChild(svgEl('path', { d: 'M36,45 L20,34 L20,56 Z', fill: finHex }));
  } else if (speciesId === 'arowana') {
    svg.appendChild(svgEl('path', { d: 'M32,45 L8,30 L16,45 L8,60 Z', fill: finHex }));
  } else {
    svg.appendChild(svgEl('path', { d: 'M36,45 L14,27 Q20,45 14,63 Z', fill: finHex }));
  }

  // Dorsal fin
  if (speciesId === 'angelfish') {
    svg.appendChild(svgEl('path', { d: 'M46,28 L60,6 L74,28 Z', fill: finHex }));
    svg.appendChild(svgEl('path', { d: 'M46,62 L60,84 L74,62 Z', fill: finHex }));
  } else if (speciesId === 'betta') {
    svg.appendChild(svgEl('path', { d: 'M38,32 Q50,8 70,28 Z', fill: finHex, opacity: 0.9 }));
    svg.appendChild(svgEl('path', { d: 'M34,58 Q50,84 72,62 Z', fill: finHex, opacity: 0.9 }));
  } else if (speciesId === 'puffer') {
    svg.appendChild(svgEl('path', { d: 'M40,26 Q48,14 58,24 Z', fill: finHex }));
  } else {
    svg.appendChild(svgEl('path', { d: 'M48,28 Q62,12 76,28 Z', fill: finHex }));
  }

  // Body shape
  if (speciesId === 'angelfish' || speciesId === 'discus') {
    svg.appendChild(svgEl('ellipse', { cx: 64, cy: 45, rx: 28, ry: 27, fill: bodyHex }));
  } else if (speciesId === 'puffer') {
    svg.appendChild(svgEl('ellipse', { cx: 62, cy: 45, rx: 28, ry: 25, fill: bodyHex }));
  } else if (speciesId === 'arowana') {
    svg.appendChild(svgEl('ellipse', { cx: 64, cy: 45, rx: 38, ry: 17, fill: bodyHex }));
  } else {
    svg.appendChild(svgEl('ellipse', { cx: 64, cy: 45, rx: 31, ry: 21, fill: bodyHex }));
  }

  // Species markings
  if (speciesId === 'clownfish' || speciesId === 'angelfish') {
    svg.appendChild(svgEl('rect', { x: 50, y: 24, width: 7, height: 42, rx: 3, fill: finHex, opacity: 0.9 }));
    svg.appendChild(svgEl('rect', { x: 69, y: 25, width: 6, height: 40, rx: 3, fill: finHex, opacity: 0.9 }));
  } else if (speciesId === 'tetra') {
    svg.appendChild(svgEl('rect', { x: 40, y: 40, width: 46, height: 6, rx: 3, fill: '#3bf8ff' }));
  } else if (speciesId === 'puffer') {
    svg.appendChild(svgEl('ellipse', { cx: 64, cy: 58, rx: 22, ry: 10, fill: accentHex, opacity: 0.85 }));
    [
      [48, 34, 3.2],
      [58, 28, 3.8],
      [66, 36, 3.0],
      [52, 43, 2.6],
      [72, 30, 3.2],
    ].forEach(([sx, sy, sr]) => {
      svg.appendChild(svgEl('circle', { cx: sx, cy: sy, r: sr, fill: '#121810', opacity: 0.9 }));
    });
  } else {
    svg.appendChild(svgEl('ellipse', { cx: 66, cy: 54, rx: 18, ry: 8, fill: accentHex, opacity: 0.55 }));
  }

  // Side fin
  svg.appendChild(svgEl('ellipse', { cx: 60, cy: 50, rx: 8, ry: 5, fill: finHex, opacity: 0.85 }));

  // Goofy cute eye + catchlight + blush + pouty smile
  const eyeX = speciesId === 'arowana' ? 86 : 80;
  svg.appendChild(svgEl('circle', { cx: eyeX, cy: 38, r: 7.5, fill: '#ffffff' }));
  svg.appendChild(svgEl('circle', { cx: eyeX + 2, cy: 38, r: 4.2, fill: '#11151c' }));
  svg.appendChild(svgEl('circle', { cx: eyeX + 3.2, cy: 36, r: 1.8, fill: '#ffffff' }));
  svg.appendChild(svgEl('ellipse', { cx: eyeX - 3, cy: 48, rx: 4, ry: 2.5, fill: '#ff8fa3', opacity: 0.75 }));
  svg.appendChild(svgEl('circle', {
    cx: speciesId === 'arowana' ? 99 : 92,
    cy: 48,
    r: 3.2,
    fill: 'none',
    stroke: '#ff92a5',
    'stroke-width': 2.2,
  }));

  return svg;
}

/**
 * Builds the 2D World Habitat Map highlighting the selected species' native waters.
 */
function buildWorldMapSvg(speciesId, isDiscovered) {
  const sp = FISH_SPECIES[speciesId];
  const svg = svgEl('svg', {
    viewBox: '0 0 360 180',
    class: 'world-map-svg',
    role: 'img',
    'aria-label': t('dex.mapCaption'),
  });

  // Ocean backdrop + subtle lat/lon grid
  svg.appendChild(svgEl('rect', { x: 0, y: 0, width: 360, height: 180, rx: 10, fill: '#082742' }));
  for (let y = 30; y < 180; y += 30) {
    svg.appendChild(svgEl('line', { x1: 0, y1: y, x2: 360, y2: y, stroke: 'rgba(120, 220, 255, 0.1)', 'stroke-width': 0.8 }));
  }
  for (let x = 45; x < 360; x += 45) {
    svg.appendChild(svgEl('line', { x1: x, y1: 0, x2: x, y2: 180, stroke: 'rgba(120, 220, 255, 0.1)', 'stroke-width': 0.8 }));
  }

  // Continents
  for (const d of WORLD_CONTINENT_PATHS) {
    svg.appendChild(svgEl('path', {
      d,
      fill: '#235978',
      stroke: 'rgba(145, 228, 255, 0.28)',
      'stroke-width': 0.9,
    }));
  }

  // Highlight habitat circles only if discovered
  if (isDiscovered && sp && Array.isArray(sp.habitatCoords)) {
    for (const loc of sp.habitatCoords) {
      svg.appendChild(svgEl('circle', {
        cx: loc.x,
        cy: loc.y,
        r: loc.r + 5,
        fill: 'rgba(62, 240, 168, 0.2)',
        class: 'map-pulse-outer',
      }));
      svg.appendChild(svgEl('circle', {
        cx: loc.x,
        cy: loc.y,
        r: loc.r,
        fill: 'rgba(255, 209, 71, 0.36)',
        stroke: '#ffd147',
        'stroke-width': 1.8,
      }));
      svg.appendChild(svgEl('circle', {
        cx: loc.x,
        cy: loc.y,
        r: 3.5,
        fill: '#3ef0a8',
      }));
    }
  }

  return svg;
}

/**
 * Manages the Pokémon-inspired Fishpedia & Achievements modal.
 */
export class FishpediaUI {
  constructor() {
    this.modal = document.getElementById('fishpedia-modal');
    this.btnOpen = document.getElementById('btn-fishpedia');
    this.btnClose = document.getElementById('btn-close-fishpedia');
    this.badgeDot = document.getElementById('fishpedia-dot');

    this.tabFishBtn = document.getElementById('dex-tab-fish');
    this.tabAchBtn = document.getElementById('dex-tab-ach');
    this.fishViewEl = document.getElementById('dex-fish-view');
    this.achViewEl = document.getElementById('dex-ach-view');

    this.progressBadgeEl = document.getElementById('dex-progress-badge');
    this.gridEl = document.getElementById('dex-species-grid');
    this.detailArtEl = document.getElementById('dex-detail-art');
    this.detailNumEl = document.getElementById('dex-detail-num');
    this.detailNameEl = document.getElementById('dex-detail-name');
    this.detailMetaEl = document.getElementById('dex-detail-meta');
    this.detailStoryEl = document.getElementById('dex-detail-story');
    this.detailLikesEl = document.getElementById('dex-detail-likes');
    this.detailHabitatEl = document.getElementById('dex-detail-habitat');
    this.detailMapEl = document.getElementById('dex-world-map');

    this.achSummaryEl = document.getElementById('ach-summary');
    this.achListEl = document.getElementById('ach-list');

    this.activeTab = 'fish';
    this.selectedSpeciesId = 'guppy';
    this.lastState = null;

    this._bindEvents();
  }

  _bindEvents() {
    this.btnOpen.addEventListener('click', () => {
      this.setUnreadBadge(false);
      if (this.lastState) this.render(this.lastState);
      this.modal.classList.remove('hidden');
    });

    const close = () => this.modal.classList.add('hidden');
    this.btnClose.addEventListener('click', close);
    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal) close();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !this.modal.classList.contains('hidden')) close();
    });

    this.tabFishBtn.addEventListener('click', () => this._switchTab('fish'));
    this.tabAchBtn.addEventListener('click', () => this._switchTab('ach'));
  }

  _switchTab(tab) {
    this.activeTab = tab;
    const isFish = tab === 'fish';
    this.tabFishBtn.classList.toggle('active', isFish);
    this.tabAchBtn.classList.toggle('active', !isFish);
    this.fishViewEl.classList.toggle('hidden', !isFish);
    this.achViewEl.classList.toggle('hidden', isFish);
    if (this.lastState) this.render(this.lastState);
  }

  setUnreadBadge(hasNew) {
    if (this.badgeDot) {
      this.badgeDot.classList.toggle('hidden', !hasNew);
    }
  }

  isOpen() {
    return !this.modal.classList.contains('hidden');
  }

  render(state) {
    this.lastState = state;
    const discovered = new Set(state.discoveredSpecies || []);
    const unlockedAch = new Set(state.achievements || []);
    const allSpecies = Object.values(FISH_SPECIES);

    if (this.activeTab === 'fish') {
      this.progressBadgeEl.textContent = t('dex.discovered', {
        count: discovered.size,
        total: allSpecies.length,
      });

      const tankCounts = {};
      for (const f of state.fish) {
        tankCounts[f.species] = (tankCounts[f.species] || 0) + 1;
      }

      this.gridEl.innerHTML = '';
      for (const sp of allSpecies) {
        const isKnown = discovered.has(sp.id);
        const card = document.createElement('button');
        card.type = 'button';
        card.className = `dex-slot${this.selectedSpeciesId === sp.id ? ' selected' : ''}${isKnown ? '' : ' undiscovered'}`;

        const numSpan = document.createElement('span');
        numSpan.className = 'dex-slot-num';
        numSpan.textContent = `#${sp.dexNo}`;

        const artWrap = document.createElement('div');
        artWrap.className = 'dex-slot-art';
        artWrap.appendChild(buildSpeciesArtSvg(sp.id));

        const nameSpan = document.createElement('span');
        nameSpan.className = 'dex-slot-name';
        nameSpan.textContent = isKnown ? t(`fish.${sp.id}.name`) : '???';

        card.append(numSpan, artWrap, nameSpan);
        card.addEventListener('click', () => {
          this.selectedSpeciesId = sp.id;
          this.render(this.lastState);
        });
        this.gridEl.appendChild(card);
      }

      // Render detail pane for selectedSpeciesId
      const sp = FISH_SPECIES[this.selectedSpeciesId] || allSpecies[0];
      const isKnown = discovered.has(sp.id);

      this.detailArtEl.innerHTML = '';
      this.detailArtEl.className = `dex-detail-art${isKnown ? '' : ' silhouette'}`;
      this.detailArtEl.appendChild(buildSpeciesArtSvg(sp.id));

      this.detailNumEl.textContent = `#${sp.dexNo}`;
      this.detailNameEl.textContent = isKnown ? t(`fish.${sp.id}.name`) : t('dex.unknownName');

      const ownedCount = tankCounts[sp.id] || 0;
      this.detailMetaEl.textContent = isKnown
        ? `${t('dex.basePrice', { cost: sp.cost, drop: sp.baseCoin })} • ${t('dex.ownedBadge', { count: ownedCount })}`
        : t('dex.notOwnedYet');

      this.detailStoryEl.textContent = isKnown ? t(`dex.${sp.id}.story`) : t('dex.unknownStory');
      this.detailLikesEl.textContent = isKnown ? t(`dex.${sp.id}.likes`) : t('dex.unknownLikes');
      this.detailHabitatEl.textContent = isKnown ? t(`dex.${sp.id}.habitat`) : t('dex.unknownHabitat');

      this.detailMapEl.innerHTML = '';
      this.detailMapEl.appendChild(buildWorldMapSvg(sp.id, isKnown));
    } else {
      this.progressBadgeEl.textContent = t('dex.achProgress', {
        count: unlockedAch.size,
        total: ACHIEVEMENTS.length,
      });
      this.achSummaryEl.textContent = t('dex.achProgress', {
        count: unlockedAch.size,
        total: ACHIEVEMENTS.length,
      });

      this.achListEl.innerHTML = '';
      for (const ach of ACHIEVEMENTS) {
        const isUnlocked = unlockedAch.has(ach.id);
        const item = document.createElement('div');
        item.className = `ach-card${isUnlocked ? ' unlocked' : ''}`;

        const icon = document.createElement('div');
        icon.className = 'ach-icon';
        icon.textContent = isUnlocked ? ach.emoji : '🔒';

        const body = document.createElement('div');
        body.className = 'ach-body';

        const title = document.createElement('div');
        title.className = 'ach-title';
        title.textContent = t(`ach.${ach.id}.name`);

        const desc = document.createElement('div');
        desc.className = 'ach-desc';
        desc.textContent = t(`ach.${ach.id}.desc`);

        body.append(title, desc);

        const right = document.createElement('div');
        right.className = 'ach-right';

        const reward = document.createElement('div');
        reward.className = 'ach-reward';
        reward.textContent = t('ach.reward', { reward: ach.reward });

        const status = document.createElement('div');
        status.className = `ach-status${isUnlocked ? ' done' : ''}`;
        status.textContent = isUnlocked ? t('ach.unlocked') : t('ach.locked');

        right.append(reward, status);
        item.append(icon, body, right);
        this.achListEl.appendChild(item);
      }
    }
  }
}
