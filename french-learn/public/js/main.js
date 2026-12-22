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
    alphabet: '/alphabet.html',
  };

  function highlightActive() {
    const page = document.body.dataset.page;
    const target = MAP[page];
    if (!target) return;
    document.querySelectorAll('.nav__list a, .main-nav a').forEach((a) => {
      if (a.getAttribute('href') === target) {
        a.classList.add('is-active');
        a.classList.add('active');
      }
    });
  }

  async function fetchMe() {
    try {
      return await API.get('/api/auth/me');
    } catch (e) {
      console.error('auth check:', e);
      return { authenticated: false };
    }
  }

  function isProfilePage() {
    return location.pathname === '/profile.html' || document.body.dataset.page === 'profile';
  }

  function avatarUrl(me) {
    if (me && me.avatar && me.avatar !== '') {
      return me.avatar + (me.avatar.includes('?') ? '&' : '?') + 't=' + Date.now();
    }
    return '/media/avatar-default.png';
  }

  function makeAvatarLink(me, extraClass) {
    const a = document.createElement('a');
    a.href = '/profile.html';
    a.className = 'auth-avatar-link';
    a.title = me.name || 'Профиль';

    const img = document.createElement('img');
    img.className = 'auth-avatar';
    img.src = avatarUrl(me);
    img.alt = me.name || 'avatar';
    img.onerror = () => { img.src = '/media/avatar-default.png'; };

    a.appendChild(img);
    return a;
  }

  function fillAuthBlock(container, me) {
    container.innerHTML = '';
    if (me.authenticated) {
      container.appendChild(makeAvatarLink(me));
      if (isProfilePage()) {
        const logout = document.createElement('button');
        logout.className = 'auth-link auth-link--logout';
        logout.textContent = 'Выйти';
        logout.addEventListener('click', doLogout);
        container.appendChild(logout);
      }
    } else {
      const login = document.createElement('a');
      login.href = '/login.html';
      login.className = 'auth-link';
      login.textContent = 'Войти';

      const reg = document.createElement('a');
      reg.href = '/register.html';
      reg.className = 'auth-link auth-link--primary';
      reg.textContent = 'Регистрация';

      container.appendChild(login);
      container.appendChild(reg);
    }
  }

  function fillHeaderButtons(container, me) {
    container.innerHTML = '';
    if (me.authenticated) {
      container.appendChild(makeAvatarLink(me));
      if (isProfilePage()) {
        const logout = document.createElement('button');
        logout.className = 'btn btn-primary';
        logout.textContent = 'Выйти';
        logout.addEventListener('click', doLogout);
        container.appendChild(logout);
      }
    } else {
      const login = document.createElement('a');
      login.href = '/login.html';
      login.className = 'btn btn-outline';
      login.textContent = 'Войти';

      const reg = document.createElement('a');
      reg.href = '/register.html';
      reg.className = 'btn btn-primary';
      reg.textContent = 'Начать';

      container.appendChild(login);
      container.appendChild(reg);
    }
  }

  async function doLogout() {
    try {
      await API.post('/api/auth/logout', {});
    } catch (e) {
      console.error(e);
    }
    location.href = '/';
  }

  function applyGuestStubs() {
    document.querySelectorAll('a[href]').forEach((a) => {
      const href = a.getAttribute('href') || '';
      if (
        href === '/login.html' ||
        href === '/register.html' ||
        href === '/' ||
        href === '/index.html' ||
        href.startsWith('#') ||
        href.startsWith('http')
      ) {
        return;
      }
      if (
        href.startsWith('/tests') ||
        href.startsWith('/quizzes') ||
        href.startsWith('/games') ||
        href.startsWith('/flashcards') ||
        href.startsWith('/phrase-games') ||
        href.startsWith('/audio') ||
        href.startsWith('/voice') ||
        href.startsWith('/native') ||
        href.startsWith('/video') ||
        href.startsWith('/profile') ||
        href.startsWith('/alphabet')
      ) {
        a.setAttribute('href', '/login.html?next=' + encodeURIComponent(href));
        a.classList.add('is-locked');
        a.setAttribute('title', 'Войдите, чтобы открыть раздел');
      }
    });
  }

  window.refreshAuthBlocks = async function () {
    const me = await fetchMe();
    const nav = document.querySelector('.nav');
    if (nav) {
      const block = nav.querySelector('.auth-block');
      if (block) fillAuthBlock(block, me);
    }
    const hb = document.querySelector('[data-auth]');
    if (hb) fillHeaderButtons(hb, me);
  };

  async function init() {
    highlightActive();
    const me = await fetchMe();
 document.body.classList.toggle('is-authenticated', !!me.authenticated);
    const nav = document.querySelector('.nav');
    if (nav && !nav.querySelector('.auth-block')) {
      const block = document.createElement('div');
      block.className = 'auth-block';
      nav.appendChild(block);
      fillAuthBlock(block, me);
    }

    const headerButtons = document.querySelector('[data-auth]');
    if (headerButtons) fillHeaderButtons(headerButtons, me);

    if (!me.authenticated && (document.body.dataset.page === 'home' || location.pathname === '/' || location.pathname === '/index.html')) {
      applyGuestStubs();
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
