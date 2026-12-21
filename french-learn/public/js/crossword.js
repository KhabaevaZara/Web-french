(function () {
  'use strict';
  const { $, el } = window.util;

  const state = {
    puzzle: null,
    cells: {}, // "r,c" -> { cellData, input, cellEl }
  };

  async function loadPuzzle() {
    try {
      const puzzle = await API.get('/api/games/crossword/puzzle');
      state.puzzle = puzzle;
      state.cells = {};
      buildAndRender();
    } catch (e) {
      console.error(e);
    }
  }

  function buildAndRender() {
    const { rows, cols, entries } = state.puzzle;
    const grid = Array.from({ length: rows }, () => Array(cols).fill(null));
    entries.forEach((entry) => {
      const dr = entry.direction === 'down' ? 1 : 0;
      const dc = entry.direction === 'across' ? 1 : 0;
      const letters = Array.from(entry.word.toUpperCase());
      letters.forEach((letter, i) => {
        const r = entry.row + dr * i;
        const c = entry.col + dc * i;
        if (!grid[r][c]) grid[r][c] = { letter, startNumber: null };
        if (i === 0) grid[r][c].startNumber = entry.number;
      });
    });

    const gridEl = document.getElementById('crossword-grid');
    gridEl.innerHTML = '';
  const cellSize = window.matchMedia('(max-width: 700px)').matches ? 40 : 56;
gridEl.style.gridTemplateColumns = `repeat(${cols}, ${cellSize}px)`;
gridEl.style.gridTemplateRows = `repeat(${rows}, ${cellSize}px)`;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const data = grid[r][c];
        if (!data) {
          gridEl.appendChild(el('div', { class: 'cw-cell is-blocked' }));
          continue;
        }
        const input = el('input', {
          type: 'text',
          maxlength: '1',
          autocomplete: 'off',
          autocorrect: 'off',
          autocapitalize: 'characters',
          spellcheck: 'false',
        });
        input.addEventListener('input', (e) => {
          e.target.value = e.target.value
            .toUpperCase()
            .replace(/[^A-ZÀÂÄÉÈÊËÎÏÔÖÙÛÜÇ]/g, '');
        });
        const cellEl = el('div', { class: 'cw-cell' });
        cellEl.appendChild(input);
        if (data.startNumber) {
          cellEl.appendChild(el('span', { class: 'cw-cell__number', text: String(data.startNumber) }));
        }
        state.cells[`${r},${c}`] = { cellData: data, input, cellEl };
        gridEl.appendChild(cellEl);
      }
    }

    const across = document.getElementById('crossword-across');
    const down = document.getElementById('crossword-down');
    across.innerHTML = '';
    down.innerHTML = '';
    entries.forEach((entry) => {
      const li = el('li', {
        text: `${entry.number}. ${entry.clue} (${entry.word.length})`,
      });
      li.addEventListener('click', () => {
        document.querySelectorAll('.crossword__clues li').forEach((x) => x.classList.remove('is-active'));
        li.classList.add('is-active');
        const first = state.cells[`${entry.row},${entry.col}`];
        if (first) first.input.focus();
      });
      (entry.direction === 'across' ? across : down).appendChild(li);
    });
  }

  function checkAnswers() {
  let correct = 0;
  let total = 0;
  const words = [];

  for (const [, { cellData, input, cellEl }] of Object.entries(state.cells)) {
    total++;
    const val = (input.value || '').toUpperCase();
    const expected = cellData.letter.toUpperCase();
    cellEl.classList.remove('is-correct', 'is-wrong');
    if (val === expected) {
      cellEl.classList.add('is-correct');
      correct++;
    } else if (val) {
      cellEl.classList.add('is-wrong');
    }
  }

  // Собираем слова из entries
  (state.puzzle.entries || []).forEach((entry) => {
    const dr = entry.direction === 'down' ? 1 : 0;
    const dc = entry.direction === 'across' ? 1 : 0;
    let allCorrect = true;
    for (let i = 0; i < entry.word.length; i++) {
      const r = entry.row + dr * i;
      const c = entry.col + dc * i;
      const cell = state.cells[`${r},${c}`];
      if (!cell) { allCorrect = false; break; }
      if ((cell.input.value || '').toUpperCase() !== entry.word[i].toUpperCase()) {
        allCorrect = false;
        break;
      }
    }
    words.push({
      word: entry.word,
      translation: entry.clue || '',
      known: allCorrect,
    });
  });

  const result = document.getElementById('crossword-result');
  result.hidden = false;
  result.textContent =
    correct === total
      ? `🎉 Отлично! Все ${total} букв верны!`
      : `Верно ${correct} из ${total} букв. Попробуйте ещё.`;

  API.post('/api/games/crossword/finish', {
    title: 'Кроссворд',
    detail: `Верно ${correct} из ${total}`,
    score: correct,
    correct: correct === total,
    words,
  }).catch(() => {});
}

  function giveHint() {
    const empty = Object.entries(state.cells).filter(([, { input }]) => !input.value);
    if (!empty.length) return;
    const [, { cellData, input }] = empty[Math.floor(Math.random() * empty.length)];
    input.value = cellData.letter;
    input.classList.add('is-hint');
  }

  document.addEventListener('DOMContentLoaded', () => {
    const btnCheck = document.getElementById('btn-crossword-check');
    if (btnCheck) btnCheck.addEventListener('click', checkAnswers);
    const btnHint = document.getElementById('btn-crossword-hint');
    if (btnHint) btnHint.addEventListener('click', giveHint);
    const btnNew = document.getElementById('btn-crossword-new');
    if (btnNew) btnNew.addEventListener('click', () => {
      document.getElementById('crossword-result').hidden = true;
      loadPuzzle();
    });
    loadPuzzle();
  });
})();