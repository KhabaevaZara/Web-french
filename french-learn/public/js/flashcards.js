(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const qs = (sel, root = document) => root.querySelector(sel);
  const qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  // Карта ID/селекторов — при отличиях в разметке поправьте здесь
  const DOM = {
    decksBox: 'flashcard-decks',
    deckBtnSelector: '.deck-btn',
    modeSelect: 'flashcard-mode',
    autoplayCheck: 'flashcard-autoplay',

    progressFill: 'flashcard-progress-fill',
    progressText: 'flashcard-progress-text',
    knownCount: 'flashcard-known',
    unknownCount: 'flashcard-unknown',

    stage: 'flashcard-stage',
    card: 'flashcard',
    front: 'flashcard-front',
    back: 'flashcard-back',
    frontClass: '.flashcard__front',
    backClass: '.flashcard__back',
    word: 'flashcard-word',
    transcription: 'flashcard-transcription',
    translation: 'flashcard-translation',
    example: 'flashcard-example',
    audioBtn: 'btn-flashcard-audio',
    flipBtn: 'btn-flashcard-flip',
    knownBtn: 'btn-flashcard-known',
    unknownBtn: 'btn-flashcard-unknown',
    prevBtn: 'btn-flashcard-prev',
    nextBtn: 'btn-flashcard-next',
  };

  const state = {
    decks: [],
    deckId: null,
    words: [],
    index: 0,
    flipped: false,
    known: 0,
    unknown: 0,
    results: [], // {word, translation, known}
    finished: false,
    saving: false,
    saved: false,
    bound: false,
  };

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function currentMode() {
    const sel = $(DOM.modeSelect);
    return sel ? sel.value : 'normal';
  }

  function autoplayEnabled() {
    const cb = $(DOM.autoplayCheck);
    return !!(cb && cb.checked);
  }

  // ==================== Загрузка колод ====================

  async function loadDecks() {
    try {
      const data = await API.get('/api/flashcards/decks');
      state.decks = data.decks || [];
      renderDecks();

      if (state.decks.length) {
        const saved = Number(localStorage.getItem('flashcardDeckId')) || 0;
        const found = state.decks.find((d) => d.id === saved) || state.decks[0];
        await selectDeck(found.id);
      } else {
        const box = $(DOM.decksBox);
        if (box) box.innerHTML = '<p class="empty">Колоды пока не добавлены.</p>';
      }
    } catch (e) {
      console.error('loadDecks:', e);
      const box = $(DOM.decksBox);
      if (box) box.innerHTML = '<p class="empty">Не удалось загрузить колоды.</p>';
    }
  }

  function renderDecks() {
    const box = $(DOM.decksBox);
    if (!box) return;

    if (state.decks.length) {
      box.innerHTML = '';
      state.decks.forEach((d) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'deck-btn';
        btn.dataset.deckId = String(d.id);
        btn.textContent = d.word_count ? `${d.name} (${d.word_count})` : d.name;
        if (String(d.id) === String(state.deckId)) btn.classList.add('is-active');
        btn.addEventListener('click', () => selectDeck(d.id));
        box.appendChild(btn);
      });
    } else {
      // если сервер не вернул колоды, но в HTML есть кнопки — привяжем их
      qsa(DOM.deckBtnSelector, box).forEach((btn) => {
        btn.addEventListener('click', () => selectDeck(Number(btn.dataset.deckId)));
      });
    }
  }

  function markActiveDeck(deckId) {
    qsa(DOM.deckBtnSelector, $(DOM.decksBox) || document).forEach((b) => {
      b.classList.toggle('is-active', String(b.dataset.deckId) === String(deckId));
    });
  }

  // ==================== Загрузка слов колоды ====================

  async function selectDeck(deckId) {
    if (!deckId) return;
    state.deckId = deckId;
    try { localStorage.setItem('flashcardDeckId', String(deckId)); } catch (_) {}
    markActiveDeck(deckId);

    resetRound();

    try {
      const data = await API.get('/api/flashcards/decks/' + deckId + '/words');
      state.words = data.words || [];
    } catch (e) {
      console.error('DeckWords:', e);
      state.words = [];
    }

    if (currentMode() === 'spaced') {
      state.words = shuffle(state.words);
    }

    if (!state.words.length) {
      showEmptyState();
      return;
    }

    state.index = 0;
    state.finished = false;
    state.saved = false;
    renderCard();
  }

  function resetRound() {
    state.words = [];
    state.index = 0;
    state.flipped = false;
    state.known = 0;
    state.unknown = 0;
    state.results = [];
    state.finished = false;
    state.saved = false;
    updateCounters();
    updateProgress();
  }

  function showEmptyState() {
    const wordEl = $(DOM.word);
    const transEl = $(DOM.translation);
    const trEl = $(DOM.transcription);
    const exEl = $(DOM.example);
    if (wordEl) wordEl.textContent = 'Нет слов в колоде';
    if (transEl) transEl.textContent = '';
    if (trEl) trEl.textContent = '';
    if (exEl) exEl.textContent = '';
    updateProgress();
  }

  // ==================== Рендер карточки ====================

  function renderCard() {
    const total = state.words.length;
    if (!total) { showEmptyState(); return; }

    if (state.index >= total) {
      finishDeck();
      return;
    }

    const w = state.words[state.index];
    const mode = currentMode();

    const frontText = mode === 'reverse' ? (w.translation || '—') : (w.word || '—');
    const backText  = mode === 'reverse' ? (w.word || '—') : (w.translation || '—');

    const wordEl = $(DOM.word);
    const transEl = $(DOM.translation);
    const trEl = $(DOM.transcription);
    const exEl = $(DOM.example);

    if (wordEl) wordEl.textContent = frontText;
    if (trEl) trEl.textContent = w.transcription || '';
    if (transEl) transEl.textContent = backText;
    if (exEl) exEl.textContent = w.example || '';

    state.flipped = false;
    setFlipped(false);

    updateProgress();
    updateCounters();

    if (autoplayEnabled()) {
      setTimeout(() => speakCurrent(), 200);
    }
  }

  function setFlipped(flip) {
    const card = $(DOM.card);
    if (!card) return;
    card.classList.toggle('is-flipped', flip);

    const front = qs(DOM.frontClass, card);
    const back = qs(DOM.backClass, card);
    if (front && back) {
      front.hidden = flip;
      back.hidden = !flip;
    }
  }

  function flipCard() {
    if (state.finished) return;
    state.flipped = !state.flipped;
    setFlipped(state.flipped);
  }

  function updateProgress() {
    const total = state.words.length;
    const done = Math.min(state.index, total);
    const pct = total ? Math.round((done / total) * 100) : 0;

    const fill = $(DOM.progressFill);
    if (fill) fill.style.width = pct + '%';

    const text = $(DOM.progressText);
    if (text) {
      if (state.finished) {
        text.textContent = `Готово: ${state.known} знаю · ${state.unknown} не знаю`;
      } else if (total) {
        text.textContent = `Карточка ${Math.min(state.index + 1, total)} / ${total}`;
      } else {
        text.textContent = 'Карточка 0 / 0';
      }
    }
  }

  function updateCounters() {
    const k = $(DOM.knownCount);
    const u = $(DOM.unknownCount);
    if (k) k.textContent = `Знаю: ${state.known}`;
    if (u) u.textContent = `Не знаю: ${state.unknown}`;
  }

  // ==================== Оценка карточки ====================

  function markCurrent(known) {
    if (state.finished || state.saving) return;
    const w = state.words[state.index];
    if (!w) return;

    state.results.push({
      word: w.word,
      translation: w.translation || '',
      known: !!known,
    });

    if (known) state.known++;
    else state.unknown++;

    updateCounters();
    state.index++;
    state.flipped = false;

    if (state.index >= state.words.length) {
      finishDeck();
    } else {
      renderCard();
    }
  }

  function prevCard() {
    if (state.index > 0 && !state.finished) {
      state.index--;
      renderCard();
    }
  }

  // ==================== Завершение колоды и сохранение ====================

  async function finishDeck() {
    state.finished = true;
    setFlipped(false);
    updateProgress();
    updateCounters();
    if (!state.saved) {
      await saveProgress();
    }
  }

  async function saveProgress() {
    if (state.saved || state.saving) return;
    if (!state.deckId || !state.results.length) {
      state.saved = true;
      return;
    }
    state.saving = true;

    const payload = {
      deck_id: Number(state.deckId),
      known: state.known,
      unknown: state.unknown,
      words: state.results,
    };

    try {
      await API.post('/api/flashcards/progress', payload);
      state.saved = true;
    } catch (e) {
      console.error('SaveFlashcardProgress:', e);
    } finally {
      state.saving = false;
    }
  }

  // ==================== Озвучка ====================

  function speakCurrent() {
    const w = state.words[state.index];
    if (!w) return;

    // Всегда озвучиваем французское слово, независимо от режима
    const text = w.word || '';
    if (!text) return;

    if (w.audio_src) {
      try {
        const audio = new Audio(w.audio_src);
        audio.play().catch(() => speakFallback(text));
        return;
      } catch (_) {}
    }
    speakFallback(text);
  }

  function speakFallback(text) {
    if (!('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'fr-FR';
    u.rate = 0.75;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }

  // ==================== События ====================

  function bindEvents() {
    if (state.bound) return;
    state.bound = true;

    const card = $(DOM.card);
    if (card) {
      card.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        flipCard();
      });
    }

    const flipBtn = $(DOM.flipBtn);
    if (flipBtn) flipBtn.addEventListener('click', flipCard);

    const audioBtn = $(DOM.audioBtn);
    if (audioBtn) {
      audioBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        speakCurrent();
      });
    }

    const knownBtn = $(DOM.knownBtn);
    if (knownBtn) knownBtn.addEventListener('click', () => markCurrent(true));

    const unknownBtn = $(DOM.unknownBtn);
    if (unknownBtn) unknownBtn.addEventListener('click', () => markCurrent(false));

    const prevBtn = $(DOM.prevBtn);
    if (prevBtn) prevBtn.addEventListener('click', prevCard);

    const nextBtn = $(DOM.nextBtn);
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        if (state.finished) {
          // рестарт колоды
          selectDeck(state.deckId);
        } else {
          flipCard();
        }
      });
    }

    const modeSel = $(DOM.modeSelect);
    if (modeSel) {
      modeSel.addEventListener('change', () => {
        if (state.deckId) selectDeck(state.deckId);
      });
    }

    const autoplay = $(DOM.autoplayCheck);
    if (autoplay) {
      autoplay.addEventListener('change', () => {
        if (autoplay.checked) speakCurrent();
      });
    }

    // Клавиатура: Пробел/Enter — перевернуть, 1 — знаю, 2 — не знаю
    document.addEventListener('keydown', (e) => {
      if (!$(DOM.stage)) return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        flipCard();
      } else if (e.key === '1') {
        markCurrent(true);
      } else if (e.key === '2') {
        markCurrent(false);
      } else if (e.key === 'ArrowLeft') {
        prevCard();
      }
    });
  }

  // ==================== Инициализация ====================

  document.addEventListener('DOMContentLoaded', async () => {
    bindEvents();
    await loadDecks();
  });
})();