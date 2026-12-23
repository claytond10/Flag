// js/match.js
import { loadActiveItems } from './data.js';
import { getAvailableContinents, filterByContinent } from './continent-filter.js';

const CARD_BACKS = Array.from(
  { length: 12 },
  (_, i) => {
    const num = String(i + 1).padStart(2, '0');
    return {
      id: `back-${num}`,
      label: `Back ${num}`,
      src: `./cards/back-${num}.svg`,
    };
  }
);

const CONTINENT_OUTLINE_DIR = './continent-outlines';

const matchBoard = document.querySelector('.match-board');
const leftColumn = document.getElementById('left-column');
const rightColumn = document.getElementById('right-column');
const leftHeading = document.getElementById('left-heading');
const rightHeading = document.getElementById('right-heading');
const sizeLabel = document.getElementById('size-label');
const backSelector = document.querySelector('.back-selector');
const backOptionsEl = document.getElementById('back-options');
const continentBanner = document.getElementById('continent-banner');
const progressLabel = document.getElementById('progress-label');
const statusEl = document.getElementById('match-status');
const datasetBadge = document.getElementById('dataset-badge');
const errorBox = document.getElementById('error-box');
const newRoundBtn = document.getElementById('new-round-btn');
const sizeButtons = Array.from(document.querySelectorAll('.row-btn[data-size]'));
const modeButtons = Array.from(document.querySelectorAll('.mode-btn[data-mode]'));

let activeDataset = {
  key: 'countries',
  label: 'World Countries',
  flagDir: './country-flags',
  outlineDir: './country-outlines',
};
let allItems = [];
let gameMode = 'outline-to-flag'; // 'outline-to-flag' | 'flag-to-flag'
let selectedContinent = 'all';
let boardSize = 4; // 4, 6, 8, or 10 -> rows in outline-to-flag, NxN grid in flag-to-flag
let roundItems = [];
let totalPairsInRound = 0;
let matchedIds = new Set();

// Two-column mode state
let selectedLeftId = null;
let selectedRightId = null;

// Flag-to-flag NxN grid state
let gridTiles = [];
let firstFlippedKey = null;
let selectedBack = CARD_BACKS[0];
let isLocked = false;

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

function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function toLowerSlug(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function getContinentOutlinePaths(continent) {
  const slug = toLowerSlug(continent);
  const compact = slug.replace(/-/g, '');
  const primary = slug ? `${CONTINENT_OUTLINE_DIR}/${slug}.svg` : '';
  const fallback = compact && compact !== slug ? `${CONTINENT_OUTLINE_DIR}/${compact}.svg` : '';
  return { primary, fallback };
}

function normalizeRow(raw) {
  const id = String(raw?.id ?? '').trim().toLowerCase();
  const name = String(raw?.name ?? raw?.country ?? raw?.state ?? id).trim();
  const flagDir = activeDataset?.flagDir || './country-flags';
  const outlineDir = activeDataset?.outlineDir || './country-outlines';

  return {
    ...raw,
    id,
    name,
    continent: String(raw?.continent ?? '').trim(),
    flagSvg: String(raw?.flagSvg || `${flagDir}/${id}.svg`).trim(),
    outlineSvg: String(raw?.outlineSvg || `${outlineDir}/${id}.svg`).trim(),
  };
}

function getPoolItems() {
  return filterByContinent(allItems, selectedContinent, activeDataset?.key);
}

function renderBackSelector() {
  if (!backOptionsEl) return;
  backOptionsEl.innerHTML = '';

  for (const back of CARD_BACKS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'back-btn';
    btn.dataset.backId = back.id;
    btn.title = back.label;
    btn.setAttribute('aria-label', back.label);

    const isActive = selectedBack?.id === back.id;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));

    const numText = back.id.replace('back-', '');
    btn.innerHTML = `
      <img
        src="${escapeHtml(back.src)}"
        alt="${escapeHtml(back.label)}"
        onerror="this.replaceWith(Object.assign(document.createElement('span'), { className: 'back-fallback-label', textContent: '${escapeHtml(numText)}' }))"
      />
    `;

    btn.addEventListener('click', () => {
      selectedBack = back;
      renderBackSelector();
      if (gameMode === 'flag-to-flag') {
        refreshFaceDownGridTiles();
      }
    });

    backOptionsEl.appendChild(btn);
  }
}

