// match/js/match.js
import { loadActiveItems } from '../../js/data.js';
import { filterByContinent } from '../../js/continent-filter.js';
import {
  DEFAULT_DATASET,
  escapeHtml,
  renderContinentBar,
  resolveAssetPath,
  rootAsset,
  setErrorBox,
  shuffle,
  unpackLoadedDataset,
} from '../../js/ui-shared.js';

const CARD_BACKS = Array.from({ length: 12 }, (_, i) => {
  const num = String(i + 1).padStart(2, '0');
  return {
    id: `back-${num}`,
    label: `Back ${num}`,
    src: rootAsset(`data/card-backs/back-${num}.svg`),
  };
});

const $ = (sel) => document.querySelector(sel);

const matchBoard = $('.match-board, #match-board');
const leftColumn = $('#left-column, #outlines-column, .left-column, .outlines-column');
const rightColumn = $('#right-column, #flags-column, .right-column, .flags-column');
const leftHeading = $('#left-heading');
const rightHeading = $('#right-heading');
const sizeLabel = $('#size-label');
const backSelector = $('.back-selector, #back-selector');
const backOptionsEl = $('#back-options, .back-options');
const continentBanner = $('#continent-banner, #continent-filter, .continent-banner, .continent-filter');
const progressLabel = $('#progress-label, .progress-label');
const statusEl = $('#match-status, #status-text, .match-status');
const datasetBadge = $('#dataset-badge, .dataset-badge');
const errorBox = $('#error-box, .error-box');
const newRoundBtn = $('#new-round-btn, #restart-btn');
const sizeButtons = Array.from(document.querySelectorAll('.row-btn[data-size]'));
const modeButtons = Array.from(document.querySelectorAll('.mode-btn[data-mode]'));

let activeDataset = { ...DEFAULT_DATASET };
let allItems = [];
let gameMode = 'outline-to-flag';
let selectedContinent = 'all';
let boardSize = 4;
let roundItems = [];
let totalPairsInRound = 0;
let matchedIds = new Set();

let selectedLeftId = null;
let selectedRightId = null;

let gridTiles = [];
let firstFlippedKey = null;
let selectedBack = CARD_BACKS[0];
let isLocked = false;

const setStatus = (msg) => {
  if (statusEl) statusEl.textContent = msg;
};

const updateProgress = () => {
  if (progressLabel) progressLabel.textContent = `${matchedIds.size} / ${totalPairsInRound} matched`;
};

function fail(message) {
  console.error('[Flag Match]', message);
  setErrorBox(errorBox, message);
  setStatus(message);
}

function normalizeRow(raw) {
  const id = String(raw?.id ?? '').trim().toLowerCase();
  const name = String(raw?.name ?? raw?.country ?? raw?.state ?? id).trim();
  return {
    ...raw,
    id,
    name,
    continent: String(raw?.continent ?? '').trim(),
    flagSvg: resolveAssetPath(raw?.flagSvg, activeDataset.flagDir || rootAsset('data/country-flags'), id),
    outlineSvg: resolveAssetPath(raw?.outlineSvg, activeDataset.outlineDir || rootAsset('data/country-outlines'), id),
  };
}

const syncContinentBar = () =>
  renderContinentBar(continentBanner, {
    items: allItems,
    datasetKey: activeDataset.key,
    selectedContinent,
  });

function renderBackSelector() {
  if (!backOptionsEl) return;
  backOptionsEl.innerHTML = '';

  for (const back of CARD_BACKS) {
    const active = selectedBack?.id === back.id;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `back-btn${active ? ' active' : ''}`;
    btn.dataset.backId = back.id;
    btn.title = back.label;
    btn.setAttribute('aria-label', back.label);
    btn.setAttribute('aria-pressed', String(active));

    const numText = back.id.replace('back-', '');
    btn.innerHTML = `<img src="${escapeHtml(back.src)}" alt="${escapeHtml(back.label)}" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'back-fallback-label',textContent:'${escapeHtml(numText)}'}))" />`;
    btn.addEventListener('click', () => {
      selectedBack = back;
      renderBackSelector();
      if (gameMode === 'flag-to-flag') refreshFaceDownGridTiles();
    });
    backOptionsEl.appendChild(btn);
  }
}

function updateToolbarAndBoardClasses() {
  if (backSelector) backSelector.hidden = gameMode !== 'flag-to-flag';
  if (sizeLabel) sizeLabel.textContent = gameMode === 'flag-to-flag' ? 'Grid:' : 'Rows:';
  if (leftHeading) leftHeading.textContent = 'Outlines';
  if (rightHeading) rightHeading.textContent = 'Flags';

  for (const btn of sizeButtons) {
    const n = Number(btn.dataset.size);
    const active = n === boardSize;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
    btn.textContent = gameMode === 'flag-to-flag' ? `${n}x${n}` : String(n);
  }

  for (const btn of modeButtons) {
    const active = btn.dataset.mode === gameMode;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  }

  if (matchBoard) {
    matchBoard.dataset.size = String(boardSize);
    matchBoard.classList.toggle('mode-outline-to-flag', gameMode === 'outline-to-flag');
    matchBoard.classList.toggle('mode-flag-to-flag', gameMode === 'flag-to-flag');
  }
}

