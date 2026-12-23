// js/data.js
export const STORAGE_DATASET_KEY = 'flagsApp.dataset';

const ROOT_URL = new URL('../', import.meta.url);
const rootUrl = (relPath) => new URL(String(relPath).replace(/^\.?\//, ''), ROOT_URL).href;

export const DATASETS = {
  countries: {
    key: 'countries',
    label: 'World Countries',
    singular: 'country',
    plural: 'countries',
    jsonPath: rootUrl('countries.json'),
    flagDir: rootUrl('country-flags'),
    outlineDir: rootUrl('country-outlines'),
    hasStateSymbols: false,
    hasLanguage: true,
  },
  states: {
    key: 'states',
    label: 'US States',
    singular: 'state',
    plural: 'states',
    jsonPath: rootUrl('states.json'),
    flagDir: rootUrl('state-flags'),
    outlineDir: rootUrl('state-outlines'),
    hasStateSymbols: true,
    hasLanguage: false,
  },
};

export function normalizeDatasetKey(raw) {
  const val = String(raw ?? '').trim().toLowerCase();
  if (val === 'states' || val === 'state') return 'states';
  if (val === 'countries' || val === 'country') return 'countries';
  return null;
}

export function getSavedDatasetKey() {
  try {
    return normalizeDatasetKey(window.localStorage.getItem(STORAGE_DATASET_KEY));
  } catch (_) {
    return null;
  }
}

export function saveDatasetKey(key) {
  const normalized = normalizeDatasetKey(key) || 'countries';
  try {
    window.localStorage.setItem(STORAGE_DATASET_KEY, normalized);
  } catch (_) {
    // Ignore storage quota/privacy mode errors
  }
  return normalized;
}

export function getActiveDatasetKey() {
  const params = new URLSearchParams(window.location.search);
  const fromQuery = normalizeDatasetKey(params.get('dataset'));
  if (fromQuery) return fromQuery;

  const fromStorage = getSavedDatasetKey();
  if (fromStorage) return fromStorage;

  return 'countries';
}

function normalizeItem(raw, dataset) {
  const id = String(raw.id ?? '').trim().toLowerCase();
  const name = String(raw.country ?? raw.state ?? raw.name ?? '').trim();

  const rawFlag = raw.flagSvg != null
    ? String(raw.flagSvg).replace('./flags/', './country-flags/').trim()
    : `${dataset.flagDir}/${id}.svg`;

  const rawOutline = raw.outlineSvg != null
    ? String(raw.outlineSvg).replace('./flags/', './country-flags/').trim()
    : `${dataset.outlineDir}/${id}.svg`;

  return {
    ...raw,
    id,
    name,
    capital: String(raw.capital ?? 'Unknown').trim(),
    continent: String(raw.continent ?? '').trim(),
    primaryLanguage: String(raw.primaryLanguage ?? raw.language ?? '').trim(),
    stateFlower: String(raw.stateFlower ?? '').trim(),
    stateBird: String(raw.stateBird ?? '').trim(),
    flagSvg: /^(https?:|data:|blob:)/i.test(rawFlag) ? rawFlag : rootUrl(rawFlag),
    outlineSvg: /^(https?:|data:|blob:)/i.test(rawOutline) ? rawOutline : rootUrl(rawOutline),
  };
}

export async function loadActiveItems(overrideKey = null) {
  const key = normalizeDatasetKey(overrideKey) || getActiveDatasetKey();
  const dataset = DATASETS[key];
  const res = await fetch(dataset.jsonPath, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} loading ${dataset.jsonPath}`);
  }
  const data = await res.json();
  if (!Array.isArray(data)) {
    throw new Error(`${dataset.jsonPath} did not return an array`);
  }
  return {
    dataset,
    items: data.map((row) => normalizeItem(row, dataset)),
  };
}