// quiz/js/quiz.js
import { loadActiveItems } from '../../js/data.js';
import { getAvailableContinents, filterByContinent } from '../../js/continent-filter.js';

const ROOT_URL = new URL('../../', import.meta.url);
const rootAsset = (relPath) =>
  new URL(String(relPath || '').replace(/^\.?\//, ''), ROOT_URL).href;

const CONTINENT_OUTLINE_DIR = rootAsset('data/continent-outlines');
const AUTO_ADVANCE_DELAY_MS = 950;

const continentBarEl =
  document.getElementById('continent-banner') ||
  document.getElementById('continent-filter') ||
  document.querySelector('.continent-banner') ||
  document.querySelector('.continent-filter');

const scoreEl =
  document.getElementById('score-stat') ||
  document.getElementById('quiz-score') ||
  document.getElementById('score-label') ||
  document.getElementById('score') ||
  document.querySelector('[data-stat="score"]') ||
  document.querySelector('.quiz-score, .score-label, .score');

const streakEl =
  document.getElementById('streak-stat') ||
  document.getElementById('quiz-streak') ||
  document.getElementById('streak-label') ||
  document.getElementById('streak') ||
  document.querySelector('[data-stat="streak"]') ||
  document.querySelector('.quiz-streak, .streak-label, .streak');

const questionCountEl =
  document.getElementById('question-stat') ||
  document.getElementById('quiz-question-count') ||
  document.getElementById('question-label') ||
  document.getElementById('question-count') ||
  document.getElementById('question-progress') ||
  document.querySelector('[data-stat="question"]') ||
  document.querySelector('.quiz-question-count, .question-label, .question-count, .question-progress');

const statsContainerEl =
  document.getElementById('quiz-stats') ||
  document.querySelector('.quiz-stats, .stats-bar');

const newQuizBtn =
  document.getElementById('new-quiz-btn') ||
  document.getElementById('restart-quiz-btn') ||
  document.querySelector('[data-action="new-quiz"]');

const modeButtons = Array.from(
  document.querySelectorAll('[data-quiz-mode], [data-mode], .quiz-mode-btn, .mode-btn')
);

const errorBoxEl =
  document.getElementById('error-box') ||
  document.querySelector('.error-box');

let activeDataset = {
  key: 'countries',
  label: 'World Countries',
  singular: 'country',
  plural: 'countries',
  flagDir: rootAsset('data/country-flags'),
  outlineDir: rootAsset('data/country-outlines'),
};

let quizStageEl = null;
let allItems = [];
let selectedContinent = 'all';
let quizMode = 'guess-country'; // 'guess-country' | 'guess-capital'
let questions = [];
let currentIndex = 0;
let score = 0;
let streak = 0;
let answered = false;
let advanceTimerId = null;

function clearAutoAdvanceTimer() {
  if (advanceTimerId !== null) {
    window.clearTimeout(advanceTimerId);
    advanceTimerId = null;
  }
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

function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function formatCapital(value) {
  if (Array.isArray(value)) {
    return value.map((v) => String(v ?? '').trim()).filter(Boolean).join(', ');
  }
  return String(value ?? '').trim();
}

function showError(message) {
  console.error('[Flag Quiz]', message);
  if (errorBoxEl) {
    errorBoxEl.hidden = false;
    errorBoxEl.style.display = 'block';
    errorBoxEl.textContent = message;
  }
}

function clearError() {
  if (!errorBoxEl) return;
  errorBoxEl.hidden = true;
  errorBoxEl.style.display = 'none';
  errorBoxEl.textContent = '';
}

function getOrCreateStage() {
  if (quizStageEl && quizStageEl.isConnected) {
    return quizStageEl;
  }

  const existing =
    document.getElementById('quiz-stage') ||
    document.getElementById('quiz-card') ||
    document.getElementById('quiz-container') ||
    document.getElementById('quiz-area') ||
    document.querySelector('.quiz-stage') ||
    document.querySelector('.quiz-card') ||
    document.querySelector('.quiz-container');

  if (existing) {
    document.querySelectorAll('#quiz-stage, .quiz-stage').forEach((el) => {
      if (el !== existing) el.remove();
    });
    quizStageEl = existing;
    return quizStageEl;
  }

  const stage = document.createElement('section');
  stage.id = 'quiz-stage';
  stage.className = 'quiz-stage';
  const anchor = continentBarEl?.parentElement || document.querySelector('main') || document.body;
  anchor.appendChild(stage);
  quizStageEl = stage;
  return quizStageEl;
}

function resolveAssetPath(value, fallbackDir, id) {
  const raw = String(value ?? '').trim();
  if (raw && !/^file:/i.test(raw)) {
    if (/^(https?:|data:|blob:)/i.test(raw)) return raw;
    return rootAsset(raw);
  }
  return `${fallbackDir}/${id}.svg`;
}

function normalizeItem(raw) {
  const id = String(raw?.id ?? '').trim().toLowerCase();
  const name = String(raw?.name ?? raw?.country ?? raw?.state ?? id).trim();
  const capital = formatCapital(raw?.capital);
  const flagDir = activeDataset?.flagDir
    ? rootAsset(activeDataset.flagDir)
    : rootAsset('data/country-flags');
  const outlineDir = activeDataset?.outlineDir
    ? rootAsset(activeDataset.outlineDir)
    : rootAsset('data/country-outlines');

  return {
    ...raw,
    id,
    name,
    capital,
    continent: String(raw?.continent ?? '').trim(),
    flagSvg: resolveAssetPath(raw?.flagSvg, flagDir, id),
    outlineSvg: resolveAssetPath(raw?.outlineSvg, outlineDir, id),
  };
}

function setStatText(target, prefix, valueText) {
  if (!target) return false;
  const childMatch = Array.from(target.querySelectorAll('span, strong, b, em')).find((el) =>
    el.textContent.toLowerCase().includes(prefix.toLowerCase())
  );
  if (childMatch) {
    childMatch.textContent = `${prefix}${valueText}`;
    return true;
  }
  target.textContent = `${prefix}${valueText}`;
  return true;
}

function updateStats() {
  const shown = questions.length === 0 ? 0 : Math.min(currentIndex + 1, questions.length);
  const questionText = `${shown} / ${questions.length}`;

  const updatedScore = setStatText(scoreEl, 'Score: ', String(score));
  const updatedStreak = setStatText(streakEl, 'Streak: ', String(streak));
  const updatedQuestion = setStatText(questionCountEl, 'Question: ', questionText);

  if ((!updatedScore || !updatedStreak || !updatedQuestion) && statsContainerEl) {
    const spans = Array.from(statsContainerEl.querySelectorAll('span, div, p')).filter(
      (el) => el.children.length === 0
    );
    for (const el of spans) {
      const txt = el.textContent || '';
      if (/^score\s*:/i.test(txt)) el.textContent = `Score: ${score}`;
      else if (/^streak\s*:/i.test(txt)) el.textContent = `Streak: ${streak}`;
      else if (/^question\s*:/i.test(txt)) el.textContent = `Question: ${questionText}`;
    }
  }
}

function syncModeButtons() {
  for (const btn of modeButtons) {
    const rawMode = (btn.dataset.quizMode || btn.dataset.mode || '').toLowerCase();
    const isCapital = rawMode.includes('capital');
    const targetMode = isCapital ? 'guess-capital' : 'guess-country';
    const isActive = targetMode === quizMode;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
  }
}

function renderContinentBar() {
  if (!continentBarEl) return;

  if (activeDataset?.key !== 'countries') {
    continentBarEl.hidden = true;
    continentBarEl.innerHTML = '';
    return;
  }

  const continents = getAvailableContinents(allItems);
  if (!Array.isArray(continents) || continents.length <= 1) {
    continentBarEl.hidden = true;
    continentBarEl.innerHTML = '';
    return;
  }

  continentBarEl.hidden = false;
  continentBarEl.innerHTML = '';

  for (const continent of continents) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'continent-btn';
    btn.dataset.continent = continent;

    const isActive = String(continent).toLowerCase() === String(selectedContinent).toLowerCase();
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

    continentBarEl.appendChild(btn);
  }
}

function getChoiceLabel(item, mode) {
  if (mode === 'guess-capital') {
    return item.capital || item.name;
  }
  return item.name;
}

function buildQuestions(pool, mode) {
  const candidates =
    mode === 'guess-capital'
      ? pool.filter((item) => Boolean(item.capital))
      : pool;

  if (candidates.length === 0) return [];

  const count = Math.min(10, candidates.length);
  const picked = shuffle(candidates).slice(0, count);

  return picked.map((target) => {
    const distractors = shuffle(
      candidates.filter((item) => item.id !== target.id)
    ).slice(0, 3);
    const options = shuffle([target, ...distractors]);
    return { target, options };
  });
}

function renderQuestion() {
  clearAutoAdvanceTimer();
  const stage = getOrCreateStage();
  stage.innerHTML = '';
  updateStats();

  const singular =
    activeDataset?.singular || (activeDataset?.key === 'states' ? 'state' : 'country');

  if (questions.length === 0) {
    stage.innerHTML = `
      <div class="quiz-empty">
        <p>No quiz questions available for this ${escapeHtml(singular)} filter or mode.</p>
      </div>
    `;
    return;
  }

  if (currentIndex >= questions.length) {
    stage.innerHTML = `
      <div class="quiz-summary">
        <h2>Quiz Complete!</h2>
        <p>Final Score: <strong>${score}</strong> / ${questions.length} (Current Streak: <strong>${streak}</strong>)</p>
        <button type="button" class="quiz-next-btn" id="play-again-btn">Play Again</button>
      </div>
    `;
    stage.querySelector('#play-again-btn')?.addEventListener('click', () => startQuiz());
    return;
  }

  answered = false;
  const q = questions[currentIndex];
  const promptText =
    quizMode === 'guess-capital'
      ? `Which capital belongs to ${q.target.name}?`
      : `Which ${singular} does this flag belong to?`;

  stage.innerHTML = `
    <div class="quiz-panel">
      <div class="quiz-prompt-row">
        <p class="quiz-prompt">${escapeHtml(promptText)}</p>
        <img
          class="quiz-flag-img"
          src="${escapeHtml(q.target.flagSvg)}"
          alt="${escapeHtml(q.target.name)} flag"
          onerror="this.style.display='none'"
        />
      </div>
      <div class="quiz-options">
        ${q.options
          .map(
            (opt) => `
          <button type="button" class="quiz-option-btn" data-option-id="${escapeHtml(opt.id)}">
            ${escapeHtml(getChoiceLabel(opt, quizMode))}
          </button>
        `
          )
          .join('')}
      </div>
      <div class="quiz-footer" id="quiz-footer"></div>
    </div>
  `;

  stage.querySelectorAll('.quiz-option-btn').forEach((btn) => {
    btn.addEventListener('click', () => handleAnswer(btn.dataset.optionId, q));
  });
}

function handleAnswer(chosenId, q) {
  if (answered) return;
  answered = true;
  clearAutoAdvanceTimer();

  const stage = getOrCreateStage();
  const isCorrect = chosenId === q.target.id;

  if (isCorrect) {
    score += 1;
    streak += 1;
  } else {
    streak = 0;
  }

  updateStats();

  stage.querySelectorAll('.quiz-option-btn').forEach((btn) => {
    const id = btn.dataset.optionId;
    btn.disabled = true;
    if (id === q.target.id) {
      btn.classList.add('is-correct');
    } else if (id === chosenId) {
      btn.classList.add('is-wrong');
    }
  });

  const footer = stage.querySelector('#quiz-footer');
  if (footer) {
    const answerText = getChoiceLabel(q.target, quizMode);
    const isLast = currentIndex + 1 >= questions.length;
    footer.innerHTML = `
      <span class="quiz-feedback ${isCorrect ? 'is-correct' : 'is-wrong'}">
        ${isCorrect ? 'Correct!' : `Not quite — answer: ${escapeHtml(answerText)}`}
      </span>
      <span class="quiz-auto-status">
        ${isLast ? 'Showing summary shortly...' : 'Advancing to next question...'}
      </span>
    `;
  }

  advanceTimerId = window.setTimeout(() => {
    advanceTimerId = null;
    currentIndex += 1;
    renderQuestion();
  }, AUTO_ADVANCE_DELAY_MS);
}

function startQuiz() {
  clearAutoAdvanceTimer();
  score = 0;
  streak = 0;
  currentIndex = 0;
  answered = false;

  const pool = filterByContinent(allItems, selectedContinent, activeDataset?.key);
  questions = buildQuestions(pool, quizMode);
  syncModeButtons();
  renderQuestion();
}

function bindEvents() {
  continentBarEl?.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-continent]');
    if (!btn) return;
    selectedContinent = btn.dataset.continent || 'all';
    renderContinentBar();
    startQuiz();
  });

  for (const btn of modeButtons) {
    btn.addEventListener('click', () => {
      const rawMode = (btn.dataset.quizMode || btn.dataset.mode || '').toLowerCase();
      quizMode = rawMode.includes('capital') ? 'guess-capital' : 'guess-country';
      startQuiz();
    });
  }

  newQuizBtn?.addEventListener('click', () => {
    startQuiz();
  });
}

