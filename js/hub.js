// js/hub.js
import {
  DATASETS,
  THEMES,
  getActiveDatasetKey,
  setActiveDatasetKey,
  getActiveThemeKey,
  setActiveThemeKey,
} from './data.js';

const STORAGE_KEY = 'flag_hub_order_v1';

const DEFAULT_ITEMS = [
  {
    id: 'match',
    kind: 'Game',
    title: 'Flag Match',
    description: 'Flip and match flags on 4×4, 6×6, 8×8, or 10×10 grids with 12 selectable card backs.',
    href: './match.html',
  },
  {
    id: 'viewer',
    kind: 'Reference',
    title: 'Flag Viewer',
    description: 'Browse all flags in a grid and click any entry to inspect its capital and details.',
    href: './viewer.html',
  },
  {
    id: 'quiz',
    kind: 'Game',
    title: 'Flag Quiz',
    description: 'Identify the name or capital city from each displayed flag.',
    href: './quiz.html',
  },
];

const listEl = document.getElementById('launcher-list');
const resetBtn = document.getElementById('reset-order-btn');
const datasetSwitcherEl = document.getElementById('dataset-switcher');
const activeDatasetNameEl = document.getElementById('active-dataset-name');
const datasetHelpEl = document.getElementById('dataset-help');
const themeSwitcherEl = document.getElementById('theme-switcher');
const activeThemeNameEl = document.getElementById('active-theme-name');
const themeHelpEl = document.getElementById('theme-help');

let activeDatasetKey = getActiveDatasetKey();
let activeThemeKey = getActiveThemeKey();

function loadOrderedItems() {
  try {
    const savedIds = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(savedIds) || savedIds.length === 0) {
      return [...DEFAULT_ITEMS];
    }
    const map = new Map(DEFAULT_ITEMS.map((item) => [item.id, item]));
    const ordered = [];
    for (const id of savedIds) {
      if (map.has(id)) {
        ordered.push(map.get(id));
        map.delete(id);
      }
    }
    for (const leftover of map.values()) {
      ordered.push(leftover);
    }
    return ordered;
  } catch {
    return [...DEFAULT_ITEMS];
  }
}

let items = loadOrderedItems();

function saveOrder() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items.map((item) => item.id)));
}

function moveItem(index, delta) {
  const nextIndex = index + delta;
  if (nextIndex < 0 || nextIndex >= items.length) return;
  const copy = [...items];
  const [moved] = copy.splice(index, 1);
  copy.splice(nextIndex, 0, moved);
  items = copy;
  saveOrder();
  render();
}

function renderDatasetBanner() {
  const ds = DATASETS[activeDatasetKey] ?? DATASETS.countries;
  activeDatasetNameEl.textContent = ds.label;
  datasetHelpEl.textContent = `All pages will use ${ds.label} (${ds.jsonPath}).`;

  datasetSwitcherEl.querySelectorAll('button[data-dataset]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.dataset === ds.key);
  });
}

function renderThemeBanner() {
  const theme = THEMES[activeThemeKey] ?? THEMES.ocean;
  activeThemeNameEl.textContent = theme.label;
  themeHelpEl.textContent = theme.description;

  themeSwitcherEl.querySelectorAll('button[data-theme-choice]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.themeChoice === theme.key);
  });
}

function render() {
  renderDatasetBanner();
  renderThemeBanner();
  listEl.replaceChildren();

  items.forEach((item, index) => {
    const card = document.createElement('article');
    card.className = 'launcher-card';

    const top = document.createElement('div');
    const badge = document.createElement('span');
    badge.className = 'launcher-kind';
    badge.textContent = item.kind;

    const title = document.createElement('h2');
    title.textContent = item.title;

    const desc = document.createElement('p');
    desc.textContent = item.description;
    top.append(badge, title, desc);

    const footer = document.createElement('div');
    footer.className = 'launcher-footer';

    const openLink = document.createElement('a');
    openLink.className = 'open-link';
    openLink.href = item.href;
    openLink.textContent = `Open ${item.title}`;

    const reorder = document.createElement('div');
    reorder.className = 'reorder-btns';

    const upBtn = document.createElement('button');
    upBtn.type = 'button';
    upBtn.textContent = '↑';
    upBtn.title = 'Move up';
    upBtn.setAttribute('aria-label', `Move ${item.title} up`);
    upBtn.disabled = index === 0;
    upBtn.addEventListener('click', () => moveItem(index, -1));

    const downBtn = document.createElement('button');
    downBtn.type = 'button';
    downBtn.textContent = '↓';
    downBtn.title = 'Move down';
    downBtn.setAttribute('aria-label', `Move ${item.title} down`);
    downBtn.disabled = index === items.length - 1;
    downBtn.addEventListener('click', () => moveItem(index, 1));

    reorder.append(upBtn, downBtn);
    footer.append(openLink, reorder);
    card.append(top, footer);
    listEl.append(card);
  });
}

datasetSwitcherEl.addEventListener('click', (event) => {
  const btn = event.target.closest('button[data-dataset]');
  if (!btn) return;
  activeDatasetKey = setActiveDatasetKey(btn.dataset.dataset);
  render();
});

themeSwitcherEl.addEventListener('click', (event) => {
  const btn = event.target.closest('button[data-theme-choice]');
  if (!btn) return;
  activeThemeKey = setActiveThemeKey(btn.dataset.themeChoice);
  render();
});

resetBtn.addEventListener('click', () => {
  localStorage.removeItem(STORAGE_KEY);
  items = [...DEFAULT_ITEMS];
  render();
});

render();