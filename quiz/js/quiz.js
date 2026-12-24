// quiz/js/quiz.js
import { loadActiveItems } from '../../js/data.js';
import { filterByContinent } from '../../js/continent-filter.js';
import {
  DEFAULT_DATASET,
  escapeHtml,
  formatList,
  renderContinentBar,
  resolveAssetPath,
  rootAsset,
  setErrorBox,
  shuffle,
  unpackLoadedDataset,
} from '../../js/ui-shared.js';

const AUTO_ADVANCE_DELAY_MS = 950;
const $ = (sel) => document.querySelector(sel);

const continentBarEl = $('#continent-banner, .continent-banner');
const scoreEl = $('#score-stat, #quiz-score, [data-stat="score"]');
const streakEl = $('#streak-stat, #quiz-streak, [data-stat="streak"]');
const questionCountEl = $('#question-stat, #quiz-question-count, [data-stat="question"]');
const newQuizBtn = $('#new-quiz-btn, [data-action="new-quiz"]');
const modeButtons = Array.from(document.querySelectorAll('[data-quiz-mode], [data-mode], .quiz-mode-btn, .mode-btn'));
const errorEl = $('#error-box, .error-box');

let stageEl = null;
let activeDataset = { ...DEFAULT_DATASET };
let allItems = [];
let selectedContinent = 'all';
let quizMode = 'guess-country';
let questions = [];
let currentIndex = 0;
let score = 0;
let streak = 0;
let answered = false;
let timerId = null;

const clearTimer = () => {
  if (timerId !== null) {
    window.clearTimeout(timerId);
    timerId = null;
  }
};

function getSingularLabel() {
  const rawSingular =
    activeDataset?.singular ||
    (activeDataset?.key === 'states' || activeDataset?.id === 'states' ? 'state' : 'country');
  return rawSingular.charAt(0).toUpperCase() + rawSingular.slice(1);
}

function getStage() {
  if (stageEl?.isConnected) return stageEl;
  stageEl =
    $('#quiz-stage, #quiz-card, #quiz-container, .quiz-stage, .quiz-card') ||
    Object.assign(document.createElement('section'), { id: 'quiz-stage', className: 'quiz-stage' });
  if (!stageEl.isConnected) {
    (continentBarEl?.parentElement || $('main') || document.body).appendChild(stageEl);
  }
  return stageEl;
}

function normalizeItem(raw) {
  const id = String(raw?.id ?? '').trim().toLowerCase();
  const name = String(raw?.name ?? raw?.country ?? raw?.state ?? id).trim();
  return {
    ...raw,
    id,
    name,
    capital: formatList(raw?.capital),
    continent: String(raw?.continent ?? '').trim(),
    flagSvg: resolveAssetPath(raw?.flagSvg, activeDataset.flagDir || rootAsset('data/country-flags'), id),
    outlineSvg: resolveAssetPath(raw?.outlineSvg, activeDataset.outlineDir || rootAsset('data/country-outlines'), id),
  };
}

function updateStats() {
  const shown = questions.length ? Math.min(currentIndex + 1, questions.length) : 0;
  if (scoreEl) scoreEl.textContent = `Score: ${score}`;
  if (streakEl) streakEl.textContent = `Streak: ${streak}`;
  if (questionCountEl) questionCountEl.textContent = `Question: ${shown} / ${questions.length}`;
}

