(function () {
  'use strict';
  const { el } = window.util;

  const state = { topic: null, video: null, topics: [], videos: [] };

  async function loadTopics() {
    try {
      const data = await API.get('/api/videos/topics');
      state.topics = data.topics || [];
      const grid = document.querySelector('.video-topics__grid');
      grid.innerHTML = '';
      state.topics.forEach((t) => {
        const btn = el('button', { class: 'topic-card', dataset: { topic: t.id } }, [
          el('span', { class: 'topic-card__icon', text: t.icon || '🎬' }),
          el('span', { class: 'topic-card__title', text: t.name }),
        ]);
        btn.addEventListener('click', () => {
          document.querySelectorAll('.topic-card').forEach((b) => b.classList.remove('is-active'));
          btn.classList.add('is-active');
          state.topic = t.id;
          loadVideosByTopic(t);
        });
        grid.appendChild(btn);
      });
    } catch (e) { console.error(e); }
  }

  async function loadVideosByTopic(topic) {
    try {
      const data = await API.get(`/api/videos?topic=${encodeURIComponent(topic.id)}`);
      state.videos = data.videos || [];

      document.getElementById('video-topics').hidden = true;
      document.getElementById('video-player').hidden = true;
      document.getElementById('video-list').hidden = false;
      document.getElementById('video-list-title').textContent = `Видео: ${topic.name}`;

      const grid = document.getElementById('video-list-grid');
      grid.innerHTML = '';
      state.videos.forEach((v) => {
        const card = el('article', { class: 'video-card', dataset: { videoId: v.id } }, [
          el('div', { class: 'video-card__thumb' }, [
            el('span', { class: 'video-card__level', text: v.level || '' }),
            document.createTextNode('▶'),
          ]),
          el('div', { class: 'video-card__body' }, [
            el('h3', { class: 'video-card__title', text: v.title }),
            el('p', { class: 'video-card__meta', text: `${v.duration || ''} · ${v.description || ''}` }),
          ]),
        ]);
        card.addEventListener('click', () => openVideo(v.id));
        grid.appendChild(card);
      });
    } catch (e) { console.error(e); }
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
      document.getElementById('video-player-description').textContent = video.description || '';

      const videoEl = document.getElementById('video-element');
      videoEl.innerHTML = '';
      const source = document.createElement('source');
      source.src = video.src;
      source.type = 'video/mp4';
      videoEl.appendChild(source);
      videoEl.load();

      const transcriptEl = document.getElementById('video-transcript');
      transcriptEl.innerHTML = (video.transcript || [])
        .map((line) => `<p>${line}</p>`)
        .join('');
      transcriptEl.hidden = true;
      document.getElementById('btn-video-transcript').textContent = 'Показать транскрипцию';
    } catch (e) { console.error(e); }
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
      el_.hidden = !el_.hidden;
      e.target.textContent = el_.hidden ? 'Показать транскрипцию' : 'Скрыть транскрипцию';
    });
    loadTopics();
  });
})();