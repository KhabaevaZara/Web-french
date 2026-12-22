(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;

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

    // SpeechRecognition
    recognition: null,
    recognizing: false,
    stopRequested: false,
    isRecording: false,
    sttError: '',
    sttFatal: false,
    committedTranscript: '',
    currentSessionText: '',
    latestTranscript: '',

    // Web Audio акустика
    audioCtx: null,
    analyser: null,
    sourceNode: null,
    analysisTimer: null,
    analysis: null,
    speechMetrics: null,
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

  function stopAudioAnalysis() {
    if (state.analysisTimer) {
      clearInterval(state.analysisTimer);
      state.analysisTimer = null;
    }
    if (state.sourceNode) {
      try { state.sourceNode.disconnect(); } catch (e) {}
      state.sourceNode = null;
    }
    state.analyser = null;
    if (state.audioCtx) {
      try { state.audioCtx.close(); } catch (e) {}
      state.audioCtx = null;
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
    state.isRecording = false;
    stopRecognition();
    stopAudioAnalysis();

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

    state.sttError = '';
    state.sttFatal = false;
    state.committedTranscript = '';
    state.currentSessionText = '';
    state.latestTranscript = '';
    state.speechMetrics = null;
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

  // ==================== SpeechRecognition ====================

  function isFatalSttError(err) {
    return [
      'not-allowed',
      'service-not-allowed',
      'audio-capture',
      'network',
      'language-not-supported',
      'bad-grammar',
    ].includes(err);
  }

  function startRecognition() {
    if (!SR) {
      state.sttError = 'unsupported';
      state.sttFatal = true;
      return;
    }
    try {
      const rec = new SR();
      const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent || '');
      rec.lang = 'fr-FR';
      rec.continuous = !isSafari;
      rec.interimResults = true;
      rec.maxAlternatives = 3;

      rec.onresult = (event) => {
        let sessionText = '';
        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i];
          const txt = (res[0] && res[0].transcript) ? res[0].transcript : '';
          if (txt) sessionText += txt + ' ';
        }
        state.currentSessionText = sessionText.replace(/\s+/g, ' ').trim();
        state.latestTranscript = (state.committedTranscript + ' ' + state.currentSessionText)
          .replace(/\s+/g, ' ')
          .trim();
      };

      rec.onerror = (e) => {
        const err = (e && e.error) || 'error';
        state.sttError = err;
        console.warn('SpeechRecognition error:', err);
        if (isFatalSttError(err)) {
          state.sttFatal = true;
          state.recognizing = false;
        }
      };

      rec.onend = () => {
        state.recognizing = false;

        if (state.currentSessionText) {
          state.committedTranscript = (state.committedTranscript + ' ' + state.currentSessionText)
            .replace(/\s+/g, ' ')
            .trim();
          state.currentSessionText = '';
        }
        state.latestTranscript = state.committedTranscript;

        if (!state.stopRequested && state.isRecording && !state.sttFatal) {
          setTimeout(() => {
            if (state.isRecording && !state.stopRequested && !state.sttFatal && state.recognition) {
              try {
                state.recognition.start();
                state.recognizing = true;
              } catch (_) {}
            }
          }, 120);
        }
      };

      state.recognition = rec;
      state.recognizing = true;
      rec.start();
    } catch (e) {
      state.sttError = 'start_failed';
      state.sttFatal = true;
      console.warn('SpeechRecognition start failed:', e);
    }
  }

  // ==================== Web Audio акустика ====================

  function initAnalysis() {
    state.analysis = {
      totalFrames: 0,
      voicedFrames: 0,
      rmsSum: 0,
      rmsPeak: 0,
      centroidSum: 0,
      spectralGoodFrames: 0,
      noiseFloor: 0.018,
      peaks: 0,
      lastPeakTime: 0,
      wasVoiced: false,
      localMaxRms: 0,
      prevRms: 0,
      speechStart: 0,
      speechEnd: 0,
    };
    state.speechMetrics = null;
  }

  function startAnalysis(stream) {
    if (!AudioCtx) return;
    try {
      const ctx = state.audioCtx || new AudioCtx();
      state.audioCtx = ctx;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.25;

      source.connect(analyser);
      state.sourceNode = source;
      state.analyser = analyser;

      initAnalysis();
      state.analysisTimer = setInterval(analyzeFrame, 25);
    } catch (e) {
      console.warn('audio analysis init failed:', e);
    }
  }

  function analyzeFrame() {
    const analyser = state.analyser;
    const ctx = state.audioCtx;
    const st = state.analysis;
    if (!analyser || !ctx || !st) return;

    const timeData = new Uint8Array(analyser.fftSize);
    analyser.getByteTimeDomainData(timeData);

    let sumSq = 0;
    for (let i = 0; i < timeData.length; i++) {
      const v = (timeData[i] - 128) / 128;
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / timeData.length);

    const freqData = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(freqData);

    const sampleRate = ctx.sampleRate || 44100;
    const binHz = sampleRate / analyser.fftSize;
    let energySum = 0;
    let weightedFreq = 0;
    const maxBin = Math.min(freqData.length, Math.floor(5000 / binHz));

    for (let i = 1; i < maxBin; i++) {
      const mag = freqData[i];
      if (mag > 0) {
        energySum += mag;
        weightedFreq += mag * (i * binHz);
      }
    }
    const centroid = energySum > 0 ? weightedFreq / energySum : 0;

    // Адаптивный шумовой порог в паузах
    if (rms < 0.025 && !st.wasVoiced) {
      st.noiseFloor = Math.max(0.012, Math.min(0.045, st.noiseFloor * 0.92 + rms * 0.08));
    }
    const threshold = Math.max(0.02, st.noiseFloor * 2.2);
    const voiced = rms > threshold;
    const now = performance.now();

    st.totalFrames++;
    st.rmsSum += rms;
    if (rms > st.rmsPeak) st.rmsPeak = rms;

    if (voiced) {
      st.voicedFrames++;
      if (centroid > 120 && centroid < 3800) {
        st.spectralGoodFrames++;
        st.centroidSum += centroid;
      }
      if (!st.speechStart) st.speechStart = now;
      st.speechEnd = now;

      if (!st.wasVoiced) {
        // Начало нового слогового/речевого всплеска
        if (now - st.lastPeakTime >= 120) {
          st.peaks++;
          st.lastPeakTime = now;
        }
        st.localMaxRms = rms;
      } else {
        if (rms > st.localMaxRms) {
          st.localMaxRms = rms;
        } else if (rms < st.localMaxRms * 0.78 && now - st.lastPeakTime >= 130) {
          if (st.localMaxRms > threshold * 1.15) {
            st.peaks++;
          }
          st.lastPeakTime = now;
          st.localMaxRms = rms;
        }
      }
    } else if (st.wasVoiced) {
      if (st.localMaxRms > threshold * 1.15 && now - st.lastPeakTime >= 130) {
        st.peaks++;
        st.lastPeakTime = now;
      }
      st.localMaxRms = 0;
    }

    st.wasVoiced = voiced;
    st.prevRms = rms;
  }

  function finalizeAnalysis() {
    const st = state.analysis;
    if (!st) return;

    const total = Math.max(1, st.totalFrames);
    const voicedRatio = st.voicedFrames / total;
    const speechDuration = st.voicedFrames * 0.025;
    let peaks = st.peaks;
    if (peaks < 1 && speechDuration >= 0.35) {
      peaks = Math.max(1, Math.round(speechDuration / 0.32));
    }

    const spectralScore = st.voicedFrames > 0
      ? st.spectralGoodFrames / st.voicedFrames
      : 0;

    state.speechMetrics = {
      voicedRatio: Number(voicedRatio.toFixed(3)),
      speechDuration: Number(speechDuration.toFixed(2)),
      syllablePeaks: peaks,
      spectralScore: Number(spectralScore.toFixed(3)),
      rmsAvg: Number((st.rmsSum / total).toFixed(4)),
      rmsPeak: Number(st.rmsPeak.toFixed(4)),
      voiceDetected: st.voicedFrames >= 2 && st.rmsPeak >= 0.018,
    };
  }

  // ==================== Запись ====================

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
    state.isRecording = true;
    state.stopRequested = false;

    // Создаём AudioContext и запускаем STT синхронно в жесте пользователя
    try {
      if (AudioCtx) {
        state.audioCtx = new AudioCtx();
        if (state.audioCtx.state === 'suspended') {
          state.audioCtx.resume().catch(() => {});
        }
      }
    } catch (e) {}
    startRecognition();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      state.stream = stream;
      state.chunks = [];
      state.recordingBlob = null;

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
        state.isRecording = false;

        if (state.timerId) {
          clearInterval(state.timerId);
          state.timerId = null;
        }
        state.recordingDuration = elapsedSeconds();
        setTimer(Math.round(state.recordingDuration));

        stopAudioAnalysis();
        finalizeAnalysis();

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
        if (check) check.disabled = !(blob && blob.size > 0);

        const fb = $('voice-feedback');
        if (fb) fb.hidden = true;
      };

      recorder.start();
      startAnalysis(stream);
      state.startedAt = Date.now();
      setTimer(0);
      state.timerId = setInterval(() => {
        setTimer(Math.floor(elapsedSeconds()));
      }, 250);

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
      state.isRecording = false;
      stopRecognition();
      stopAudioAnalysis();
      alert('Не удалось получить доступ к микрофону. Разрешите доступ в настройках браузера.');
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
        stopAudioAnalysis();
        stopRecognition();
      }
    } else {
      stopTracks();
      stopAudioAnalysis();
      stopRecognition();
    }
  }

  function getRecognizedText() {
    const text = state.latestTranscript ||
      (state.committedTranscript + ' ' + state.currentSessionText);
    return (text || '').replace(/\s+/g, ' ').trim();
  }

  async function checkRecording() {
    if (!state.recordingBlob) return;

    const recognized = getRecognizedText();
    const duration = state.recordingDuration || 0;

    // Даём SpeechRecognition микро-паузу завершить финальный результат
    if (state.recognizing) {
      await new Promise((r) => setTimeout(r, 180));
    }
    const finalRecognized = getRecognizedText() || recognized;

    const fd = new FormData();
    fd.append('phrase', state.phrase);
    fd.append('recognized', finalRecognized);
    fd.append('duration', duration.toFixed(2));
    if (state.speechMetrics) {
      fd.append('speech', JSON.stringify(state.speechMetrics));
    }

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

  function sttErrorLabel() {
    switch (state.sttError) {
      case 'unsupported': return 'браузер не поддерживает Web Speech API';
      case 'network': return 'сервис распознавания недоступен по сети';
      case 'not-allowed':
      case 'service-not-allowed': return 'доступ к распознаванию запрещён в браузере';
      case 'no-speech': return 'речь не распознана';
      case 'start_failed': return 'не удалось запустить распознавание';
      default: return state.sttError || '';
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

    let infoEl = $('voice-recognized');
    if (!infoEl && fb) {
      infoEl = document.createElement('p');
      infoEl.id = 'voice-recognized';
      infoEl.className = 'voice__advice';
      const advEl = $('voice-advice');
      if (advEl && advEl.parentNode === fb) {
        fb.insertBefore(infoEl, advEl);
      } else {
        fb.appendChild(infoEl);
      }
    }

    if (infoEl) {
      if (res.recognized) {
        infoEl.textContent = 'Распознано: «' + res.recognized + '»';
        infoEl.hidden = false;
      } else if (res.mode === 'acoustic') {
        const why = sttErrorLabel();
        infoEl.textContent = 'Акустическая проверка (ритм, слоги, длительность)' +
          (why ? ' — распознавание речи: ' + why : '');
        infoEl.hidden = false;
      } else {
        infoEl.hidden = true;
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