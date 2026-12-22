(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

  const CAT_LABEL = {
    grammar: 'Грамматика',
    vocabulary: 'Лексика',
    listening: 'Аудирование',
  };

  const FALLBACK_IMG = '/media/tools/tests.png';
  const ICONS = {
    questions: '/media/tests/meta-questions.png',
    time: '/media/tests/meta-time.png',
    attempts: '/media/tests/meta-attempts.png',
    best: '/media/tests/meta-best.png',
  };

  const state = {
    tests: [],
    category: 'all',
    currentTest: null,
    answers: [],
    index: 0,
    submitting: false,

    audio: {
      isListening: false,
      src: '',
      phrases: [],
      transcriptVisible: false,
      fileAvailable: false,
      probing: false,
      ttsSpeaking: false,
      pendingFallback: false,
      probeToken: 0,
    },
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

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function imageUrl(test) {
    if (test.icon && /^(\/|https?:)/.test(test.icon)) return test.icon;
    if (test.icon) return `/media/tests/${test.icon}.png`;
    return FALLBACK_IMG;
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

      const img = imageUrl(t);
      const qCount = t.question_count || 0;
      const bestTotal = (t.best_total && t.best_total > 0) ? t.best_total : qCount;
      const validBest = (t.best_score != null && bestTotal > 0 && t.best_score <= bestTotal);

      const bestHtml = validBest
        ? `<span class="test-card__best"><img class="meta-icon" src="${ICONS.best}" alt="" onerror="this.style.display='none'"> Лучший: ${t.best_score} / ${bestTotal}</span>`
        : '';

      let desc = t.description || 'Проверьте знания по теме.';
      if ((t.category || '').toLowerCase() === 'listening' && /^Диалог:/i.test(desc.trim())) {
        desc = 'Прослушайте диалог и ответьте на вопросы на понимание.';
      }

      card.innerHTML = `
        <div class="test-card__head">
          <div class="test-card__thumb">
            <img class="test-card__img" src="${escapeHtml(img)}" alt=""
                 loading="lazy"
                 onerror="this.onerror=null;this.src='${FALLBACK_IMG}';">
          </div>
          <div class="test-card__badges">
            <span class="badge badge--level ${levelClass(t.level)}">${escapeHtml(t.level || 'A1')}</span>
            <span class="badge badge--cat">${escapeHtml(CAT_LABEL[t.category] || t.category || 'Тест')}</span>
          </div>
        </div>
        <h3 class="test-card__title">${escapeHtml(t.title)}</h3>
        <p class="test-card__desc">${escapeHtml(desc)}</p>
        <div class="test-card__meta">
          <span><img class="meta-icon" src="${ICONS.questions}" alt="" onerror="this.style.display='none'"> ${qCount} вопросов</span>
          <span><img class="meta-icon" src="${ICONS.time}" alt="" onerror="this.style.display='none'"> ~${estMinutes(qCount)} мин</span>
          ${t.attempts_count ? `<span><img class="meta-icon" src="${ICONS.attempts}" alt="" onerror="this.style.display='none'"> Попыток: ${t.attempts_count}</span>` : ''}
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

  // ==================== Аудирование ====================

  function extractDialogPhrases(description) {
    if (!description) return [];
    let text = String(description).trim();
    text = text.replace(/^Диалог:\s*/i, '');
    text = text.replace(/^[«"']+|[»"']+$/g, '').trim();
    if (!text) return [];

    const byDash = text.split(/\s*[—–]\s+/).map((s) => s.trim()).filter(Boolean);
    if (byDash.length > 1) return byDash;

    const bySentence = text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
    return bySentence.length ? bySentence : [text];
  }

  function hideNativeAudio() {
    const audioEl = $('runner-audio-el');
    if (!audioEl) return;
    try { audioEl.pause(); } catch (_) {}
    audioEl.hidden = true;
    audioEl.removeAttribute('src');
    try { audioEl.load(); } catch (_) {}
  }

  function updateAudioHint() {
    const hint = $('runner-audio-hint');
    if (!hint) return;

    if (!state.audio.isListening) {
      hint.hidden = true;
      return;
    }

    if (state.audio.probing) {
      hint.hidden = false;
      hint.textContent = 'Проверка аудиофайла…';
      return;
    }

    if (state.audio.fileAvailable) {
      hint.hidden = true;
      hint.textContent = '';
      return;
    }

    if (!('speechSynthesis' in window)) {
      hint.hidden = false;
      hint.textContent = 'Аудиофайл недоступен, а синтез речи не поддерживается браузером.';
    } else if (state.audio.phrases.length) {
      hint.hidden = false;
      hint.textContent = 'Аудиозапись не найдена — диалог озвучивается синтезом речи (fr-FR).';
    } else {
      hint.hidden = false;
      hint.textContent = 'Нет данных для озвучивания диалога.';
    }
  }

  function updateAudioButtons() {
    const playBtn = $('btn-audio-play');
    const stopBtn = $('btn-audio-stop');
    const audioEl = $('runner-audio-el');

    const playingFile = !!(audioEl && !audioEl.hidden && !audioEl.paused && !audioEl.ended);
    const speaking = state.audio.ttsSpeaking ||
      ('speechSynthesis' in window && speechSynthesis.speaking);

    const canPlay = state.audio.isListening && (
      state.audio.fileAvailable || state.audio.phrases.length > 0
    );

    if (playBtn) {
      playBtn.disabled = !canPlay || state.audio.probing;
    }
    if (stopBtn) {
      stopBtn.disabled = !(playingFile || speaking);
    }
  }

  function stopAudioTest(update = true) {
    state.audio.pendingFallback = false;
    state.audio.probeToken++;

    const audioEl = $('runner-audio-el');
    if (audioEl) {
      try { audioEl.pause(); } catch (_) {}
    }
    if ('speechSynthesis' in window) {
      try { speechSynthesis.cancel(); } catch (_) {}
    }
    state.audio.ttsSpeaking = false;

    if (update) updateAudioButtons();
  }

  function probeAudioFile(src, token) {
    return new Promise((resolve) => {
      const probe = new Audio();
      probe.preload = 'metadata';

      let done = false;
      const finish = (ok) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        probe.onloadedmetadata = null;
        probe.oncanplay = null;
        probe.onerror = null;
        try { probe.src = ''; probe.load(); } catch (_) {}
        resolve(ok);
      };

      const timer = setTimeout(() => finish(false), 3500);

      probe.onloadedmetadata = () => {
        if (state.audio.probeToken !== token) return finish(false);
        finish(true);
      };
      probe.oncanplay = () => {
        if (state.audio.probeToken !== token) return finish(false);
        finish(true);
      };
      probe.onerror = () => finish(false);

      probe.src = src;
      try { probe.load(); } catch (_) {}
    });
  }

  function setupAudioForTest(test) {
    stopAudioTest(false);

    const wrap = $('runner-audio');
    if (!wrap) return;

    const isListening = String(test.category || '').toLowerCase() === 'listening';
    state.audio.isListening = isListening;
    state.audio.src = String(test.audio_src || '').trim();
    state.audio.phrases = extractDialogPhrases(test.description || '');
    state.audio.transcriptVisible = false;
    state.audio.fileAvailable = false;
    state.audio.probing = false;
    state.audio.ttsSpeaking = false;

    if (!isListening) {
      wrap.hidden = true;
      hideNativeAudio();
      return;
    }

    wrap.hidden = false;
    hideNativeAudio();

    const transcript = $('runner-audio-transcript');
    if (transcript) {
      transcript.hidden = true;
      transcript.innerHTML = '';
      if (state.audio.phrases.length) {
        state.audio.phrases.forEach((line) => {
          const p = document.createElement('p');
          p.textContent = line;
          transcript.appendChild(p);
        });
      } else if (test.description) {
        const p = document.createElement('p');
        p.textContent = test.description;
        transcript.appendChild(p);
      }
    }

    const btnTranscript = $('btn-audio-transcript');
    if (btnTranscript) {
      btnTranscript.textContent = 'Показать текст';
      btnTranscript.disabled = !(transcript && transcript.innerHTML.trim());
    }

    if (!state.audio.src) {
      updateAudioHint();
      updateAudioButtons();
      return;
    }

    // Асинхронно проверяем доступность mp3
    const token = ++state.audio.probeToken;
    state.audio.probing = true;
    updateAudioHint();
    updateAudioButtons();

    probeAudioFile(state.audio.src, token).then((ok) => {
      if (state.audio.probeToken !== token) return;
      state.audio.probing = false;

      if (ok && state.audio.isListening) {
        state.audio.fileAvailable = true;
        const audioEl = $('runner-audio-el');
        if (audioEl) {
          audioEl.src = state.audio.src;
          audioEl.hidden = false;
        }
      } else {
        state.audio.fileAvailable = false;
        hideNativeAudio();
      }

      updateAudioHint();
      updateAudioButtons();
    });
  }

  function speakPhrasesTest() {
    if (!('speechSynthesis' in window)) {
      alert('Синтез речи не поддерживается браузером.');
      return;
    }
    const phrases = state.audio.phrases.length ? state.audio.phrases : [];
    if (!phrases.length) return;

    try { speechSynthesis.cancel(); } catch (_) {}
    state.audio.ttsSpeaking = true;
    updateAudioButtons();

    let i = 0;
    const speakNext = () => {
      if (i >= phrases.length) {
        state.audio.ttsSpeaking = false;
        updateAudioButtons();
        return;
      }
      const text = phrases[i++];
      if (!text) { speakNext(); return; }

      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'fr-FR';
      u.rate = 0.82;
      u.onend = () => setTimeout(speakNext, 220);
      u.onerror = () => setTimeout(speakNext, 220);
      speechSynthesis.speak(u);
    };

    speakNext();
  }

  function playAudioTest() {
    if (!state.audio.isListening || state.audio.probing) return;

    stopAudioTest(false);

    const audioEl = $('runner-audio-el');

    if (state.audio.fileAvailable && audioEl) {
      state.audio.pendingFallback = true;
      try { audioEl.currentTime = 0; } catch (_) {}

      const p = audioEl.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          state.audio.pendingFallback = false;
          updateAudioButtons();
        }).catch(() => {
          state.audio.pendingFallback = false;
          state.audio.fileAvailable = false;
          hideNativeAudio();
          updateAudioHint();
          speakPhrasesTest();
        });
      } else {
        updateAudioButtons();
      }
      return;
    }

    speakPhrasesTest();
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

      setupAudioForTest(test);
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
      <span class="badge badge--level ${levelClass(test.level)}">${escapeHtml(test.level || 'A1')}</span>
      <span class="badge badge--cat">${escapeHtml(CAT_LABEL[test.category] || test.category || 'Тест')}</span>
    `;
  }

  function showList() {
    stopAudioTest(false);
    $('test-runner-wrap').hidden = true;
    $('test-result-wrap').hidden = true;
    $('tests-grid').hidden = false;
    document.querySelector('.category-tabs').hidden = false;
    state.currentTest = null;
    state.answers = [];
    state.index = 0;
    const audioWrap = $('runner-audio');
    if (audioWrap) audioWrap.hidden = true;
    hideNativeAudio();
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

    const pct = Math.round((state.index / total) * 100);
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

    $('btn-runner-prev').disabled = state.index === 0;

    const nextBtn = $('btn-runner-next');
    const isLast = state.index === total - 1;
    nextBtn.textContent = isLast ? 'Завершить тест' : 'Далее →';
    nextBtn.disabled = state.answers[state.index] == null;

    updateAudioButtons();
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

  async function finishTest() {
    stopAudioTest(false);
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
    } finally {
      state.submitting = false;
      if (nextBtn) {
        nextBtn.disabled = false;
        nextBtn.textContent = 'Завершить тест';
      }
    }

    const item = state.tests.find((t) => t.id === test.id);
    if (item) {
      item.attempts_count = (item.attempts_count || 0) + 1;
      if (item.best_score == null || score > item.best_score) {
        item.best_score = score;
        item.best_total = total;
      }
    }

    renderResult(test, score, total);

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
      if (confirm('Прервать тест? Результат не будет сохранён.')) showList();
    });

    $('btn-result-back').addEventListener('click', () => {
      showList();
      renderTests();
    });

    $('btn-result-retry').addEventListener('click', () => {
      if (state.currentTest) startTest(state.currentTest.id);
    });

    const audioEl = $('runner-audio-el');
    if (audioEl) {
      audioEl.addEventListener('ended', updateAudioButtons);
      audioEl.addEventListener('pause', updateAudioButtons);
      audioEl.addEventListener('play', updateAudioButtons);
      audioEl.addEventListener('error', () => {
        const wasPending = state.audio.pendingFallback;
        state.audio.pendingFallback = false;
        state.audio.fileAvailable = false;
        hideNativeAudio();
        updateAudioHint();
        updateAudioButtons();
        if (wasPending) speakPhrasesTest();
      });
    }

    const btnPlay = $('btn-audio-play');
    if (btnPlay) btnPlay.addEventListener('click', playAudioTest);

    const btnStop = $('btn-audio-stop');
    if (btnStop) btnStop.addEventListener('click', () => stopAudioTest(true));

    const btnTr = $('btn-audio-transcript');
    if (btnTr) {
      btnTr.addEventListener('click', () => {
        const tr = $('runner-audio-transcript');
        if (!tr) return;
        state.audio.transcriptVisible = !state.audio.transcriptVisible;
        tr.hidden = !state.audio.transcriptVisible;
        btnTr.textContent = state.audio.transcriptVisible ? 'Скрыть текст' : 'Показать текст';
      });
    }

    document.addEventListener('keydown', (e) => {
      if ($('test-runner-wrap').hidden) return;
      const test = state.currentTest;
      if (!test) return;
      const q = test.questions[state.index];
      if (!q) return;

      if (/^[1-9]$/.test(e.key)) {
        const idx = parseInt(e.key, 10) - 1;
        if (idx >= 0 && idx < (q.options || []).length) selectOption(idx);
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