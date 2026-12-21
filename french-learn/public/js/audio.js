(function () {
  'use strict';

  // Озвучка текста (fr-FR)
  function speakFrench(text, rate = 0.85) {
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'fr-FR';
    u.rate = rate;
    speechSynthesis.speak(u);
  }

  // Убрать начальные тире/маркеры для чистого чтения
  function cleanLine(line) {
    return line.replace(/^[—\-–]\s*/, '').trim();
  }

  // Проигрывание всех реплик диалога через синтез речи
  let ttsPlaying = false;
  function playTranscriptTTS(lines, rate = 0.85) {
    if (!('speechSynthesis' in window)) {
      alert('Ваш браузер не поддерживает синтез речи');
      return;
    }
    if (ttsPlaying) {
      speechSynthesis.cancel();
      ttsPlaying = false;
      return false;
    }
    speechSynthesis.cancel();
    ttsPlaying = true;

    const queue = lines.map(cleanLine).filter(Boolean);
    let i = 0;

    function next() {
      if (i >= queue.length) {
        ttsPlaying = false;
        document.querySelectorAll('.audio-tts-btn').forEach(b => {
          b.textContent = '▶ Прослушать (синтез речи)';
        });
        return;
      }
      const u = new SpeechSynthesisUtterance(queue[i]);
      u.lang = 'fr-FR';
      u.rate = rate;
      u.onend = () => {
        i++;
        setTimeout(next, 400); // пауза между репликами
      };
      u.onerror = () => {
        ttsPlaying = false;
        i = queue.length;
      };
      speechSynthesis.speak(u);
    }
    next();
    return true;
  }

  async function load() {
    const list = document.getElementById('audio-list');
    if (!list) return;

    try {
      const data = await API.get('/api/audio/tracks');
      list.innerHTML = '';

      const tracks = data.tracks || [];
      if (!tracks.length) {
        list.innerHTML = '<p class="empty">Аудиодорожек пока нет.</p>';
        return;
      }

      tracks.forEach((t) => list.appendChild(renderTrack(t)));
    } catch (e) {
      console.error('audio load:', e);
      list.innerHTML = '<p class="empty">Не удалось загрузить аудиодорожки.</p>';
    }
  }

  function renderTrack(t) {
    const listenedKey = 'audio_listened_' + t.id;
    const isListened = localStorage.getItem(listenedKey) === '1';

    const item = document.createElement('article');
    item.className = 'audio-item';

    // --- Шапка ---
    const head = document.createElement('div');
    head.className = 'audio-item__head';
    head.innerHTML = `
      <div>
        <h3 class="audio-item__title">${t.title}</h3>
        <p class="audio-item__meta">Уровень ${t.level} · ${t.duration}</p>
      </div>
    `;
    item.appendChild(head);

    // --- Описание ---
    if (t.description) {
      const desc = document.createElement('p');
      desc.className = 'audio-item__desc';
      desc.textContent = t.description;
      item.appendChild(desc);
    }

    // --- Нативный плеер (если src) ---
    if (t.src) {
      const audio = document.createElement('audio');
      audio.controls = true;
      audio.preload = 'none';
      audio.src = t.src;
      audio.className = 'audio-native';

      // Если файла нет — скрываем плеер и показываем подсказку
      audio.addEventListener('error', () => {
        audio.style.display = 'none';
        const note = item.querySelector('.audio-no-file');
        if (note) note.hidden = false;
      });

      item.appendChild(audio);

      const noFile = document.createElement('p');
      noFile.className = 'audio-no-file';
      noFile.hidden = true;
      noFile.textContent = 'Аудиофайл не загружен на сервер — используйте синтез речи ниже.';
      item.appendChild(noFile);
    }

    // --- Панель управления синтезом ---
    const controls = document.createElement('div');
    controls.className = 'audio-controls';

    const ttsBtn = document.createElement('button');
    ttsBtn.className = 'btn btn--primary audio-tts-btn';
    ttsBtn.textContent = '▶ Прослушать (синтез речи)';
    ttsBtn.addEventListener('click', () => {
      const started = playTranscriptTTS(t.transcript || [], 0.85);
      if (started) {
        document.querySelectorAll('.audio-tts-btn').forEach(b => {
          b.textContent = '▶ Прослушать (синтез речи)';
        });
        ttsBtn.textContent = '⏹ Остановить';
      } else {
        ttsBtn.textContent = '▶ Прослушать (синтез речи)';
      }
    });

    const speedBtn = document.createElement('button');
    speedBtn.className = 'btn btn--ghost audio-speed-btn';
    let speed = 0.85;
    speedBtn.textContent = 'Скорость: 0.85×';
    speedBtn.addEventListener('click', () => {
      speed = speed === 0.85 ? 1.0 : speed === 1.0 ? 0.65 : 0.85;
      speedBtn.textContent = `Скорость: ${speed.toFixed(2)}×`;
      ttsBtn.dataset.rate = String(speed);
    });

    const listenedBtn = document.createElement('button');
    listenedBtn.className = 'btn btn--ghost audio-listened-btn' + (isListened ? ' is-done' : '');
    listenedBtn.textContent = isListened ? '✓ Прослушано' : 'Отметить как прослушано';
    listenedBtn.addEventListener('click', () => {
      const now = localStorage.getItem(listenedKey) === '1';
      if (now) {
        localStorage.removeItem(listenedKey);
        listenedBtn.textContent = 'Отметить как прослушано';
        listenedBtn.classList.remove('is-done');
      } else {
        localStorage.setItem(listenedKey, '1');
        listenedBtn.textContent = '✓ Прослушано';
        listenedBtn.classList.add('is-done');
      }
    });

    controls.appendChild(ttsBtn);
    controls.appendChild(speedBtn);
    controls.appendChild(listenedBtn);
    item.appendChild(controls);

    // --- Транскрипция + перевод ---
    const trActions = document.createElement('div');
    trActions.className = 'audio-tr-actions';

    const trBtn = document.createElement('button');
    trBtn.className = 'btn btn--ghost';
    trBtn.textContent = 'Показать транскрипцию';

    const translBtn = document.createElement('button');
    translBtn.className = 'btn btn--ghost';
    translBtn.textContent = 'Показать перевод';

    trActions.appendChild(trBtn);
    if (t.translation && t.translation.length) {
      trActions.appendChild(translBtn);
    }
    item.appendChild(trActions);

    const transcript = document.createElement('div');
    transcript.className = 'audio-item__transcript';
    transcript.hidden = true;
    (t.transcript || []).forEach((line) => {
      const p = document.createElement('p');
      p.textContent = line;
      transcript.appendChild(p);
    });
    item.appendChild(transcript);

    trBtn.addEventListener('click', () => {
      transcript.hidden = !transcript.hidden;
      trBtn.textContent = transcript.hidden ? 'Показать транскрипцию' : 'Скрыть транскрипцию';
    });

    const translation = document.createElement('div');
    translation.className = 'audio-item__translation';
    translation.hidden = true;
    (t.translation || []).forEach((line) => {
      const p = document.createElement('p');
      p.textContent = line;
      translation.appendChild(p);
    });
    item.appendChild(translation);

    translBtn.addEventListener('click', () => {
      translation.hidden = !translation.hidden;
      translBtn.textContent = translation.hidden ? 'Показать перевод' : 'Скрыть перевод';
    });

    // --- Ключевые слова ---
    if (t.vocab && t.vocab.length) {
      const vocabWrap = document.createElement('div');
      vocabWrap.className = 'audio-vocab';

      const vTitle = document.createElement('div');
      vTitle.className = 'audio-vocab__title';
      vTitle.textContent = 'Ключевые слова';
      vocabWrap.appendChild(vTitle);

      const vList = document.createElement('div');
      vList.className = 'audio-vocab__list';

      t.vocab.forEach((v) => {
        const chip = document.createElement('button');
        chip.className = 'vocab-chip';
        chip.innerHTML = `
          <span class="vocab-chip__fr">${v.fr}</span>
          <span class="vocab-chip__ipa">${v.ipa || ''}</span>
          <span class="vocab-chip__ru">${v.ru || ''}</span>
        `;
        chip.title = 'Нажмите, чтобы озвучить';
        chip.addEventListener('click', () => speakFrench(v.fr, 0.8));
        vList.appendChild(chip);
      });

      vocabWrap.appendChild(vList);
      item.appendChild(vocabWrap);
    }

    return item;
  }

  document.addEventListener('DOMContentLoaded', load);
})();