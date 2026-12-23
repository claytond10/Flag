// js/ui-shared.js
import { getAvailableContinents } from './continent-filter.js';

export const ROOT_URL = new URL('../', import.meta.url);
export const rootAsset = (relPath) =>
  new URL(String(relPath || '').replace(/^\.?\//, ''), ROOT_URL).href;

export const CONTINENT_OUTLINE_DIR = rootAsset('data/continent-outlines');

export const DEFAULT_DATASET = {
  key: 'countries',
  label: 'World Countries',
  singular: 'country',
  plural: 'countries',
  flagDir: rootAsset('data/country-flags'),
  outlineDir: rootAsset('data/country-outlines'),
};

export const escapeHtml = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

export const toLowerSlug = (value) =>
  String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const shuffle = (list) => {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

export const formatList = (value) =>
  Array.isArray(value)
    ? value.map((v) => String(v ?? '').trim()).filter(Boolean).join(', ')
    : String(value ?? '').trim();

export function resolveAssetPath(value, fallbackDir, id) {
  const raw = String(value ?? '').trim();
  if (raw && !/^file:/i.test(raw)) {
    if (/^(https?:|data:|blob:)/i.test(raw)) return raw;
    return rootAsset(raw);
  }
  return id ? `${fallbackDir}/${id}.svg` : '';
}

export function getContinentOutlinePaths(continent) {
  const slug = toLowerSlug(continent);
  const compact = slug.replace(/-/g, '');
  return {
    primary: slug ? `${CONTINENT_OUTLINE_DIR}/${slug}.svg` : '',
    fallback: compact && compact !== slug ? `${CONTINENT_OUTLINE_DIR}/${compact}.svg` : '',
  };
}

export function unpackLoadedDataset(loaded) {
  const fallback = { ...DEFAULT_DATASET };
  if (Array.isArray(loaded)) {
    return { dataset: fallback, rawItems: loaded };
  }
  if (loaded && Array.isArray(loaded.items)) {
    const d = loaded.dataset || {};
    return {
      dataset: {
        ...fallback,
        ...d,
        singular: d.singular || (d.key === 'states' ? 'state' : 'country'),
        plural: d.plural || (d.key === 'states' ? 'states' : 'countries'),
        flagDir: d.flagDir ? rootAsset(d.flagDir) : fallback.flagDir,
        outlineDir: d.outlineDir ? rootAsset(d.outlineDir) : fallback.outlineDir,
      },
      rawItems: loaded.items,
    };
  }
  throw new Error('Unexpected return value from loadActiveItems().');
}

export function renderContinentBar(barEl, { items, datasetKey, selectedContinent }) {
  if (!barEl) return;
  barEl.innerHTML = '';

  const continents = datasetKey === 'countries' ? getAvailableContinents(items) : [];
  if (!Array.isArray(continents) || continents.length <= 1) {
    barEl.hidden = true;
    return;
  }

  barEl.hidden = false;
  for (const continent of continents) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'continent-btn';
    btn.dataset.continent = continent;

    const active = String(continent).toLowerCase() === String(selectedContinent).toLowerCase();
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));

    if (continent === 'all') {
      btn.textContent = 'All Continents';
    } else {
      const { primary, fallback } = getContinentOutlinePaths(continent);
      const fallbackLiteral = escapeHtml(JSON.stringify(fallback));
      const onError = fallback
        ? `if(!this.dataset.triedFallback){this.dataset.triedFallback='1';this.src=${fallbackLiteral};}else{this.remove();}`
        : `this.remove();`;
      btn.innerHTML = `<img class="continent-outline-icon" src="${escapeHtml(primary)}" alt="${escapeHtml(continent)} outline" onerror="${onError}" /><span>${escapeHtml(continent)}</span>`;
    }
    barEl.appendChild(btn);
  }
}

export function setErrorBox(el, message) {
  if (!el) return;
  if (!message) {
    el.hidden = true;
    el.style.display = 'none';
    el.textContent = '';
    return;
  }
  el.hidden = false;
  el.style.display = 'block';
  el.textContent = message;
}