function createTwoColCard(item, side) {
  const isOutline = side === 'left';
  const src = isOutline ? item.outlineSvg : item.flagSvg;
  const alt = isOutline ? `${item.name} outline` : `${item.name} flag`;
  const fallbackClass = isOutline ? 'outline-missing-badge' : 'match-card-label';
  const fallbackText = isOutline ? `No outline (${item.id})` : item.name;
  const matched = matchedIds.has(item.id);

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `match-card${side === 'right' ? ' has-flag-label' : ''}${matched ? ' is-matched' : ''}`;
  btn.dataset.id = item.id;
  btn.dataset.side = side;
  btn.disabled = matched;

  const imgHtml = `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'${fallbackClass}',title:'${escapeHtml(src)}',textContent:'${escapeHtml(fallbackText)}'}))" />`;
  btn.innerHTML = side === 'right' ? `${imgHtml}<span class="match-card-label">${escapeHtml(item.name)}</span>` : imgHtml;

  btn.addEventListener('click', () => {
    if (isLocked || matchedIds.has(item.id)) return;
    if (side === 'left') selectedLeftId = selectedLeftId === item.id ? null : item.id;
    else selectedRightId = selectedRightId === item.id ? null : item.id;

    leftColumn?.querySelectorAll('.match-card').forEach((el) => el.classList.toggle('is-selected', el.dataset.id === selectedLeftId));
    rightColumn?.querySelectorAll('.match-card').forEach((el) => el.classList.toggle('is-selected', el.dataset.id === selectedRightId));

    if (!selectedLeftId || !selectedRightId) return;

    const leftBtn = leftColumn?.querySelector(`.match-card[data-id="${selectedLeftId}"]`);
    const rightBtn = rightColumn?.querySelector(`.match-card[data-id="${selectedRightId}"]`);

    if (selectedLeftId === selectedRightId) {
      const matchedItem = roundItems.find((row) => row.id === selectedLeftId);
      matchedIds.add(selectedLeftId);
      selectedLeftId = null;
      selectedRightId = null;

      for (const b of [leftBtn, rightBtn]) {
        if (!b) continue;
        b.classList.remove('is-selected');
        b.classList.add('is-matched');
        b.disabled = true;
      }

      updateProgress();
      setStatus(
        matchedIds.size === totalPairsInRound
          ? `All ${totalPairsInRound} pairs matched! Click "New Round" to play again.`
          : `Matched ${matchedItem?.name || 'pair'}! Keep going.`
      );
      return;
    }

    isLocked = true;
    leftBtn?.classList.add('is-wrong');
    rightBtn?.classList.add('is-wrong');
    setStatus('Not a match — try again.');

    window.setTimeout(() => {
      leftBtn?.classList.remove('is-wrong', 'is-selected');
      rightBtn?.classList.remove('is-wrong', 'is-selected');
      selectedLeftId = null;
      selectedRightId = null;
      isLocked = false;
    }, 550);
  });

  return btn;
}

function renderGridTileContent(btn, tile) {
  const isMatched = matchedIds.has(tile.item.id);
  const isRevealed = isMatched || tile.flipped;

  btn.classList.toggle('is-matched', isMatched);
  btn.classList.toggle('is-flipped', !isMatched && tile.flipped);
  btn.classList.toggle('is-face-down', !isRevealed);
  btn.disabled = isMatched;

  if (isMatched) {
    btn.innerHTML = `<img src="${escapeHtml(tile.item.flagSvg)}" alt="${escapeHtml(tile.item.name)} flag" /><span class="match-card-label">${escapeHtml(tile.item.name)}</span>`;
  } else if (tile.flipped) {
    btn.innerHTML = `<img src="${escapeHtml(tile.item.flagSvg)}" alt="${escapeHtml(tile.item.name)} flag" />`;
  } else {
    btn.innerHTML = `<img class="card-back-img" src="${escapeHtml(selectedBack.src)}" alt="${escapeHtml(selectedBack.label)}" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'card-back-fallback',textContent:'?'}))" />`;
  }
}

function refreshFaceDownGridTiles() {
  for (const tile of gridTiles) {
    if (matchedIds.has(tile.item.id) || tile.flipped) continue;
    const btn = leftColumn?.querySelector(`.match-card[data-tile-key="${tile.tileKey}"]`);
    if (btn) renderGridTileContent(btn, tile);
  }
}

