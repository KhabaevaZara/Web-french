/* Подсветка активного пункта меню + мелкие общие вещи */
(function () {
  'use strict';

  const MAP = {
    tests: '/tests.html',
    quizzes: '/quizzes.html',
    hangman: '/games/hangman.html',
    wordle: '/games/wordle.html',
    crossword: '/games/crossword.html',
    flashcards: '/flashcards.html',
    'phrase-games': '/phrase-games.html',
    'phrase-matching': '/phrase-games.html',
    'phrase-puzzle': '/phrase-games.html',
    'phrase-dragdrop': '/phrase-games.html',
    audio: '/audio.html',
    voice: '/voice-recording.html',
    speakers: '/native-speakers.html',
    videos: '/video-lessons.html',
    profile: '/profile.html',
    games: '/games.html',
  };

  document.addEventListener('DOMContentLoaded', () => {
    const page = document.body.dataset.page;
    const target = MAP[page];
    if (!target) return;
    document.querySelectorAll('.nav__list a').forEach((a) => {
      if (a.getAttribute('href') === target) a.classList.add('is-active');
    });
  });
})();