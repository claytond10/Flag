// js/quiz.js
import { DATASETS, loadActiveItems } from './data.js';
import { renderContinentBanner } from './continents.js';

const QUESTIONS_PER_QUIZ = 10;
const CHOICES_PER_QUESTION = 4;
const STATE_ONLY_MODES = new Set(['flower', 'bird']);

const state = {
  dataset: DATASETS.countries,
  allItems: [],
  selectedContinent: 'all',
  mode: 'name', // 'name' | 'capital' | 'flower' | 'bird'
  questions: [],
  currentIndex: 0,
  score: 0,
  streak: 0,
  answered: false,
  selectedChoice: null,
  isCorrect: false,
  error: null,
};

const els = {
  continentBanner: document.getElementById('continent-banner'),
  modeControls: document.getElementById('mode-controls'),
  scoreStat: document.getElementById('score-stat'),
  streakStat: document.getElementById('streak-stat'),
  questionStat: document.getElementById('question-stat'),
  newQuizBtn: document.getElementById('new-quiz-btn'),
  errorBox: document.getElementById('error-box'),
  questionCard: document.getElementById('question-card'),
  flagImg: document.getElementById('quiz-flag-img'),
  promptText: document.getElementById('prompt-text'),
  choicesGrid: document.getElementById('choices-grid'),
  feedbackBar: document.getElementById('feedback-bar'),
  feedbackText: document.getElementById('feedback-text'),
  nextBtn: document.getElementById('next-btn'),
  summaryCard: document.getElementById('summary-card'),
  summaryText: document.getElementById('summary-text'),
  playAgainBtn: document.getElementById('play-again-btn'),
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

function isModeAllowed(mode, dataset = state.dataset) {
  if (STATE_ONLY_MODES.has(mode)) {
    return Boolean(dataset.hasStateSymbols);
  }
  return mode === 'name' || mode === 'capital';
}

function getAnswerValue(item, mode = state.mode) {
  switch (mode) {
    case 'capital':
      return item.capital;
    case 'flower':
      return item.stateFlower;
    case 'bird':
      return item.stateBird;
    case 'name':
    default:
      return item.name;
  }
}

function getModeLabel(mode) {
  switch (mode) {
    case 'capital':
      return 'capital';
    case 'flower':
      return 'state flower';
    case 'bird':
      return 'state bird';
    case 'name':
    default:
      return state.dataset.singular;
  }
}

function buildQuestions(pool, mode) {
  const validPool = pool.filter((item) => {
    const val = getAnswerValue(item, mode);
    return Boolean(val && val.toLowerCase() !== 'unknown');
  });

  const uniqueValues = new Set(validPool.map((item) => getAnswerValue(item, mode).toLowerCase()));
  if (validPool.length < CHOICES_PER_QUESTION || uniqueValues.size < CHOICES_PER_QUESTION) {
    return null;
  }

  const count = Math.min(QUESTIONS_PER_QUIZ, validPool.length);
  const targets = shuffle(validPool).slice(0, count);

  return targets.map((target) => {
    const correctLabel = getAnswerValue(target, mode);
    const seenLabels = new Set([correctLabel.toLowerCase()]);
    const distractors = [];

    for (const candidate of shuffle(validPool)) {
      if (candidate.id === target.id) continue;
      const val = getAnswerValue(candidate, mode);
      const key = val.toLowerCase();
      if (seenLabels.has(key)) continue;
      seenLabels.add(key);
      distractors.push(val);
      if (distractors.length === CHOICES_PER_QUESTION - 1) break;
    }

    const choices = shuffle([correctLabel, ...distractors]);

    return {
      target,
      correctLabel,
      choices,
    };
  });
}

function startQuiz() {
  if (!isModeAllowed(state.mode)) {
    state.mode = 'name';
  }

  state.error = null;
  state.currentIndex = 0;
  state.score = 0;
  state.streak = 0;
  state.answered = false;
  state.selectedChoice = null;
  state.isCorrect = false;

  const scopedItems = getScopedItems();
  const built = buildQuestions(scopedItems, state.mode);
  if (!built) {
    const scopeText =
      state.dataset.key === 'countries' && state.selectedContinent !== 'all'
        ? `${state.selectedContinent} in ${state.dataset.jsonPath}`
        : state.dataset.jsonPath;
    state.error = `Need at least 4 distinct ${getModeLabel(state.mode)} answers in ${scopeText} to run this quiz mode.`;
    state.questions = [];
    render();
    return;
  }

  state.questions = built;
  render();
}

function handleAnswer(choiceLabel) {
  if (state.answered) return;
  const current = state.questions[state.currentIndex];
  if (!current) return;

  state.answered = true;
  state.selectedChoice = choiceLabel;
  state.isCorrect = choiceLabel === current.correctLabel;

  if (state.isCorrect) {
    state.score += 1;
    state.streak += 1;
  } else {
    state.streak = 0;
  }

  render();
}

function advanceQuestion() {
  if (!state.answered) return;
  state.currentIndex += 1;
  state.answered = false;
  state.selectedChoice = null;
  state.isCorrect = false;
  render();
}

function updateContinentBanner() {
  const isCountries = state.dataset.key === 'countries';
  els.continentBanner.hidden = !isCountries;
  if (!isCountries) return;

  renderContinentBanner(els.continentBanner, state.selectedContinent, (nextKey) => {
    state.selectedContinent = nextKey;
    updateContinentBanner();
    startQuiz();
  });
}

function syncModeButtons() {
  const showStateSymbols = Boolean(state.dataset.hasStateSymbols);

  els.modeControls.querySelectorAll('button[data-mode]').forEach((btn) => {
    const mode = btn.dataset.mode;
    if (mode === 'name') {
      btn.textContent = `Guess ${state.dataset.singular === 'state' ? 'State' : 'Country'}`;
      btn.hidden = false;
    } else if (mode === 'capital') {
      btn.textContent = 'Guess Capital';
      btn.hidden = false;
    } else if (mode === 'flower') {
      btn.textContent = 'Guess State Flower';
      btn.hidden = !showStateSymbols;
    } else if (mode === 'bird') {
      btn.textContent = 'Guess State Bird';
      btn.hidden = !showStateSymbols;
    }

    btn.classList.toggle('active', mode === state.mode);
  });
}

function getPromptText(target, mode) {
  switch (mode) {
    case 'capital':
      return `Which city is the capital of ${target.name}?`;
    case 'flower':
      return `Which flower is the state flower of ${target.name}?`;
    case 'bird':
      return `Which bird is the state bird of ${target.name}?`;
    case 'name':
    default:
      return `Which ${state.dataset.singular} does this flag belong to?`;
  }
}

function formatFeedbackDetails(target) {
  const parts = [`Capital: ${target.capital}`];
  if (state.dataset.hasLanguage && target.primaryLanguage) {
    parts.push(`Language: ${target.primaryLanguage}`);
  }
  if (state.dataset.hasStateSymbols) {
    if (target.stateFlower) parts.push(`Flower: ${target.stateFlower}`);
    if (target.stateBird) parts.push(`Bird: ${target.stateBird}`);
  }
  return parts.join(', ');
}

function render() {
  const total = state.questions.length;
  const isFinished = total > 0 && state.currentIndex >= total;
  const displayQuestionNum = total === 0 ? 0 : Math.min(state.currentIndex + 1, total);

  els.scoreStat.textContent = `Score: ${state.score}`;
  els.streakStat.textContent = `Streak: ${state.streak}`;
  els.questionStat.textContent = `Question: ${displayQuestionNum} / ${total}`;
  syncModeButtons();

  if (state.error) {
    els.errorBox.textContent = state.error;
    els.errorBox.hidden = false;
    els.questionCard.hidden = true;
    els.summaryCard.hidden = true;
    return;
  }

  els.errorBox.textContent = '';
  els.errorBox.hidden = true;

  if (total === 0) {
    els.questionCard.hidden = true;
    els.summaryCard.hidden = true;
    return;
  }

  if (isFinished) {
    els.questionCard.hidden = true;
    els.summaryCard.hidden = false;
    const scopeLabel =
      state.dataset.key === 'countries' && state.selectedContinent !== 'all'
        ? `${state.dataset.label} — ${state.selectedContinent}`
        : state.dataset.label;
    els.summaryText.textContent = `You scored ${state.score} out of ${total} (${scopeLabel}).`;
    return;
  }

  els.summaryCard.hidden = true;
  els.questionCard.hidden = false;

  const current = state.questions[state.currentIndex];
  els.flagImg.src = current.target.flagSvg;
  els.flagImg.alt = `${current.target.name} flag`;
  els.promptText.textContent = getPromptText(current.target, state.mode);

  els.choicesGrid.replaceChildren();
  for (const choice of current.choices) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'choice-btn';
    btn.textContent = choice;
    btn.disabled = state.answered;

    if (state.answered) {
      if (choice === current.correctLabel) {
        btn.classList.add('correct');
      } else if (choice === state.selectedChoice) {
        btn.classList.add('wrong');
      }
    }

    btn.addEventListener('click', () => handleAnswer(choice));
    els.choicesGrid.append(btn);
  }

  if (state.answered) {
    els.feedbackBar.hidden = false;
    const details = formatFeedbackDetails(current.target);
    if (state.isCorrect) {
      els.feedbackText.textContent = `Correct! ${current.target.name} — ${details}.`;
    } else {
      els.feedbackText.textContent = `Not quite: ${current.target.name} — ${details}.`;
    }
    els.nextBtn.textContent =
      state.currentIndex + 1 >= total ? 'See Summary' : 'Next Flag';
  } else {
    els.feedbackBar.hidden = true;
    els.feedbackText.textContent = '';
  }
}

els.modeControls.addEventListener('click', (event) => {
  const btn = event.target.closest('button[data-mode]');
  if (!btn) return;
  const nextMode = btn.dataset.mode;
  if (!isModeAllowed(nextMode)) return;
  state.mode = nextMode;
  startQuiz();
});

els.newQuizBtn.addEventListener('click', startQuiz);
els.nextBtn.addEventListener('click', advanceQuestion);
els.playAgainBtn.addEventListener('click', startQuiz);

loadActiveItems()
  .then(({ dataset, items }) => {
    state.dataset = dataset;
    state.allItems = items;
    state.selectedContinent = 'all';
    document.title = `Flag Quiz — ${dataset.label}`;
    updateContinentBanner();
    startQuiz();
  })
  .catch((err) => {
    state.error = `Could not load ${state.dataset.jsonPath} (${err.message}). Make sure you opened http://localhost:8000/.`;
    render();
  });