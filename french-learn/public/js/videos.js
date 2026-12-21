(function () {
  'use strict';
  const { el } = window.util;

  const state = {
    topic: null,
    video: null,
    topics: [],
    videos: [],
  };

  const TOPIC_IMAGES = {
    1: '/media/videos/topics/society.png',
    2: '/media/videos/topics/people.png',
    3: '/media/videos/topics/animals.png',
    4: '/media/videos/topics/food.png',
    5: '/media/videos/topics/travel.png',
    6: '/media/videos/topics/culture.png',
  };
  const TOPIC_FALLBACK = '/media/tools/tests.png';

  async function loadTopics() {
    try {
      const data = await API.get('/api/videos/topics');
      state.topics = data.topics || [];
      renderTopics();
    } catch (e) {
      console.error('videos: loadTopics', e);
      const grid = document.getElementById('video-topics-grid');
      if (grid) grid.innerHTML = '<p class="empty">Не удалось загрузить темы.</p>';
    }
  }

  function renderTopics() {
    const grid = document.getElementById('video-topics-grid');
    if (!grid) return;
    grid.innerHTML = '';

    if (!state.topics.length) {
      grid.innerHTML = '<p class="empty">Темы пока не добавлены.</p>';
      return;
    }

    state.topics.forEach((t) => {
      const imgSrc = TOPIC_IMAGES[Number(t.id)] || TOPIC_FALLBACK;

      const img = el('img', {
        class: 'topic-card__img',
        src: imgSrc,
        alt: t.name,
        loading: 'lazy',
      });

      img.addEventListener('error', () => {
        if (img.dataset.fallbackApplied) return;
        img.dataset.fallbackApplied = '1';
        img.src = TOPIC_FALLBACK;
      });

      const btn = el('button', {
        type: 'button',
        class: 'topic-card',
        dataset: { topic: t.id },
      }, [
        img,
        el('span', { class: 'topic-card__title', text: t.name }),
      ]);

      btn.addEventListener('click', () => {
        document.querySelectorAll('.topic-card').forEach((b) =>
          b.classList.remove('is-active')
        );
        btn.classList.add('is-active');
        state.topic = t.id;
        loadVideosByTopic(t);
      });

      grid.appendChild(btn);
    });
  }

  async function loadVideosByTopic(topic) {
    try {
      const data = await API.get(`/api/videos?topic=${encodeURIComponent(topic.id)}`);
      state.videos = data.videos || [];

      document.getElementById('video-topics').hidden = true;
      document.getElementById('video-player').hidden = true;
      document.getElementById('video-list').hidden = false;
      document.getElementById('video-list-title').textContent = `Видео: ${topic.name}`;

      renderVideoList();
    } catch (e) {
      console.error('videos: loadVideosByTopic', e);
    }
  }

  function renderVideoList() {
    const grid = document.getElementById('video-list-grid');
    if (!grid) return;
    grid.innerHTML = '';

    if (!state.videos.length) {
      grid.innerHTML = '<p class="empty">Видео по этой теме пока нет.</p>';
      return;
    }

    state.videos.forEach((v) => {
      const card = el('article', {
        class: 'video-card',
        dataset: { videoId: v.id },
      }, [
        el('div', { class: 'video-card__thumb' }, [
          el('span', { class: 'video-card__level', text: v.level || '' }),
          document.createTextNode('▶'),
        ]),
        el('div', { class: 'video-card__body' }, [
          el('h3', { class: 'video-card__title', text: v.title }),
          el('p', {
            class: 'video-card__meta',
            text: `${v.duration || ''} · ${v.description || ''}`,
          }),
        ]),
      ]);

      card.addEventListener('click', () => openVideo(v.id));
      grid.appendChild(card);
    });
  }

  async function openVideo(id) {
    try {
      const video = await API.get(`/api/videos/${id}`);
      state.video = video;

      document.getElementById('video-list').hidden = true;
      document.getElementById('video-player').hidden = false;

      document.getElementById('video-player-title').textContent = video.title;
      document.getElementById('video-player-level').textContent =
        `Уровень ${video.level || '—'}`;
      document.getElementById('video-player-description').textContent =
        video.description || '';

      const videoEl = document.getElementById('video-element');
      videoEl.innerHTML = '';
      const source = document.createElement('source');
      source.src = video.src;
      source.type = 'video/mp4';
      videoEl.appendChild(source);
      videoEl.load();

      const transcriptEl = document.getElementById('video-transcript');
      transcriptEl.innerHTML = (video.transcript || [])
        .map((line) => `<p>${escapeHtml(line)}</p>`)
        .join('');
      transcriptEl.hidden = true;
      const trBtn = document.getElementById('btn-video-transcript');
      if (trBtn) trBtn.textContent = 'Показать транскрипцию';
    } catch (e) {
      console.error('videos: openVideo', e);
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('btn-video-back')?.addEventListener('click', () => {
      document.getElementById('video-list').hidden = true;
      document.getElementById('video-topics').hidden = false;
    });

    document.getElementById('btn-video-player-back')?.addEventListener('click', () => {
      document.getElementById('video-player').hidden = true;
      document.getElementById('video-list').hidden = false;
      const videoEl = document.getElementById('video-element');
      if (videoEl) videoEl.pause();
    });

    document.getElementById('btn-video-transcript')?.addEventListener('click', (e) => {
      const el_ = document.getElementById('video-transcript');
      if (!el_) return;
      el_.hidden = !el_.hidden;
      e.target.textContent = el_.hidden
        ? 'Показать транскрипцию'
        : 'Скрыть транскрипцию';
    });

    loadTopics();
  });
})();