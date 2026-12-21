(function () {
  'use strict';

  async function checkAuth() {
    try {
      const me = await API.get('/api/auth/me');
      if (!me.authenticated) {
        const next = encodeURIComponent('/profile.html');
        window.location.href = `/login.html?next=${next}`;
        return false;
      }
      return true;
    } catch (e) {
      console.error(e);
      return false;
    }
  }

  const KIND_LABEL = {
    test: '📝 Тест',
    quiz: '🧠 Викторина',
    hangman: '🪢 Виселица',
    wordle: '🟩 Wordle',
    crossword: '🧩 Кроссворд',
    flashcards: '🃏 Карточки',
    'phrase-game': '🔗 Фразы',
  };

  const CATEGORY_LABEL = {
    grammar: 'Грамматика',
    vocabulary: 'Лексика',
    listening: 'Аудирование',
  };

  async function loadProfile() {
    try {
      const p = await API.get('/api/profile');
      document.getElementById('profile-name').textContent = p.name || 'Гость';
      document.getElementById('profile-email').textContent = p.email || '';
      document.getElementById('profile-joined').textContent = p.joined || '—';
      document.getElementById('profile-level').textContent = p.level || '—';
      document.getElementById('profile-level-progress').textContent = p.level_progress ?? 0;
      document.getElementById('profile-level-fill').style.width = `${p.level_progress || 0}%`;

      const stats = p.stats || {};
      document.getElementById('stat-tests').textContent = stats.tests ?? 0;
      document.getElementById('stat-words').textContent = stats.words ?? 0;
      document.getElementById('stat-streak').textContent = stats.streak ?? 0;
      document.getElementById('stat-points').textContent = stats.points ?? 0;

      const img = document.getElementById('profile-avatar');
      if (img) {
        if (p.avatar) {
          img.src = p.avatar + '?t=' + Date.now();
          img.style.display = '';
        } else {
          img.src = '/media/avatar-default.png';
        }
      }

      const ach = document.getElementById('profile-achievements-list');
      ach.innerHTML = '';
      (p.achievements || []).forEach((a) => {
        const li = document.createElement('li');
        li.className = 'achievement';
        li.innerHTML = `
          <span class="achievement__icon">${a.icon || '🏅'}</span>
          <span class="achievement__title">${a.title}</span>
        `;
        ach.appendChild(li);
      });
    } catch (e) {
      console.error(e);
    }
  }

  async function loadTests() {
    const tbody = document.querySelector('#profile-tests-table tbody');
    if (!tbody) return;
    try {
      const data = await API.get('/api/profile/tests');
      tbody.innerHTML = '';
      const tests = data.tests || [];
      if (!tests.length) {
        tbody.innerHTML = '<tr><td colspan="4" class="empty">Пройденных тестов пока нет.</td></tr>';
        return;
      }
      tests.forEach((t) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>${t.title}</td>
          <td>${CATEGORY_LABEL[t.category] || t.category}</td>
          <td>${t.result}</td>
          <td>${t.date}</td>
        `;
        tbody.appendChild(tr);
      });
    } catch (e) {
      console.error(e);
    }
  }

  async function loadDashboard() {
    const box = document.getElementById('activity-list');
    if (!box) return;
    try {
      const data = await API.get('/api/profile/dashboard');
      box.innerHTML = '';
      const activities = data.activities || [];
      if (!activities.length) {
        box.innerHTML = '<p class="empty">Пока нет активности. Начните с теста или игры!</p>';
        return;
      }
      activities.forEach((a) => {
        const item = document.createElement('div');
        item.className = 'activity-item';
        item.innerHTML = `
          <span class="activity-kind">${KIND_LABEL[a.kind] || a.kind}</span>
          <span class="activity-title">${a.title}</span>
          <span class="activity-detail">${a.detail || ''}</span>
          <span class="activity-score">${a.score ? '+' + a.score : ''}</span>
          <span class="activity-date">${a.date}</span>
        `;
        box.appendChild(item);
      });
    } catch (e) {
      console.error(e);
    }
  }

  async function loadVocabulary() {
    const box = document.getElementById('vocab-tabs');
    if (!box) return;
    try {
      const data = await API.get('/api/profile/vocabulary');
      const known = data.known || [];
      const learning = data.learning || [];
      const errors = data.errors || [];

      const counts = {
        known: known.length,
        learning: learning.length,
        errors: errors.length,
      };

      const tabBtns = document.querySelectorAll('.vocab-tab');
      tabBtns.forEach((btn) => {
        const key = btn.dataset.tab;
        btn.textContent = `${btn.dataset.label} (${counts[key] || 0})`;
      });

      renderVocabList(known, 'known');
      renderVocabList(errors, 'errors');
      renderVocabList(learning, 'learning');

      tabBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          tabBtns.forEach((b) => b.classList.remove('is-active'));
          btn.classList.add('is-active');
          document.querySelectorAll('.vocab-list').forEach((list) => {
            list.hidden = list.dataset.tab !== btn.dataset.tab;
          });
        });
      });
    } catch (e) {
      console.error(e);
    }
  }

  function renderVocabList(items, key) {
    const list = document.querySelector(`.vocab-list[data-tab="${key}"]`);
    if (!list) return;
    list.innerHTML = '';
    if (!items.length) {
      list.innerHTML = '<p class="empty">Слов пока нет.</p>';
      return;
    }
    items.forEach((v) => {
      const row = document.createElement('div');
      row.className = 'vocab-item';
      row.innerHTML = `
        <span class="vocab-word">${v.word}</span>
        <span class="vocab-trans">${v.translation || '—'}</span>
        <span class="vocab-stat">✓ ${v.correct_count} · ✗ ${v.wrong_count}</span>
      `;
      list.appendChild(row);
    });
  }

  // Загрузка аватара
  function initAvatarUpload() {
    const btn = document.getElementById('btn-profile-edit');
    if (!btn) return;

    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.display = 'none';
    document.body.appendChild(input);

    btn.addEventListener('click', () => input.click());

    input.addEventListener('change', async () => {
      const file = input.files && input.files[0];
      if (!file) return;

      const fd = new FormData();
      fd.append('avatar', file);

      try {
        const res = await API.postForm('/api/profile/avatar', fd);

        const img = document.getElementById('profile-avatar');
        if (img) {
          img.src = res.avatar + '?t=' + Date.now();
          img.style.display = '';
        }

        // Обновить аватар в шапке (если функция экспортирована в main.js)
        if (typeof window.refreshAuthBlocks === 'function') {
          await window.refreshAuthBlocks();
        }
      } catch (e) {
        console.error('avatar upload:', e);
        alert('Не удалось загрузить аватар');
      } finally {
        input.value = '';
      }
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    if (!(await checkAuth())) return;

    initAvatarUpload();

    await Promise.all([
      loadProfile(),
      loadTests(),
      loadDashboard(),
      loadVocabulary(),
    ]);
  });
})();