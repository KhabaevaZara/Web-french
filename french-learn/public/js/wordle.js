(function () {
  'use strict';
  const { el } = window.util;

  const WORD_LEN = 5;
  const MAX_TRIES = 6;

  const KEY_ROWS = [
    ['A', 'Z', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
    ['Q', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'M'],
    ['ENTER', 'W', 'X', 'C', 'V', 'B', 'N', 'BACK'],
  ];

  const state = {
    target: '',
    hint: '',
    currentRow: 0,
    currentCol: 0,
    grid: [],
    keyState: {},
    gameOver: false,
  };

  async function newWord() {
    try {
      const data = await API.get('/api/games/wordle/word');
      state.target = (data.word || '').toUpperCase();
      state.hint = data.hint || '';
      state.currentRow = 0;
      state.currentCol = 0;
      state.grid = Array.from({ length: MAX_TRIES }, () => Array(WORD_LEN).fill(''));
      state.keyState = {};
      state.gameOver = false;

      document.querySelector('#wordle-hint span').textContent = state.hint || '—';
      document.getElementById('wordle-message').textContent = '';
      renderGrid();
      renderKeyboard();
      setMessage('Угадайте слово из 5 букв');
    } catch (e) {
      console.error(e);
      setMessage('Ошибка загрузки слова');
    }
  }

  function renderGrid() {
    const grid = document.getElementById('wordle-grid');
    grid.innerHTML = '';
    for (let r = 0; r < MAX_TRIES; r++) {
      for (let c = 0; c < WORD_LEN; c++) {
        const ch = state.grid[r][c];
        grid.appendChild(
          el('div', {
            class: 'wordle-cell' + (ch ? ' is-filled' : ''),
            text: ch,
            dataset: { r, c },
          })
        );
      }
    }
  }

  function renderKeyboard() {
    const kb = document.getElementById('wordle-keyboard');
    kb.innerHTML = '';
    KEY_ROWS.forEach((row) => {
      const rowEl = el('div', { class: 'kb-row' });
      row.forEach((key) => {
        const label = key === 'ENTER' ? 'ВВОД' : key === 'BACK' ? '⌫' : key;
        const btn = el('button', {
          class:
            'kb-key' +
            (key === 'ENTER' || key === 'BACK' ? ' kb-wide' : '') +
            (state.keyState[key] ? ` is-${state.keyState[key]}` : ''),
          text: label,
          onclick: () => handleKey(key),
        });
        rowEl.appendChild(btn);
      });
      kb.appendChild(rowEl);
    });
  }

  function setMessage(text) {
    document.getElementById('wordle-message').textContent = text;
  }

  function handleKey(key) {
    if (state.gameOver) return;
    if (key === 'ENTER') return submitRow();
    if (key === 'BACK') return deleteLetter();
    addLetter(key);
  }

  function addLetter(letter) {
    if (state.currentCol >= WORD_LEN) return;
    state.grid[state.currentRow][state.currentCol] = letter;
    state.currentCol++;
    renderGrid();
  }

  function deleteLetter() {
    if (state.currentCol <= 0) return;
    state.currentCol--;
    state.grid[state.currentRow][state.currentCol] = '';
    renderGrid();
  }

  function submitRow() {
    if (state.currentCol < WORD_LEN) {
      setMessage('Слишком короткое слово');
      return;
    }

    const guess = state.grid[state.currentRow].join('');
    const target = state.target;
    const feedback = Array(WORD_LEN).fill('absent');
    const targetChars = target.split('');

    for (let i = 0; i < WORD_LEN; i++) {
      if (guess[i] === target[i]) {
        feedback[i] = 'correct';
        targetChars[i] = null;
      }
    }
    for (let i = 0; i < WORD_LEN; i++) {
      if (feedback[i] === 'correct') continue;
      const idx = targetChars.indexOf(guess[i]);
      if (idx >= 0) {
        feedback[i] = 'present';
        targetChars[idx] = null;
      }
    }

    for (let i = 0; i < WORD_LEN; i++) {
      const cell = document.querySelector(`.wordle-cell[data-r="${state.currentRow}"][data-c="${i}"]`);
      if (cell) cell.classList.add(`is-${feedback[i]}`);

      const ch = guess[i];
      const prev = state.keyState[ch];
      const rank = { absent: 1, present: 2, correct: 3 };
      if (!prev || rank[feedback[i]] > rank[prev]) {
        state.keyState[ch] = feedback[i];
      }
    }
    renderKeyboard();

    if (guess === target) {
      state.gameOver = true;
      setMessage(`🎉 Победа! Слово: ${target}`);
      API.post('/api/games/wordle/finish', {
        title: 'Wordle',
        detail: `Слово: ${state.target}`,
        score: 10,
        word: state.target,
        translation: '',
        correct: true,
      }).catch(() => {});
      return;
    }

    state.currentRow++;
    state.currentCol = 0;

    if (state.currentRow >= MAX_TRIES) {
      state.gameOver = true;
      setMessage(`😢 Попытки кончились. Было слово: ${target}`);
      API.post('/api/games/wordle/finish', {
        title: 'Wordle',
        detail: `Не угадано: ${state.target}`,
        score: 0,
        word: state.target,
        translation: '',
        correct: false,
      }).catch(() => {});
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.addEventListener('keydown', (e) => {
      if (state.gameOver) return;
      if (e.key === 'Enter') handleKey('ENTER');
      else if (e.key === 'Backspace') handleKey('BACK');
      else if (/^[a-zA-Zéèêàçîôùû]$/i.test(e.key)) handleKey(e.key.toUpperCase());
    });

    const newBtn = document.getElementById('btn-wordle-new');
    if (newBtn) newBtn.addEventListener('click', newWord);
    newWord();
  });
})();