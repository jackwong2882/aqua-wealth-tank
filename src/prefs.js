import { SUPPORTED_LANGS, detectSystemLang } from './i18n.js';

const PREFS_KEY = 'aquawealth_3d_prefs_v1';
const VALID_QUALITY = new Set(['high', 'low']);

export function createDefaultPrefs() {
  return {
    lang: detectSystemLang(),
    volume: 0.8,
    bgmEnabled: true,
    bgmVolume: 0.7,
    graphicsQuality: 'high',
    showFloatingText: true,
    showHints: true,
    showFishNames: true,
  };
}

export function sanitizePrefs(raw) {
  const defaults = createDefaultPrefs();
  if (!raw || typeof raw !== 'object') return defaults;

  const lang = SUPPORTED_LANGS.includes(raw.lang) ? raw.lang : defaults.lang;
  const volNum = Number(raw.volume);
  const volume = Number.isFinite(volNum) ? Math.max(0, Math.min(1, volNum)) : defaults.volume;
  const bgmEnabled =
    typeof raw.bgmEnabled === 'boolean' ? raw.bgmEnabled : defaults.bgmEnabled;
  const bgmVolNum = Number(raw.bgmVolume);
  const bgmVolume = Number.isFinite(bgmVolNum)
    ? Math.max(0, Math.min(1, bgmVolNum))
    : defaults.bgmVolume;
  const graphicsQuality = VALID_QUALITY.has(raw.graphicsQuality)
    ? raw.graphicsQuality
    : defaults.graphicsQuality;
  const showFloatingText =
    typeof raw.showFloatingText === 'boolean' ? raw.showFloatingText : defaults.showFloatingText;
  const showHints =
    typeof raw.showHints === 'boolean' ? raw.showHints : defaults.showHints;
  const showFishNames =
    typeof raw.showFishNames === 'boolean' ? raw.showFishNames : defaults.showFishNames;

  return {
    lang,
    volume,
    bgmEnabled,
    bgmVolume,
    graphicsQuality,
    showFloatingText,
    showHints,
    showFishNames,
  };
}

export function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return createDefaultPrefs();
    return sanitizePrefs(JSON.parse(raw));
  } catch {
    return createDefaultPrefs();
  }
}

export function savePrefs(prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(sanitizePrefs(prefs)));
  } catch {
    // Ignore storage quota errors
  }
}
