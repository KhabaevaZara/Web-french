(function () {
  'use strict';

  // Если уже залогинен на страницах login/register — сразу в профиль
  if (location.pathname === '/login.html' || location.pathname === '/register.html') {
    API.get('/api/auth/me').then((me) => {
      if (me.authenticated) location.href = '/profile.html';
    }).catch(() => {});
  }

  // ---------- LOGIN ----------
  const loginForm = document.getElementById('login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const errorEl = document.getElementById('login-error');
      errorEl.hidden = true;

      const email = loginForm.email.value.trim();
      const password = loginForm.password.value;

      if (!email || !password) {
        errorEl.textContent = 'Заполните все поля';
        errorEl.hidden = false;
        return;
      }

      try {
        await API.post('/api/auth/login', { email, password });
        const next = new URLSearchParams(location.search).get('next') || '/profile.html';
        location.href = next;
      } catch (err) {
        errorEl.textContent = 'Неверный email или пароль';
        errorEl.hidden = false;
      }
    });
  }

  // ---------- REGISTER ----------
  const registerForm = document.getElementById('register-form');
  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const errorEl = document.getElementById('register-error');
      errorEl.hidden = true;

      const name = registerForm.name.value.trim();
      const email = registerForm.email.value.trim();
      const password = registerForm.password.value;

      if (!name || !email || !password) {
        errorEl.textContent = 'Заполните все поля';
        errorEl.hidden = false;
        return;
      }
      if (password.length < 6) {
        errorEl.textContent = 'Пароль должен быть минимум 6 символов';
        errorEl.hidden = false;
        return;
      }

      try {
        await API.post('/api/auth/register', { name, email, password });
        const next = new URLSearchParams(location.search).get('next') || '/profile.html';
        location.href = next;
      } catch (err) {
        errorEl.textContent =
          err.message && err.message.includes('already')
            ? 'Этот email уже зарегистрирован'
            : 'Ошибка регистрации. Попробуйте другой email.';
        errorEl.hidden = false;
      }
    });
  }
})();