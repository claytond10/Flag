// js/quiz.js
import { DATASETS, loadActiveItems } from './data.js';

const QUESTIONS_PER_QUIZ = 10;
const CHOICES_PER_QUESTION = 4;

const state = {
  dataset: DATASETS.countries,
  allItems: [],
  mode: 'name', // 'name' | 'capital'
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

function getAnswerValue(item, mode = state.mode) {
  return mode === 'capital' ? item.capital : item.name;
}

function buildQuestions(pool, mode) {
  const validPool = pool.filter((item) => {
    const val = getAnswerValue(item, mode);
    return Boolean(val && val.toLowerCase() !== 'unknown');
  });

  if (validPool.length < CHOICES_PER_QUESTION) {
    return null;
  }

  const count = Math.min(QUESTIONS_PER_QUIZ, validPool.length);
  const targets = shuffle(validPool).slice(0, count);

  return targets.map((target) => {
    const correctLabel = getAnswerValue(target, mode);
    const distractors = shuffle(
      validPool.filter(
        (candidate) =>
          candidate.id !== target.id &&
          getAnswerValue(candidate, mode).toLowerCase() !== correctLabel.toLowerCase()
      )
    )
      .slice(0, CHOICES_PER_QUESTION - 1)
      .map((item) => getAnswerValue(item, mode));

    const choices = shuffle([correctLabel, ...distractors]);

    return {
      target,
      correctLabel,
      choices,
    };
  });
}

function startQuiz() {
  state.error = null;
  state.currentIndex = 0;
  state.score = 0;
  state.streak = 0;
  state.answered = false;
  state.selectedChoice = null;
  state.isCorrect = false;

  const built = buildQuestions(state.allItems, state.mode);
  if (!built) {
    state.error = `Need at least 4 ${state.dataset.plural} in ${state.dataset.jsonPath} to run the quiz.`;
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

function syncModeButtons() {
  const buttons = els.modeControls.querySelectorAll('button[data-mode]');
  if (buttons[0]) {
    buttons[0].dataset.mode = 'name';
    buttons[0].textContent = `Guess ${state.dataset.singular === 'state' ? 'State' : 'Country'}`;
  }
  if (buttons[1]) {
    buttons[1].dataset.mode = 'capital';
    buttons[1].textContent = 'Guess Capital';
  }
  buttons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === state.mode);
  });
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
    els.summaryText.textContent = `You scored ${state.score} out of ${total} (${state.dataset.label}).`;
    return;
  }

  els.summaryCard.hidden = true;
  els.questionCard.hidden = false;

  const current = state.questions[state.currentIndex];
  els.flagImg.src = current.target.flagSvg;
  els.flagImg.alt = `Mystery ${state.dataset.singular} flag to identify`;
  els.promptText.textContent =
    state.mode === 'capital'
      ? `Which city is the capital of ${current.target.name}?`
      : `Which ${state.dataset.singular} does this flag belong to?`;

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
    const extraLang =
      state.dataset.hasLanguage && current.target.primaryLanguage
        ? `, Language: ${current.target.primaryLanguage}`
        : '';
    if (state.isCorrect) {
      els.feedbackText.textContent = `Correct! ${current.target.name} — Capital: ${current.target.capital}${extraLang}.`;
    } else {
      els.feedbackText.textContent = `Not quite: ${current.target.name} — Capital: ${current.target.capital}${extraLang}.`;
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
  if (nextMode !== 'name' && nextMode !== 'capital') return;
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
    document.title = `Flag Quiz — ${dataset.label}`;
    startQuiz();
  })
  .catch((err) => {
    state.error = `Could not load ${state.dataset.jsonPath} (${err.message}). Make sure you opened http://localhost:8000/.`;
    render();
  });