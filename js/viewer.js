// js/viewer.js
import { loadActiveItems } from './data.js';

const continentBanner = document.getElementById('continent-banner');
const detailPanel = document.getElementById('detail-panel');
const countLabel = document.getElementById('count-label');
const searchInput = document.getElementById('search-input');
const errorBox = document.getElementById('error-box');
const flagGrid = document.getElementById('flag-grid');

let activeDataset = null;
let allItems = [];
let selectedContinent = 'all';
let selectedItemId = null;

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function getAvailableContinents(items) {
  const seen = new Set();
  for (const item of items) {
    const continent = String(item.continent ?? '').trim();
    if (continent) seen.add(continent);
  }
  return ['all', ...Array.from(seen).sort((a, b) => a.localeCompare(b))];
}

function getFilteredItems() {
  const query = String(searchInput?.value ?? '').trim().toLowerCase();
  const continentTarget = selectedContinent.toLowerCase();

  return allItems.filter((item) => {
    if (activeDataset?.key === 'countries' && continentTarget !== 'all') {
      const itemContinent = String(item.continent ?? '').trim().toLowerCase();
      if (itemContinent !== continentTarget) return false;
    }

    if (!query) return true;

    const haystack = [
      item.name,
      item.capital,
      item.continent,
      item.primaryLanguage,
      item.stateFlower,
      item.stateBird,
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(query);
  });
}

function renderContinentBanner() {
  if (!continentBanner) return;

  if (activeDataset?.key !== 'countries') {
    continentBanner.hidden = true;
    continentBanner.innerHTML = '';
    return;
  }

  const continents = getAvailableContinents(allItems);
  continentBanner.hidden = continents.length <= 1;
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

function renderDetailPanel(item) {
  if (!detailPanel) return;

  if (!item) {
    detailPanel.innerHTML =
      '<p class="detail-placeholder">Click any flag card below to view its capital and details.</p>';
    return;
  }

  const extraRow = activeDataset?.hasStateSymbols
    ? `
      <p><strong>State Flower:</strong> ${escapeHtml(item.stateFlower || 'Unknown')}</p>
      <p><strong>State Bird:</strong> ${escapeHtml(item.stateBird || 'Unknown')}</p>
    `
    : `
      <p><strong>Continent:</strong> ${escapeHtml(item.continent || 'Unknown')}</p>
      <p><strong>Language:</strong> ${escapeHtml(item.primaryLanguage || 'Unknown')}</p>
    `;

  detailPanel.innerHTML = `
    <div class="detail-card">
      <div class="detail-media">
        <img src="${escapeHtml(item.flagSvg)}" alt="Flag of ${escapeHtml(item.name)}" />
        <img src="${escapeHtml(item.outlineSvg)}" alt="Outline of ${escapeHtml(item.name)}" />
      </div>
      <div class="detail-meta">
        <h2>${escapeHtml(item.name)}</h2>
        <p><strong>Capital:</strong> ${escapeHtml(item.capital || 'Unknown')}</p>
        ${extraRow}
      </div>
    </div>
  `;
}

function renderGrid() {
  if (!flagGrid || !countLabel) return;

  const filtered = getFilteredItems();
  const unit = filtered.length === 1 ? activeDataset.singular : activeDataset.plural;
  countLabel.textContent = `${filtered.length} ${unit}`;

  flagGrid.innerHTML = '';

  for (const item of filtered) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'flag-card';
    card.dataset.itemId = item.id;
    card.classList.toggle('is-selected', item.id === selectedItemId);

    card.innerHTML = `
      <img src="${escapeHtml(item.flagSvg)}" alt="Flag of ${escapeHtml(item.name)}" loading="lazy" />
      <span class="flag-card-name">${escapeHtml(item.name)}</span>
    `;

    card.addEventListener('click', () => {
      selectedItemId = item.id;
      flagGrid.querySelectorAll('.flag-card').forEach((el) => {
        el.classList.toggle('is-selected', el.dataset.itemId === selectedItemId);
      });
      renderDetailPanel(item);
    });

    flagGrid.appendChild(card);
  }
}

function bindEvents() {
  continentBanner?.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-continent]');
    if (!btn) return;
    selectedContinent = btn.dataset.continent || 'all';
    selectedItemId = null;
    renderContinentBanner();
    renderDetailPanel(null);
    renderGrid();
  });

  searchInput?.addEventListener('input', () => {
    renderGrid();
  });
}

async function init() {
  bindEvents();

  try {
    const { dataset, items } = await loadActiveItems();
    activeDataset = dataset;
    allItems = items;
    selectedContinent = 'all';

    if (errorBox) errorBox.hidden = true;
    renderContinentBanner();
    renderDetailPanel(null);
    renderGrid();
  } catch (err) {
    if (errorBox) {
      errorBox.hidden = false;
      errorBox.textContent = `Could not load data: ${err.message}`;
    }
  }
}

init();