async function init() {
  clearError();
  getOrCreateStage();
  bindEvents();
  syncModeButtons();

  try {
    const loaded = await loadActiveItems();

    if (Array.isArray(loaded)) {
      allItems = loaded.map(normalizeItem).filter((item) => item.id);
    } else if (loaded && Array.isArray(loaded.items)) {
      if (loaded.dataset) {
        activeDataset = {
          ...activeDataset,
          ...loaded.dataset,
          singular:
            loaded.dataset.singular ||
            (loaded.dataset.key === 'states' ? 'state' : 'country'),
          plural:
            loaded.dataset.plural ||
            (loaded.dataset.key === 'states' ? 'states' : 'countries'),
          flagDir: loaded.dataset.flagDir ? rootAsset(loaded.dataset.flagDir) : activeDataset.flagDir,
          outlineDir: loaded.dataset.outlineDir
            ? rootAsset(loaded.dataset.outlineDir)
            : activeDataset.outlineDir,
        };
      }
      allItems = loaded.items.map(normalizeItem).filter((item) => item.id);
    } else {
      throw new Error('Unexpected return value from loadActiveItems().');
    }

    renderContinentBar();
    startQuiz();
  } catch (err) {
    showError(`Could not load Flag Quiz: ${err?.message || err}`);
    updateStats();
  }
}

init();