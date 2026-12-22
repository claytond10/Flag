// js/viewer.js
import { loadActiveItems } from './data.js';
import {
  getAvailableContinents,
  filterByContinent,
  populateContinentSelect,
} from './continent-filter.js';

const gridEl = document.getElementById('viewer-grid') || document.querySelector('.viewer-grid');
const continentSelect = document.getElementById('continent-filter');
const continentBanner = document.getElementById('continent-banner');
const searchInput = document.getElementById('search-input');
const datasetBadge = document.getElementById('dataset-badge');
const countLabel = document.getElementById('viewer-count');
const errorBox = document.getElementById('error-box');

let activeDataset = {
  key: 'countries',
  label: 'World Countries',
  flagDir: './country-flags',
  outlineDir: './country-outlines',
};
let allItems = [];
let selectedContinent = 'all';
let searchQuery = '';

function showError(message) {
  if (!errorBox) return;
  errorBox.hidden = false;
  errorBox.style.display = 'block';
  errorBox.textContent = message;
}

function clearError() {
  if (!errorBox) return;
  errorBox.hidden = true;
  errorBox.style.display = 'none';
  errorBox.textContent = '';
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function getFilteredItems() {
  const byContinent = filterByContinent(allItems, selectedContinent, activeDataset?.key);
  const q = searchQuery.trim().toLowerCase();
  if (!q) return byContinent;

  return byContinent.filter((item) => {
    const name = String(item.name ?? item.country ?? item.state ?? '').toLowerCase();
    const capital = String(item.capital ?? '').toLowerCase();
    const continent = String(item.continent ?? '').toLowerCase();
    return name.includes(q) || capital.includes(q) || continent.includes(q);
  });
}

function renderContinentControls() {
  const showContinents = activeDataset?.key === 'countries';
  const continents = getAvailableContinents(allItems);

  if (continentSelect) {
    if (!showContinents || continents.length <= 1) {
      continentSelect.hidden = true;
    } else {
      continentSelect.hidden = false;
      populateContinentSelect(continentSelect, allItems, selectedContinent);
    }
  }

  if (continentBanner) {
    if (!showContinents || continents.length <= 1) {
      continentBanner.hidden = true;
      continentBanner.innerHTML = '';
    } else {
      continentBanner.hidden = false;
      continentBanner.innerHTML = '';
      for (const continent of continents) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'continent-btn';
        btn.dataset.continent = continent;
        btn.textContent = continent === 'all' ? 'All Continents' : continent;
        const isActive = continent.toLowerCase() === selectedContinent.toLowerCase();
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', String(isActive));
        continentBanner.appendChild(btn);
      }
    }
  }
}

function renderCards() {
  if (!gridEl) return;
  const items = getFilteredItems();
  gridEl.innerHTML = '';

  if (countLabel) {
    countLabel.textContent = `${items.length} ${items.length === 1 ? activeDataset.singular : activeDataset.plural}`;
  }

  if (items.length === 0) {
    gridEl.innerHTML = '<p class="empty-state">No matching entries found.</p>';
    return;
  }

  for (const item of items) {
    const label = item.name || item.country || item.state || item.id;
    const card = document.createElement('article');
    card.className = 'viewer-card';
    card.innerHTML = `
      <img
        src="${escapeHtml(item.flagSvg)}"
        alt="${escapeHtml(label)} flag"
        loading="lazy"
        onerror="this.replaceWith(Object.assign(document.createElement('span'), { className: 'flag-fallback', textContent: '${escapeHtml(label)}' }))"
      />
      <div class="viewer-card-body">
        <h2 class="viewer-card-title">${escapeHtml(label)}</h2>
        ${item.capital ? `<p class="viewer-card-meta">Capital: ${escapeHtml(item.capital)}</p>` : ''}
        ${item.continent ? `<p class="viewer-card-meta">${escapeHtml(item.continent)}</p>` : ''}
      </div>
    `;
    gridEl.appendChild(card);
  }
}

function bindEvents() {
  continentSelect?.addEventListener('change', () => {
    selectedContinent = continentSelect.value || 'all';
    renderContinentControls();
    renderCards();
  });

  continentBanner?.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-continent]');
    if (!btn) return;
    selectedContinent = btn.dataset.continent || 'all';
    renderContinentControls();
    renderCards();
  });

  searchInput?.addEventListener('input', () => {
    searchQuery = searchInput.value || '';
    renderCards();
  });
}

async function init() {
  clearError();
  bindEvents();

  try {
    const loaded = await loadActiveItems();
    if (loaded?.dataset) activeDataset = loaded.dataset;
    allItems = Array.isArray(loaded?.items) ? loaded.items : Array.isArray(loaded) ? loaded : [];
    selectedContinent = 'all';

    if (datasetBadge && activeDataset?.label) {
      datasetBadge.textContent = activeDataset.label;
    }

    renderContinentControls();
    renderCards();
  } catch (err) {
    showError(`Could not load viewer items: ${err?.message || err}`);
  }
}

init();