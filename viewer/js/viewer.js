// viewer/js/viewer.js
import { loadActiveItems } from '../../js/data.js';
import { getAvailableContinents, filterByContinent } from '../../js/continent-filter.js';

const ROOT_URL = new URL('../../', import.meta.url);
const rootAsset = (relPath) =>
  new URL(String(relPath || '').replace(/^\.?\//, ''), ROOT_URL).href;

const CONTINENT_OUTLINE_DIR = rootAsset('data/continent-outlines');

const gridEl =
  document.getElementById('flag-grid') ||
  document.getElementById('viewer-grid') ||
  document.getElementById('cards-grid') ||
  document.getElementById('entries-grid') ||
  document.querySelector('.flag-grid') ||
  document.querySelector('.viewer-grid') ||
  document.querySelector('.cards-grid');

const detailEl =
  document.getElementById('flag-detail') ||
  document.getElementById('viewer-detail') ||
  document.getElementById('detail-panel') ||
  document.getElementById('detail-box') ||
  document.querySelector('.flag-detail') ||
  document.querySelector('.viewer-detail');

const continentBarEl =
  document.getElementById('continent-banner') ||
  document.getElementById('continent-filter') ||
  document.querySelector('.continent-banner') ||
  document.querySelector('.continent-filter');

const searchInputEl =
  document.getElementById('flag-search') ||
  document.getElementById('viewer-search') ||
  document.getElementById('filter-input') ||
  document.getElementById('search-input') ||
  document.querySelector('input[type="search"]') ||
  document.querySelector('input[type="text"]');

const countEls = Array.from(
  document.querySelectorAll(
    '#count-label, #entries-count, #viewer-count, #flag-count, #count-badge, .count-label, .entries-count, .viewer-count, .flag-count, [data-count]'
  )
);

const datasetBadgeEl =
  document.getElementById('dataset-badge') ||
  document.querySelector('.dataset-badge');

const errorBoxEl =
  document.getElementById('error-box') ||
  document.querySelector('.error-box');

let activeDataset = {
  key: 'countries',
  label: 'World Countries',
  flagDir: rootAsset('data/country-flags'),
  outlineDir: rootAsset('data/country-outlines'),
};

let allItems = [];
let selectedContinent = 'all';
let searchQuery = '';
let selectedItemId = null;

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function toLowerSlug(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function getContinentOutlinePaths(continent) {
  const slug = toLowerSlug(continent);
  const compact = slug.replace(/-/g, '');
  const primary = slug ? `${CONTINENT_OUTLINE_DIR}/${slug}.svg` : '';
  const fallback = compact && compact !== slug ? `${CONTINENT_OUTLINE_DIR}/${compact}.svg` : '';
  return { primary, fallback };
}

function formatList(value) {
  if (Array.isArray(value)) {
    return value.map((v) => String(v ?? '').trim()).filter(Boolean).join(', ');
  }
  return String(value ?? '').trim();
}

function showError(message) {
  console.error('[Flag Viewer]', message);
  if (errorBoxEl) {
    errorBoxEl.hidden = false;
    errorBoxEl.style.display = 'block';
    errorBoxEl.textContent = message;
  }
}

function clearError() {
  if (!errorBoxEl) return;
  errorBoxEl.hidden = true;
  errorBoxEl.style.display = 'none';
  errorBoxEl.textContent = '';
}

function resolveAssetPath(value, fallbackDir, id) {
  const raw = String(value ?? '').trim();
  if (raw) {
    if (/^(https?:|data:|blob:)/i.test(raw)) return raw;
    return rootAsset(raw);
  }
  return `${fallbackDir}/${id}.svg`;
}

function normalizeItem(raw) {
  const id = String(raw?.id ?? '').trim().toLowerCase();
  const name = String(raw?.name ?? raw?.country ?? raw?.state ?? id).trim();
  const continent = String(raw?.continent ?? '').trim();
  const capital = formatList(raw?.capital);
  const language = formatList(raw?.language ?? raw?.languages);
  const flagDir = activeDataset?.flagDir
    ? rootAsset(activeDataset.flagDir)
    : rootAsset('data/country-flags');
  const outlineDir = activeDataset?.outlineDir
    ? rootAsset(activeDataset.outlineDir)
    : rootAsset('data/country-outlines');

  return {
    ...raw,
    id,
    name,
    continent,
    capital,
    language,
    flagSvg: resolveAssetPath(raw?.flagSvg, flagDir, id),
    outlineSvg: resolveAssetPath(raw?.outlineSvg, outlineDir, id),
  };
}

function getFilteredItems() {
  const byContinent = filterByContinent(allItems, selectedContinent, activeDataset?.key);
  const q = searchQuery.trim().toLowerCase();
  if (!q) return byContinent;

  return byContinent.filter((item) => {
    const hay = `${item.name} ${item.id} ${item.continent} ${item.capital} ${item.language}`.toLowerCase();
    return hay.includes(q);
  });
}

function updateCount(count) {
  const text = `${count} ${count === 1 ? 'entry' : 'entries'}`;
  for (const el of countEls) {
    el.textContent = text;
  }

  if (countEls.length === 0) {
    const candidates = Array.from(document.querySelectorAll('span, div, p'));
    for (const el of candidates) {
      if (el.children.length === 0 && /\d+\s+entr(y|ies)/i.test(el.textContent || '')) {
        el.textContent = text;
      }
    }
  }
}

function renderContinentBar() {
  if (!continentBarEl) return;

  if (activeDataset?.key !== 'countries') {
    continentBarEl.hidden = true;
    continentBarEl.innerHTML = '';
    return;
  }

  const continents = getAvailableContinents(allItems);
  if (!Array.isArray(continents) || continents.length <= 1) {
    continentBarEl.hidden = true;
    continentBarEl.innerHTML = '';
    return;
  }

  continentBarEl.hidden = false;
  continentBarEl.innerHTML = '';

  for (const continent of continents) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'continent-btn';
    btn.dataset.continent = continent;

    const isActive = String(continent).toLowerCase() === String(selectedContinent).toLowerCase();
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));

    if (continent === 'all') {
      btn.textContent = 'All Continents';
    } else {
      const { primary, fallback } = getContinentOutlinePaths(continent);
      const onErrorCode = fallback
        ? `if (!this.dataset.triedFallback) { this.dataset.triedFallback = '1'; this.src = '${escapeHtml(fallback)}'; } else { this.remove(); }`
        : `this.remove();`;

      btn.innerHTML = `
        <img
          class="continent-outline-icon"
          src="${escapeHtml(primary)}"
          alt="${escapeHtml(continent)} outline"
          onerror="${onErrorCode}"
        />
        <span>${escapeHtml(continent)}</span>
      `;
    }

    continentBarEl.appendChild(btn);
  }
}

