// js/match.js
import { DATASETS, loadActiveItems } from './data.js';
import { renderContinentBanner } from './continents.js';

const ALLOWED_SIZES = new Set([4, 6, 8, 10]);
const ALLOWED_PAIR_MODES = new Set(['flag', 'outline']);
const CARD_BACKS = Array.from({ length: 12 }, (_, idx) => {
  const num = String(idx + 1).padStart(2, '0');
  return `./cards/back-${num}.svg`;
});

const state = {
  dataset: DATASETS.countries,
  allItems: [],
  selectedContinent: 'all',
  gridSize: 4,
  pairMode: 'flag', // 'flag' | 'outline'
  cardBack: CARD_BACKS[0],
  tiles: [],
  selectedUids: [],
  moves: 0,
  isChecking: false,
  error: null,
};

const els = {
  continentBanner: document.getElementById('continent-banner'),
  gridControls: document.getElementById('grid-controls'),
  pairModeControls: document.getElementById('pair-mode-controls'),
  cardBackThumbs: document.getElementById('card-back-thumbs'),
  movesStat: document.getElementById('moves-stat'),
  pairsStat: document.getElementById('pairs-stat'),
  restartBtn: document.getElementById('restart-btn'),
  errorBox: document.getElementById('error-box'),
  board: document.getElementById('board'),
};

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getScopedItems() {
  if (state.dataset.key === 'countries' && state.selectedContinent !== 'all') {
    return state.allItems.filter((item) => item.continent === state.selectedContinent);
  }
  return state.allItems;
}

function buildRound(size = state.gridSize, pairMode = state.pairMode) {
  if (!ALLOWED_SIZES.has(size)) {
    state.error = 'Grid size must be 4, 6, 8, or 10.';
    state.tiles = [];
    render();
    return;
  }

  state.gridSize = size;
  state.pairMode = ALLOWED_PAIR_MODES.has(pairMode) ? pairMode : 'flag';
  state.error = null;
  state.selectedUids = [];
  state.moves = 0;
  state.isChecking = false;
  state.tiles = [];

  const pool = getScopedItems();
  const pairCount = (size * size) / 2;

  if (pool.length < pairCount) {
    const scopeLabel =
      state.dataset.key === 'countries' && state.selectedContinent !== 'all'
        ? `${state.selectedContinent} (${pool.length} ${state.dataset.plural} available)`
        : `${state.dataset.jsonPath}`;
    state.error = `Need at least ${pairCount} ${state.dataset.plural} in ${scopeLabel} for a ${size}×${size} grid. Try a smaller grid or "All".`;
    state.tiles = [];
    render();
    return;
  }

  const picked = shuffle(pool).slice(0, pairCount);
  const isOutlineMatch = state.pairMode === 'outline';

  const pairedTiles = picked.flatMap((item, pairIndex) => {
    const firstKind = 'flag';
    const secondKind = isOutlineMatch ? 'outline' : 'flag';

    return [
      {
        uid: `${pairIndex}-0-${item.id}`,
        itemId: item.id,
        itemName: item.name,
        kind: firstKind,
        svgUrl: item.flagSvg,
        flipped: false,
        matched: false,
      },
      {
        uid: `${pairIndex}-1-${item.id}`,
        itemId: item.id,
        itemName: item.name,
        kind: secondKind,
        svgUrl: secondKind === 'outline' ? item.outlineSvg : item.flagSvg,
        flipped: false,
        matched: false,
      },
    ];
  });

  state.tiles = shuffle(pairedTiles);
  render();
}

async function initGame() {
  state.error = null;
  state.tiles = [];
  render();

  let loaded;
  try {
    loaded = await loadActiveItems();
  } catch (err) {
    state.error = `Could not load ${state.dataset.jsonPath} (${err.message}). Make sure you opened http://localhost:8000/.`;
    state.tiles = [];
    render();
    return;
  }

  state.dataset = loaded.dataset;
  state.allItems = loaded.items;
  state.selectedContinent = 'all';
  document.title = `Flag Match — ${state.dataset.label}`;
  updateContinentBanner();
  buildRound(state.gridSize, state.pairMode);
}

function selectTile(uid) {
  if (state.isChecking) return;

  const tile = state.tiles.find((t) => t.uid === uid);
  if (!tile || tile.flipped || tile.matched) return;

  tile.flipped = true;
  state.selectedUids.push(uid);

  if (state.selectedUids.length === 2) {
    state.moves += 1;
    evaluatePair(state.selectedUids[0], state.selectedUids[1]);
  }

  render();
}

