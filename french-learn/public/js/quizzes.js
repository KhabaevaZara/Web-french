(function () {
  'use strict';
  const { $, el } = window.util;

  const state = {
    quizzes: [],
    current: null,
    questionIndex: 0,
    points: 0,
    timeLeft: 0,
    timer: null,
    locked: false,
  };

  async function loadQuizzes() {
    try {
      const data = await API.get('/api/quizzes');
      state.quizzes = data.quizzes || [];
      renderQuizzes();
    } catch (e) {
      console.error(e);
    }
  }

  function renderQuizzes() {
    const list = document.getElementById('quiz-list');
    list.innerHTML = '';
    state.quizzes.forEach((q) => {
      const best = q.best_score != null ? `${q.best_score} очков` : '—';
      list.appendChild(
        el('article', { class: 'quiz-card', dataset: { quizId: q.id } }, [
          el('div', { class: 'quiz-card__icon', text: q.icon || '🎯' }),
          el('h3', { class: 'quiz-card__title', text: q.title }),
          el('p', { class: 'quiz-card__meta', text: `${q.question_count} вопросов` }),
          el('p', { class: 'quiz-card__best', text: `Лучший результат: ${best}` }),
          el('button', {
            class: 'btn btn--primary',
            text: 'Играть',
            onclick: () => startQuiz(q.id),
          }),
        ])
      );
    });
  }

  async function startQuiz(id) {
    try {
      const quiz = await API.get(`/api/quizzes/${id}`);
      state.current = quiz;
      state.questionIndex = 0;
      state.points = 0;
      state.locked = false;

      document.getElementById('quiz-list').hidden = true;
      document.querySelector('.quiz-hub').hidden = true;
      document.getElementById('quiz-result').hidden = true;
      document.getElementById('quiz-runner').hidden = false;

      renderQuestion();
    } catch (e) {
      console.error(e);
      alert('Не удалось загрузить викторину');
    }
  }

  function renderQuestion() {
    clearInterval(state.timer);
    const q = state.current.questions[state.questionIndex];
    if (!q) return finishQuiz();
    state.locked = false;

    $('#quiz-progress').textContent =
      `Вопрос ${state.questionIndex + 1} / ${state.current.questions.length}`;
    $('#quiz-points').textContent = `Баллы: ${state.points}`;
    $('[data-quiz-question-text]').textContent = q.text;

    const opts = $('[data-quiz-options]');
    opts.innerHTML = '';
    q.options.forEach((opt, i) => {
      const btn = el('button', {
        text: opt,
        onclick: () => selectOption(i, btn, q),
      });
      opts.appendChild(btn);
    });

    state.timeLeft = state.current.time_per_question || 30;
    updateTimer();
    state.timer = setInterval(() => {
      state.timeLeft--;
      updateTimer();
      if (state.timeLeft <= 0) {
        clearInterval(state.timer);
        timeUp(q);
      }
    }, 1000);
  }

  function updateTimer() {
    const m = String(Math.floor(state.timeLeft / 60)).padStart(2, '0');
    const s = String(state.timeLeft % 60).padStart(2, '0');
    const elTimer = document.getElementById('quiz-timer');
    elTimer.textContent = `⏱ ${m}:${s}`;
    elTimer.classList.toggle('is-warning', state.timeLeft <= 5);
  }

  function selectOption(index, btn, q) {
    if (state.locked) return;
    state.locked = true;
    clearInterval(state.timer);

    const buttons = document.querySelectorAll('[data-quiz-options] button');
    buttons.forEach((b, i) => {
      b.disabled = true;
      if (i === q.correct_index) b.classList.add('is-correct');
      else if (i === index) b.classList.add('is-wrong');
    });

    if (index === q.correct_index) {
      const bonus = Math.max(0, state.timeLeft);
      state.points += 10 + Math.floor(bonus / 3);
      $('#quiz-points').textContent = `Баллы: ${state.points}`;
    }

    setTimeout(() => {
      state.questionIndex++;
      if (state.questionIndex >= state.current.questions.length) finishQuiz();
      else renderQuestion();
    }, 1200);
  }

  function timeUp(q) {
    if (state.locked) return;
    state.locked = true;
    document.querySelectorAll('[data-quiz-options] button').forEach((b, i) => {
      b.disabled = true;
      if (i === q.correct_index) b.classList.add('is-correct');
    });
    setTimeout(() => {
      state.questionIndex++;
      if (state.questionIndex >= state.current.questions.length) finishQuiz();
      else renderQuestion();
    }, 1200);
  }

  async function finishQuiz() {
    clearInterval(state.timer);
    document.getElementById('quiz-runner').hidden = true;
    document.getElementById('quiz-result').hidden = false;
    $('#quiz-result-score').textContent = `${state.points} баллов`;

    let rank = 'Новичок';
    if (state.points >= 200) rank = '🏆 Эксперт';
    else if (state.points >= 150) rank = '🥇 Мастер';
    else if (state.points >= 80) rank = '🥈 Ученик';
    $('#quiz-result-rank').textContent = rank;

    try {
      await API.post(`/api/quizzes/${state.current.id}/submit`, { points: state.points });
      await API.post('/api/games/quiz/finish', {
        title: state.current.title,
        detail: `Очки: ${state.points}`,
        score: state.points,
      });
    } catch (e) {
      console.error(e);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const exit = document.getElementById('btn-quiz-exit');
    if (exit) exit.addEventListener('click', () => {
      clearInterval(state.timer);
      if (confirm('Выйти?')) location.reload();
    });
    const retry = document.getElementById('btn-quiz-retry');
    if (retry) retry.addEventListener('click', () => location.reload());

    loadQuizzes();
  });
})();