function syncModeButtons() {
  const singularLabel = getSingularLabel();

  for (const btn of modeButtons) {
    const isCapital = (btn.dataset.quizMode || btn.dataset.mode || '').toLowerCase().includes('capital');
    const targetMode = isCapital ? 'guess-capital' : 'guess-country';
    const active = targetMode === quizMode;

    if (!isCapital) {
      btn.textContent = `Guess ${singularLabel}`;
    }

    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
}

const choiceLabel = (item) => (quizMode === 'guess-capital' ? item.capital || item.name : item.name);

function buildQuestions(pool) {
  const candidates = quizMode === 'guess-capital' ? pool.filter((i) => Boolean(i.capital)) : pool;
  if (!candidates.length) return [];
  return shuffle(candidates)
    .slice(0, Math.min(10, candidates.length))
    .map((target) => ({
      target,
      options: shuffle([target, ...shuffle(candidates.filter((i) => i.id !== target.id)).slice(0, 3)]),
    }));
}

function renderQuestion() {
  clearTimer();
  const stage = getStage();
  updateStats();

  const singular = activeDataset.singular || (activeDataset.key === 'states' ? 'state' : 'country');

  if (!questions.length) {
    stage.innerHTML = `<div class="quiz-empty"><p>No quiz questions available for this ${escapeHtml(singular)} filter or mode.</p></div>`;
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
    stage.querySelector('#play-again-btn')?.addEventListener('click', startQuiz);
    return;
  }

  answered = false;
  const q = questions[currentIndex];
  const prompt =
    quizMode === 'guess-capital'
      ? `What is the capital of ${q.target.name}?`
      : `Which ${singular}'s flag is this?`;

  stage.innerHTML = `
    <div class="quiz-panel">
      <div class="quiz-prompt-row">
        <p class="quiz-prompt">${escapeHtml(prompt)}</p>
        <img class="quiz-flag-img" src="${escapeHtml(q.target.flagSvg)}" alt="${escapeHtml(q.target.name)} flag" onerror="this.style.display='none'" />
      </div>
      <div class="quiz-options">
        ${q.options.map((opt) => `<button type="button" class="quiz-option-btn" data-option-id="${escapeHtml(opt.id)}">${escapeHtml(choiceLabel(opt))}</button>`).join('')}
      </div>
      <div class="quiz-footer" id="quiz-footer"></div>
    </div>
  `;

  stage.querySelectorAll('.quiz-option-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (answered) return;
      answered = true;
      clearTimer();

      const chosenId = btn.dataset.optionId;
      const correct = chosenId === q.target.id;
      score += correct ? 1 : 0;
      streak = correct ? streak + 1 : 0;
      updateStats();

      stage.querySelectorAll('.quiz-option-btn').forEach((b) => {
        b.disabled = true;
        if (b.dataset.optionId === q.target.id) b.classList.add('is-correct');
        else if (b.dataset.optionId === chosenId) b.classList.add('is-wrong');
      });

      const footer = stage.querySelector('#quiz-footer');
      if (footer) {
        const isLast = currentIndex + 1 >= questions.length;
        footer.innerHTML = `
          <span class="quiz-feedback ${correct ? 'is-correct' : 'is-wrong'}">${correct ? 'Correct!' : `Not quite — answer: ${escapeHtml(choiceLabel(q.target))}`}</span>
          <span class="quiz-auto-status">${isLast ? 'Showing summary shortly...' : 'Advancing to next question...'}</span>
        `;
      }

      timerId = window.setTimeout(() => {
        timerId = null;
        currentIndex += 1;
        renderQuestion();
      }, AUTO_ADVANCE_DELAY_MS);
    });
  });
}

function startQuiz() {
  clearTimer();
  score = 0;
  streak = 0;
  currentIndex = 0;
  answered = false;
  questions = buildQuestions(filterByContinent(allItems, selectedContinent, activeDataset.key));
  syncModeButtons();
  renderQuestion();
}

async function init() {
  setErrorBox(errorEl, '');
  getStage();
  syncModeButtons();

  continentBarEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-continent]');
    if (!btn) return;
    selectedContinent = btn.dataset.continent || 'all';
    renderContinentBar(continentBarEl, { items: allItems, datasetKey: activeDataset.key, selectedContinent });
    startQuiz();
  });

  for (const btn of modeButtons) {
    btn.addEventListener('click', () => {
      quizMode = (btn.dataset.quizMode || btn.dataset.mode || '').toLowerCase().includes('capital')
        ? 'guess-capital'
        : 'guess-country';
      startQuiz();
    });
  }

  newQuizBtn?.addEventListener('click', startQuiz);

  try {
    const { dataset, rawItems } = unpackLoadedDataset(await loadActiveItems());
    activeDataset = dataset;
    allItems = rawItems.map(normalizeItem).filter((item) => item.id);
    renderContinentBar(continentBarEl, { items: allItems, datasetKey: activeDataset.key, selectedContinent });
    startQuiz();
  } catch (err) {
    console.error('[Flag Quiz]', err);
    setErrorBox(errorEl, `Could not load Flag Quiz: ${err?.message || err}`);
    updateStats();
  }
}

init();