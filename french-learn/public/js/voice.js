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

    recognition: null,
    recognizing: false,
    stopRequested: false,
    isRecording: false,
    sttError: '',
    sttFatal: false,
    committedTranscript: '',
    currentSessionText: '',
    latestTranscript: '',

    audioCtx: null,
    analyser: null,
    sourceNode: null,
    analysisTimer: null,
    analysis: null,
    speechMetrics: null,

    refCache: {}, // url -> features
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
  }

  function stopRecognition() {
    state.stopRequested = true;
    if (state.recognition && state.recognizing) {
      try { state.recognition.stop(); } catch (e) {}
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

  // ==================== Live Web Audio ====================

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
    };
  }

  function startAnalysis(stream) {
    if (!AudioCtx) return;
    try {
      const ctx = state.audioCtx || new AudioCtx();
      state.audioCtx = ctx;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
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
    let energySum = 0, weightedFreq = 0;
    const maxBin = Math.min(freqData.length, Math.floor(5000 / binHz));
    for (let i = 1; i < maxBin; i++) {
      const mag = freqData[i];
      if (mag > 0) {
        energySum += mag;
        weightedFreq += mag * (i * binHz);
      }
    }
    const centroid = energySum > 0 ? weightedFreq / energySum : 0;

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
      if (!st.wasVoiced) {
        if (now - st.lastPeakTime >= 120) {
          st.peaks++;
          st.lastPeakTime = now;
        }
        st.localMaxRms = rms;
      } else {
        if (rms > st.localMaxRms) st.localMaxRms = rms;
        else if (rms < st.localMaxRms * 0.78 && now - st.lastPeakTime >= 130) {
          if (st.localMaxRms > threshold * 1.15) st.peaks++;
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
  }

  // ==================== PCM decoding + MFCC + DTW ====================

  async function decodeBlobToPcm16k(blob) {
    if (!AudioCtx) return null;
    const ctx = new AudioCtx();
    try {
      const buf = await blob.arrayBuffer();
      const audioBuf = await ctx.decodeAudioData(buf);
      const chCount = audioBuf.numberOfChannels;
      const len = audioBuf.length;
      const mono = new Float32Array(len);
      for (let c = 0; c < chCount; c++) {
        const data = audioBuf.getChannelData(c);
        for (let i = 0; i < len; i++) mono[i] += data[i] / chCount;
      }
      const srcRate = audioBuf.sampleRate;
      const dstRate = 16000;
      if (srcRate === dstRate) return { pcm: mono, sampleRate: dstRate };
      const ratio = srcRate / dstRate;
      const newLen = Math.max(1, Math.floor(len / ratio));
      const out = new Float32Array(newLen);
      for (let i = 0; i < newLen; i++) {
        const pos = i * ratio;
        const i0 = Math.floor(pos);
        const i1 = Math.min(len - 1, i0 + 1);
        const frac = pos - i0;
        out[i] = mono[i0] * (1 - frac) + mono[i1] * frac;
      }
      return { pcm: out, sampleRate: dstRate };
    } catch (e) {
      console.warn('decode audio failed:', e);
      return null;
    } finally {
      try { ctx.close(); } catch (_) {}
    }
  }

  // Radix-2 FFT
  function fft(re, im) {
    const n = re.length;
    let j = 0;
    for (let i = 1; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        [re[i], re[j]] = [re[j], re[i]];
        [im[i], im[j]] = [im[j], im[i]];
      }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = -2 * Math.PI / len;
      const wlenRe = Math.cos(ang);
      const wlenIm = Math.sin(ang);
      for (let i = 0; i < n; i += len) {
        let wRe = 1, wIm = 0;
        for (let k = 0; k < len / 2; k++) {
          const uRe = re[i + k], uIm = im[i + k];
          const vRe = re[i + k + len / 2] * wRe - im[i + k + len / 2] * wIm;
          const vIm = re[i + k + len / 2] * wIm + im[i + k + len / 2] * wRe;
          re[i + k] = uRe + vRe;
          im[i + k] = uIm + vIm;
          re[i + k + len / 2] = uRe - vRe;
          im[i + k + len / 2] = uIm - vIm;
          const nextWRe = wRe * wlenRe - wIm * wlenIm;
          wIm = wRe * wlenIm + wIm * wlenRe;
          wRe = nextWRe;
        }
      }
    }
  }

  function buildMelFilters(sampleRate, fftSize, numFilters) {
    const lowMel = 2595 * Math.log10(1 + 80 / 700);
    const highMel = 2595 * Math.log10(1 + Math.min(5000, sampleRate / 2 - 100) / 700);
    const melPoints = [];
    for (let i = 0; i <= numFilters + 1; i++) {
      melPoints.push(lowMel + (highMel - lowMel) * i / (numFilters + 1));
    }
    const hzPoints = melPoints.map((m) => 700 * (Math.pow(10, m / 2595) - 1));
    const binPoints = hzPoints.map((hz) => Math.floor((fftSize + 1) * hz / sampleRate));
    const filters = [];
    for (let m = 1; m <= numFilters; m++) {
      const left = binPoints[m - 1];
      const center = binPoints[m];
      const right = binPoints[m + 1];
      const f = new Float32Array(Math.floor(fftSize / 2) + 1);
      for (let k = left; k < center; k++) {
        if (center > left) f[k] = (k - left) / (center - left);
      }
      for (let k = center; k < right; k++) {
        if (right > center) f[k] = (right - k) / (right - center);
      }
      filters.push(f);
    }
    return filters;
  }

  function extractPcmFeatures(pcm, sampleRate) {
    const frameSize = 400; // 25ms @ 16kHz
    const hop = 160;       // 10ms @ 16kHz
    const fftSize = 512;
    const numFilters = 24;
    const numCoeffs = 13;
    const melFilters = buildMelFilters(sampleRate, fftSize, numFilters);

    // Оценка шумового порога по первым кадрам
    const totalFrames = Math.max(0, Math.floor((pcm.length - frameSize) / hop) + 1);
    let noiseFloor = 0.015;
    let quietCount = 0;
    for (let f = 0; f < Math.min(totalFrames, 20); f++) {
      let sumSq = 0;
      const off = f * hop;
      for (let i = 0; i < frameSize; i++) {
        const v = pcm[off + i] || 0;
        sumSq += v * v;
      }
      const r = Math.sqrt(sumSq / frameSize);
      if (r < 0.04) {
        noiseFloor += r;
        quietCount++;
      }
    }
    noiseFloor = quietCount > 0 ? Math.max(0.012, Math.min(0.05, noiseFloor / (quietCount + 1))) : 0.018;
    const threshold = Math.max(0.02, noiseFloor * 2.2);

    let voicedFrames = 0;
    let rmsSum = 0, rmsPeak = 0;
    let zcrSum = 0;
    let hfEnergy = 0, totalEnergy = 0;
    const peakRmsList = [];
    const mfccFrames = [];
    let wasVoiced = false;
    let localMax = 0;
    let lastPeakTime = -1000;
    let peaks = 0;

    for (let f = 0; f < totalFrames; f++) {
      const off = f * hop;
      let sumSq = 0;
      let zeroCrossings = 0;
      let prev = pcm[off] || 0;

      for (let i = 0; i < frameSize; i++) {
        const v = pcm[off + i] || 0;
        sumSq += v * v;
        if (i > 0 && ((v >= 0 && prev < 0) || (v < 0 && prev >= 0))) zeroCrossings++;
        prev = v;
      }
      const rms = Math.sqrt(sumSq / frameSize);
      const zcr = zeroCrossings / frameSize;

      rmsSum += rms;
      if (rms > rmsPeak) rmsPeak = rms;

      if (rms > threshold) {
        voicedFrames++;
        zcrSum += zcr;

        const timeMs = f * 10;
        if (!wasVoiced) {
          if (timeMs - lastPeakTime >= 120) {
            peaks++;
            lastPeakTime = timeMs;
          }
          localMax = rms;
        } else {
          if (rms > localMax) localMax = rms;
          else if (rms < localMax * 0.78 && timeMs - lastPeakTime >= 130) {
            if (localMax > threshold * 1.15) {
              peaks++;
              peakRmsList.push(localMax);
            }
            lastPeakTime = timeMs;
            localMax = rms;
          }
        }

        // MFCC для озвученного кадра
        const re = new Float32Array(fftSize);
        const im = new Float32Array(fftSize);
        for (let i = 0; i < frameSize; i++) {
          const w = 0.54 - 0.46 * Math.cos(2 * Math.PI * i / (frameSize - 1));
          re[i] = (pcm[off + i] || 0) * w;
        }
        fft(re, im);
        const half = fftSize / 2;
        let frameEnergy = 0;
        for (let k = 0; k <= half; k++) {
          const mag2 = re[k] * re[k] + im[k] * im[k];
          frameEnergy += mag2;
          const hz = k * sampleRate / fftSize;
          if (hz >= 2200) hfEnergy += mag2;
        }
        totalEnergy += frameEnergy;

        const melEnergies = new Float32Array(numFilters);
        for (let m = 0; m < numFilters; m++) {
          let e = 0;
          const filt = melFilters[m];
          for (let k = 0; k <= half; k++) {
            const mag2 = re[k] * re[k] + im[k] * im[k];
            e += mag2 * filt[k];
          }
          melEnergies[m] = Math.log(Math.max(e, 1e-10));
        }

        const mfcc = new Float32Array(numCoeffs);
        for (let c = 0; c < numCoeffs; c++) {
          let sum = 0;
          for (let m = 0; m < numFilters; m++) {
            sum += melEnergies[m] * Math.cos(Math.PI * c * (m + 0.5) / numFilters);
          }
          mfcc[c] = sum;
        }
        // Исключаем c0 (общая громкость), оставляем c1..c12
        mfccFrames.push(Array.from(mfcc.slice(1)));
      } else if (wasVoiced) {
        if (localMax > threshold * 1.15) {
          peaks++;
          peakRmsList.push(localMax);
        }
        localMax = 0;
      }
      wasVoiced = rms > threshold;
    }

    const voicedRatio = totalFrames > 0 ? voicedFrames / totalFrames : 0;
    const speechDuration = voicedFrames * 0.01;
    const rmsAvg = totalFrames > 0 ? rmsSum / totalFrames : 0;
    const zcrAvg = voicedFrames > 0 ? zcrSum / voicedFrames : 0;
    const hfRatio = totalEnergy > 0 ? hfEnergy / totalEnergy : 0;

    // Коэффициент вариации громкости слоговых пиков (ударения)
    let stressCV = 0;
    if (peakRmsList.length >= 2) {
      const mean = peakRmsList.reduce((a, b) => a + b, 0) / peakRmsList.length;
      const variance = peakRmsList.reduce((a, b) => a + (b - mean) * (b - mean), 0) / peakRmsList.length;
      stressCV = mean > 0 ? Math.sqrt(variance) / mean : 0;
    }

    const silent = voicedFrames < 3 || rmsPeak < 0.02 || speechDuration < 0.30;

    return {
      voicedRatio,
      speechDuration,
      syllablePeaks: peaks,
      spectralScore: voicedFrames > 0 ? 0.85 : 0,
      rmsAvg,
      rmsPeak,
      voiceDetected: !silent,
      silent,
      stressCV,
      hfRatio,
      zcrAvg,
      mfccFrames,
      duration: pcm.length / sampleRate,
    };
  }

  function dtwDistance(seqA, seqB) {
    const n = seqA.length;
    const m = seqB.length;
    if (!n || !m) return 1e9;
    const INF = 1e9;
    let prev = new Float32Array(m + 1).fill(INF);
    let curr = new Float32Array(m + 1).fill(INF);
    prev[0] = 0;

    const dist = (a, b) => {
      let s = 0;
      for (let k = 0; k < a.length; k++) {
        const d = a[k] - b[k];
        s += d * d;
      }
      return Math.sqrt(s);
    };

    for (let i = 1; i <= n; i++) {
      curr[0] = INF;
      const a = seqA[i - 1];
      for (let j = 1; j <= m; j++) {
        const cost = dist(a, seqB[j - 1]);
        let best = prev[j];
        if (curr[j - 1] < best) best = curr[j - 1];
        if (prev[j - 1] < best) best = prev[j - 1];
        curr[j] = cost + best;
      }
      [prev, curr] = [curr, prev];
    }
    return prev[m];
  }

  async function getReferenceFeatures(url) {
    if (!url) return null;
    if (state.refCache[url]) return state.refCache[url];
    try {
      const resp = await fetch(url);
      if (!resp.ok) return null;
      const blob = await resp.blob();
      const decoded = await decodeBlobToPcm16k(blob);
      if (!decoded) return null;
      const feats = extractPcmFeatures(decoded.pcm, decoded.sampleRate);
      if (!feats.mfccFrames || !feats.mfccFrames.length) return null;
      state.refCache[url] = feats;
      return feats;
    } catch (e) {
      console.warn('ref features error:', e);
      return null;
    }
  }

  async function buildSpeechMetrics(blob, durationSec) {
    const decoded = await decodeBlobToPcm16k(blob);
    if (!decoded) {
      // fallback на live-анализ
      const st = state.analysis;
      if (st && st.totalFrames > 0) {
        finalizeLiveAnalysis();
        return state.speechMetrics;
      }
      return {
        voicedRatio: 0, speechDuration: 0, syllablePeaks: 0,
        spectralScore: 0, rmsAvg: 0, rmsPeak: 0,
        voiceDetected: false, silent: true,
        stressCV: 0, hfRatio: 0, zcrAvg: 0,
        refCompared: false, acousticMatch: 0,
      };
    }

    const feats = extractPcmFeatures(decoded.pcm, decoded.sampleRate);
    feats.duration = durationSec || feats.duration;

    const metrics = {
      voicedRatio: Number(feats.voicedRatio.toFixed(3)),
      speechDuration: Number(feats.speechDuration.toFixed(2)),
      syllablePeaks: feats.syllablePeaks,
      spectralScore: Number(feats.spectralScore.toFixed(3)),
      rmsAvg: Number(feats.rmsAvg.toFixed(4)),
      rmsPeak: Number(feats.rmsPeak.toFixed(4)),
      voiceDetected: feats.voiceDetected,
      silent: feats.silent,
      stressCV: Number(feats.stressCV.toFixed(3)),
      hfRatio: Number(feats.hfRatio.toFixed(3)),
      zcrAvg: Number(feats.zcrAvg.toFixed(3)),
      refCompared: false,
      acousticMatch: 0,
      refDuration: 0,
      durationRatio: 0,
      languageMismatch: false,
      mismatchReason: '',
    };

    // Сравнение с эталоном
    if (!feats.silent && state.audioSrc && feats.mfccFrames.length >= 4) {
      const ref = await getReferenceFeatures(state.audioSrc);
      if (ref && ref.mfccFrames && ref.mfccFrames.length >= 4) {
        const d = dtwDistance(feats.mfccFrames, ref.mfccFrames);
        const avgCost = d / (feats.mfccFrames.length + ref.mfccFrames.length);
        // Для одной и той же фразы avgCost обычно ~3–6; при русской речи ~9–15
        let match = 100 * (1 - (avgCost - 2.0) / 8.0);
        match = Math.max(0, Math.min(100, match));

        const refDur = ref.speechDuration || ref.duration || 1;
        const durRatio = feats.speechDuration / Math.max(0.3, refDur);
        if (durRatio < 0.55 || durRatio > 1.75) {
          match *= Math.max(0.35, 1 - Math.abs(Math.log(durRatio)) * 0.45);
        }

        metrics.refCompared = true;
        metrics.acousticMatch = Number(match.toFixed(1));
        metrics.refDuration = Number(refDur.toFixed(2));
        metrics.durationRatio = Number(durRatio.toFixed(2));

        if (match < 45) {
          metrics.languageMismatch = true;
          metrics.mismatchReason = 'acoustic_reference';
        } else if (feats.stressCV > 0.58 && (durRatio > 1.35 || durRatio < 0.65) && match < 65) {
          metrics.languageMismatch = true;
          metrics.mismatchReason = 'stress_rhythm';
        }
      }
    }

    // Эвристика на случай отсутствия эталонного файла
    if (!metrics.refCompared && !feats.silent) {
      if (feats.stressCV > 0.62 && feats.duration > 1.8) {
        metrics.languageMismatch = true;
        metrics.mismatchReason = 'stress_rhythm';
      }
    }

    state.speechMetrics = metrics;
    return metrics;
  }

  function finalizeLiveAnalysis() {
    const st = state.analysis;
    if (!st) return;
    const total = Math.max(1, st.totalFrames);
    const voicedRatio = st.voicedFrames / total;
    const speechDuration = st.voicedFrames * 0.025;
    let peaks = st.peaks;
    if (peaks < 1 && speechDuration >= 0.35) {
      peaks = Math.max(1, Math.round(speechDuration / 0.32));
    }
    const spectralScore = st.voicedFrames > 0 ? st.spectralGoodFrames / st.voicedFrames : 0;
    const silent = st.voicedFrames < 2 || st.rmsPeak < 0.02;
    state.speechMetrics = {
      voicedRatio: Number(voicedRatio.toFixed(3)),
      speechDuration: Number(speechDuration.toFixed(2)),
      syllablePeaks: peaks,
      spectralScore: Number(spectralScore.toFixed(3)),
      rmsAvg: Number((st.rmsSum / total).toFixed(4)),
      rmsPeak: Number(st.rmsPeak.toFixed(4)),
      voiceDetected: !silent,
      silent,
      stressCV: 0,
      hfRatio: 0,
      zcrAvg: 0,
      refCompared: false,
      acousticMatch: 0,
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

    try {
      if (AudioCtx) {
        state.audioCtx = new AudioCtx();
        if (state.audioCtx.state === 'suspended') state.audioCtx.resume().catch(() => {});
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
        finalizeLiveAnalysis();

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

    const btn = $('btn-voice-check');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Проверяем…';
    }

    try {
      if (state.recognizing) {
        await new Promise((r) => setTimeout(r, 180));
      }
      const recognized = getRecognizedText();
      const duration = state.recordingDuration || 0;

      const metrics = await buildSpeechMetrics(state.recordingBlob, duration);

      const fd = new FormData();
      fd.append('phrase', state.phrase);
      fd.append('recognized', recognized);
      fd.append('duration', duration.toFixed(2));
      fd.append('speech', JSON.stringify(metrics));
      const ext = state.recordingBlob.type.includes('mp4') ? 'mp4' : 'webm';
      fd.append('audio', state.recordingBlob, 'recording.' + ext);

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
      if (advEl && advEl.parentNode === fb) fb.insertBefore(infoEl, advEl);
      else fb.appendChild(infoEl);
    }

    if (infoEl) {
      if (res.mode === 'silence') {
        infoEl.textContent = 'Тишина / речь не обнаружена';
        infoEl.hidden = false;
      } else if (res.mode === 'wrong_language') {
        infoEl.textContent = 'Речь не на французском / не совпадает с фразой';
        infoEl.hidden = false;
      } else if (res.recognized) {
        infoEl.textContent = 'Распознано: «' + res.recognized + '»';
        infoEl.hidden = false;
      } else if (res.mode === 'acoustic') {
        const why = sttErrorLabel();
        infoEl.textContent = 'Акустическая проверка (сравнение с эталоном)' +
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