function renderContinentBanner() {
  if (!continentBanner) return;

  if (activeDataset?.key !== 'countries') {
    continentBanner.hidden = true;
    continentBanner.innerHTML = '';
    return;
  }

  const continents = getAvailableContinents(allItems);
  if (continents.length <= 1) {
    continentBanner.hidden = true;
    continentBanner.innerHTML = '';
    return;
  }

  continentBanner.hidden = false;
  continentBanner.innerHTML = '';

  for (const continent of continents) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'continent-btn';
    btn.dataset.continent = continent;

    const isActive = continent.toLowerCase() === selectedContinent.toLowerCase();
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));

    if (continent === 'all') {
      btn.textContent = 'All Continents';
    } else {
      const { primary, fallback } = getContinentOutlinePaths(continent);
      const onErrorCode = fallback
        ? `if (!this.dataset.triedFallback) { this.dataset.triedFallback = '1'; this.src = '${escapeHtml(fallback)}'; } else { this.remove(); }`
        : `this.remove();`;
      btn.innerHTML = `
        <img
          class="continent-outline-icon"
          src="${escapeHtml(primary)}"
          alt="${escapeHtml(continent)} outline"
          onerror="${onErrorCode}"
        />
        <span>${escapeHtml(continent)}</span>
      `;
    }

    continentBanner.appendChild(btn);
  }
}

function triggerRoundCompleteAnimation() {
  if (!matchBoard) return;
  matchBoard.classList.remove('is-complete');
  void matchBoard.offsetWidth;
  matchBoard.classList.add('is-complete');

  const matchedCards = Array.from(matchBoard.querySelectorAll('.match-card.is-matched'));
  const stepMs = matchedCards.length > 36 ? 12 : 28;
  const maxDelayMs = 450;

  matchedCards.forEach((card, idx) => {
    card.style.animation = 'none';
    void card.offsetWidth;
    card.style.animation = '';
    card.style.animationDelay = `${Math.min(idx * stepMs, maxDelayMs)}ms`;
  });
}

function clearRoundCompleteAnimation() {
  if (!matchBoard) return;
  matchBoard.classList.remove('is-complete');
  matchBoard.querySelectorAll('.match-card').forEach((card) => {
    card.style.animationDelay = '';
  });
}

function updateProgress() {
  if (progressLabel) {
    progressLabel.textContent = `${matchedIds.size} / ${totalPairsInRound} matched`;
  }

  const isComplete = totalPairsInRound > 0 && matchedIds.size === totalPairsInRound;
  if (isComplete) {
    triggerRoundCompleteAnimation();
  } else {
    clearRoundCompleteAnimation();
  }
}

function setStatus(message) {
  if (statusEl) {
    statusEl.textContent = message;
  }
}

function updateToolbarAndBoardClasses() {
  if (backSelector) {
    backSelector.hidden = gameMode !== 'flag-to-flag';
  }

  for (const btn of sizeButtons) {
    const n = Number(btn.dataset.size);
    const isActive = n === boardSize;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
    btn.textContent = gameMode === 'flag-to-flag' ? `${n}x${n}` : String(n);
  }

  for (const btn of modeButtons) {
    const isActive = btn.dataset.mode === gameMode;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
  }

  if (sizeLabel) {
    sizeLabel.textContent = gameMode === 'flag-to-flag' ? 'Grid:' : 'Rows:';
  }

  if (matchBoard) {
    matchBoard.dataset.size = String(boardSize);
    matchBoard.classList.toggle('mode-outline-to-flag', gameMode === 'outline-to-flag');
    matchBoard.classList.toggle('mode-flag-to-flag', gameMode === 'flag-to-flag');
  }

  if (leftHeading) {
    leftHeading.textContent = 'Outlines';
  }
  if (rightHeading) {
    rightHeading.textContent = 'Flags';
  }
}

function createCardImgHtml(item, side) {
  const isOutline = side === 'left';
  const src = isOutline ? item.outlineSvg : item.flagSvg;
  const alt = isOutline ? `${item.name} outline` : `${item.name} flag`;
  const fallbackClass = isOutline ? 'outline-missing-badge' : 'match-card-label';
  const fallbackText = isOutline ? `No outline (${item.id})` : item.name;

  return `
    <img
      src="${escapeHtml(src)}"
      alt="${escapeHtml(alt)}"
      onerror="this.replaceWith(Object.assign(document.createElement('span'), { className: '${fallbackClass}', title: '${escapeHtml(src)}', textContent: '${escapeHtml(fallbackText)}' }))"
    />
  `;
}

