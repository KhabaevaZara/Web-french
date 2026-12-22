(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const KIND_META = {
    test:              { label: 'Тест',      icon: '/media/profile/act-test.png' },
    quiz:              { label: 'Викторина', icon: '/media/profile/act-quiz.png' },
    hangman:           { label: 'Виселица',  icon: '/media/profile/act-hangman.png' },
    wordle:            { label: 'Wordle',    icon: '/media/profile/act-wordle.png' },
    crossword:         { label: 'Кроссворд', icon: '/media/profile/act-crossword.png' },
    flashcards:        { label: 'Карточки',  icon: '/media/profile/act-flashcards.png' },
    'phrase-game':     { label: 'Фразы',     icon: '/media/profile/act-phrase-game.png' },
    'phrase-dragdrop': { label: 'Фразы',     icon: '/media/profile/act-phrase-game.png' },
    'phrase-matching': { label: 'Фразы',     icon: '/media/profile/act-phrase-game.png' },
    'phrase-puzzle':   { label: 'Фразы',     icon: '/media/profile/act-phrase-game.png' },
  };

  const state = {
    profile: null,
    vocab: { known: [], errors: [], learning: [] },
    vocabBound: false,
  };

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function kindMeta(kind) {
    return KIND_META[kind] || { label: kind || 'Активность', icon: '/media/profile/act-default.png' };
  }

  function achIcon(a) {
    if (a && a.icon && /^(\/|https?:)/.test(a.icon)) return a.icon;
    const t = ((a && a.title) || '').toLowerCase();
    if (t.includes('тест')) return '/media/profile/ach-test.png';
    if (t.includes('слов')) return '/media/profile/ach-words.png';
    if (t.includes('дн') || t.includes('подряд')) return '/media/profile/ach-streak.png';
    return '/media/profile/ach-default.png';
  }

  function avatarString(v) {
    if (!v) return '';
    if (typeof v === 'string') return v;
    if (typeof v === 'object') {
      if (typeof v.String === 'string') return v.String;
      if (typeof v.string === 'string') return v.string;
    }
    return '';
  }

  function setAvatarSrc(path) {
    const img = $('profile-avatar');
    if (!img) return;

    img.onerror = () => {
      img.onerror = null;
      img.src = '/media/avatar-default.png';
    };

    const clean = String(path || '').trim();
    if (!clean) {
      img.src = '/media/avatar-default.png';
      return;
    }
    img.src = clean + (clean.includes('?') ? '&' : '?') + 't=' + Date.now();
  }

  async function checkAuth() {
    try {
      const me = await API.get('/api/auth/me');
      if (!me || !me.authenticated) {
        const next = encodeURIComponent('/profile.html');
        window.location.href = `/login.html?next=${next}`;
        return false;
      }
      return true;
    } catch (e) {
      console.error('auth:', e);
      const next = encodeURIComponent('/profile.html');
      window.location.href = `/login.html?next=${next}`;
      return false;
    }
  }

  // ==================== Профиль ====================

  async function loadProfile() {
    try {
      const p = await API.get('/api/profile');
      state.profile = p;

      const setText = (id, val) => {
        const el = $(id);
        if (el) el.textContent = val;
      };

      setText('profile-name', p.name || 'Гость');
      setText('profile-email', p.email || '');
      setText('profile-joined', p.joined || '—');
      setText('profile-level', p.level || '—');
      setText('profile-level-progress', p.level_progress ?? 0);

      const fill = $('profile-level-fill');
      if (fill) {
        const pct = Math.max(0, Math.min(100, Number(p.level_progress) || 0));
        fill.style.width = pct + '%';
      }

      const stats = p.stats || {};
      setText('stat-tests', stats.tests ?? 0);
      setText('stat-words', stats.words ?? 0);
      setText('stat-streak', stats.streak ?? 0);
      setText('stat-points', stats.points ?? 0);

      // Аватар: из /api/profile, иначе fallback на /api/auth/me
      let avatarPath = avatarString(p.avatar);
      if (!avatarPath) {
        try {
          const me = await API.get('/api/auth/me');
          if (me && me.authenticated) avatarPath = avatarString(me.avatar);
        } catch (_) {}
      }
      setAvatarSrc(avatarPath);

      // Достижения
      const achWrap = $('profile-achievements-wrap');
      const ach = $('profile-achievements-list');
      if (ach) {
        ach.innerHTML = '';
        const items = p.achievements || [];
        if (items.length) {
          items.forEach((a) => {
            const li = document.createElement('li');
            li.className = 'achievement';
            li.innerHTML = `
              <img class="achievement__icon" src="${escapeHtml(achIcon(a))}" alt=""
                   onerror="this.onerror=null;this.src='/media/profile/ach-default.png';">
              <span class="achievement__title">${escapeHtml(a.title || '')}</span>
            `;
            ach.appendChild(li);
          });
          if (achWrap) achWrap.hidden = false;
        } else if (achWrap) {
          achWrap.hidden = true;
        }
      }
    } catch (e) {
      console.error('load profile:', e);
    }
  }

  // ==================== История активности ====================

  async function loadDashboard() {
    const box = $('activity-list');
    if (!box) return;

    try {
      const data = await API.get('/api/profile/dashboard');
      const activities = data.activities || [];
      box.innerHTML = '';

      if (!activities.length) {
        box.innerHTML = '<div class="activity-empty">Пока нет активности. Начните с теста, викторины или игры.</div>';
        return;
      }

      activities.forEach((a) => {
        const meta = kindMeta(a.kind);
        const item = document.createElement('div');
        item.className = 'activity-item';

        const scoreHtml = (a.score && Number(a.score) > 0) ? `+${a.score}` : '';

        item.innerHTML = `
          <span class="activity-kind">
            <img class="activity-icon" src="${escapeHtml(meta.icon)}" alt=""
                 onerror="this.onerror=null;this.src='/media/profile/act-default.png';">
            <span class="activity-kind__label">${escapeHtml(meta.label)}</span>
          </span>
          <span class="activity-title">${escapeHtml(a.title || '')}</span>
          <span class="activity-detail">${escapeHtml(a.detail || '')}</span>
          <span class="activity-score">${escapeHtml(scoreHtml)}</span>
          <span class="activity-date">${escapeHtml(a.date || '')}</span>
        `;
        box.appendChild(item);
      });
    } catch (e) {
      console.error('dashboard:', e);
      box.innerHTML = '<div class="activity-empty">Не удалось загрузить историю активности.</div>';
    }
  }

  // ==================== Словарь ====================

  async function loadVocabulary() {
    try {
      const data = await API.get('/api/profile/vocabulary');
      state.vocab.known = data.known || [];
      state.vocab.errors = data.errors || [];
      state.vocab.learning = data.learning || [];

      const counts = {
        known: state.vocab.known.length,
        errors: state.vocab.errors.length,
        learning: state.vocab.learning.length,
      };

      document.querySelectorAll('.vocab-tab').forEach((btn) => {
        const key = btn.dataset.tab;
        const label = btn.dataset.label || key;
        btn.textContent = `${label} (${counts[key] || 0})`;
      });

      renderVocabList(state.vocab.known, 'known');
      renderVocabList(state.vocab.errors, 'errors');
      renderVocabList(state.vocab.learning, 'learning');

      bindVocabTabs();

      const activeBtn = document.querySelector('.vocab-tab.is-active');
      const activeKey = activeBtn ? activeBtn.dataset.tab : 'known';
      if (!counts[activeKey]) {
        const fallback = ['known', 'errors', 'learning'].find((k) => counts[k] > 0);
        if (fallback) selectVocabTab(fallback);
      } else {
        selectVocabTab(activeKey);
      }
    } catch (e) {
      console.error('vocabulary:', e);
      document.querySelectorAll('.vocab-list').forEach((list) => {
        list.innerHTML = '<div class="vocab-empty">Не удалось загрузить словарь.</div>';
      });
    }
  }

  function bindVocabTabs() {
    if (state.vocabBound) return;
    state.vocabBound = true;

    document.querySelectorAll('.vocab-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectVocabTab(btn.dataset.tab);
      });
    });
  }

  function selectVocabTab(key) {
    if (!key) return;
    document.querySelectorAll('.vocab-tab').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.tab === key);
    });
    document.querySelectorAll('.vocab-list').forEach((list) => {
      list.hidden = list.dataset.tab !== key;
    });
  }

  function renderVocabList(items, key) {
    const list = document.querySelector(`.vocab-list[data-tab="${key}"]`);
    if (!list) return;
    list.innerHTML = '';

    if (!items.length) {
      list.innerHTML = '<div class="vocab-empty">Слов пока нет.</div>';
      return;
    }

    items.forEach((v) => {
      const row = document.createElement('div');
      row.className = 'vocab-item';
      row.innerHTML = `
        <span class="vocab-word">${escapeHtml(v.word)}</span>
        <span class="vocab-trans">${escapeHtml(v.translation || '—')}</span>
        <span class="vocab-stat">Верно: ${Number(v.correct_count) || 0} · Ошибок: ${Number(v.wrong_count) || 0}</span>
      `;
      list.appendChild(row);
    });
  }

  // ==================== Загрузка аватара ====================

  function initAvatarUpload() {
    const btn = $('btn-profile-edit');
    if (!btn) return;

    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp,image/gif';
    input.style.display = 'none';
    document.body.appendChild(input);

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      if (!btn.disabled) input.click();
    });

    input.addEventListener('change', async () => {
      const file = input.files && input.files[0];
      if (!file) return;

      if (file.size > 5 * 1024 * 1024) {
        alert('Файл слишком большой. Максимум 5 МБ.');
        input.value = '';
        return;
      }

      const fd = new FormData();
      fd.append('avatar', file);

      const labelSpan =
        btn.querySelector('.profile-avatar-btn__label span:last-child') ||
        btn.querySelector('.profile-avatar-btn__label') ||
        null;
      const oldText = labelSpan ? labelSpan.textContent : 'Изменить';

      btn.disabled = true;
      if (labelSpan) labelSpan.textContent = 'Загрузка…';

      try {
        const res = await API.postForm('/api/profile/avatar', fd);
        const newPath = avatarString(res && res.avatar);

        if (newPath) {
          if (state.profile) state.profile.avatar = newPath;
          setAvatarSrc(newPath);
        }

        if (typeof window.refreshAuthBlocks === 'function') {
          await window.refreshAuthBlocks();
        }
      } catch (e) {
        console.error('avatar upload:', e);
        alert('Не удалось загрузить аватар: ' + (e && e.message ? e.message : e));
      } finally {
        btn.disabled = false;
        if (labelSpan) labelSpan.textContent = oldText || 'Изменить';
        input.value = '';
      }
    });
  }

  // ==================== Инициализация ====================

  document.addEventListener('DOMContentLoaded', async () => {
    if (!(await checkAuth())) return;

    initAvatarUpload();
    bindVocabTabs();

    // Мобильное меню на случай, если main.js не отработал
    const navToggle = $('navToggle');
    const mainNav = $('mainNav');
    if (navToggle && mainNav && !navToggle.dataset.bound) {
      navToggle.dataset.bound = '1';
      navToggle.addEventListener('click', () => {
        mainNav.classList.toggle('open');
      });
    }

    await Promise.all([loadProfile(), loadDashboard(), loadVocabulary()]);

    // Автообновление при возврате на страницу (вкладка/назад/Alt+Tab)
    let lastRefresh = 0;
    async function refreshAll() {
      const now = Date.now();
      if (now - lastRefresh < 800) return;
      lastRefresh = now;
      await Promise.all([loadProfile(), loadDashboard(), loadVocabulary()]);
    }

    window.addEventListener('focus', refreshAll);
    window.addEventListener('pageshow', refreshAll);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) refreshAll();
    });
  });
})();