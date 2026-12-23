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

const readStorage = (key, fallback = null) => {
  try {
    const val = window.localStorage.getItem(key);
    return val ?? fallback;
  } catch (_) {
    return fallback;
  }
};

const writeStorage = (key, val) => {
  try {
    if (val == null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, val);
  } catch (_) {
    // Ignore storage quota/privacy mode errors
  }
};

function getLauncherOrder() {
  try {
    const parsed = JSON.parse(readStorage(STORAGE_ORDER_KEY, 'null'));
    if (Array.isArray(parsed) && parsed.length) {
      const byId = new Map(DEFAULT_CARDS.map((c) => [c.id, c]));
      const ordered = parsed.map((id) => byId.get(id)).filter(Boolean);
      const missing = DEFAULT_CARDS.filter((c) => !parsed.includes(c.id));
      return [...ordered, ...missing];
    }
  } catch (_) {
    // Ignore malformed JSON
  }
  return [...DEFAULT_CARDS];
}

function renderLauncherList(datasetKey) {
  const listEl = document.getElementById('launcher-list');
  if (!listEl) return;

  const dataset = DATASETS[datasetKey] || DATASETS.countries;
  const cards = getLauncherOrder();
  listEl.innerHTML = '';

  const swapCards = (fromIdx, toIdx) => {
    if (toIdx < 0 || toIdx >= cards.length) return;
    const next = [...cards];
    [next[fromIdx], next[toIdx]] = [next[toIdx], next[fromIdx]];
    writeStorage(STORAGE_ORDER_KEY, JSON.stringify(next.map((c) => c.id)));
    renderLauncherList(datasetKey);
  };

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

    article.querySelector('.move-up-btn')?.addEventListener('click', () => swapCards(index, index - 1));
    article.querySelector('.move-down-btn')?.addEventListener('click', () => swapCards(index, index + 1));
    listEl.appendChild(article);
  });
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
    const active = normalizeDatasetKey(btn.getAttribute('data-dataset')) === key;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  const nameEl = document.getElementById('active-dataset-name');
  if (nameEl) nameEl.textContent = dataset.label;

  const helpEl = document.getElementById('dataset-help');
  if (helpEl) helpEl.textContent = `All pages will use ${dataset.label} (${dataset.jsonPath}).`;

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

function initHub() {
  const switcher = document.getElementById('dataset-switcher');
  switcher?.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-dataset]');
    if (btn) applyDatasetToPage(btn.getAttribute('data-dataset'), { updateUrl: true });
  });
  window.addEventListener('popstate', () => {
    applyDatasetToPage(getActiveDatasetKey(), { updateUrl: false });
  });

  const themeSwitcher = document.getElementById('theme-switcher');
  const themeNameEl = document.getElementById('active-theme-name');
  if (themeSwitcher) {
    const setTheme = (themeName) => {
      if (!themeName) return;
      document.documentElement.setAttribute('data-theme', themeName);
      writeStorage(STORAGE_THEME_KEY, themeName);
      themeSwitcher.querySelectorAll('button[data-theme-choice]').forEach((btn) => {
        const match = btn.getAttribute('data-theme-choice') === themeName;
        btn.classList.toggle('active', match);
        if (match && themeNameEl) themeNameEl.textContent = btn.textContent.trim();
      });
    };

    themeSwitcher.addEventListener('click', (event) => {
      const btn = event.target.closest('button[data-theme-choice]');
      if (btn) setTheme(btn.getAttribute('data-theme-choice'));
    });

    setTheme(readStorage(STORAGE_THEME_KEY, 'ocean') || 'ocean');
  }

  document.getElementById('reset-order-btn')?.addEventListener('click', () => {
    writeStorage(STORAGE_ORDER_KEY, null);
    renderLauncherList(getActiveDatasetKey());
  });

  applyDatasetToPage(getActiveDatasetKey(), { updateUrl: false });
}

initHub();