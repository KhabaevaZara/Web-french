(function () {
  'use strict';
  const { $, el } = window.util;

  const state = {
    letters: [],
    filter: 'all',
    progress: {},  // letter_id -> { correct, wrong }
    quiz: {
      active: false,
      questions: [],
      index: 0,
      score: 0,
      locked: false,
    },
  };

  async function loadAlphabet() {
    try {
      const data = await API.get('/api/alphabet');
      state.letters = data.letters || [];
      renderLetters();
      updateProgressBar();
    } catch (e) {
      console.error(e);
      document.getElementById('alphabet-list').innerHTML =
        '<p class="empty">Не удалось загрузить алфавит.</p>';
    }
  }

  async function loadProgress() {
    try {
      const data = await API.get('/api/alphabet/progress');
      state.progress = {};
      (data.items || []).forEach((it) => {
        state.progress[it.letter_id] = { correct: it.correct, wrong: it.wrong };
      });
      updateProgressBar();
      renderLetters();
    } catch (e) {
      // не авторизован — просто без прогресса
      state.progress = {};
    }
  }

  function updateProgressBar() {
    const total = state.letters.length || 1;
    const learned = state.letters.filter((l) => {
      const p = state.progress[l.id];
      return p && p.correct >= 1 && p.correct > p.wrong;
    }).length;
    const pct = Math.round((learned / total) * 100);
    const fill = document.getElementById('alpha-progress-fill');
    const text = document.getElementById('alpha-progress-text');
    if (fill) fill.style.width = pct + '%';
    if (text) text.textContent = `Изучено: ${learned} / ${total} (${pct}%)`;
  }

  function filteredLetters() {
    if (state.filter === 'all') return state.letters;
    if (state.filter === 'base') return state.letters.filter((l) => l.is_letter === 1);
    if (state.filter === 'accents') return state.letters.filter((l) => l.is_letter === 0);
    return state.letters;
  }

  function renderLetters() {
    const box = document.getElementById('alphabet-list');
    if (!box) return;
    box.innerHTML = '';
    const list = filteredLetters();
    if (!list.length) {
      box.innerHTML = '<p class="empty">Буквы не найдены.</p>';
      return;
    }
    list.forEach((l) => box.appendChild(renderCard(l)));
  }

  function renderCard(l) {
    const p = state.progress[l.id] || { correct: 0, wrong: 0 };
    const status =
      p.correct >= 1 && p.correct > p.wrong ? 'known' :
      p.wrong > p.correct ? 'error' : 'learning';

    const card = el('div', { class: 'alphabet-card' + (l.is_letter === 0 ? ' is-accent' : '') });

    // Лицевая сторона
    const front = el('div', { class: 'alphabet-card__front' }, [
      el('div', { class: 'alphabet-card__letter', text: l.letter }),
      el('div', { class: 'alphabet-card__ipa', text: l.ipa }),
      el('div', { class: 'alphabet-card__name', text: l.name }),
    ]);

    // Обратная сторона
    const back = el('div', { class: 'alphabet-card__back' }, [
      el('div', { class: 'alphabet-card__pron', text: l.pronunciation || '—' }),
      l.example_word
        ? el('div', { class: 'alphabet-card__example' }, [
            el('span', { class: 'ex-word', text: l.example_word }),
            el('span', { class: 'ex-ipa', text: l.example_ipa }),
            el('span', { class: 'ex-trans', text: l.example_translation }),
          ])
        : null,
    ]);

    // Кнопка озвучки
    const speakBtn = el('button', {
      class: 'alphabet-card__speak',
      text: '🔊',
      title: 'Произнести',
      onclick: (e) => {
        e.stopPropagation();
        speak(l.letter, l.name, l.example_word);
      },
    });

    const badge = el('span', { class: 'alphabet-card__badge is-' + status });

    card.appendChild(front);
    card.appendChild(back);
    card.appendChild(speakBtn);
    card.appendChild(badge);

    card.addEventListener('click', () => {
      card.classList.toggle('is-flipped');
    });

    return card;
  }
function speak(letter, name, example) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();

  const u1 = new SpeechSynthesisUtterance(name || letter);
  u1.lang = 'fr-FR';
  u1.rate = 0.6;     // медленнее (1 — обычная скорость)
  u1.pitch = 1;
  speechSynthesis.speak(u1);

  if (example) {
    const u2 = new SpeechSynthesisUtterance(example);
    u2.lang = 'fr-FR';
    u2.rate = 0.6;
    u2.pitch = 1;
    speechSynthesis.speak(u2);
  }
}

    // ======================== ТЕСТ ========================
  function startQuiz() {
    const pool = state.letters.slice();
    if (!pool.length) return;

    state.quiz.questions = [];
    for (let i = 0; i < 10; i++) {
      const target = pool[Math.floor(Math.random() * pool.length)];
      const others = pool.filter((l) => l.id !== target.id);
      const wrong = shuffle(others).slice(0, 3);
      const options = shuffle([
        { text: target.ipa, correct: true },
        ...wrong.map((w) => ({ text: w.ipa, correct: false })),
      ]);
      state.quiz.questions.push({ target, options });
    }
    state.quiz.index = 0;
    state.quiz.score = 0;
    state.quiz.locked = false;
    state.quiz.active = true;

    document.getElementById('alpha-quiz-result').hidden = true;
    document.querySelector('.alpha-quiz-card').hidden = false;
    document.getElementById('alphabet-list').hidden = true;
    document.getElementById('alphabet-quiz').hidden = false;

    renderQuizQuestion();
  }

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function renderQuizQuestion() {
    const q = state.quiz.questions[state.quiz.index];
    if (!q) return finishQuiz();
    state.quiz.locked = false;

    document.getElementById('alpha-quiz-progress').textContent =
      `Вопрос ${state.quiz.index + 1} / ${state.quiz.questions.length}`;
    document.getElementById('alpha-quiz-live-score').textContent =
      `Баллы: ${state.quiz.score}`;
    document.getElementById('alpha-quiz-letter').textContent = q.target.letter;

    // Кнопка 🔊 — озвучить букву
    const speakBtn = document.getElementById('btn-alpha-quiz-speak');
    speakBtn.onclick = () => speak(q.target.letter, q.target.name, q.target.example_word);

    const opts = document.getElementById('alpha-quiz-options');
    opts.innerHTML = '';
    const letters = ['A', 'B', 'C', 'D'];
    q.options.forEach((opt, i) => {
      const btn = el('button', {
        class: 'alpha-quiz-option',
        onclick: () => selectQuizOption(btn, opt, q),
      }, [
        el('span', { class: 'alpha-quiz-option__key', text: letters[i] }),
        el('span', { class: 'alpha-quiz-option__text', text: opt.text }),
      ]);
      opts.appendChild(btn);
    });

    const next = document.getElementById('btn-alpha-quiz-next');
    next.disabled = true;
    next.textContent =
      state.quiz.index === state.quiz.questions.length - 1 ? 'Завершить' : 'Далее';
  }

  function selectQuizOption(btn, opt, q) {
    if (state.quiz.locked) return;
    state.quiz.locked = true;

    const all = document.querySelectorAll('#alpha-quiz-options .alpha-quiz-option');
    all.forEach((b) => { b.disabled = true; });

    if (opt.correct) {
      btn.classList.add('is-correct');
      state.quiz.score++;
    } else {
      btn.classList.add('is-wrong');
      const rightIdx = q.options.findIndex((o) => o.correct);
      if (all[rightIdx]) all[rightIdx].classList.add('is-correct');
    }

    document.getElementById('alpha-quiz-live-score').textContent =
      `Баллы: ${state.quiz.score}`;

    API.post('/api/alphabet/progress', {
      letter_id: q.target.id,
      correct: !!opt.correct,
    }).catch(() => {});

    document.getElementById('btn-alpha-quiz-next').disabled = false;
  }

  function finishQuiz() {
    state.quiz.active = false;
    document.querySelector('.alpha-quiz-card').hidden = true;
    const result = document.getElementById('alpha-quiz-result');
    result.hidden = false;

    const total = state.quiz.questions.length;
    const pct = total ? Math.round((state.quiz.score / total) * 100) : 0;
    document.getElementById('alpha-quiz-score').textContent =
      `${state.quiz.score} / ${total}`;

    let msg = 'Попробуйте ещё раз.';
    if (pct >= 90) msg = '🎉 Отлично! Вы отлично знаете алфавит.';
    else if (pct >= 70) msg = '👏 Хорошо! Ещё немного практики.';
    else if (pct >= 50) msg = '👍 Неплохо, но стоит повторить.';
    document.getElementById('alpha-quiz-result-msg').textContent = msg;

    loadProgress();
  }
  // ======================== INIT ========================
  document.addEventListener('DOMContentLoaded', async () => {
    await loadAlphabet();
    await loadProgress();

    // Табы
    document.querySelectorAll('[data-tabs] .tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-tabs] .tab-btn').forEach((b) =>
          b.classList.remove('is-active')
        );
        btn.classList.add('is-active');
        state.filter = btn.dataset.tab;

        if (state.filter === 'quiz') {
          document.getElementById('alphabet-list').hidden = true;
          document.getElementById('alphabet-quiz').hidden = false;
          startQuiz();
        } else {
          document.getElementById('alphabet-quiz').hidden = true;
          document.getElementById('alpha-quiz-result').hidden = true;
          document.getElementById('alphabet-list').hidden = false;
          renderLetters();
        }
      });
    });

    // Кнопки теста
    document.getElementById('btn-alpha-quiz-next')?.addEventListener('click', () => {
      state.quiz.index++;
      if (state.quiz.index >= state.quiz.questions.length) finishQuiz();
      else renderQuizQuestion();
    });
    document.getElementById('btn-alpha-quiz-restart')?.addEventListener('click', startQuiz);
    document.getElementById('btn-alpha-quiz-again')?.addEventListener('click', startQuiz);
  });
})();