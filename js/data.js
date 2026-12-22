// js/data.js
export const DATASETS = {
  countries: {
    key: 'countries',
    label: 'World Countries',
    singular: 'country',
    plural: 'countries',
    jsonPath: './countries.json',
    flagDir: './country-flags',
    outlineDir: './country-outlines',
    hasStateSymbols: false,
    hasLanguage: true,
  },
  states: {
    key: 'states',
    label: 'US States',
    singular: 'state',
    plural: 'states',
    jsonPath: './states.json',
    flagDir: './state-flags',
    outlineDir: './state-outlines',
    hasStateSymbols: true,
    hasLanguage: false,
  },
};

function normalizeItem(raw, dataset) {
  const id = String(raw.id ?? '').trim().toLowerCase();
  const name = String(raw.country ?? raw.state ?? raw.name ?? '').trim();

  return {
    ...raw,
    id,
    name,
    capital: String(raw.capital ?? 'Unknown').trim(),
    continent: String(raw.continent ?? '').trim(),
    primaryLanguage: String(raw.primaryLanguage ?? raw.language ?? '').trim(),
    stateFlower: String(raw.stateFlower ?? '').trim(),
    stateBird: String(raw.stateBird ?? '').trim(),
    flagSvg: String(raw.flagSvg ?? `${dataset.flagDir}/${id}.svg`)
      .replace('./flags/', './country-flags/')
      .trim(),
    outlineSvg: String(raw.outlineSvg ?? `${dataset.outlineDir}/${id}.svg`).trim(),
  };
}

export function getActiveDatasetKey() {
  const params = new URLSearchParams(window.location.search);
  const requested = (params.get('dataset') || '').toLowerCase();
  if (requested === 'states' || requested === 'state') {
    return 'states';
  }
  return 'countries';
}

export async function loadActiveItems() {
  const key = getActiveDatasetKey();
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