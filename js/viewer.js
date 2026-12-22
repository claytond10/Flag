// js/viewer.js
import { DATASETS, loadActiveItems } from './data.js';

const state = {
  dataset: DATASETS.countries,
  items: [],
  filterText: '',
  selectedId: null,
  error: null,
};

const els = {
  detailPanel: document.getElementById('detail-panel'),
  countLabel: document.getElementById('count-label'),
  searchInput: document.getElementById('search-input'),
  errorBox: document.getElementById('error-box'),
  flagGrid: document.getElementById('flag-grid'),
};

function getFilteredItems() {
  const q = state.filterText.trim().toLowerCase();
  if (!q) return state.items;
  return state.items.filter(
    (item) =>
      item.name.toLowerCase().includes(q) ||
      item.capital.toLowerCase().includes(q) ||
      item.primaryLanguage.toLowerCase().includes(q) ||
      item.id.toLowerCase().includes(q)
  );
}

function renderDetail() {
  const selected = state.items.find((item) => item.id === state.selectedId);
  els.detailPanel.replaceChildren();

  if (!selected) {
    const p = document.createElement('p');
    p.className = 'detail-placeholder';
    p.textContent = `Click any ${state.dataset.singular} flag card below to view its capital${
      state.dataset.hasLanguage ? ' and primary language' : ''
    }.`;
    els.detailPanel.append(p);
    return;
  }

  const wrap = document.createElement('div');
  wrap.className = 'detail-content';

  const img = document.createElement('img');
  img.className = 'detail-flag';
  img.src = selected.flagSvg;
  img.alt = `${selected.name} flag`;

  const meta = document.createElement('div');
  meta.className = 'detail-meta';

  const title = document.createElement('h2');
  title.textContent = selected.name;

  const facts = document.createElement('div');
  facts.className = 'detail-facts';

  const capSpan = document.createElement('span');
  const capStrong = document.createElement('strong');
  capStrong.textContent = 'Capital: ';
  capSpan.append(capStrong, selected.capital);
  facts.append(capSpan);

  if (state.dataset.hasLanguage && selected.primaryLanguage) {
    const langSpan = document.createElement('span');
    const langStrong = document.createElement('strong');
    langStrong.textContent = 'Primary Language: ';
    langSpan.append(langStrong, selected.primaryLanguage);
    facts.append(langSpan);
  }

  meta.append(title, facts);
  wrap.append(img, meta);
  els.detailPanel.append(wrap);
}

function renderGrid() {
  const visible = getFilteredItems();
  els.countLabel.textContent = `${visible.length} of ${state.items.length} ${state.dataset.plural} (${state.dataset.label})`;

  if (state.error) {
    els.errorBox.textContent = state.error;
    els.errorBox.hidden = false;
  } else {
    els.errorBox.textContent = '';
    els.errorBox.hidden = true;
  }

  els.flagGrid.replaceChildren();
  for (const item of visible) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'country-card';
    btn.classList.toggle('selected', item.id === state.selectedId);
    btn.setAttribute('aria-pressed', String(item.id === state.selectedId));
    btn.addEventListener('click', () => {
      state.selectedId = item.id;
      renderDetail();
      renderGrid();
    });

    const img = document.createElement('img');
    img.src = item.flagSvg;
    img.alt = `${item.name} flag`;

    const name = document.createElement('span');
    name.className = 'country-name';
    name.textContent = item.name;

    btn.append(img, name);
    els.flagGrid.append(btn);
  }
}

els.searchInput.addEventListener('input', (event) => {
  state.filterText = event.target.value;
  renderGrid();
});

loadActiveItems()
  .then(({ dataset, items }) => {
    state.dataset = dataset;
    state.items = items;
    document.title = `Flag Viewer — ${dataset.label}`;
    els.searchInput.placeholder = dataset.hasLanguage
      ? 'Filter by country, capital, or language...'
      : 'Filter by state or capital...';
    renderDetail();
    renderGrid();
  })
  .catch((err) => {
    state.error = `Could not load ${state.dataset.jsonPath} (${err.message}).`;
    renderGrid();
  });