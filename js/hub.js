// js/hub.js
import {
  DATASETS,
  getActiveDatasetKey,
  normalizeDatasetKey,
  saveDatasetKey,
} from './data.js';

const STORAGE_ORDER_KEY = 'flagsApp.launcherOrder';
const STORAGE_THEME_KEY = 'flagsApp.theme';

const DEFAULT_CARDS = [
  {
    id: 'match',
    title: 'Flag Match',
    href: './match/match.html',
    description: 'Match flags with shapes and outlines.',
  },
  {
    id: 'viewer',
    title: 'Flag Viewer',
    href: './viewer/viewer.html',
    description: 'Browse flags, outlines, and quick facts.',
  },
  {
    id: 'quiz',
    title: 'Flag Quiz',
    href: './quiz/quiz.html',
    description: 'Test recognition with playful multiple-choice rounds.',
  },
];

function getLauncherOrder() {
  try {
    const raw = window.localStorage.getItem(STORAGE_ORDER_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed) && parsed.length > 0) {
      const byId = new Map(DEFAULT_CARDS.map((c) => [c.id, c]));
      const ordered = parsed.map((id) => byId.get(id)).filter(Boolean);
      const missing = DEFAULT_CARDS.filter((c) => !parsed.includes(c.id));
      return [...ordered, ...missing];
    }
  } catch (_) {
    // Ignore storage errors
  }
  return [...DEFAULT_CARDS];
}

function saveLauncherOrder(cards) {
  try {
    window.localStorage.setItem(
      STORAGE_ORDER_KEY,
      JSON.stringify(cards.map((c) => c.id))
    );
  } catch (_) {
    // Ignore storage errors
  }
}

function applyDatasetToPage(rawKey, { updateUrl = true } = {}) {
  const key = normalizeDatasetKey(rawKey) || 'countries';
  const dataset = DATASETS[key];

  saveDatasetKey(key);

  if (updateUrl) {
    const url = new URL(window.location.href);
    url.searchParams.set('dataset', key);
    window.history.replaceState({}, '', url);
  }

  document.querySelectorAll('#dataset-switcher [data-dataset]').forEach((btn) => {
    const btnKey = normalizeDatasetKey(btn.getAttribute('data-dataset'));
    btn.classList.toggle('active', btnKey === key);
    btn.setAttribute('aria-pressed', String(btnKey === key));
  });

  const nameEl = document.getElementById('active-dataset-name');
  if (nameEl) {
    nameEl.textContent = dataset.label;
  }

  const helpEl = document.getElementById('dataset-help');
  if (helpEl) {
    helpEl.textContent = `All pages will use ${dataset.label} (${dataset.jsonPath}).`;
  }

  document.querySelectorAll('a[href]').forEach((anchor) => {
    const rawHref = anchor.getAttribute('href');
    if (!rawHref || rawHref.startsWith('#') || /^(https?:|mailto:|tel:)/i.test(rawHref)) return;
    try {
      const target = new URL(rawHref, window.location.href);
      if (target.origin !== window.location.origin) return;

      if (target.pathname.endsWith('/index.html') || target.pathname === '/') {
        target.searchParams.delete('dataset');
      } else {
        target.searchParams.set('dataset', key);
      }

      const [basePart, hashPart] = rawHref.split('#');
      const pathPart = basePart.split('?')[0] || 'index.html';
      const queryStr = target.searchParams.toString();
      const hashStr = hashPart ? `#${hashPart}` : target.hash || '';
      anchor.setAttribute('href', `${pathPart}${queryStr ? `?${queryStr}` : ''}${hashStr}`);
    } catch (_) {
      // Ignore invalid relative hrefs
    }
  });

  renderLauncherList(key);
}

function renderLauncherList(datasetKey) {
  const listEl = document.getElementById('launcher-list');
  if (!listEl) return;

  const dataset = DATASETS[datasetKey] || DATASETS.countries;
  const cards = getLauncherOrder();
  listEl.innerHTML = '';

  cards.forEach((card, index) => {
    const article = document.createElement('article');
    article.className = 'launcher-card';
    article.dataset.cardId = card.id;

    const linkHref = `${card.href}?dataset=${encodeURIComponent(datasetKey)}`;

    article.innerHTML = `
      <div class="launcher-card-body">
        <h2><a href="${linkHref}">${card.title}</a></h2>
        <p>${card.description} (${dataset.label})</p>
      </div>
      <div class="launcher-card-actions">
        <button type="button" class="move-up-btn" ${index === 0 ? 'disabled' : ''} aria-label="Move ${card.title} up">↑</button>
        <button type="button" class="move-down-btn" ${index === cards.length - 1 ? 'disabled' : ''} aria-label="Move ${card.title} down">↓</button>
      </div>
    `;

    article.querySelector('.move-up-btn')?.addEventListener('click', () => {
      if (index === 0) return;
      const next = [...cards];
      [next[index - 1], next[index]] = [next[index], next[index - 1]];
      saveLauncherOrder(next);
      renderLauncherList(datasetKey);
    });

    article.querySelector('.move-down-btn')?.addEventListener('click', () => {
      if (index === cards.length - 1) return;
      const next = [...cards];
      [next[index], next[index + 1]] = [next[index + 1], next[index]];
      saveLauncherOrder(next);
      renderLauncherList(datasetKey);
    });

    listEl.appendChild(article);
  });
}

function initDatasetSwitcher() {
  const switcher = document.getElementById('dataset-switcher');
  if (!switcher) return;

  switcher.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-dataset]');
    if (!button) return;
    const chosenKey = button.getAttribute('data-dataset');
    applyDatasetToPage(chosenKey, { updateUrl: true });
  });

  window.addEventListener('popstate', () => {
    applyDatasetToPage(getActiveDatasetKey(), { updateUrl: false });
  });
}

function initThemeSwitcher() {
  const themeSwitcher = document.getElementById('theme-switcher');
  const nameEl = document.getElementById('active-theme-name');
  if (!themeSwitcher) return;

  const setTheme = (themeName) => {
    if (!themeName) return;
    document.documentElement.setAttribute('data-theme', themeName);
    try {
      window.localStorage.setItem(STORAGE_THEME_KEY, themeName);
    } catch (_) {
      // Ignore storage errors
    }
    themeSwitcher.querySelectorAll('button[data-theme-choice]').forEach((btn) => {
      const isMatch = btn.getAttribute('data-theme-choice') === themeName;
      btn.classList.toggle('active', isMatch);
      if (isMatch && nameEl) {
        nameEl.textContent = btn.textContent.trim();
      }
    });
  };

  themeSwitcher.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-theme-choice]');
    if (!btn) return;
    setTheme(btn.getAttribute('data-theme-choice'));
  });

  let savedTheme = 'ocean';
  try {
    savedTheme = window.localStorage.getItem(STORAGE_THEME_KEY) || 'ocean';
  } catch (_) {
    // Ignore storage errors
  }
  setTheme(savedTheme);
}

function initResetOrderButton() {
  const resetBtn = document.getElementById('reset-order-btn');
  if (!resetBtn) return;

  resetBtn.addEventListener('click', () => {
    try {
      window.localStorage.removeItem(STORAGE_ORDER_KEY);
    } catch (_) {
      // Ignore storage errors
    }
    renderLauncherList(getActiveDatasetKey());
  });
}

initDatasetSwitcher();
initThemeSwitcher();
initResetOrderButton();
applyDatasetToPage(getActiveDatasetKey(), { updateUrl: false });