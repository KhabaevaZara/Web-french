(function () {
  'use strict';

  async function checkAuth() {
  try {
    const me = await API.get('/api/auth/me');
    if (!me.authenticated) {
      const next = encodeURIComponent('/profile.html');
      window.location.href = `/login.html?next=${next}`;
      return false;
    }
    return true;
  } catch (e) {
    console.error(e);
    return false;
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  if (!(await checkAuth())) return;

  document.getElementById('btn-profile-edit')?.addEventListener('click', () => {
    alert('Форма редактирования профиля — в разработке');
  });

  await loadProfile();
  await loadTests();
});

  async function loadProfile() {
    try {
      const p = await API.get('/api/profile');
      document.getElementById('profile-name').textContent = p.name || 'Гость';
      document.getElementById('profile-email').textContent = p.email || '';
      document.getElementById('profile-joined').textContent = p.joined || '—';
      document.getElementById('profile-level').textContent = p.level || '—';
      document.getElementById('profile-level-progress').textContent = p.level_progress ?? 0;
      document.getElementById('profile-level-fill').style.width = `${p.level_progress || 0}%`;

      const stats = p.stats || {};
      document.getElementById('stat-tests').textContent = stats.tests ?? 0;
      document.getElementById('stat-words').textContent = stats.words ?? 0;
      document.getElementById('stat-streak').textContent = stats.streak ?? 0;
      document.getElementById('stat-points').textContent = stats.points ?? 0;

      const ach = document.getElementById('profile-achievements-list');
      ach.innerHTML = '';
      (p.achievements || []).forEach((a) => {
        const li = document.createElement('li');
        li.className = 'achievement';
        li.innerHTML = `
          <span class="achievement__icon">${a.icon || '🏅'}</span>
          <span class="achievement__title">${a.title}</span>
        `;
        ach.appendChild(li);
      });
    } catch (e) { console.error(e); }
  }

  async function loadTests() {
    try {
      const data = await API.get('/api/profile/tests');
      const tbody = document.querySelector('#profile-tests-table tbody');
      tbody.innerHTML = '';
      (data.tests || []).forEach((t) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>${t.title}</td>
          <td>${t.category}</td>
          <td>${t.result}</td>
          <td>${t.date}</td>
        `;
        tbody.appendChild(tr);
      });
    } catch (e) { console.error(e); }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    document.getElementById('btn-profile-edit')?.addEventListener('click', () => {
      alert('Форма редактирования профиля — в разработке');
    });
    await loadProfile();
    await loadTests();
  });
})();