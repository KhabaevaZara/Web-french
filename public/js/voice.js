(function () {
  'use strict';

  let mediaRecorder = null;
  let chunks = [];
  let stream = null;
  let timer = null;
  let startTime = 0;
  let audioBlob = null;
  let currentPhrase = null;

  async function loadPhrase() {
    try {
      const data = await API.get('/api/voice/phrase');
      currentPhrase = data;
      document.getElementById('voice-phrase').textContent = data.phrase;
      document.getElementById('voice-translation').textContent = data.translation || '';
      document.getElementById('voice-feedback').hidden = true;
      document.getElementById('voice-playback').hidden = true;
      document.getElementById('btn-voice-submit').disabled = true;
      document.getElementById('btn-voice-record').textContent = '🎤 Записать';
      document.getElementById('voice-timer').textContent = '00:00';
      audioBlob = null;
    } catch (e) { console.error(e); }
  }

  function playReference() {
    if (!currentPhrase || !currentPhrase.audio_src) return;
    new Audio(currentPhrase.audio_src).play().catch(() => {});
  }

  async function startRecording() {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunks = [];
      mediaRecorder = new MediaRecorder(stream);
      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      mediaRecorder.onstop = onStop;
      mediaRecorder.start();
      startTime = Date.now();

      document.getElementById('btn-voice-record').classList.add('is-recording');
      document.getElementById('btn-voice-record').disabled = true;
      document.getElementById('btn-voice-stop').disabled = false;
      document.getElementById('btn-voice-submit').disabled = true;

      timer = setInterval(updateTimer, 100);
    } catch (err) {
      alert('Не удалось получить доступ к микрофону: ' + err.message);
    }
  }

  function updateTimer() {
    const sec = Math.floor((Date.now() - startTime) / 1000);
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    document.getElementById('voice-timer').textContent = `${mm}:${ss}`;
  }

  function stopRecording() {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop();
    clearInterval(timer);
    document.getElementById('btn-voice-stop').disabled = true;
    document.getElementById('btn-voice-record').classList.remove('is-recording');
    if (stream) stream.getTracks().forEach((t) => t.stop());
  }

  function onStop() {
    audioBlob = new Blob(chunks, { type: 'audio/webm' });
    const url = URL.createObjectURL(audioBlob);
    const playback = document.getElementById('voice-playback');
    playback.src = url;
    playback.hidden = false;

    document.getElementById('btn-voice-record').disabled = false;
    document.getElementById('btn-voice-record').textContent = '🎤 Записать заново';
    document.getElementById('btn-voice-submit').disabled = false;
  }

  async function submit() {
    if (!currentPhrase || !audioBlob) return;
    const btn = document.getElementById('btn-voice-submit');
    btn.disabled = true;
    btn.textContent = 'Проверяем...';

    try {
      const form = new FormData();
      form.append('phrase', currentPhrase.phrase);
      form.append('audio', audioBlob, 'recording.webm');
      const result = await API.postForm('/api/voice/compare', form);
      showFeedback(result);
    } catch (e) {
      console.error(e);
      alert('Ошибка при проверке');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Проверить';
    }
  }

  function showFeedback(result) {
    document.getElementById('voice-feedback').hidden = false;
    document.getElementById('voice-score-value').textContent =
      `${Math.round(result.score || 0)}%`;

    const breakdown = document.getElementById('voice-breakdown');
    breakdown.innerHTML = '';
    (result.breakdown || []).forEach((item) => {
      const li = document.createElement('li');
      li.textContent = item.word;
      li.className = item.ok ? 'ok' : 'bad';
      breakdown.appendChild(li);
    });

    document.getElementById('voice-advice').textContent = result.advice || '';
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('btn-voice-record')?.addEventListener('click', startRecording);
    document.getElementById('btn-voice-stop')?.addEventListener('click', stopRecording);
    document.getElementById('btn-voice-submit')?.addEventListener('click', submit);
    document.getElementById('btn-voice-reference-play')?.addEventListener('click', playReference);
    document.getElementById('btn-voice-new-phrase')?.addEventListener('click', loadPhrase);
    loadPhrase();
  });
})();