(function () {
  'use strict';
  const { $, el, shuffle } = window.util;

  const page = document.body.dataset.page;

  // ============================================================
  // СОПОСТАВЛЕНИЕ
  // ============================================================
  function initMatching() {
    const state = { pairs: [], selectedFr: null, selectedRu: null, matched: 0, moves: 0 };

    async function load() {
      try {
        const data = await API.get('/api/phrase-games/matching');
        state.pairs = data.pairs || [];
        state.selectedFr = null;
        state.selectedRu = null;
        state.matched = 0;
        state.moves = 0;
        document.getElementById('matching-result').hidden = true;
        render();
        updateStats();
      } catch (e) { console.error(e); }
    }

    function render() {
      const frCol = document.getElementById('matching-fr');
      const ruCol = document.getElementById('matching-ru');
      frCol.innerHTML = '';
      ruCol.innerHTML = '';

      shuffle(state.pairs).forEach((p) => {
        frCol.appendChild(el('button', {
          class: 'matching-item',
          text: p.fr,
          dataset: { pairId: p.id, side: 'fr' },
          onclick: (e) => select(e.currentTarget, 'fr'),
        }));
      });
      shuffle(state.pairs).forEach((p) => {
        ruCol.appendChild(el('button', {
          class: 'matching-item',
          text: p.ru,
          dataset: { pairId: p.id, side: 'ru' },
          onclick: (e) => select(e.currentTarget, 'ru'),
        }));
      });
    }

    function select(btn, side) {
      if (btn.classList.contains('is-matched')) return;
      btn.classList.add('is-selected');
      if (side === 'fr') {
        if (state.selectedFr && state.selectedFr !== btn)
          state.selectedFr.classList.remove('is-selected');
        state.selectedFr = btn;
      } else {
        if (state.selectedRu && state.selectedRu !== btn)
          state.selectedRu.classList.remove('is-selected');
        state.selectedRu = btn;
      }
      if (state.selectedFr && state.selectedRu) {
        state.moves++;
        check();
      }
    }

    function check() {
      const a = state.selectedFr;
      const b = state.selectedRu;
      if (a.dataset.pairId === b.dataset.pairId) {
        a.classList.remove('is-selected');
        b.classList.remove('is-selected');
        a.classList.add('is-matched');
        b.classList.add('is-matched');
        state.matched++;
        state.selectedFr = null;
        state.selectedRu = null;
        updateStats();
        if (state.matched === state.pairs.length) {
          const result = document.getElementById('matching-result');
          result.hidden = false;
          result.textContent = `🎉 Готово! Ходов: ${state.moves}`;
        }
      } else {
        setTimeout(() => {
          a.classList.remove('is-selected');
          b.classList.remove('is-selected');
          state.selectedFr = null;
          state.selectedRu = null;
        }, 500);
      }
    }

    function updateStats() {
      document.getElementById('matching-moves').textContent = `Ходы: ${state.moves}`;
      document.getElementById('matching-pairs').textContent =
        `Пары: ${state.matched} / ${state.pairs.length}`;
    }

    const btn = document.getElementById('btn-matching-new');
    if (btn) btn.addEventListener('click', load);
    load();
  }

  // ============================================================
  // ПАЗЛ
  // ============================================================
  function initPuzzle() {
    const state = { phrase: '', translation: '', words: [], placed: [], bank: [] };

    async function load() {
      try {
        const data = await API.get('/api/phrase-games/puzzle');
        state.phrase = data.phrase;
        state.translation = data.translation || '';
        state.words = data.phrase.split(/\s+/);
        state.placed = Array(state.words.length).fill(null);
        state.bank = shuffle(state.words.map((w, i) => ({ word: w, id: i })));
        document.getElementById('puzzle-translation').textContent = state.translation;
        document.getElementById('puzzle-message').textContent = '';
        render();
      } catch (e) { console.error(e); }
    }

    function render() {
      const slots = document.getElementById('puzzle-slots');
      slots.innerHTML = '';
      state.placed.forEach((item, i) => {
        const slot = el('span', {
          class: 'puzzle-word' + (item ? ' is-placed' : ''),
          text: item ? item.word : '＿',
        });
        if (item) {
          slot.addEventListener('click', () => {
            state.placed[i] = null;
            state.bank.push(item);
            render();
          });
        }
        slots.appendChild(slot);
      });

      const pool = document.getElementById('puzzle-pool');
      pool.innerHTML = '';
      state.bank.forEach((item) => {
        pool.appendChild(el('span', {
          class: 'puzzle-word',
          text: item.word,
          onclick: () => {
            const emptyIdx = state.placed.indexOf(null);
            if (emptyIdx === -1) return;
            state.placed[emptyIdx] = item;
            state.bank = state.bank.filter((x) => x !== item);
            render();
          },
        }));
      });
    }

    function check() {
      const msg = document.getElementById('puzzle-message');
      if (state.placed.some((x) => !x)) {
        msg.textContent = 'Заполните все пропуски';
        return;
      }
      const assembled = state.placed.map((x) => x.word).join(' ');
      if (assembled === state.phrase) {
        msg.textContent = '🎉 Верно!';
        msg.style.color = '#16a34a';
      } else {
        msg.textContent = '❌ Попробуйте ещё';
        msg.style.color = '#dc2626';
      }
    }

    document.getElementById('btn-puzzle-check')?.addEventListener('click', check);
    document.getElementById('btn-puzzle-reset')?.addEventListener('click', () => {
      state.placed = Array(state.words.length).fill(null);
      state.bank = shuffle(state.words.map((w, i) => ({ word: w, id: i })));
      render();
    });
    document.getElementById('btn-puzzle-new')?.addEventListener('click', load);
    load();
  }

  // ============================================================
  // DRAG & DROP
  // ============================================================
  function initDragDrop() {
    const state = { parts: [], answers: [], slots: [], bank: [], translation: '' };

    async function load() {
      try {
        const data = await API.get('/api/phrase-games/dragdrop');
        state.parts = data.sentence_parts;
        state.answers = data.answers;
        state.translation = data.translation || '';
        state.slots = state.answers.map(() => null);
        state.bank = shuffle([...data.answers, ...(data.bank || [])].filter(
          (v, i, a) => a.indexOf(v) === i
        ));
        document.getElementById('dragdrop-translation').textContent = state.translation;
        document.getElementById('dragdrop-message').textContent = '';
        render();
      } catch (e) { console.error(e); }
    }

    function render() {
      const sentence = document.getElementById('dragdrop-sentence');
      sentence.innerHTML = '';
      let slotIdx = 0;
      state.parts.forEach((part) => {
        if (part === '___') {
          const idx = slotIdx++;
          const slot = el('span', {
            class: 'dragdrop-slot' + (state.slots[idx] ? ' is-filled' : ''),
            text: state.slots[idx] || '___',
          });
          slot.dataset.slotIdx = idx;
          slot.addEventListener('dragover', (e) => { e.preventDefault(); slot.classList.add('is-over'); });
          slot.addEventListener('dragleave', () => slot.classList.remove('is-over'));
          slot.addEventListener('drop', (e) => {
            e.preventDefault();
            slot.classList.remove('is-over');
            const word = e.dataTransfer.getData('text/plain');
            state.slots[idx] = word;
            render();
          });
          sentence.appendChild(slot);
        } else {
          sentence.appendChild(el('span', { text: part }));
        }
        sentence.appendChild(document.createTextNode(' '));
      });

      const bank = document.getElementById('dragdrop-bank');
      bank.innerHTML = '';
      state.bank.forEach((word) => {
        const used = state.slots.includes(word);
        const chip = el('span', {
          class: 'dragdrop-chip' + (used ? ' is-used' : ''),
          text: word,
          draggable: !used ? 'true' : 'false',
        });
        chip.addEventListener('dragstart', (e) => {
          e.dataTransfer.setData('text/plain', word);
          chip.classList.add('is-dragging');
        });
        chip.addEventListener('dragend', () => chip.classList.remove('is-dragging'));
        bank.appendChild(chip);
      });
    }

    function check() {
      const msg = document.getElementById('dragdrop-message');
      if (state.slots.some((s) => !s)) {
        msg.textContent = 'Заполните все пропуски';
        return;
      }
      const ok = state.slots.every((s, i) => s === state.answers[i]);
      document.querySelectorAll('.dragdrop-slot').forEach((slot, i) => {
        slot.classList.remove('is-correct', 'is-wrong');
        slot.classList.add(state.slots[i] === state.answers[i] ? 'is-correct' : 'is-wrong');
      });
      msg.textContent = ok ? '🎉 Верно!' : '❌ Есть ошибки';
      msg.style.color = ok ? '#16a34a' : '#dc2626';
    }

    document.getElementById('btn-dragdrop-check')?.addEventListener('click', check);
    document.getElementById('btn-dragdrop-reset')?.addEventListener('click', () => {
      state.slots = state.answers.map(() => null);
      render();
    });
    document.getElementById('btn-dragdrop-new')?.addEventListener('click', load);
    load();
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (page === 'phrase-matching') initMatching();
    else if (page === 'phrase-puzzle') initPuzzle();
    else if (page === 'phrase-dragdrop') initDragDrop();
  });
})();