// js/continent-filter.js
export function normalizeContinent(value) {
  const raw = String(value ?? '').trim();
  if (!raw || raw.toLowerCase() === 'all') return 'all';
  return raw;
}

export function getAvailableContinents(items = []) {
  if (!Array.isArray(items)) return ['all'];
  const set = new Set();
  for (const item of items) {
    const c = String(item?.continent ?? '').trim();
    if (c) set.add(c);
  }
  return ['all', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
}

export function filterByContinent(items = [], selectedContinent = 'all', datasetKey = 'countries') {
  if (!Array.isArray(items)) return [];
  const target = normalizeContinent(selectedContinent);
  if (datasetKey !== 'countries' || target === 'all') {
    return items;
  }

  const targetLower = target.toLowerCase();
  return items.filter(
    (item) => String(item?.continent ?? '').trim().toLowerCase() === targetLower
  );
}

export function populateContinentSelect(selectEl, items = [], selectedValue = 'all') {
  if (!selectEl) return;
  const continents = getAvailableContinents(items);
  const current = normalizeContinent(selectedValue);

  selectEl.innerHTML = '';
  for (const c of continents) {
    const opt = document.createElement('option');
    opt.value = c;
    opt.textContent = c === 'all' ? 'All Continents' : c;
    opt.selected = c.toLowerCase() === current.toLowerCase();
    selectEl.appendChild(opt);
  }
}