function evaluatePair(firstUid, secondUid) {
  const first = state.tiles.find((t) => t.uid === firstUid);
  const second = state.tiles.find((t) => t.uid === secondUid);
  if (!first || !second) return;

  if (first.itemId === second.itemId) {
    first.matched = true;
    second.matched = true;
    state.selectedUids = [];
    return;
  }

  state.isChecking = true;
  setTimeout(() => {
    first.flipped = false;
    second.flipped = false;
    state.selectedUids = [];
    state.isChecking = false;
    render();
  }, 750);
}

function updateContinentBanner() {
  const isCountries = state.dataset.key === 'countries';
  els.continentBanner.hidden = !isCountries;
  if (!isCountries) return;

  renderContinentBanner(els.continentBanner, state.selectedContinent, (nextKey) => {
    state.selectedContinent = nextKey;
    updateContinentBanner();
    buildRound(state.gridSize, state.pairMode);
  });
}

function renderBackPickerState() {
  els.cardBackThumbs.querySelectorAll('button[data-back]').forEach((btn) => {
    const isSelected = btn.dataset.back === state.cardBack;
    btn.classList.toggle('active', isSelected);
    btn.setAttribute('aria-pressed', String(isSelected));
  });
}

function renderPairModeState() {
  els.pairModeControls.querySelectorAll('button[data-pair-mode]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.pairMode === state.pairMode);
  });
}

function render() {
  const totalPairs = (state.gridSize * state.gridSize) / 2;
  const matchedPairs = state.tiles.filter((t) => t.matched).length / 2;

  els.movesStat.textContent = `Moves: ${state.moves}`;
  els.pairsStat.textContent = `Pairs: ${matchedPairs} / ${totalPairs}`;
  els.board.style.setProperty('--cols', String(state.gridSize));
  renderBackPickerState();
  renderPairModeState();

  if (state.error) {
    els.errorBox.textContent = state.error;
    els.errorBox.hidden = false;
  } else {
    els.errorBox.textContent = '';
    els.errorBox.hidden = true;
  }

  els.board.replaceChildren();
  for (const tile of state.tiles) {
    const revealed = tile.flipped || tile.matched;
    const kindWord = tile.kind === 'outline' ? 'outline' : 'flag';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tile';
    btn.classList.toggle('revealed', revealed);
    btn.classList.toggle('matched', tile.matched);
    btn.classList.toggle('outline-tile', revealed && tile.kind === 'outline');
    btn.disabled = tile.matched || state.isChecking;
    btn.setAttribute('aria-label', revealed ? `${tile.itemName} ${kindWord}` : 'Hidden tile');
    btn.addEventListener('click', () => selectTile(tile.uid));

    if (revealed) {
      const img = document.createElement('img');
      img.src = tile.svgUrl;
      img.alt = `${tile.itemName} ${kindWord}`;

      const label = document.createElement('span');
      label.className = 'label';
      label.textContent = tile.itemName;

      btn.append(img, label);
    } else {
      const backImg = document.createElement('img');
      backImg.className = 'card-back-img';
      backImg.src = state.cardBack;
      backImg.alt = 'Card back';
      btn.append(backImg);
    }

    els.board.append(btn);
  }
}

els.gridControls.addEventListener('click', (event) => {
  const btn = event.target.closest('button[data-size]');
  if (!btn) return;

  const size = Number(btn.dataset.size);
  if (!ALLOWED_SIZES.has(size)) return;

  els.gridControls
    .querySelectorAll('button')
    .forEach((b) => b.classList.toggle('active', b === btn));

  buildRound(size, state.pairMode);
});

els.pairModeControls.addEventListener('click', (event) => {
  const btn = event.target.closest('button[data-pair-mode]');
  if (!btn) return;

  const nextMode = btn.dataset.pairMode;
  if (!ALLOWED_PAIR_MODES.has(nextMode)) return;

  buildRound(state.gridSize, nextMode);
});

els.cardBackThumbs.addEventListener('click', (event) => {
  const btn = event.target.closest('button[data-back]');
  if (!btn) return;

  const nextBack = btn.dataset.back;
  if (CARD_BACKS.includes(nextBack)) {
    state.cardBack = nextBack;
    render();
  }
});

els.restartBtn.addEventListener('click', () => buildRound(state.gridSize, state.pairMode));

void initGame();