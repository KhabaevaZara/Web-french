(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const state = {
    topics: [],
    currentTopic: null,
    videos: [],
    currentVideo: null,
    transcriptVisible: false,
  };

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showSection(name) {
    const topics = $('video-topics');
    const list = $('video-list');
    const player = $('video-player');

    if (topics) topics.hidden = name !== 'topics';
    if (list) list.hidden = name !== 'list';
    if (player) player.hidden = name !== 'player';
  }

  // ==================== Темы (ваши картинки остаются) ====================

  async function loadTopics() {
    const grid = $('video-topics-grid');
    try {
      const data = await API.get('/api/videos/topics');
      state.topics = data.topics || [];
      renderTopics();
    } catch (e) {
      console.error('topics:', e);
      if (grid) grid.innerHTML = '<div class="videos-empty">Не удалось загрузить темы.</div>';
    }
  }

  function renderTopics() {
    const grid = $('video-topics-grid');
    if (!grid) return;
    grid.innerHTML = '';

    if (!state.topics.length) {
      grid.innerHTML = '<div class="videos-empty">Темы пока не добавлены.</div>';
      return;
    }

    state.topics.forEach((t) => {
      const card = document.createElement('div');
      card.className = 'topic-card';

      const icon = String(t.icon || '').trim();
      const isUrl = icon.startsWith('/') || icon.startsWith('http');

      const iconHtml = isUrl
        ? `<img class="topic-card__img" src="${escapeHtml(icon)}" alt=""
                onerror="this.onerror=null;this.style.display='none';">`
        : `<div class="topic-card__emoji">${escapeHtml(icon || '🎬')}</div>`;

      card.innerHTML = `
        ${iconHtml}
        <span class="topic-card__title">${escapeHtml(t.name)}</span>
        <span class="topic-card__count">${t.video_count ? t.video_count + ' видео' : ''}</span>
      `;
      card.addEventListener('click', () => selectTopic(t));
      grid.appendChild(card);
    });
  }

  // ==================== Список видео темы (с <video> превью) ====================

  async function selectTopic(topic) {
    state.currentTopic = topic;
    const title = $('video-list-title');
    if (title) title.textContent = 'Видео: ' + (topic.name || '');

    showSection('list');
    const grid = $('video-list-grid');
    if (grid) grid.innerHTML = '<div class="videos-empty">Загрузка…</div>';

    try {
      const data = await API.get('/api/videos?topic=' + encodeURIComponent(topic.id));
      state.videos = data.videos || [];
      renderVideos();
    } catch (e) {
      console.error('videos:', e);
      if (grid) grid.innerHTML = '<div class="videos-empty">Не удалось загрузить видео.</div>';
    }
  }

  function renderVideos() {
    const grid = $('video-list-grid');
    if (!grid) return;
    grid.innerHTML = '';

    if (!state.videos.length) {
      grid.innerHTML = '<div class="videos-empty">В этой теме пока нет видеоуроков.</div>';
      return;
    }

    state.videos.forEach((v) => {
      const card = document.createElement('article');
      card.className = 'video-card';
      card.dataset.id = String(v.id);

      const exists = (v.exists === undefined) ? Boolean(v.src) : Boolean(v.exists);
      const levelBadge = `<span class="video-card__level">${escapeHtml(v.level || 'A2')}</span>`;

      let thumbInner = '';

      if (exists && v.src) {
        const posterAttr = v.thumb ? ` poster="${escapeHtml(v.thumb)}"` : '';
        thumbInner = `
          <video class="video-card__video"
                 src="${escapeHtml(v.src)}"
                 ${posterAttr}
                 muted
                 playsinline
                 loop
                 autoplay
                 preload="metadata"></video>
          <span class="video-card__play-badge" aria-hidden="true"></span>
          ${levelBadge}
        `;
      } else {
        thumbInner = `
          <div class="video-card__placeholder">▶</div>
          ${levelBadge}
          <span class="video-card__missing">Нет файла</span>
        `;
      }

      card.innerHTML = `
        <div class="video-card__thumb">${thumbInner}</div>
        <div class="video-card__body">
          <div class="video-card__title">${escapeHtml(v.title)}</div>
          <div class="video-card__meta">
            ${escapeHtml(v.duration || '')}${v.description ? ' · ' + escapeHtml(v.description) : ''}
          </div>
        </div>
      `;

      // Плавная подсказка при наведении: перезапуск превью
      const preview = card.querySelector('.video-card__video');
      if (preview) {
        card.addEventListener('mouseenter', () => {
          preview.play().catch(() => {});
        });
        card.addEventListener('mouseleave', () => {
          preview.pause();
          try { preview.currentTime = 0; } catch (_) {}
          preview.play().catch(() => {});
        });
      }

      card.addEventListener('click', () => openVideo(v.id));
      grid.appendChild(card);
    });
  }

  // ==================== Плеер ====================

  function removeMissingBlock() {
    const old = document.getElementById('video-missing');
    if (old) old.remove();
  }

  function addMissingBlock(v) {
    removeMissingBlock();

    const player = $('video-player');
    const videoEl = $('video-element');

    if (videoEl) {
      try { videoEl.pause(); } catch (_) {}
      videoEl.hidden = true;
      videoEl.removeAttribute('src');
      try { videoEl.load(); } catch (_) {}
    }

    if (!player) return;

    const srcName = v && v.src ? String(v.src).split('/').pop() : ('video_' + (v ? v.id : '') + '.mp4');

    const box = document.createElement('div');
    box.id = 'video-missing';
    box.style.cssText = [
      'padding:26px 22px',
      'border-radius:20px',
      'border:2px dashed var(--color-dark-green)',
      'background:rgba(184,207,179,.14)',
      'text-align:center',
      'margin-bottom:16px',
    ].join(';');

    box.innerHTML = `
      <div style="font-family:var(--font-heading);font-size:20px;margin-bottom:8px;color:var(--primary-text);">
        Видеофайл ещё не добавлен
      </div>
      <div style="font-size:14px;color:var(--light-text);max-width:560px;margin:0 auto 10px;line-height:1.5;">
        Положите файл в папку проекта — видео появится здесь автоматически.
      </div>
      <div style="font-family:monospace;background:rgba(255,255,255,.85);border:1px solid var(--glass-border);padding:6px 12px;border-radius:10px;font-size:13px;word-break:break-all;display:inline-block;">
        public/media/videos/${escapeHtml(srcName)}
      </div>
    `;

    if (videoEl && videoEl.parentNode === player) {
      videoEl.insertAdjacentElement('afterend', box);
    } else {
      player.appendChild(box);
    }
  }

  async function openVideo(id) {
    showSection('player');
    removeMissingBlock();

    const videoEl = $('video-element');
    if (videoEl) {
      try { videoEl.pause(); } catch (_) {}
      videoEl.removeAttribute('src');
      videoEl.removeAttribute('poster');
      try { videoEl.load(); } catch (_) {}
      videoEl.hidden = false;
    }

    try {
      const v = await API.get('/api/videos/' + id);
      state.currentVideo = v;
      renderPlayer(v);
    } catch (e) {
      console.error('get video:', e);
      alert('Не удалось открыть видео: ' + (e && e.message ? e.message : e));
    }
  }

  function renderPlayer(v) {
    const title = $('video-player-title');
    if (title) title.textContent = v.title || 'Видео';

    const level = $('video-player-level');
    if (level) level.textContent = 'Уровень: ' + (v.level || '—');

    const desc = $('video-player-description');
    if (desc) desc.textContent = v.description || '';

    const tr = $('video-transcript');
    const btnTr = $('btn-video-transcript');
    state.transcriptVisible = false;

    if (tr) {
      tr.innerHTML = '';
      const lines = Array.isArray(v.transcript) ? v.transcript : [];
      if (lines.length) {
        lines.forEach((line) => {
          const p = document.createElement('p');
          p.textContent = line;
          tr.appendChild(p);
        });
      } else {
        tr.innerHTML = '<p>Транскрипция пока не добавлена.</p>';
      }
      tr.hidden = true;
    }
    if (btnTr) {
      btnTr.textContent = 'Показать транскрипцию';
      btnTr.disabled = !(tr && tr.innerHTML.trim());
    }

    const videoEl = $('video-element');
    const exists = (v.exists === undefined) ? Boolean(v.src) : Boolean(v.exists);

    if (exists && v.src) {
      removeMissingBlock();
      if (videoEl) {
        videoEl.hidden = false;
        if (v.thumb) videoEl.setAttribute('poster', v.thumb);
        videoEl.src = v.src + (v.src.includes('?') ? '&' : '?') + 't=' + Date.now();
        videoEl.load();
      }
    } else {
      addMissingBlock(v);
    }
  }

  // ==================== События ====================

  function bindEvents() {
    const backTopics = $('btn-video-back');
    if (backTopics) {
      backTopics.addEventListener('click', () => {
        showSection('topics');
        state.currentTopic = null;
      });
    }

    const backList = $('btn-video-player-back');
    if (backList) {
      backList.addEventListener('click', () => {
        const videoEl = $('video-element');
        if (videoEl) {
          try { videoEl.pause(); } catch (_) {}
        }
        if (state.currentTopic) {
          showSection('list');
          renderVideos();
        } else {
          showSection('topics');
        }
      });
    }

    const btnTr = $('btn-video-transcript');
    if (btnTr) {
      btnTr.addEventListener('click', () => {
        const tr = $('video-transcript');
        if (!tr) return;
        state.transcriptVisible = !state.transcriptVisible;
        tr.hidden = !state.transcriptVisible;
        btnTr.textContent = state.transcriptVisible ? 'Скрыть транскрипцию' : 'Показать транскрипцию';
      });
    }

    const videoEl = $('video-element');
    if (videoEl) {
      videoEl.addEventListener('error', () => {
        if (state.currentVideo) {
          state.currentVideo.exists = false;
          addMissingBlock(state.currentVideo);
        }
      });
    }

    const navToggle = $('navToggle');
    const mainNav = $('mainNav');
    if (navToggle && mainNav && !navToggle.dataset.bound) {
      navToggle.dataset.bound = '1';
      navToggle.addEventListener('click', () => {
        mainNav.classList.toggle('open');
      });
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    bindEvents();
    showSection('topics');
    await loadTopics();
  });
})();