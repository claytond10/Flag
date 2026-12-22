// js/data.js
const DATASET_STORAGE_KEY = 'flag_app_dataset_v1';
const THEME_STORAGE_KEY = 'flag_app_theme_v1';

export const THEMES = {
  ocean: {
    key: 'ocean',
    label: 'Ocean & Teal',
    description: 'Cool sky, royal blue, and teal accents.',
  },
  sunset: {
    key: 'sunset',
    label: 'Sunset & Coral',
    description: 'Warm amber, coral, and rose tones.',
  },
  meadow: {
    key: 'meadow',
    label: 'Meadow & Lime',
    description: 'Fresh emerald, mint, and citrus highlights.',
  },
  berry: {
    key: 'berry',
    label: 'Berry & Plum',
    description: 'Rich violet, magenta, and soft lavender.',
  },
};

export function getActiveThemeKey() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved && Object.prototype.hasOwnProperty.call(THEMES, saved)) {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'ocean';
}

export function setActiveThemeKey(key) {
  const validKey = Object.prototype.hasOwnProperty.call(THEMES, key) ? key : 'ocean';
  try {
    localStorage.setItem(THEME_STORAGE_KEY, validKey);
  } catch {
    // Ignore storage errors
  }
  applyTheme(validKey);
  return validKey;
}

export function applyTheme(key = getActiveThemeKey()) {
  const validKey = Object.prototype.hasOwnProperty.call(THEMES, key) ? key : 'ocean';
  document.documentElement.setAttribute('data-theme', validKey);
  return validKey;
}

applyTheme();

export const DATASETS = {
  countries: {
    key: 'countries',
    label: 'World Countries',
    singular: 'country',
    plural: 'countries',
    jsonPath: './countries.json',
    defaultFolder: './flags',
    hasLanguage: true,
    hasStateSymbols: false,
  },
  states: {
    key: 'states',
    label: 'US States',
    singular: 'state',
    plural: 'states',
    jsonPath: './states.json',
    defaultFolder: './state-flags',
    hasLanguage: false,
    hasStateSymbols: true,
  },
};

export function getActiveDatasetKey() {
  try {
    const saved = localStorage.getItem(DATASET_STORAGE_KEY);
    if (saved && Object.prototype.hasOwnProperty.call(DATASETS, saved)) {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'countries';
}

export function setActiveDatasetKey(key) {
  const validKey = Object.prototype.hasOwnProperty.call(DATASETS, key) ? key : 'countries';
  try {
    localStorage.setItem(DATASET_STORAGE_KEY, validKey);
  } catch {
    // Ignore storage errors
  }
  return validKey;
}

export function getActiveDataset() {
  return DATASETS[getActiveDatasetKey()];
}

export function normalizeItem(item, index = 0, dataset = getActiveDataset()) {
  const id = String(item.id ?? item.code ?? index).trim();
  const name = String(item.state ?? item.country ?? item.name ?? id).trim();
  const capital = String(item.capital ?? 'Unknown').trim() || 'Unknown';
  const rawLang = item.primaryLanguage ?? item.language ?? '';
  const primaryLanguage = String(rawLang).trim();
  const stateFlower = String(item.stateFlower ?? item.flower ?? '').trim();
  const stateBird = String(item.stateBird ?? item.bird ?? '').trim();
  const flagSvg = String(
    item.flagSvg ?? `${dataset.defaultFolder}/${id.toLowerCase()}.svg`
  ).trim();

  return {
    id,
    name,
    capital,
    primaryLanguage,
    stateFlower,
    stateBird,
    flagSvg,
  };
}

export async function loadActiveItems(overrideKey = null) {
  const dataset = overrideKey ? DATASETS[overrideKey] ?? DATASETS.countries : getActiveDataset();
  const response = await fetch(`${dataset.jsonPath}?t=${Date.now()}`, {
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} loading ${dataset.jsonPath}`);
  }
  const raw = await response.json();
  if (!Array.isArray(raw)) {
    throw new Error(`${dataset.jsonPath} must contain a JSON array`);
  }
  return {
    dataset,
    items: raw.map((item, idx) => normalizeItem(item, idx, dataset)),
  };
}