function renderDetail(item) {
  if (!detailEl) return;

  if (!item) {
    detailEl.innerHTML = '<p class="detail-placeholder">Click any flag card below to view its capital and details.</p>';
    return;
  }

  detailEl.innerHTML = `
    <div class="detail-card">
      <div class="detail-media">
        <img
          class="detail-flag"
          src="${escapeHtml(item.flagSvg)}"
          alt="${escapeHtml(item.name)} flag"
          onerror="this.style.display='none'"
        />
        <img
          class="detail-outline"
          src="${escapeHtml(item.outlineSvg)}"
          alt="${escapeHtml(item.name)} outline"
          onerror="this.style.display='none'"
        />
      </div>
      <div class="detail-meta">
        <h2 class="detail-title">${escapeHtml(item.name)}</h2>
        ${item.capital ? `<p class="detail-row"><strong>Capital:</strong> ${escapeHtml(item.capital)}</p>` : ''}
        ${item.language ? `<p class="detail-row"><strong>Language:</strong> ${escapeHtml(item.language)}</p>` : ''}
        ${item.continent ? `<p class="detail-row"><strong>Continent:</strong> ${escapeHtml(item.continent)}</p>` : ''}
      </div>
    </div>
  `;
}

function renderGrid() {
  if (!gridEl) return;

  const items = getFilteredItems();
  gridEl.innerHTML = '';
  updateCount(items.length);

  if (items.length === 0) {
    gridEl.innerHTML = '<p class="viewer-empty">No entries match the current filter.</p>';
    return;
  }

  const fragment = document.createDocumentFragment();

  for (const item of items) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'flag-card';
    card.dataset.id = item.id;

    const isSelected = item.id === selectedItemId;
    card.classList.toggle('is-selected', isSelected);
    card.setAttribute('aria-pressed', String(isSelected));

    card.innerHTML = `
      <span class="flag-card-thumb">
        <img
          src="${escapeHtml(item.flagSvg)}"
          alt="${escapeHtml(item.name)} flag"
          loading="lazy"
          onerror="this.replaceWith(Object.assign(document.createElement('span'), { className: 'flag-card-fallback', textContent: '${escapeHtml(item.name)}' }))"
        />
      </span>
      <span class="flag-card-name">${escapeHtml(item.name)}</span>
    `;

    card.addEventListener('click', () => {
      selectedItemId = item.id;
      gridEl.querySelectorAll('.flag-card').forEach((el) => {
        const active = el.dataset.id === selectedItemId;
        el.classList.toggle('is-selected', active);
        el.setAttribute('aria-pressed', String(active));
      });
      renderDetail(item);
    });

    fragment.appendChild(card);
  }

  gridEl.appendChild(fragment);

  if (selectedItemId) {
    const current = items.find((i) => i.id === selectedItemId);
    if (current) {
      renderDetail(current);
    } else {
      selectedItemId = null;
      renderDetail(null);
    }
  }
}

function bindEvents() {
  continentBarEl?.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-continent]');
    if (!btn) return;
    selectedContinent = btn.dataset.continent || 'all';
    renderContinentBar();
    renderGrid();
  });

  searchInputEl?.addEventListener('input', (event) => {
    searchQuery = event.target?.value || '';
    renderGrid();
  });
}

async function init() {
  clearError();
  updateCount(0);
  renderDetail(null);

  if (!gridEl) {
    showError('Could not find the flag viewer grid container in the DOM.');
    return;
  }

  bindEvents();

  try {
    const loaded = await loadActiveItems();

    if (Array.isArray(loaded)) {
      allItems = loaded.map(normalizeItem).filter((item) => item.id);
    } else if (loaded && Array.isArray(loaded.items)) {
      if (loaded.dataset) {
        activeDataset = {
          ...activeDataset,
          ...loaded.dataset,
          flagDir: loaded.dataset.flagDir ? rootAsset(loaded.dataset.flagDir) : activeDataset.flagDir,
          outlineDir: loaded.dataset.outlineDir
            ? rootAsset(loaded.dataset.outlineDir)
            : activeDataset.outlineDir,
        };
      }
      allItems = loaded.items.map(normalizeItem).filter((item) => item.id);
    } else {
      throw new Error('Unexpected return value from loadActiveItems().');
    }

    if (datasetBadgeEl && activeDataset?.label) {
      datasetBadgeEl.textContent = activeDataset.label;
    }

    renderContinentBar();
    renderGrid();
  } catch (err) {
    showError(`Failed to load Flag Viewer items: ${err?.message || err}`);
    updateCount(0);
  }
}

init();