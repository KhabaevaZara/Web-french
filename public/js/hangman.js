(function () {
  'use strict';
  const { $, el } = window.util;

  const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÉÈÊÀÇÎÔÙÛ'.split('');
  const MAX_WRONG = 6;
  const PARTS = ['head', 'body', 'arm-left', 'arm-right', 'leg-left', 'leg-right'];

  const state = {
    word: '',
    hint: '',
    translation: '',
    revealed: [],
    wrong: 0,
    score: 0,
    gameOver: false,
  };

  async function newWord() {
    try {
      const data = await API.get('/api/games/hangman/word');
      state.word = (data.word || '').toUpperCase();
      state.hint = data.hint || '';
      state.translation = data.translation || '';
      state.revealed = Array(state.word.length).fill(false);
      state.wrong = 0;
      state.gameOver = false;

      document.getElementById('hangman-modal').hidden = true;
      document.getElementById('hangman-translation').hidden = true;
      document.querySelector('#hangman-hint span').textContent = state.hint || '—';
      renderAlphabet();
      renderWord();
      renderParts();
      updateStats();
    } catch (e) {
      console.error(e);
    }
  }

  function renderAlphabet() {
    const box = document.getElementById('hangman-alphabet');
    box.innerHTML = '';
    ALPHABET.forEach((letter) => {
      const btn = el('button', {
        text: letter,
        onclick: () => guess(letter, btn),
      });
      box.appendChild(btn);
    });
  }

  function renderWord() {
    const display = state.word
      .split('')
      .map((ch, i) => {
        if (ch === ' ' || ch === "'" || ch === '-') return ch;
        return state.revealed[i] ? ch : '＿';
      })
      .join(' ');
    document.getElementById('hangman-word').textContent = display;
  }

  function renderParts() {
    document.querySelectorAll('.hangman-part').forEach((p) => p.classList.remove('is-visible'));
    for (let i = 0; i < state.wrong; i++) {
      const part = document.querySelector(`.hangman-part[data-part="${PARTS[i]}"]`);
      if (part) part.classList.add('is-visible');
    }
  }

  function updateStats() {
    document.getElementById('hangman-lives').textContent =
      `Осталось попыток: ${MAX_WRONG - state.wrong}`;
    document.getElementById('hangman-score').textContent = `Счёт: ${state.score}`;
  }

  function guess(letter, btn) {
    if (state.gameOver || btn.disabled) return;
    const L = letter.toUpperCase();
    btn.disabled = true;

    let found = false;
    for (let i = 0; i < state.word.length; i++) {
      if (state.word[i] === L) {
        state.revealed[i] = true;
        found = true;
      }
    }

    btn.classList.add(found ? 'is-correct' : 'is-wrong');
    if (!found) state.wrong++;

    renderWord();
    renderParts();
    updateStats();

    if (state.revealed.every((r, i) => r || /[ '\-]/.test(state.word[i]))) {
      state.score++;
      updateStats();
      showModal('🎉 Победа!', `Слово: ${state.word} — ${state.translation}`);
      state.gameOver = true;
    } else if (state.wrong >= MAX_WRONG) {
      state.revealed = Array(state.word.length).fill(true);
      renderWord();
      showModal('😢 Проигрыш', `Было слово: ${state.word} — ${state.translation}`);
      document.getElementById('hangman-translation').hidden = false;
      document.querySelector('#hangman-translation span').textContent = state.translation;
      state.gameOver = true;
    }
  }

  function showModal(title, text) {
    const modal = document.getElementById('hangman-modal');
    document.getElementById('hangman-modal-title').textContent = title;
    document.getElementById('hangman-modal-text').textContent = text;
    modal.hidden = false;
  }

  function giveHint() {
    if (state.gameOver) return;
    const closedIdx = state.revealed
      .map((r, i) => (r ? -1 : i))
      .filter((i) => i >= 0 && !/[ '\-]/.test(state.word[i]));
    if (!closedIdx.length) return;
    const idx = closedIdx[Math.floor(Math.random() * closedIdx.length)];
    state.revealed[idx] = true;
    state.wrong = Math.min(MAX_WRONG - 1, state.wrong + 1);
    renderWord();
    renderParts();
    updateStats();
  }

  document.addEventListener('DOMContentLoaded', () => {
    const btnNew = document.getElementById('btn-hangman-new');
    if (btnNew) btnNew.addEventListener('click', newWord);
    const btnHint = document.getElementById('btn-hangman-hint');
    if (btnHint) btnHint.addEventListener('click', giveHint);
    const btnContinue = document.getElementById('btn-hangman-continue');
    if (btnContinue) btnContinue.addEventListener('click', newWord);
    newWord();
  });
})();