function renderTwoColCardInner(item, side, isMatched) {
  const imgHtml = createCardImgHtml(item, side);
  // In Outline -> Flag mode, show the country name next to the flag at all times,
  // and never show the name on the outline (left) card.
  if (side === 'right') {
    return `
      ${imgHtml}
      <span class="match-card-label">${escapeHtml(item.name)}</span>
    `;
  }
  if (isMatched) {
    return imgHtml;
  }
  return imgHtml;
}

function createTwoColCard(item, side) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'match-card';
  btn.dataset.id = item.id;
  btn.dataset.side = side;

  const isMatched = matchedIds.has(item.id);
  if (side === 'right') {
    btn.classList.add('has-flag-label');
  }
  if (isMatched) {
    btn.classList.add('is-matched');
    btn.disabled = true;
  }

  btn.innerHTML = renderTwoColCardInner(item, side, isMatched);
  btn.addEventListener('click', () => handleTwoColClick(side, item.id));
  return btn;
}

function syncTwoColSelection() {
  leftColumn?.querySelectorAll('.match-card').forEach((el) => {
    el.classList.toggle('is-selected', el.dataset.id === selectedLeftId);
  });
  rightColumn?.querySelectorAll('.match-card').forEach((el) => {
    el.classList.toggle('is-selected', el.dataset.id === selectedRightId);
  });
}

function handleTwoColClick(side, id) {
  if (isLocked || matchedIds.has(id)) return;

  if (side === 'left') {
    selectedLeftId = selectedLeftId === id ? null : id;
  } else {
    selectedRightId = selectedRightId === id ? null : id;
  }

  syncTwoColSelection();

  if (selectedLeftId && selectedRightId) {
    checkTwoColMatch();
  }
}

