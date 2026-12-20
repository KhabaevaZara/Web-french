(function () {
  'use strict';

  async function load() {
    try {
      const data = await API.get('/api/audio/tracks');
      const list = document.getElementById('audio-list');
      list.innerHTML = '';
      (data.tracks || []).forEach((t) => {
        const item = document.createElement('article');
        item.className = 'audio-item';

        const head = document.createElement('div');
        head.className = 'audio-item__head';
        head.innerHTML = `
          <h3 class="audio-item__title">${t.title}</h3>
          <p class="audio-item__meta">Уровень ${t.level} · ${t.duration}</p>
        `;
        item.appendChild(head);

        const audio = document.createElement('audio');
        audio.controls = true;
        audio.preload = 'none';
        audio.src = t.src;
        item.appendChild(audio);

        const btn = document.createElement('button');
        btn.className = 'btn btn--ghost';
        btn.textContent = 'Показать транскрипцию';
        item.appendChild(btn);

        const transcript = document.createElement('div');
        transcript.className = 'audio-item__transcript';
        transcript.hidden = true;
        transcript.innerHTML = (t.transcript || []).map((line) => `<p>${line}</p>`).join('');
        item.appendChild(transcript);

        btn.addEventListener('click', () => {
          transcript.hidden = !transcript.hidden;
          btn.textContent = transcript.hidden ? 'Показать транскрипцию' : 'Скрыть транскрипцию';
        });

        list.appendChild(item);
      });
    } catch (e) { console.error(e); }
  }

  document.addEventListener('DOMContentLoaded', load);
})();