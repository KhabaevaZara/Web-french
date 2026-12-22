(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

  const CAT_GROUP = {
    culture: 'culture', art: 'culture', literature: 'culture', music: 'culture', symbols: 'culture',
    history: 'history', holidays: 'history',
    geography: 'geography', cities: 'geography',
    cuisine: 'everyday', etiquette: 'everyday', sport: 'everyday',
  };

  const CAT_LABEL = {
    culture: 'Культура', art: 'Искусство', literature: 'Литература', music: 'Музыка и кино',
    symbols: 'Символы', history: 'История', holidays: 'Праздники',
    geography: 'География', cities: 'Города',
    cuisine: 'Кухня', etiquette: 'Этикет', sport: 'Спорт',
  };

  const ICONS = {
    questions: '/media/tests/meta-questions.png',
    time: '/media/tests/meta-time.png',
    attempts: '/media/tests/meta-attempts.png',
    best: '/media/tests/meta-best.png',
  };

  const POINTS_PER_QUESTION = 10;

  const state = {
    list: [],
    category: 'all',
    currentQuiz: null,
    index: 0,
    points: 0,
    answers: [],
    locked: false,
    timerId: null,
    timeLeft: 0,
    submitting: false,
  };

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function groupOf(cat) {
    return CAT_GROUP[cat] || 'everyday';
  }

  // ==================== Список ====================

  async function loadQuizzes() {
    const grid = $('quizzes-grid');
    try {
      const data = await API.get('/api/quizzes');
      state.list = data.quizzes || [];
      updateTabCounts();
      renderQuizzes();
    } catch (e) {
      console.error(e);
      if (grid) {
        grid.innerHTML = '<div class="quizzes-empty">Не удалось загрузить викторины. Попробуйте обновить страницу.</div>';
      }
    }
  }

  function updateTabCounts() {
    const counts = { all: state.list.length, culture: 0, history: 0, geography: 0, everyday: 0 };
    state.list.forEach((q) => {
      const g = groupOf(q.category);
      if (counts[g] != null) counts[g]++;
    });
    document.querySelectorAll('.tab-count').forEach((el) => {
      const key = el.dataset.count;
      if (counts[key] != null) el.textContent = counts[key];
    });
  }

  function renderQuizzes() {
    const grid = $('quizzes-grid');
    if (!grid) return;

    const list = state.category === 'all'
      ? state.list
      : state.list.filter((q) => groupOf(q.category) === state.category);

    grid.innerHTML = '';
    if (!list.length) {
      grid.innerHTML = '<div class="quizzes-empty">В этой категории пока нет викторин.</div>';
      return;
    }

    list.forEach((q) => {
      const card = document.createElement('article');
      card.className = 'quiz-card';
      card.dataset.category = q.category || '';
      card.dataset.id = String(q.id);

      const iconUrl = q.icon || '';
      const hasIcon = !!iconUrl;
      const bestValid = q.best_score != null && q.best_score >= 0 && q.attempts_count > 0;
      const bestHtml = bestValid
        ? `<span class="quiz-card__best"><img class="meta-icon" src="${ICONS.best}" alt="" onerror="this.style.display='none'"> Лучший: ${q.best_score} очков</span>`
        : '';

      card.innerHTML = `
        <div class="quiz-card__head">
          <div class="quiz-card__thumb ${hasIcon ? '' : 'is-empty'}"
               title="Положите картинку: ${escapeHtml(iconUrl || '/media/quizzes/<slug>.png')}">
            ${hasIcon ? `<img class="quiz-card__img" src="${escapeHtml(iconUrl)}" alt=""
                 loading="lazy"
                 onerror="this.onerror=null;this.style.display='none';this.parentElement.classList.add('is-empty');">` : ''}
          </div>
          <div class="quiz-card__badges">
            <span class="badge badge--cat">${escapeHtml(CAT_LABEL[q.category] || q.category || 'Викторина')}</span>
            <span class="badge badge--time">${q.time_per_question || 30} сек/вопрос</span>
          </div>
        </div>
        <h3 class="quiz-card__title">${escapeHtml(q.title)}</h3>
        <p class="quiz-card__desc">${escapeHtml(q.description || 'Проверьте знания в игровой форме.')}</p>
        <div class="quiz-card__meta">
          <span><img class="meta-icon" src="${ICONS.questions}" alt="" onerror="this.style.display='none'"> ${q.question_count} вопросов</span>
          <span><img class="meta-icon" src="${ICONS.time}" alt="" onerror="this.style.display='none'"> ~${Math.max(1, Math.ceil((q.question_count * (q.time_per_question || 30)) / 60))} мин</span>
          ${q.attempts_count ? `<span><img class="meta-icon" src="${ICONS.attempts}" alt="" onerror="this.style.display='none'"> Попыток: ${q.attempts_count}</span>` : ''}
          ${bestHtml}
        </div>
        <div class="quiz-card__footer">
          <button class="btn btn--primary quiz-card__btn" type="button">
            Играть <span class="arrow">→</span>
          </button>
        </div>
      `;

      card.addEventListener('click', (ev) => {
        if (ev.target.closest('button') || ev.target.closest('.quiz-card')) {
          startQuiz(q.id);
        }
      });

      grid.appendChild(card);
    });
  }

  // ==================== Прохождение ====================

  async function startQuiz(id) {
    try {
      const quiz = await API.get('/api/quizzes/' + id);
      if (!quiz || !Array.isArray(quiz.questions) || !quiz.questions.length) {
        alert('В этой викторине пока нет вопросов.');
        return;
      }
      state.currentQuiz = quiz;
      state.index = 0;
      state.points = 0;
      state.answers = new Array(quiz.questions.length).fill(null);
      state.locked = false;

      showRunner();
      renderQuestion();
    } catch (e) {
      console.error(e);
      alert('Не удалось открыть викторину: ' + (e && e.message ? e.message : e));
    }
  }

  function showRunner() {
    $('quizzes-grid').hidden = true;
    document.querySelector('.category-tabs').hidden = true;
    $('quiz-result-wrap').hidden = true;
    $('quiz-runner-wrap').hidden = false;

    const quiz = state.currentQuiz;
    $('quiz-runner-title').textContent = quiz.title || '';
  }

  function showList() {
    stopTimer();
    $('quiz-runner-wrap').hidden = true;
    $('quiz-result-wrap').hidden = true;
    $('quizzes-grid').hidden = false;
    document.querySelector('.category-tabs').hidden = false;
    state.currentQuiz = null;
    state.answers = [];
    state.index = 0;
    state.points = 0;
    state.locked = false;
  }

  function stopTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function startTimer() {
    stopTimer();
    const quiz = state.currentQuiz;
    state.timeLeft = quiz.time_per_question || 30;
    updateTimerDisplay();

    state.timerId = setInterval(() => {
      state.timeLeft--;
      updateTimerDisplay();
      if (state.timeLeft <= 0) {
        stopTimer();
        timeoutQuestion();
      }
    }, 1000);
  }

  function updateTimerDisplay() {
    const el = $('quiz-timer');
    if (!el) return;
    const s = Math.max(0, state.timeLeft);
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    el.textContent = `${mm}:${ss}`;
    el.classList.toggle('is-warning', s <= 5);
  }

  function renderQuestion() {
    const quiz = state.currentQuiz;
    if (!quiz) return;
    const total = quiz.questions.length;
    const q = quiz.questions[state.index];

    state.locked = false;

    $('quiz-counter').textContent = `Вопрос ${state.index + 1} из ${total}`;
    $('quiz-qnum').textContent = `Вопрос ${state.index + 1}`;
    $('quiz-question').textContent = q.text;
    $('quiz-points').textContent = `Очки: ${state.points}`;

    const pct = Math.round((state.index / total) * 100);
    $('quiz-progress-fill').style.width = pct + '%';

    const box = $('quiz-options');
    box.innerHTML = '';
    (q.options || []).forEach((opt, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.idx = String(idx);
      btn.innerHTML = `<span class="opt-key">${LETTERS[idx] || idx + 1}</span> <span>${escapeHtml(opt)}</span>`;
      btn.addEventListener('click', () => selectOption(idx));
      box.appendChild(btn);
    });

    startTimer();
  }

  function lockOptions() {
    document.querySelectorAll('#quiz-options button').forEach((b) => {
      b.disabled = true;
    });
  }

  function selectOption(idx) {
    if (state.locked) return;
    state.locked = true;
    stopTimer();

    const quiz = state.currentQuiz;
    const q = quiz.questions[state.index];
    state.answers[state.index] = idx;

    const buttons = document.querySelectorAll('#quiz-options button');
    buttons.forEach((b) => {
      const i = parseInt(b.dataset.idx, 10);
      if (i === q.correct_index) b.classList.add('is-correct');
      if (i === idx && idx !== q.correct_index) b.classList.add('is-wrong');
    });

    if (idx === q.correct_index) {
      state.points += POINTS_PER_QUESTION;
      $('quiz-points').textContent = `Очки: ${state.points}`;
    }

    lockOptions();
    setTimeout(nextQuestion, 750);
  }

  function timeoutQuestion() {
    if (state.locked) return;
    state.locked = true;
    stopTimer();

    const quiz = state.currentQuiz;
    const q = quiz.questions[state.index];
    state.answers[state.index] = -1;

    const buttons = document.querySelectorAll('#quiz-options button');
    buttons.forEach((b) => {
      const i = parseInt(b.dataset.idx, 10);
      if (i === q.correct_index) b.classList.add('is-correct');
    });

    lockOptions();
    setTimeout(nextQuestion, 750);
  }

  function nextQuestion() {
    const quiz = state.currentQuiz;
    if (!quiz) return;
    const total = quiz.questions.length;
    if (state.index < total - 1) {
      state.index++;
      renderQuestion();
    } else {
      finishQuiz();
    }
  }

  // ==================== Результат ====================

  async function finishQuiz() {
    const quiz = state.currentQuiz;
    if (!quiz || state.submitting) return;
    state.submitting = true;

    const total = quiz.questions.length;
    const maxPoints = total * POINTS_PER_QUESTION;

    try {
      await API.post(`/api/quizzes/${quiz.id}/submit`, { points: state.points });
    } catch (e) {
      console.error('submit:', e);
    } finally {
      state.submitting = false;
    }

    const item = state.list.find((q) => String(q.id) === String(quiz.id));
    if (item) {
      item.attempts_count = (item.attempts_count || 0) + 1;
      if (item.best_score == null || state.points > item.best_score) {
        item.best_score = state.points;
      }
    }

    renderResult(quiz, state.points, maxPoints);

    API.get('/api/quizzes').then((data) => {
      if (data && data.quizzes) {
        state.list = data.quizzes;
        updateTabCounts();
        if (!$('quizzes-grid').hidden) renderQuizzes();
      }
    }).catch(() => {});
  }

  function renderResult(quiz, points, maxPoints) {
    $('quiz-runner-wrap').hidden = true;
    $('quiz-result-wrap').hidden = false;

    const pct = maxPoints ? Math.round((points / maxPoints) * 100) : 0;
    $('quiz-result-title').textContent = quiz.title || 'Викторина';
    $('quiz-result-score').textContent = String(points);
    $('quiz-result-sub').textContent = `из ${maxPoints} очков (${pct}%)`;
    $('quiz-result-bar-fill').style.width = pct + '%';

    let verdict = '';
    if (pct === 100) verdict = 'Идеально! Все ответы верные.';
    else if (pct >= 80) verdict = 'Отличный результат!';
    else if (pct >= 60) verdict = 'Неплохо! Можно улучшить.';
    else verdict = 'Попробуйте ещё раз — получится лучше.';
    $('quiz-result-verdict').textContent = verdict;

    const reviewWrap = $('quiz-review');
    const reviewList = $('quiz-review-list');
    reviewList.innerHTML = '';

    quiz.questions.forEach((q, i) => {
      const chosen = state.answers[i];
      const ok = chosen === q.correct_index;
      const item = document.createElement('div');
      item.className = 'quiz-review__item ' + (ok ? 'is-ok' : 'is-bad');

      const chosenText = chosen != null && chosen >= 0 && q.options[chosen] != null
        ? `${LETTERS[chosen]}) ${q.options[chosen]}`
        : '— нет ответа / время вышло —';
      const correctText = `${LETTERS[q.correct_index] || ''}) ${q.options[q.correct_index] || ''}`;

      item.innerHTML = `
        <div class="quiz-review__q">${i + 1}. ${escapeHtml(q.text)}</div>
        <div class="quiz-review__ans">
          ${ok
            ? `Ваш ответ: <span class="right">${escapeHtml(chosenText)}</span> ✓`
            : `Ваш ответ: <span class="wrong">${escapeHtml(chosenText)}</span> · Правильно: <span class="right">${escapeHtml(correctText)}</span>`
          }
        </div>
      `;
      reviewList.appendChild(item);
    });
    reviewWrap.hidden = false;
  }

  // ==================== События ====================

  function bindEvents() {
    document.querySelectorAll('#quiz-tabs .tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#quiz-tabs .tab-btn').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        state.category = btn.dataset.cat || 'all';
        renderQuizzes();
      });
    });

    $('btn-quiz-back').addEventListener('click', () => {
      if (confirm('Прервать викторину? Результат не будет сохранён.')) showList();
    });

    $('btn-quiz-result-back').addEventListener('click', () => {
      showList();
      renderQuizzes();
    });

    $('btn-quiz-retry').addEventListener('click', () => {
      if (state.currentQuiz) startQuiz(state.currentQuiz.id);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    loadQuizzes();
  });
})();