function checkTwoColMatch() {
  const leftBtn = leftColumn?.querySelector(`.match-card[data-id="${selectedLeftId}"]`);
  const rightBtn = rightColumn?.querySelector(`.match-card[data-id="${selectedRightId}"]`);

  if (selectedLeftId === selectedRightId) {
    const matchedItem = roundItems.find((item) => item.id === selectedLeftId);
    matchedIds.add(selectedLeftId);
    selectedLeftId = null;
    selectedRightId = null;

    if (leftBtn && rightBtn && matchedItem) {
      leftBtn.classList.remove('is-selected');
      leftBtn.classList.add('is-matched');
      leftBtn.disabled = true;
      leftBtn.innerHTML = renderTwoColCardInner(matchedItem, 'left', true);

      rightBtn.classList.remove('is-selected');
      rightBtn.classList.add('is-matched', 'has-flag-label');
      rightBtn.disabled = true;
      rightBtn.innerHTML = renderTwoColCardInner(matchedItem, 'right', true);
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
}

function renderGridTileContent(btn, tile) {
  const isMatched = matchedIds.has(tile.item.id);
  const isRevealed = isMatched || tile.flipped;

  btn.classList.toggle('is-matched', isMatched);
  btn.classList.toggle('is-flipped', !isMatched && tile.flipped);
  btn.classList.toggle('is-face-down', !isRevealed);
  btn.disabled = isMatched;
  btn.setAttribute('aria-pressed', String(isRevealed));
  btn.setAttribute(
    'aria-label',
    isMatched
      ? `${tile.item.name} flag (matched)`
      : tile.flipped
        ? `${tile.item.name} flag (face up)`
        : 'Face-down flag card'
  );

  if (isMatched) {
    btn.innerHTML = `
      <img src="${escapeHtml(tile.item.flagSvg)}" alt="${escapeHtml(tile.item.name)} flag" />
      <span class="match-card-label">${escapeHtml(tile.item.name)}</span>
    `;
  } else if (tile.flipped) {
    btn.innerHTML = `<img src="${escapeHtml(tile.item.flagSvg)}" alt="${escapeHtml(tile.item.name)} flag" />`;
  } else {
    btn.innerHTML = `
      <img
        class="card-back-img"
        src="${escapeHtml(selectedBack.src)}"
        alt="${escapeHtml(selectedBack.label)}"
        onerror="this.replaceWith(Object.assign(document.createElement('span'), { className: 'card-back-fallback', textContent: '?' }))"
      />
    `;
  }
}

function refreshFaceDownGridTiles() {
  for (const tile of gridTiles) {
    if (matchedIds.has(tile.item.id) || tile.flipped) continue;
    const btn = leftColumn?.querySelector(`.match-card[data-tile-key="${tile.tileKey}"]`);
    if (btn) {
      renderGridTileContent(btn, tile);
    }
  }
}

function createGridFlagTile(tile) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'match-card';
  btn.dataset.tileKey = tile.tileKey;
  btn.dataset.id = tile.item.id;

  renderGridTileContent(btn, tile);

  btn.addEventListener('click', () => handleGridTileClick(tile.tileKey));
  return btn;
}

function handleGridTileClick(tileKey) {
  if (isLocked) return;

  const tile = gridTiles.find((t) => t.tileKey === tileKey);
  if (!tile || matchedIds.has(tile.item.id) || tile.flipped) return;

  const btn = leftColumn?.querySelector(`.match-card[data-tile-key="${tileKey}"]`);
  if (!btn) return;

  tile.flipped = true;
  renderGridTileContent(btn, tile);

  if (!firstFlippedKey) {
    firstFlippedKey = tileKey;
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
    tile.flipped = true;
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
}

function buildGridPairsForSize(pool, size) {
  const totalTiles = size * size;
  const neededPairs = Math.floor(totalTiles / 2);
  if (pool.length === 0 || neededPairs === 0) return { pairs: [], tiles: [] };

  const shuffledPool = shuffle(pool);
  const pairs = [];
  for (let i = 0; i < neededPairs; i += 1) {
    pairs.push(shuffledPool[i % shuffledPool.length]);
  }

  const tiles = shuffle(
    pairs.flatMap((item, pairIdx) => [
      { tileKey: `${item.id}-${pairIdx}-a`, item, flipped: false },
      { tileKey: `${item.id}-${pairIdx}-b`, item, flipped: false },
    ])
  );

  return { pairs, tiles };
}

function startRound() {
  if (!leftColumn || !rightColumn) return;

  clearRoundCompleteAnimation();

  const pool = getPoolItems();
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

  if (pool.length === 0) {
    updateProgress();
    setStatus('No entries available for this filter.');
    return;
  }

  if (gameMode === 'outline-to-flag') {
    const count = Math.min(boardSize, pool.length);
    roundItems = shuffle(pool).slice(0, count);
    totalPairsInRound = roundItems.length;

    const leftOrder = shuffle(roundItems);
    const rightOrder = shuffle(roundItems);
    for (const item of leftOrder) {
      leftColumn.appendChild(createTwoColCard(item, 'left'));
    }
    for (const item of rightOrder) {
      rightColumn.appendChild(createTwoColCard(item, 'right'));
    }
    updateProgress();
    setStatus('Pick an outline on the left, then click its matching flag on the right.');
  } else {
    const { pairs, tiles } = buildGridPairsForSize(pool, boardSize);
    roundItems = pairs;
    totalPairsInRound = pairs.length;
    gridTiles = tiles;

    for (const tile of gridTiles) {
      leftColumn.appendChild(createGridFlagTile(tile));
    }
    updateProgress();
    setStatus(`Pick two cards on the ${boardSize}x${boardSize} grid to match identical flags.`);
  }
}

function bindEvents() {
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
    renderContinentBanner();
    startRound();
  });

  newRoundBtn?.addEventListener('click', () => {
    startRound();
  });
}

async function init() {
  clearError();
  renderBackSelector();
  bindEvents();
  updateToolbarAndBoardClasses();

  try {
    const loaded = await loadActiveItems();
    if (Array.isArray(loaded)) {
      allItems = loaded.map(normalizeRow).filter((x) => x.id);
    } else if (loaded && Array.isArray(loaded.items)) {
      if (loaded.dataset) activeDataset = loaded.dataset;
      allItems = loaded.items.map(normalizeRow).filter((x) => x.id);
    } else {
      throw new Error('Unexpected return value from loadActiveItems()');
    }

    selectedContinent = 'all';

    if (datasetBadge && activeDataset?.label) {
      datasetBadge.textContent = activeDataset.label;
    }

    renderContinentBanner();
    startRound();
  } catch (err) {
    showError(`Could not load Flag Match: ${err?.message || err}`);
    setStatus('Unable to start round.');
  }
}

init();