(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

  const CAT_LABEL = {
    grammar: 'Грамматика',
    vocabulary: 'Лексика',
    listening: 'Аудирование',
  };

  const state = {
    tests: [],
    category: 'all',
    currentTest: null,
    answers: [],
    index: 0,
    submitting: false,
  };

  function levelClass(level) {
    const l = (level || '').toLowerCase();
    if (l.startsWith('a1')) return 'is-a1';
    if (l.startsWith('a2')) return 'is-a2';
    return 'is-b1';
  }

  function estMinutes(count) {
    return Math.max(1, Math.ceil((count || 1) * 0.6));
  }

  // ==================== Список ====================

  async function loadTests() {
    const grid = $('tests-grid');
    try {
      const data = await API.get('/api/tests');
      state.tests = data.tests || [];
      updateTabCounts();
      renderTests();
    } catch (e) {
      console.error(e);
      if (grid) {
        grid.innerHTML = '<div class="tests-empty">Не удалось загрузить тесты. Попробуйте обновить страницу.</div>';
      }
    }
  }

  function updateTabCounts() {
    const counts = { all: state.tests.length, grammar: 0, vocabulary: 0, listening: 0 };
    state.tests.forEach((t) => {
      if (counts[t.category] != null) counts[t.category]++;
    });
    document.querySelectorAll('.tab-count').forEach((el) => {
      const key = el.dataset.count;
      if (counts[key] != null) el.textContent = counts[key];
    });
  }

  function renderTests() {
    const grid = $('tests-grid');
    if (!grid) return;

    const list = state.category === 'all'
      ? state.tests
      : state.tests.filter((t) => t.category === state.category);

    grid.innerHTML = '';
    if (!list.length) {
      grid.innerHTML = '<div class="tests-empty">В этой категории пока нет тестов.</div>';
      return;
    }

    list.forEach((t) => {
      const card = document.createElement('article');
      card.className = 'test-card';
      card.dataset.category = t.category || '';
      card.dataset.id = String(t.id);

      const bestHtml = (t.best_score != null && t.question_count > 0)
        ? `<span class="test-card__best">🏆 Лучший: ${t.best_score} / ${t.question_count}</span>`
        : '';

      card.innerHTML = `
        <div class="test-card__head">
          <div class="test-card__icon">${t.icon || '📝'}</div>
          <div class="test-card__badges">
            <span class="badge badge--level ${levelClass(t.level)}">${t.level || 'A1'}</span>
            <span class="badge badge--cat">${CAT_LABEL[t.category] || t.category || 'Тест'}</span>
          </div>
        </div>
        <h3 class="test-card__title">${escapeHtml(t.title)}</h3>
        <p class="test-card__desc">${escapeHtml(t.description || 'Проверьте знания по теме.')}</p>
        <div class="test-card__meta">
          <span>📋 ${t.question_count} вопросов</span>
          <span>⏱ ~${estMinutes(t.question_count)} мин</span>
          ${t.attempts_count ? `<span>🔄 Попыток: ${t.attempts_count}</span>` : ''}
          ${bestHtml}
        </div>
        <div class="test-card__footer">
          <button class="btn btn--primary test-card__btn" type="button">
            Начать тест <span class="arrow">→</span>
          </button>
        </div>
      `;

      card.addEventListener('click', (ev) => {
        if (ev.target.closest('button') || ev.target.closest('.test-card')) {
          startTest(t.id);
        }
      });

      grid.appendChild(card);
    });
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ==================== Прохождение ====================

  async function startTest(id) {
    try {
      const test = await API.get('/api/tests/' + id);
      if (!test || !Array.isArray(test.questions) || !test.questions.length) {
        alert('В этом тесте пока нет вопросов.');
        return;
      }
      state.currentTest = test;
      state.answers = new Array(test.questions.length).fill(null);
      state.index = 0;

      showRunner();
      renderQuestion();
    } catch (e) {
      console.error(e);
      alert('Не удалось открыть тест: ' + (e && e.message ? e.message : e));
    }
  }

  function showRunner() {
    $('tests-grid').hidden = true;
    document.querySelector('.category-tabs').hidden = true;
    $('test-result-wrap').hidden = true;
    $('test-runner-wrap').hidden = false;

    const test = state.currentTest;
    $('runner-title-small').textContent = test.title || '';
    $('runner-badges').innerHTML = `
      <span class="badge badge--level ${levelClass(test.level)}">${test.level || 'A1'}</span>
      <span class="badge badge--cat">${CAT_LABEL[test.category] || test.category || 'Тест'}</span>
    `;
  }

  function showList() {
    $('test-runner-wrap').hidden = true;
    $('test-result-wrap').hidden = true;
    $('tests-grid').hidden = false;
    document.querySelector('.category-tabs').hidden = false;
    state.currentTest = null;
    state.answers = [];
    state.index = 0;
  }

  function renderQuestion() {
    const test = state.currentTest;
    if (!test) return;
    const total = test.questions.length;
    const q = test.questions[state.index];
    const selected = state.answers[state.index];

    $('runner-counter').textContent = `Вопрос ${state.index + 1} из ${total}`;
    $('runner-qnum').textContent = `Вопрос ${state.index + 1}`;
    $('runner-question').textContent = q.text;

    const pct = Math.round(((state.index) / total) * 100);
    $('runner-progress-fill').style.width = pct + '%';

    const ul = $('runner-options');
    ul.innerHTML = '';
    (q.options || []).forEach((opt, idx) => {
      const li = document.createElement('li');
      li.tabIndex = 0;
      li.dataset.idx = String(idx);
      if (selected === idx) li.classList.add('is-selected');
      li.innerHTML = `
        <span class="opt-key">${LETTERS[idx] || idx + 1}</span>
        <span class="opt-text">${escapeHtml(opt)}</span>
      `;
      li.addEventListener('click', () => selectOption(idx));
      li.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectOption(idx);
        }
      });
      ul.appendChild(li);
    });

    const prevBtn = $('btn-runner-prev');
    prevBtn.disabled = state.index === 0;

    const nextBtn = $('btn-runner-next');
    const isLast = state.index === total - 1;
    nextBtn.textContent = isLast ? 'Завершить тест' : 'Далее →';
    nextBtn.disabled = state.answers[state.index] == null;
  }

  function selectOption(idx) {
    state.answers[state.index] = idx;
    renderQuestion();
  }

  function goPrev() {
    if (state.index > 0) {
      state.index--;
      renderQuestion();
    }
  }

  function goNext() {
    const total = state.currentTest.questions.length;
    if (state.answers[state.index] == null) return;

    if (state.index < total - 1) {
      state.index++;
      renderQuestion();
    } else {
      finishTest();
    }
  }

  // ==================== Результат ====================

  async function finishTest() {
    const test = state.currentTest;
    if (!test || state.submitting) return;
    state.submitting = true;

    const total = test.questions.length;
    let score = 0;
    test.questions.forEach((q, i) => {
      if (state.answers[i] === q.correct_index) score++;
    });

    const nextBtn = $('btn-runner-next');
    if (nextBtn) {
      nextBtn.disabled = true;
      nextBtn.textContent = 'Сохранение…';
    }

    try {
      await API.post(`/api/tests/${test.id}/submit`, { score, total });
    } catch (e) {
      console.error('submit:', e);
      // даже если не сохранилось, покажем результат локально
    } finally {
      state.submitting = false;
      if (nextBtn) {
        nextBtn.disabled = false;
        nextBtn.textContent = 'Завершить тест';
      }
    }

    // Обновим лучший результат в списке локально и перезагрузим с сервера
    const cardItem = state.tests.find((t) => t.id === test.id);
    if (cardItem) {
      cardItem.attempts_count = (cardItem.attempts_count || 0) + 1;
      if (cardItem.best_score == null || score > cardItem.best_score) {
        cardItem.best_score = score;
      }
    }

    renderResult(test, score, total);
    // Фоновое обновление списка, чтобы подтянуть актуальные данные с сервера
    API.get('/api/tests').then((data) => {
      if (data && data.tests) {
        state.tests = data.tests;
        updateTabCounts();
        if (!$('tests-grid').hidden) renderTests();
      }
    }).catch(() => {});
  }

  function renderResult(test, score, total) {
    $('test-runner-wrap').hidden = true;
    $('test-result-wrap').hidden = false;

    const pct = total ? Math.round((score / total) * 100) : 0;
    $('result-title').textContent = test.title || 'Тест';
    $('result-score').textContent = `${score} / ${total}`;
    $('result-percent').textContent = `${pct}% правильных ответов`;
    $('result-bar-fill').style.width = pct + '%';

    let verdict = '';
    if (pct === 100) verdict = 'Блестяще! Идеальный результат.';
    else if (pct >= 80) verdict = 'Отличный результат! Вы хорошо усвоили тему.';
    else if (pct >= 60) verdict = 'Неплохо! Стоит повторить пару правил и попробовать снова.';
    else verdict = 'Есть над чем поработать. Повторите тему и пройдите тест ещё раз.';
    $('result-verdict').textContent = verdict;

    // Разбор ответов
    const reviewWrap = $('result-review');
    const reviewList = $('result-review-list');
    reviewList.innerHTML = '';

    test.questions.forEach((q, i) => {
      const chosen = state.answers[i];
      const ok = chosen === q.correct_index;
      const item = document.createElement('div');
      item.className = 'test-review__item ' + (ok ? 'is-ok' : 'is-bad');

      const chosenText = chosen != null && q.options[chosen] != null
        ? `${LETTERS[chosen]}) ${q.options[chosen]}`
        : '— не отвечено —';
      const correctText = `${LETTERS[q.correct_index] || ''}) ${q.options[q.correct_index] || ''}`;

      item.innerHTML = `
        <div class="test-review__q">${i + 1}. ${escapeHtml(q.text)}</div>
        <div class="test-review__ans">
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
    document.querySelectorAll('#test-tabs .tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#test-tabs .tab-btn').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        state.category = btn.dataset.cat || 'all';
        renderTests();
      });
    });

    $('btn-runner-prev').addEventListener('click', goPrev);
    $('btn-runner-next').addEventListener('click', goNext);

    $('btn-runner-back').addEventListener('click', () => {
      if (confirm('Прервать тест? Результат не будет сохранён.')) {
        showList();
      }
    });

    $('btn-result-back').addEventListener('click', () => {
      showList();
      renderTests();
    });

    $('btn-result-retry').addEventListener('click', () => {
      if (state.currentTest) {
        startTest(state.currentTest.id);
      }
    });

    // Клавиатура: 1..4 выбор варианта, Enter — далее
    document.addEventListener('keydown', (e) => {
      if ($('test-runner-wrap').hidden) return;
      const test = state.currentTest;
      if (!test) return;
      const q = test.questions[state.index];
      if (!q) return;

      if (/^[1-9]$/.test(e.key)) {
        const idx = parseInt(e.key, 10) - 1;
        if (idx >= 0 && idx < (q.options || []).length) {
          selectOption(idx);
        }
      } else if (e.key === 'Enter') {
        if (state.answers[state.index] != null) goNext();
      } else if (e.key === 'ArrowLeft') {
        goPrev();
      } else if (e.key === 'ArrowRight') {
        if (state.answers[state.index] != null) goNext();
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    loadTests();
  });
})();