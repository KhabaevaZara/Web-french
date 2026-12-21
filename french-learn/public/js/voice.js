(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  const state = {
    phrase: '',
    translation: '',
    audioSrc: '',
    mediaRecorder: null,
    stream: null,
    chunks: [],
    recordingBlob: null,
    recordingUrl: '',
    timerId: null,
    startedAt: 0,
    recordingDuration: 0,

    recognition: null,
    recognizing: false,
    stopRequested: false,
    finalTranscript: '',
    interimTranscript: '',
    sttError: '',
  };

  function setTimer(sec) {
    const s = Math.max(0, Math.floor(sec));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    const el = $('voice-timer');
    if (el) el.textContent = `${mm}:${ss}`;
  }

  function elapsedSeconds() {
    return (Date.now() - state.startedAt) / 1000;
  }

  function stopTracks() {
    if (state.stream) {
      state.stream.getTracks().forEach((t) => t.stop());
      state.stream = null;
    }
  }

  function stopRecognition() {
    state.stopRequested = true;
    if (state.recognition && state.recognizing) {
      try {
        state.recognition.stop();
      } catch (e) {}
    }
    state.recognizing = false;
  }

  function resetRecording() {
    stopRecognition();

    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
    stopTracks();

    if (state.mediaRecorder && state.mediaRecorder.state !== 'inactive') {
      try {
        state.mediaRecorder.onstop = null;
        state.mediaRecorder.stop();
      } catch (e) {}
    }
    state.mediaRecorder = null;
    state.chunks = [];
    state.recordingBlob = null;
    state.recordingDuration = 0;
    state.finalTranscript = '';
    state.interimTranscript = '';
    state.sttError = '';
    state.stopRequested = false;

    if (state.recordingUrl) {
      URL.revokeObjectURL(state.recordingUrl);
      state.recordingUrl = '';
    }

    setTimer(0);

    const playback = $('voice-playback');
    if (playback) {
      playback.hidden = true;
      playback.pause();
      playback.removeAttribute('src');
      playback.load();
    }

    const rec = $('btn-voice-record');
    const stop = $('btn-voice-stop');
    const check = $('btn-voice-check');
    if (rec) {
      rec.disabled = false;
      rec.classList.remove('is-recording');
      rec.textContent = '🎤 Записать';
    }
    if (stop) stop.disabled = true;
    if (check) check.disabled = true;
  }

  async function loadPhrase() {
    try {
      const data = await API.get('/api/voice/phrase');
      state.phrase = data.phrase || '';
      state.translation = data.translation || '';
      state.audioSrc = data.audio_src || '';

      $('voice-phrase').textContent = state.phrase || '—';
      $('voice-translation').textContent = state.translation || '';

      const fb = $('voice-feedback');
      if (fb) fb.hidden = true;

      resetRecording();
    } catch (e) {
      console.error('load phrase:', e);
      $('voice-phrase').textContent = 'Не удалось загрузить фразу';
    }
  }

  function speakFallback(text) {
    if (!('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'fr-FR';
    u.rate = 0.85;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }

  function playReference() {
    if (!state.phrase) return;
    if (state.audioSrc) {
      const audio = new Audio(state.audioSrc);
      audio.onerror = () => speakFallback(state.phrase);
      audio.play().catch(() => speakFallback(state.phrase));
    } else {
      speakFallback(state.phrase);
    }
  }

  function pickMimeType() {
    if (typeof MediaRecorder === 'undefined') return '';
    const candidates = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/ogg;codecs=opus',
      'audio/mp4',
    ];
    for (const t of candidates) {
      if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) return t;
    }
    return '';
  }

  function startRecognition() {
    if (!SR) {
      state.sttError = 'unsupported';
      return;
    }
    try {
      const rec = new SR();
      rec.lang = 'fr-FR';
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 3;

      rec.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const txt = (res[0] && res[0].transcript) ? res[0].transcript : '';
          if (res.isFinal) {
            state.finalTranscript = (state.finalTranscript + ' ' + txt).trim();
          } else {
            interim += txt + ' ';
          }
        }
        state.interimTranscript = interim.trim();
      };

      rec.onerror = (e) => {
        state.sttError = (e && e.error) || 'error';
        console.warn('SpeechRecognition error:', state.sttError);
      };

      rec.onend = () => {
        state.recognizing = false;
        if (!state.stopRequested && state.mediaRecorder && state.mediaRecorder.state === 'recording') {
          try {
            rec.start();
            state.recognizing = true;
          } catch (_) {}
        }
      };

      state.recognition = rec;
      state.recognizing = true;
      rec.start();
    } catch (e) {
      state.sttError = 'start_failed';
      console.warn('SpeechRecognition start failed:', e);
    }
  }

  async function startRecording() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      alert('Микрофон недоступен: браузер не поддерживает запись или страница открыта не по HTTPS/localhost.');
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      alert('Ваш браузер не поддерживает MediaRecorder.');
      return;
    }

    resetRecording();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      state.stream = stream;
      state.chunks = [];
      state.recordingBlob = null;
      state.stopRequested = false;

      const mime = pickMimeType();
      let recorder;
      try {
        recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      } catch (err) {
        recorder = new MediaRecorder(stream);
      }
      state.mediaRecorder = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) state.chunks.push(ev.data);
      };

      recorder.onstop = () => {
        if (state.timerId) {
          clearInterval(state.timerId);
          state.timerId = null;
        }
        state.recordingDuration = elapsedSeconds();
        setTimer(Math.round(state.recordingDuration));

        const type = recorder.mimeType || mime || 'audio/webm';
        const blob = new Blob(state.chunks, { type });
        state.recordingBlob = blob;

        if (state.recordingUrl) URL.revokeObjectURL(state.recordingUrl);
        state.recordingUrl = URL.createObjectURL(blob);

        const playback = $('voice-playback');
        if (playback) {
          playback.src = state.recordingUrl;
          playback.hidden = false;
        }

        stopTracks();
        stopRecognition();

        const rec = $('btn-voice-record');
        const stop = $('btn-voice-stop');
        const check = $('btn-voice-check');
        if (rec) {
          rec.disabled = false;
          rec.classList.remove('is-recording');
          rec.textContent = '🎤 Записать';
        }
        if (stop) stop.disabled = true;
        if (check) {
          check.disabled = !(blob && blob.size > 0);
        }

        const fb = $('voice-feedback');
        if (fb) fb.hidden = true;
      };

      recorder.start();
      state.startedAt = Date.now();
      setTimer(0);
      state.timerId = setInterval(() => {
        setTimer(Math.floor(elapsedSeconds()));
      }, 250);

      startRecognition();

      const rec = $('btn-voice-record');
      const stop = $('btn-voice-stop');
      const check = $('btn-voice-check');
      if (rec) {
        rec.disabled = true;
        rec.classList.add('is-recording');
        rec.textContent = '● Идёт запись…';
      }
      if (stop) stop.disabled = false;
      if (check) check.disabled = true;

      const fb = $('voice-feedback');
      if (fb) fb.hidden = true;
    } catch (e) {
      console.error('mic error:', e);
      alert('Не удалось получить доступ к микрофону. Разрешите доступ в настройках браузера.');
      stopTracks();
      resetRecording();
    }
  }

  function stopRecording() {
    state.stopRequested = true;
    if (state.mediaRecorder && state.mediaRecorder.state !== 'inactive') {
      try {
        state.mediaRecorder.stop();
      } catch (e) {
        console.error(e);
        stopTracks();
      }
    } else {
      stopTracks();
      stopRecognition();
    }
  }

  function getRecognizedText() {
    return (state.finalTranscript + ' ' + state.interimTranscript)
      .replace(/\s+/g, ' ')
      .trim();
  }

  async function checkRecording() {
    if (!state.recordingBlob) return;

    const recognized = getRecognizedText();
    const duration = state.recordingDuration || (state.startedAt ? (Date.now() - state.startedAt) / 1000 : 0);

    const fd = new FormData();
    fd.append('phrase', state.phrase);
    fd.append('recognized', recognized);
    fd.append('duration', duration.toFixed(2));

    const ext = state.recordingBlob.type.includes('mp4') ? 'mp4' : 'webm';
    fd.append('audio', state.recordingBlob, 'recording.' + ext);

    const btn = $('btn-voice-check');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Проверяем…';
    }

    try {
      const res = await API.postForm('/api/voice/compare', fd);
      renderFeedback(res || {});
    } catch (e) {
      console.error('compare:', e);
      alert('Не удалось проверить запись: ' + (e && e.message ? e.message : e));
    } finally {
      if (btn) {
        btn.disabled = !state.recordingBlob;
        btn.textContent = 'Проверить';
      }
    }
  }

  function renderFeedback(res) {
    const fb = $('voice-feedback');
    if (fb) fb.hidden = false;

    const scoreEl = $('voice-score-value');
    if (scoreEl) scoreEl.textContent = res.score != null ? res.score : 0;

    const list = $('voice-breakdown');
    if (list) {
      list.innerHTML = '';
      (res.breakdown || []).forEach((item) => {
        const li = document.createElement('li');
        li.className = item.ok ? 'ok' : 'bad';
        li.textContent = item.word || '';
        list.appendChild(li);
      });
    }

    // Показываем, что именно распознал браузер
    let recognizedEl = $('voice-recognized');
    if (!recognizedEl && fb) {
      recognizedEl = document.createElement('p');
      recognizedEl.id = 'voice-recognized';
      recognizedEl.className = 'voice__advice';
      const advEl = $('voice-advice');
      if (advEl && advEl.parentNode === fb) {
        fb.insertBefore(recognizedEl, advEl);
      } else {
        fb.appendChild(recognizedEl);
      }
    }
    if (recognizedEl) {
      if (res.recognized) {
        recognizedEl.textContent = 'Распознано: «' + res.recognized + '»';
        recognizedEl.hidden = false;
      } else {
        recognizedEl.textContent = '';
        recognizedEl.hidden = true;
      }
    }

    const adv = $('voice-advice');
    if (adv) adv.textContent = res.advice || '';
  }

  function bind() {
    const rec = $('btn-voice-record');
    const stop = $('btn-voice-stop');
    const check = $('btn-voice-check');
    const play = $('btn-voice-play');
    const fresh = $('btn-voice-new');

    if (rec) rec.addEventListener('click', startRecording);
    if (stop) stop.addEventListener('click', stopRecording);
    if (check) check.addEventListener('click', checkRecording);
    if (play) play.addEventListener('click', playReference);
    if (fresh) fresh.addEventListener('click', loadPhrase);
  }

  document.addEventListener('DOMContentLoaded', () => {
    bind();
    resetRecording();
    loadPhrase();
  });
})();