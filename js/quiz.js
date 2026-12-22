// js/quiz.js
import { loadActiveItems } from './data.js';
import {
  getAvailableContinents,
  filterByContinent,
  populateContinentSelect,
} from './continent-filter.js';

const continentSelect = document.getElementById('continent-filter');
const continentBanner = document.getElementById('continent-banner');
const datasetBadge = document.getElementById('dataset-badge');
const promptImg = document.getElementById('quiz-flag-img');
const promptTitle = document.getElementById('quiz-prompt');
const optionsContainer = document.getElementById('quiz-options');
const feedbackEl = document.getElementById('quiz-feedback');
const scoreEl = document.getElementById('quiz-score');
const streakEl = document.getElementById('quiz-streak');
const nextBtn = document.getElementById('next-question-btn');
const errorBox = document.getElementById('error-box');

let activeDataset = {
  key: 'countries',
  label: 'World Countries',
  flagDir: './country-flags',
  outlineDir: './country-outlines',
};
let allItems = [];
let selectedContinent = 'all';
let currentAnswer = null;
let answered = false;
let score = 0;
let totalAsked = 0;
let streak = 0;
let bestStreak = 0;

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

function getItemName(item) {
  return String(item?.name ?? item?.country ?? item?.state ?? item?.id ?? '').trim();
}

function getPool() {
  const filtered = filterByContinent(allItems, selectedContinent, activeDataset?.key);
  return filtered.length >= 4 ? filtered : allItems;
}

function updateScore() {
  if (scoreEl) {
    scoreEl.textContent = `Score: ${score} / ${totalAsked}`;
  }
  if (streakEl) {
    streakEl.textContent = `Streak: ${streak} (Best: ${bestStreak})`;
  }
}

function setFeedback(text, isCorrect = null) {
  if (!feedbackEl) return;
  feedbackEl.textContent = text;
  feedbackEl.classList.toggle('is-correct', isCorrect === true);
  feedbackEl.classList.toggle('is-wrong', isCorrect === false);
}

function renderContinentControls() {
  const showContinents = activeDataset?.key === 'countries';
  const continents = getAvailableContinents(allItems);

  if (continentSelect) {
    if (!showContinents || continents.length <= 1) {
      continentSelect.hidden = true;
    } else {
      continentSelect.hidden = false;
      populateContinentSelect(continentSelect, allItems, selectedContinent);
    }
  }

  if (continentBanner) {
    if (!showContinents || continents.length <= 1) {
      continentBanner.hidden = true;
      continentBanner.innerHTML = '';
    } else {
      continentBanner.hidden = false;
      continentBanner.innerHTML = '';
      for (const continent of continents) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'continent-btn';
        btn.dataset.continent = continent;
        btn.textContent = continent === 'all' ? 'All Continents' : continent;
        const isActive = continent.toLowerCase() === selectedContinent.toLowerCase();
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', String(isActive));
        continentBanner.appendChild(btn);
      }
    }
  }
}

function handleChoiceClick(chosenItem, btn) {
  if (answered || !currentAnswer) return;
  answered = true;
  totalAsked += 1;

  const isRight = chosenItem.id === currentAnswer.id;
  if (isRight) {
    score += 1;
    streak += 1;
    if (streak > bestStreak) {
      bestStreak = streak;
    }
    btn.classList.add('is-correct');
    setFeedback(`Correct — that is ${getItemName(currentAnswer)}.`, true);
  } else {
    streak = 0;
    btn.classList.add('is-wrong');
    optionsContainer?.querySelectorAll('.quiz-option-btn').forEach((el) => {
      if (el.dataset.id === currentAnswer.id) {
        el.classList.add('is-correct');
      }
    });
    setFeedback(`Not quite — that flag belongs to ${getItemName(currentAnswer)}.`, false);
  }

  optionsContainer?.querySelectorAll('.quiz-option-btn').forEach((el) => {
    el.disabled = true;
  });

  updateScore();
}

function nextQuestion() {
  const pool = getPool();
  if (pool.length === 0) return;

  answered = false;
  setFeedback('');

  const shuffled = shuffle(pool);
  currentAnswer = shuffled[0];
  const choices = shuffle(shuffled.slice(0, Math.min(4, shuffled.length)));

  if (promptTitle) {
    promptTitle.textContent = `Which ${activeDataset.singular || 'place'} does this flag belong to?`;
  }

  if (promptImg) {
    promptImg.src = currentAnswer.flagSvg;
    promptImg.alt = `${getItemName(currentAnswer)} flag`;
  }

  if (optionsContainer) {
    optionsContainer.innerHTML = '';
    for (const choice of choices) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quiz-option-btn';
      btn.dataset.id = choice.id;
      btn.textContent = getItemName(choice);
      btn.addEventListener('click', () => handleChoiceClick(choice, btn));
      optionsContainer.appendChild(btn);
    }
  }
}

function bindEvents() {
  continentSelect?.addEventListener('change', () => {
    selectedContinent = continentSelect.value || 'all';
    renderContinentControls();
    nextQuestion();
  });

  continentBanner?.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-continent]');
    if (!btn) return;
    selectedContinent = btn.dataset.continent || 'all';
    renderContinentControls();
    nextQuestion();
  });

  nextBtn?.addEventListener('click', () => {
    nextQuestion();
  });
}

async function init() {
  clearError();
  bindEvents();
  updateScore();

  try {
    const loaded = await loadActiveItems();
    if (loaded?.dataset) activeDataset = loaded.dataset;
    allItems = Array.isArray(loaded?.items) ? loaded.items : Array.isArray(loaded) ? loaded : [];
    selectedContinent = 'all';

    if (datasetBadge && activeDataset?.label) {
      datasetBadge.textContent = activeDataset.label;
    }

    renderContinentControls();
    nextQuestion();
  } catch (err) {
    showError(`Could not load quiz items: ${err?.message || err}`);
  }
}

init();