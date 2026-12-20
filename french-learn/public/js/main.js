(function () {
  'use strict';

  // --- Подсветка активного пункта меню ---
  // Работает и для .nav__list (наши страницы), и для .main-nav ul (index.html)
  function highlightActive() {
    const path = location.pathname;
    const links = document.querySelectorAll('.nav__list a, .main-nav a');

    links.forEach((a) => {
      const href = a.getAttribute('href');
      if (!href) return;
      a.classList.remove('active', 'is-active');

      // Точное совпадение или (для index.html) — корень
      const isHome =
        (path === '/' || path === '/index.html') &&
        (href === '/index.html' || href === '/');
      const isExact = path === href;

      if (isHome || isExact) {
        a.classList.add('is-active');
        a.classList.add('active');
      }
    });
  }

  // --- Блок авторизации ---
  // На всех страницах, кроме index.html, есть .nav — main.js вставляет .auth-block в конец .nav.
  // На index.html есть #headerButtons — main.js перерисовывает его содержимое.
  async function renderAuth() {
    let me = { authenticated: false };
    try {
      me = await API.get('/api/auth/me');
    } catch (e) {
      console.error('auth check:', e);
    }

    // Вариант 1: страницы с .nav (наши 15 HTML)
    const nav = document.querySelector('.nav');
    if (nav && !nav.querySelector('.auth-block')) {
      const block = document.createElement('div');
      block.className = 'auth-block';
      nav.appendChild(block);
      fillAuthBlock(block, me);
    }

    // Вариант 2: index.html с .header-buttons
    const headerButtons = document.querySelector('[data-auth]');
    if (headerButtons) {
      fillHeaderButtons(headerButtons, me);
    }
  }

  function fillAuthBlock(container, me) {
    container.innerHTML = '';
    if (me.authenticated) {
      const nameLink = document.createElement('a');
      nameLink.href = '/profile.html';
      nameLink.className = 'auth-link auth-link--name';
      nameLink.textContent = me.name;

      const logout = document.createElement('button');
      logout.className = 'auth-link auth-link--logout';
      logout.textContent = 'Выйти';
      logout.addEventListener('click', doLogout);

      container.appendChild(nameLink);
      container.appendChild(logout);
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
      const nameLink = document.createElement('a');
      nameLink.href = '/profile.html';
      nameLink.className = 'btn btn-outline';
      nameLink.textContent = me.name;

      const logout = document.createElement('button');
      logout.className = 'btn btn-primary';
      logout.textContent = 'Выйти';
      logout.addEventListener('click', doLogout);

      container.appendChild(nameLink);
      container.appendChild(logout);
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

  document.addEventListener('DOMContentLoaded', () => {
    highlightActive();
    renderAuth();
  });
})();