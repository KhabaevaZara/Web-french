(function () {
  'use strict';
  const { $, el } = window.util;

  const state = {
    category: 'grammar',
    tests: [],
    current: null,
    questionIndex: 0,
    score: 0,
    locked: false,
  };

  async function loadTests() {
    try {
      const data = await API.get(`/api/tests?category=${encodeURIComponent(state.category)}`);
      state.tests = data.tests || [];
      renderTests();
    } catch (e) {
      console.error(e);
      document.getElementById('tests-list').innerHTML =
        '<p style="color:#dc2626">Не удалось загрузить тесты.</p>';
    }
  }

  function renderTests() {
    const list = document.getElementById('tests-list');
    list.innerHTML = '';
    if (!state.tests.length) {
      list.innerHTML = '<p style="color:#64748b">Тестов пока нет.</p>';
      return;
    }
    state.tests.forEach((t) => {
      list.appendChild(
        el('article', { class: 'test-card', dataset: { testId: t.id } }, [
          el('h3', { class: 'test-card__title', text: t.title }),
          el('p', { class: 'test-card__meta', text: `Уровень ${t.level} · ${t.question_count} вопросов` }),
          el('button', {
            class: 'btn btn--primary',
            text: 'Начать',
            onclick: () => startTest(t.id),
          }),
        ])
      );
    });
  }

  async function startTest(id) {
    try {
      const test = await API.get(`/api/tests/${id}`);
      state.current = test;
      state.questionIndex = 0;
      state.score = 0;
      state.locked = false;
      document.getElementById('tests-list').hidden = true;
      document.querySelector('.category-tabs').hidden = true;
      document.getElementById('test-result').hidden = true;
      document.getElementById('test-runner').hidden = false;
      renderQuestion();
    } catch (e) {
      console.error(e);
      alert('Не удалось открыть тест');
    }
  }

  function renderQuestion() {
    const q = state.current.questions[state.questionIndex];
    if (!q) return finishTest();
    state.locked = false;

    $('#test-progress').textContent =
      `Вопрос ${state.questionIndex + 1} / ${state.current.questions.length}`;
    $('#test-score').textContent = `Баллы: ${state.score}`;
    $('[data-question-text]').textContent = q.text;

    const opts = $('[data-question-options]');
    opts.innerHTML = '';
    q.options.forEach((opt, i) => {
      const li = el('li', {
        text: opt,
        onclick: () => selectOption(i, li, q),
      });
      opts.appendChild(li);
    });

    const nextBtn = document.getElementById('btn-test-next');
    nextBtn.disabled = true;
    nextBtn.textContent =
      state.questionIndex === state.current.questions.length - 1 ? 'Завершить' : 'Далее';
  }

  function selectOption(index, li, q) {
    if (state.locked) return;
    state.locked = true;

    const all = document.querySelectorAll('[data-question-options] li');
    all.forEach((opt, i) => {
      opt.style.cursor = 'default';
      opt.onclick = null;
      if (i === q.correct_index) opt.classList.add('is-correct');
      else if (i === index) opt.classList.add('is-wrong');
    });

    if (index === q.correct_index) state.score++;
    $('#test-score').textContent = `Баллы: ${state.score}`;
    document.getElementById('btn-test-next').disabled = false;
  }

  async function finishTest() {
    const total = state.current.questions.length;
    const score = state.score;
    document.getElementById('test-runner').hidden = true;
    document.getElementById('test-result').hidden = false;

    $('#test-result-score').textContent = `Вы набрали ${score} из ${total}`;
    const pct = total ? Math.round((score / total) * 100) : 0;
    let label = 'Попробуйте ещё раз.';
    if (pct >= 90) label = 'Отлично! Уверенный результат.';
    else if (pct >= 70) label = 'Хорошо!';
    else if (pct >= 50) label = 'Неплохо, но стоит повторить.';
    $('#test-result-level').textContent = label;

    try {
      await API.post(`/api/tests/${state.current.id}/submit`, { score, total });
      await API.post('/api/games/test/finish', {
        title: state.current.title,
        detail: `${score} / ${total}`,
        score: score,
      });
    } catch (e) {
      console.error(e);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-test-categories] .tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-test-categories] .tab-btn').forEach((b) =>
          b.classList.remove('is-active')
        );
        btn.classList.add('is-active');
        state.category = btn.dataset.category;
        loadTests();
      });
    });

    const next = document.getElementById('btn-test-next');
    if (next) {
      next.addEventListener('click', () => {
        state.questionIndex++;
        if (state.questionIndex >= state.current.questions.length) finishTest();
        else renderQuestion();
      });
    }

    const exit = document.getElementById('btn-test-exit');
    if (exit) exit.addEventListener('click', () => {
      if (confirm('Выйти из теста?')) location.reload();
    });

    const retry = document.getElementById('btn-test-retry');
    if (retry) retry.addEventListener('click', () => {
      document.getElementById('test-result').hidden = true;
      document.querySelector('.category-tabs').hidden = false;
      document.getElementById('tests-list').hidden = false;
    });

    loadTests();
  });
})();