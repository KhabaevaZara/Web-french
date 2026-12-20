(function () {
  'use strict';
  const { $, shuffle } = window.util;

  const state = {
    deckId: null,
    mode: 'normal',
    words: [],
    order: [],
    index: 0,
    known: 0,
    unknown: 0,
    flipped: false,
    autoplay: false,
    results: [],
  };

  async function loadDecks() {
    try {
      const data = await API.get('/api/flashcards/decks');
      const container = document.getElementById('flashcard-decks');
      container.innerHTML = '';
      (data.decks || []).forEach((deck, i) => {
        const btn = document.createElement('button');
        btn.className = 'deck-btn' + (i === 0 ? ' is-active' : '');
        btn.dataset.deckId = deck.id;
        btn.textContent = `${deck.name} (${deck.word_count})`;
        btn.addEventListener('click', () => selectDeck(deck.id, btn));
        container.appendChild(btn);
      });
      if (data.decks && data.decks.length) {
        selectDeck(data.decks[0].id, container.firstChild);
      }
    } catch (e) {
      console.error(e);
    }
  }

  async function selectDeck(deckId, btn) {
    document.querySelectorAll('.deck-btn').forEach((b) => b.classList.remove('is-active'));
    if (btn) btn.classList.add('is-active');
    state.deckId = deckId;
    try {
      const data = await API.get(`/api/flashcards/decks/${deckId}/words`);
      state.words = data.words || [];
      startSession();
    } catch (e) {
      console.error(e);
    }
  }

  function startSession() {
    state.order = shuffle(state.words.map((_, i) => i));
    state.index = 0;
    state.known = 0;
    state.unknown = 0;
    state.flipped = false;
    state.results = [];
    document.getElementById('flashcards-result').hidden = true;
    document.getElementById('flashcard-stage').hidden = false;
    renderCard();
  }

  function currentCard() {
    const idx = state.order[state.index];
    return state.words[idx];
  }

  function renderCard() {
    if (state.index >= state.order.length) return finishSession();
    const w = currentCard();
    state.flipped = false;

    const card = document.getElementById('flashcard');
    card.querySelector('.flashcard__back').hidden = true;
    card.querySelector('.flashcard__front').hidden = false;

    if (state.mode === 'reverse') {
      document.getElementById('flashcard-word').textContent = w.translation;
      document.getElementById('flashcard-transcription').textContent = '';
      document.getElementById('flashcard-translation').textContent = w.word;
      document.getElementById('flashcard-example').textContent = w.example || '';
    } else {
      document.getElementById('flashcard-word').textContent = w.word;
      document.getElementById('flashcard-transcription').textContent = w.transcription || '';
      document.getElementById('flashcard-translation').textContent = w.translation;
      document.getElementById('flashcard-example').textContent = w.example || '';
    }

    document.getElementById('flashcard-progress-text').textContent =
      `Карточка ${state.index + 1} / ${state.order.length}`;
    document.getElementById('flashcard-known').textContent = `Знаю: ${state.known}`;
    document.getElementById('flashcard-unknown').textContent = `Не знаю: ${state.unknown}`;
    document.getElementById('flashcard-progress-fill').style.width =
      `${((state.index) / state.order.length) * 100}%`;

    if (state.autoplay && w.audio_src) {
      const audio = new Audio(w.audio_src);
      audio.play().catch(() => {});
    }
  }

  function flipCard() {
    if (state.flipped) return;
    state.flipped = true;
    const card = document.getElementById('flashcard');
    card.querySelector('.flashcard__front').hidden = true;
    card.querySelector('.flashcard__back').hidden = false;
  }

  function mark(known) {
    if (!state.flipped) flipCard();
    const w = currentCard();
    if (w) {
      state.results.push({
        word: w.word,
        translation: w.translation,
        known: !!known,
      });
    }
    if (known) state.known++;
    else state.unknown++;
    state.index++;
    setTimeout(renderCard, 200);
  }

  async function finishSession() {
    document.getElementById('flashcard-stage').hidden = true;
    document.getElementById('flashcards-result').hidden = false;
    document.getElementById('flashcard-progress-fill').style.width = '100%';
    const total = state.order.length;
    const correct = state.known;
    const pct = total ? Math.round((correct / total) * 100) : 0;
    document.getElementById('flashcards-result-text').textContent =
      `Знаю: ${correct} / ${total} (${pct}%). Не знаю: ${state.unknown}.`;

    try {
      // Сохраняем прогресс + слова в словарь
      await API.post('/api/flashcards/progress', {
        deck_id: state.deckId,
        known: state.known,
        unknown: state.unknown,
        words: state.results,
      });
    } catch (e) {
      console.error('flashcard progress save:', e);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const btnFlip = document.getElementById('btn-flashcard-flip');
    if (btnFlip) btnFlip.addEventListener('click', flipCard);
    const btnKnown = document.getElementById('btn-flashcard-known');
    if (btnKnown) btnKnown.addEventListener('click', () => mark(true));
    const btnUnknown = document.getElementById('btn-flashcard-unknown');
    if (btnUnknown) btnUnknown.addEventListener('click', () => mark(false));
    const btnRestart = document.getElementById('btn-flashcard-restart');
    if (btnRestart) btnRestart.addEventListener('click', startSession);
    const btnAudio = document.getElementById('btn-flashcard-audio');
    if (btnAudio) btnAudio.addEventListener('click', () => {
      const w = currentCard();
      if (w && w.audio_src) new Audio(w.audio_src).play().catch(() => {});
    });

    const modeSel = document.getElementById('flashcard-mode');
    if (modeSel) modeSel.addEventListener('change', (e) => {
      state.mode = e.target.value;
      renderCard();
    });
    const auto = document.getElementById('flashcard-autoplay');
    if (auto) auto.addEventListener('change', (e) => { state.autoplay = e.target.checked; });

    loadDecks();
  });
})();