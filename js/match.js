// js/match.js
import { loadActiveItems } from './data.js';

const ALLOWED_SIZES = new Set([4, 6, 8, 10]);
const CARD_BACKS = Array.from({ length: 12 }, (_, idx) => {
  const num = String(idx + 1).padStart(2, '0');
  return `./cards/back-${num}.svg`;
});

const state = {
  datasetLabel: 'World Countries',
  jsonPath: './countries.json',
  gridSize: 4,
  cardBack: CARD_BACKS[0],
  tiles: [],
  selectedUids: [],
  moves: 0,
  isChecking: false,
  error: null,
};

const els = {
  gridControls: document.getElementById('grid-controls'),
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

async function startRoundForGrid(size = state.gridSize) {
  if (!ALLOWED_SIZES.has(size)) {
    state.error = 'Grid size must be 4, 6, 8, or 10.';
    state.tiles = [];
    render();
    return;
  }

  state.gridSize = size;
  state.error = null;
  state.selectedUids = [];
  state.moves = 0;
  state.isChecking = false;
  state.tiles = [];
  render();

  let loaded;
  try {
    loaded = await loadActiveItems();
  } catch (err) {
    state.error = `Could not load ${state.jsonPath} (${err.message}). Make sure you opened http://localhost:8000/.`;
    state.tiles = [];
    render();
    return;
  }

  state.datasetLabel = loaded.dataset.label;
  state.jsonPath = loaded.dataset.jsonPath;
  document.title = `Flag Match — ${state.datasetLabel}`;

  const pairCount = (size * size) / 2;
  if (loaded.items.length < pairCount) {
    state.error = `${loaded.dataset.jsonPath} needs at least ${pairCount} ${loaded.dataset.plural} for a ${size}×${size} grid.`;
    state.tiles = [];
    render();
    return;
  }

  const picked = shuffle(loaded.items).slice(0, pairCount);
  const pairedTiles = picked.flatMap((item, pairIndex) => [0, 1].map((copyIndex) => ({
    uid: `${pairIndex}-${copyIndex}-${item.id}`,
    itemId: item.id,
    itemName: item.name,
    svgUrl: item.flagSvg,
    flipped: false,
    matched: false,
  })));

  state.tiles = shuffle(pairedTiles);
  render();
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

function renderBackPickerState() {
  els.cardBackThumbs.querySelectorAll('button[data-back]').forEach((btn) => {
    const isSelected = btn.dataset.back === state.cardBack;
    btn.classList.toggle('active', isSelected);
    btn.setAttribute('aria-pressed', String(isSelected));
  });
}

function render() {
  const totalPairs = (state.gridSize * state.gridSize) / 2;
  const matchedPairs = state.tiles.filter((t) => t.matched).length / 2;

  els.movesStat.textContent = `Moves: ${state.moves}`;
  els.pairsStat.textContent = `Pairs: ${matchedPairs} / ${totalPairs}`;
  els.board.style.setProperty('--cols', String(state.gridSize));
  renderBackPickerState();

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
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tile';
    btn.classList.toggle('revealed', revealed);
    btn.classList.toggle('matched', tile.matched);
    btn.disabled = tile.matched || state.isChecking;
    btn.setAttribute('aria-label', revealed ? tile.itemName : 'Hidden flag tile');
    btn.addEventListener('click', () => selectTile(tile.uid));

    if (revealed) {
      const img = document.createElement('img');
      img.src = tile.svgUrl;
      img.alt = `${tile.itemName} flag`;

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

  void startRoundForGrid(size);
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

els.restartBtn.addEventListener('click', () => void startRoundForGrid(state.gridSize));

void startRoundForGrid(state.gridSize);