(function () {
  'use strict';

  const MAP = {
    tests: '/tests.html',
    quizzes: '/quizzes.html',
    games: '/games.html',
    hangman: '/games.html',
    wordle: '/games.html',
    crossword: '/games.html',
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
  };

  function highlightActive() {
    const page = document.body.dataset.page;
    const target = MAP[page];
    if (!target) return;
    document.querySelectorAll('.nav__list a').forEach((a) => {
      if (a.getAttribute('href') === target) a.classList.add('is-active');
    });
  }

  async function renderAuthBlock() {
    const nav = document.querySelector('.nav');
    if (!nav) return;

    const block = document.createElement('div');
    block.className = 'auth-block';
    nav.appendChild(block);

    try {
      const me = await API.get('/api/auth/me');
      if (me.authenticated) {
        const nameLink = document.createElement('a');
        nameLink.href = '/profile.html';
        nameLink.className = 'auth-link auth-link--name';
        nameLink.textContent = me.name;

        const logout = document.createElement('button');
        logout.className = 'auth-link auth-link--logout';
        logout.textContent = 'Выйти';
        logout.addEventListener('click', async () => {
          try {
            await API.post('/api/auth/logout', {});
          } catch (e) {}
          location.href = '/';
        });

        block.appendChild(nameLink);
        block.appendChild(logout);
      } else {
        const login = document.createElement('a');
        login.href = '/login.html';
        login.className = 'auth-link';
        login.textContent = 'Войти';

        const reg = document.createElement('a');
        reg.href = '/register.html';
        reg.className = 'auth-link auth-link--primary';
        reg.textContent = 'Регистрация';

        block.appendChild(login);
        block.appendChild(reg);
      }
    } catch (e) {
      console.error('auth block:', e);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    highlightActive();
    renderAuthBlock();
  });
})();