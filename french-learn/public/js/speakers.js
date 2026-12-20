(function () {
  'use strict';

  const state = { region: 'all' };

  async function loadRegions() {
    try {
      const data = await API.get('/api/speakers/regions');
      const box = document.getElementById('speakers-filter');
      box.innerHTML = '';
      const allBtn = document.createElement('button');
      allBtn.className = 'tab-btn is-active';
      allBtn.dataset.region = 'all';
      allBtn.textContent = 'Все';
      allBtn.addEventListener('click', () => switchRegion('all', allBtn));
      box.appendChild(allBtn);

      (data.regions || []).forEach((r) => {
        const btn = document.createElement('button');
        btn.className = 'tab-btn';
        btn.dataset.region = r.id;
        btn.textContent = r.name;
        btn.addEventListener('click', () => switchRegion(r.id, btn));
        box.appendChild(btn);
      });
    } catch (e) { console.error(e); }
  }

  function switchRegion(id, btn) {
    document.querySelectorAll('#speakers-filter .tab-btn').forEach((b) =>
      b.classList.remove('is-active')
    );
    btn.classList.add('is-active');
    state.region = id;
    loadSpeakers();
  }

  async function loadSpeakers() {
    try {
      const data = await API.get(`/api/speakers?region=${encodeURIComponent(state.region)}`);
      const list = document.getElementById('speakers-list');
      list.innerHTML = '';
      (data.speakers || []).forEach((s) => {
        const card = document.createElement('article');
        card.className = 'speaker-card';
        card.innerHTML = `
          <div class="speaker-card__photo">
            <img src="${s.photo || '/media/avatar-default.png'}" alt="${s.name}">
          </div>
          <div class="speaker-card__info">
            <h3>${s.name}</h3>
            <p>${s.city}, ${s.country} · ${s.age} лет</p>
            <p class="speaker-card__samples">Фразы: ${s.samples_count}</p>
          </div>
        `;
        const audio = document.createElement('audio');
        audio.controls = true;
        audio.preload = 'none';
        audio.src = s.audio_src;
        audio.style.gridColumn = '1 / -1';
        card.appendChild(audio);

        const btn = document.createElement('button');
        btn.className = 'btn btn--ghost';
        btn.textContent = 'Транскрипция';
        btn.style.gridColumn = '1 / -1';
        const transcript = document.createElement('p');
        transcript.className = 'speaker-card__transcript';
        transcript.textContent = s.transcript || '';
        transcript.hidden = true;
        transcript.style.gridColumn = '1 / -1';
        btn.addEventListener('click', () => {
          transcript.hidden = !transcript.hidden;
          btn.textContent = transcript.hidden ? 'Транскрипция' : 'Скрыть';
        });
        card.appendChild(btn);
        card.appendChild(transcript);
        list.appendChild(card);
      });
    } catch (e) { console.error(e); }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    await loadRegions();
    await loadSpeakers();
  });
})();