function createGridFlagTile(tile) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'match-card';
  btn.dataset.tileKey = tile.tileKey;
  btn.dataset.id = tile.item.id;
  renderGridTileContent(btn, tile);

  btn.addEventListener('click', () => {
    if (isLocked || matchedIds.has(tile.item.id) || tile.flipped) return;
    tile.flipped = true;
    renderGridTileContent(btn, tile);

    if (!firstFlippedKey) {
      firstFlippedKey = tile.tileKey;
      setStatus('Pick a second card in the grid to match this flag.');
      return;
    }

    const firstTile = gridTiles.find((t) => t.tileKey === firstFlippedKey);
    const firstBtn = leftColumn?.querySelector(`.match-card[data-tile-key="${firstFlippedKey}"]`);
    firstFlippedKey = null;
    if (!firstTile || !firstBtn) return;

    if (firstTile.item.id === tile.item.id) {
      matchedIds.add(tile.item.id);
      firstTile.flipped = true;
      renderGridTileContent(firstBtn, firstTile);
      renderGridTileContent(btn, tile);
      updateProgress();
      setStatus(
        matchedIds.size === totalPairsInRound
          ? `All ${totalPairsInRound} flag pairs matched on the ${boardSize}x${boardSize} grid!`
          : `Matched ${tile.item.name}! Keep going.`
      );
      return;
    }

    isLocked = true;
    firstBtn.classList.add('is-wrong');
    btn.classList.add('is-wrong');
    setStatus('Not a match — flipping both cards back over.');

    window.setTimeout(() => {
      firstTile.flipped = false;
      tile.flipped = false;
      firstBtn.classList.remove('is-wrong');
      btn.classList.remove('is-wrong');
      renderGridTileContent(firstBtn, firstTile);
      renderGridTileContent(btn, tile);
      isLocked = false;
      setStatus(`Pick two cards on the ${boardSize}x${boardSize} grid to match identical flags.`);
    }, 550);
  });

  return btn;
}

function buildGridPairsForSize(pool, size) {
  const neededPairs = Math.floor((size * size) / 2);
  if (!pool.length || !neededPairs) return { pairs: [], tiles: [] };

  const shuffledPool = shuffle(pool);
  const pairs = Array.from({ length: neededPairs }, (_, i) => shuffledPool[i % shuffledPool.length]);
  const tiles = shuffle(
    pairs.flatMap((item, pairIdx) => [
      { tileKey: `${item.id}-${pairIdx}-a`, item, flipped: false },
      { tileKey: `${item.id}-${pairIdx}-b`, item, flipped: false },
    ])
  );
  return { pairs, tiles };
}

function startRound() {
  if (!leftColumn || !rightColumn) return fail('Missing #left-column or #right-column in the DOM.');

  const pool = filterByContinent(allItems, selectedContinent, activeDataset.key);
  matchedIds = new Set();
  firstFlippedKey = null;
  selectedLeftId = null;
  selectedRightId = null;
  isLocked = false;
  gridTiles = [];
  roundItems = [];
  totalPairsInRound = 0;
  leftColumn.innerHTML = '';
  rightColumn.innerHTML = '';

  if (!pool.length) {
    updateProgress();
    setStatus('No entries available for this filter.');
    return;
  }

  if (gameMode === 'outline-to-flag') {
    roundItems = shuffle(pool).slice(0, Math.min(boardSize, pool.length));
    totalPairsInRound = roundItems.length;
    for (const item of shuffle(roundItems)) leftColumn.appendChild(createTwoColCard(item, 'left'));
    for (const item of shuffle(roundItems)) rightColumn.appendChild(createTwoColCard(item, 'right'));
    updateProgress();
    setStatus('Pick an outline on the left, then click its matching flag on the right.');
  } else {
    const built = buildGridPairsForSize(pool, boardSize);
    roundItems = built.pairs;
    totalPairsInRound = built.pairs.length;
    gridTiles = built.tiles;
    for (const tile of gridTiles) leftColumn.appendChild(createGridFlagTile(tile));
    updateProgress();
    setStatus(`Pick two cards on the ${boardSize}x${boardSize} grid to match identical flags.`);
  }
}

async function init() {
  setErrorBox(errorBox, '');
  renderBackSelector();
  updateToolbarAndBoardClasses();

  for (const btn of modeButtons) {
    btn.addEventListener('click', () => {
      gameMode = btn.dataset.mode === 'flag-to-flag' ? 'flag-to-flag' : 'outline-to-flag';
      updateToolbarAndBoardClasses();
      startRound();
    });
  }

  for (const btn of sizeButtons) {
    btn.addEventListener('click', () => {
      boardSize = Number(btn.dataset.size) || 4;
      updateToolbarAndBoardClasses();
      startRound();
    });
  }

  continentBanner?.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-continent]');
    if (!btn) return;
    selectedContinent = btn.dataset.continent || 'all';
    syncContinentBar();
    startRound();
  });

  newRoundBtn?.addEventListener('click', startRound);

  try {
    const { dataset, rawItems } = unpackLoadedDataset(await loadActiveItems());
    activeDataset = dataset;
    allItems = rawItems.map(normalizeRow).filter((x) => x.id);
    selectedContinent = 'all';
    if (datasetBadge && activeDataset.label) datasetBadge.textContent = activeDataset.label;
    syncContinentBar();
    startRound();
  } catch (err) {
    fail(`Could not load Flag Match: ${err?.message || err}`);
  }
}

init();