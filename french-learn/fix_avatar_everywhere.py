#!/usr/bin/env python3
import os, re, shutil, base64

ROOT = "public"
GO_HANDLERS = "internal/handlers"
MAIN_GO = "cmd/server/main.go"

# ============================================================
# 1. main.js
# ============================================================
MAIN_JS = r'''(function () {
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
    a.className = 'auth-avatar-link ' + (extraClass || '');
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
      container.appendChild(makeAvatarLink(me, 'btn btn-outline'));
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
'''

with open("public/js/main.js", "w", encoding="utf-8") as f:
    f.write(MAIN_JS)
print("✓ main.js перезаписан")

# ============================================================
# 2. profile.js — перезаписываем (убираем старый alert и т.д.)
# ============================================================
PROFILE_JS = r'''(function () {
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

  const KIND_LABEL = {
    test: '📝 Тест', quiz: '🧠 Викторина', hangman: '🪢 Виселица',
    wordle: '🟩 Wordle', crossword: '🧩 Кроссворд', flashcards: '🃏 Карточки',
    'phrase-game': '🔗 Фразы',
  };
  const CATEGORY_LABEL = { grammar: 'Грамматика', vocabulary: 'Лексика', listening: 'Аудирование' };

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

      const img = document.getElementById('profile-avatar');
      if (img) {
        img.onerror = null;
        img.style.display = '';
        if (p.avatar) img.src = p.avatar + '?t=' + Date.now();
        else img.src = '/media/avatar-default.png';
      }

      const ach = document.getElementById('profile-achievements-list');
      ach.innerHTML = '';
      (p.achievements || []).forEach((a) => {
        const li = document.createElement('li');
        li.className = 'achievement';
        li.innerHTML = `<span class="achievement__icon">${a.icon || '🏅'}</span>
          <span class="achievement__title">${a.title}</span>`;
        ach.appendChild(li);
      });
    } catch (e) { console.error(e); }
  }

  async function loadTests() {
    const tbody = document.querySelector('#profile-tests-table tbody');
    if (!tbody) return;
    try {
      const data = await API.get('/api/profile/tests');
      tbody.innerHTML = '';
      const tests = data.tests || [];
      if (!tests.length) {
        tbody.innerHTML = '<tr><td colspan="4" class="empty">Пройденных тестов пока нет.</td></tr>';
        return;
      }
      tests.forEach((t) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `<td>${t.title}</td><td>${CATEGORY_LABEL[t.category] || t.category}</td><td>${t.result}</td><td>${t.date}</td>`;
        tbody.appendChild(tr);
      });
    } catch (e) { console.error(e); }
  }

  async function loadDashboard() {
    const box = document.getElementById('activity-list');
    if (!box) return;
    try {
      const data = await API.get('/api/profile/dashboard');
      box.innerHTML = '';
      const activities = data.activities || [];
      if (!activities.length) {
        box.innerHTML = '<p class="empty">Пока нет активности. Начните с теста или игры!</p>';
        return;
      }
      activities.forEach((a) => {
        const item = document.createElement('div');
        item.className = 'activity-item';
        item.innerHTML = `<span class="activity-kind">${KIND_LABEL[a.kind] || a.kind}</span>
          <span class="activity-title">${a.title}</span>
          <span class="activity-detail">${a.detail || ''}</span>
          <span class="activity-score">${a.score ? '+' + a.score : ''}</span>
          <span class="activity-date">${a.date}</span>`;
        box.appendChild(item);
      });
    } catch (e) { console.error(e); }
  }

  async function loadVocabulary() {
    const box = document.getElementById('vocab-tabs');
    if (!box) return;
    try {
      const data = await API.get('/api/profile/vocabulary');
      const known = data.known || [];
      const learning = data.learning || [];
      const errors = data.errors || [];
      const counts = { known: known.length, learning: learning.length, errors: errors.length };
      const tabBtns = document.querySelectorAll('.vocab-tab');
      tabBtns.forEach((btn) => {
        const key = btn.dataset.tab;
        btn.textContent = `${btn.dataset.label} (${counts[key] || 0})`;
      });
      renderVocabList(known, 'known');
      renderVocabList(errors, 'errors');
      renderVocabList(learning, 'learning');
      tabBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          tabBtns.forEach((b) => b.classList.remove('is-active'));
          btn.classList.add('is-active');
          document.querySelectorAll('.vocab-list').forEach((list) => {
            list.hidden = list.dataset.tab !== btn.dataset.tab;
          });
        });
      });
    } catch (e) { console.error(e); }
  }

  function renderVocabList(items, key) {
    const list = document.querySelector(`.vocab-list[data-tab="${key}"]`);
    if (!list) return;
    list.innerHTML = '';
    if (!items.length) {
      list.innerHTML = '<p class="empty">Слов пока нет.</p>';
      return;
    }
    items.forEach((v) => {
      const row = document.createElement('div');
      row.className = 'vocab-item';
      row.innerHTML = `<span class="vocab-word">${v.word}</span>
        <span class="vocab-trans">${v.translation || '—'}</span>
        <span class="vocab-stat">✓ ${v.correct_count} · ✗ ${v.wrong_count}</span>`;
      list.appendChild(row);
    });
  }

  function initAvatarUpload() {
    const btn = document.getElementById('btn-profile-edit');
    if (!btn) return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.display = 'none';
    document.body.appendChild(input);
    btn.addEventListener('click', () => input.click());
    input.addEventListener('change', async () => {
      const file = input.files && input.files[0];
      if (!file) return;
      const fd = new FormData();
      fd.append('avatar', file);
      try {
        const res = await API.postForm('/api/profile/avatar', fd);
        const img = document.getElementById('profile-avatar');
        if (img) {
          img.onerror = null;
          img.style.display = '';
          img.src = res.avatar + '?t=' + Date.now();
        }
        if (typeof window.refreshAuthBlocks === 'function') {
          await window.refreshAuthBlocks();
        }
      } catch (e) {
        console.error('avatar upload:', e);
        alert('Не удалось загрузить аватар');
      } finally {
        input.value = '';
      }
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    if (!(await checkAuth())) return;
    initAvatarUpload();
    await Promise.all([loadProfile(), loadTests(), loadDashboard(), loadVocabulary()]);
  });
})();
'''

with open("public/js/profile.js", "w", encoding="utf-8") as f:
    f.write(PROFILE_JS)
print("✓ profile.js перезаписан")

# ============================================================
# 3. Go: auth.go — Me возвращает avatar
# ============================================================
auth_path = os.path.join(GO_HANDLERS, "auth.go")
if os.path.exists(auth_path):
    with open(auth_path, encoding="utf-8") as f:
        auth = f.read()

    # Заменяем функцию Me на версию с avatar
    pat_me = re.compile(r'func Me\(w http\.ResponseWriter, r \*http\.Request\)\s*\{.*?\n\}\n', re.S)
    new_me = '''func Me(w http.ResponseWriter, r *http.Request) {
	uid := getCurrentUserID(r)
	if uid == 0 {
		writeJSON(w, 200, map[string]interface{}{"authenticated": false})
		return
	}
	var name, email, level string
	var progress int
	var avatar sql.NullString
	err := DB.QueryRow(`
		SELECT name, email, level, level_progress, COALESCE(avatar,'') FROM users WHERE id = ?
	`, uid).Scan(&name, &email, &level, &progress, &avatar)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	writeJSON(w, 200, map[string]interface{}{
		"authenticated":  true,
		"id":             uid,
		"name":           name,
		"email":          email,
		"avatar":         avatar.String,
		"level":          level,
		"level_progress": progress,
	})
}
'''
    auth2 = pat_me.sub(new_me, auth, count=1)
    if auth2 != auth:
        with open(auth_path, "w", encoding="utf-8") as f:
            f.write(auth2)
        print("✓ auth.go: Me обновлён (avatar)")
    else:
        print("… auth.go: Me не найден для замены")
else:
    print("! auth.go не найден")

# ============================================================
# 4. Go: profile.go — GetProfile + ProfileAvatar
# ============================================================
prof_path = os.path.join(GO_HANDLERS, "profile.go")
if os.path.exists(prof_path):
    with open(prof_path, encoding="utf-8") as f:
        prof = f.read()

    # 4a. GetProfile: заменяем запрос и scan, добавляем avatar
    if "COALESCE(avatar" not in prof:
        prof = re.sub(
            r'SELECT name, email, level, level_progress, joined_at FROM users WHERE id = \?',
            'SELECT name, email, COALESCE(avatar,\'\'), level, level_progress, joined_at FROM users WHERE id = ?',
            prof, count=1
        )
        # и в Scan добавить переменную
        prof = re.sub(
            r'Scan\(&name, &email, &level, &progress, &joined\)',
            'Scan(&name, &email, &avatar, &level, &progress, &joined)',
            prof, count=1
        )
        # объявить avatar
        prof = prof.replace(
            'var joined sql.NullString',
            'var joined sql.NullString\n\tvar avatar string',
            1
        )
        # добавить в writeJSON
        prof = prof.replace(
            '"joined":         shortDate(joined.String),',
            '"joined":         shortDate(joined.String),\n\t\t"avatar":         avatar,',
            1
        )

    # 4b. ProfileAvatar — добавляем, если нет
    if "func ProfileAvatar" not in prof:
        prof += '''

func ProfileAvatar(w http.ResponseWriter, r *http.Request) {
	uid, ok := requireAuth(w, r)
	if !ok {
		return
	}
	if err := r.ParseMultipartForm(10 << 20); err != nil {
		writeError(w, 400, "form parse error")
		return
	}
	file, header, err := r.FormFile("avatar")
	if err != nil {
		writeError(w, 400, "avatar file is required")
		return
	}
	defer file.Close()

	ext := strings.ToLower(filepath.Ext(header.Filename))
	allowed := map[string]bool{".png": true, ".jpg": true, ".jpeg": true, ".webp": true, ".gif": true}
	if !allowed[ext] {
		writeError(w, 400, "unsupported image format")
		return
	}

	dir := "public/media/avatars"
	if err := os.MkdirAll(dir, 0755); err != nil {
		writeError(w, 500, err.Error())
		return
	}

	filename := fmt.Sprintf("user_%d%s", uid, ext)
	fullPath := filepath.Join(dir, filename)
	dst, err := os.Create(fullPath)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	defer dst.Close()
	if _, err := io.Copy(dst, file); err != nil {
		writeError(w, 500, err.Error())
		return
	}

	urlPath := "/media/avatars/" + filename
	if _, err := DB.Exec(`UPDATE users SET avatar = ? WHERE id = ?`, urlPath, uid); err != nil {
		writeError(w, 500, err.Error())
		return
	}
	writeJSON(w, 200, map[string]interface{}{"ok": true, "avatar": urlPath})
}
'''

    # Добавить импорты, если отсутствуют
    for imp in ['"io"', '"os"', '"path/filepath"', '"strings"']:
        if imp not in prof:
            # добавляем в блок import
            prof = prof.replace(
                'import (\n',
                'import (\n\t' + imp + '\n',
                1
            )

    with open(prof_path, "w", encoding="utf-8") as f:
        f.write(prof)
    print("✓ profile.go обновлён (avatar + ProfileAvatar)")
else:
    print("! profile.go не найден")

# ============================================================
# 5. main.go — маршрут /api/profile/avatar
# ============================================================
if os.path.exists(MAIN_GO):
    with open(MAIN_GO, encoding="utf-8") as f:
        mg = f.read()
    if "POST /api/profile/avatar" not in mg:
        mg = mg.replace(
            'mux.HandleFunc("GET /api/profile/vocabulary", handlers.ProfileVocabulary)',
            'mux.HandleFunc("GET /api/profile/vocabulary", handlers.ProfileVocabulary)\n\tmux.HandleFunc("POST /api/profile/avatar", handlers.ProfileAvatar)',
            1
        )
        with open(MAIN_GO, "w", encoding="utf-8") as f:
            f.write(mg)
        print("✓ main.go: добавлен маршрут POST /api/profile/avatar")
    else:
        print("… main.go: маршрут уже есть")
else:
    print("! main.go не найден")

# ============================================================
# 6. HTML: data-auth + скрипты
# ============================================================
updated_html = 0
for dp, _, files in os.walk(ROOT):
    for fn in files:
        if not fn.endswith(".html"):
            continue
        p = os.path.join(dp, fn)
        with open(p, encoding="utf-8") as f:
            c = f.read()
        orig = c

        # 6a. Гарантировать api.js и main.js перед </body>
        if '/js/api.js' not in c:
            c = c.replace('</body>', '<script src="/js/api.js"></script>\n<script src="/js/main.js"></script>\n</body>')
        elif '/js/main.js' not in c:
            c = c.replace('/js/api.js"></script>', '/js/api.js"></script>\n<script src="/js/main.js"></script>')

        # 6b. Если в шапке нет data-auth и нет .nav — добавить data-auth на header-buttons
        if 'data-auth' not in c and 'class="nav' not in c and 'class="auth-block' not in c:
            # ищем <header ...> ... </header> и добавляем блок с data-auth
            if '<header class="site-header">' in c and 'class="header-inner"' in c:
                c = c.replace(
                    '</div>\n  </header>',
                    '<div class="header-buttons" id="headerButtons" data-auth>\n'
                    '      <a href="/login.html" class="btn btn-outline">Войти</a>\n'
                    '      <a href="/register.html" class="btn btn-primary">Начать</a>\n'
                    '    </div>\n  </div>\n  </header>',
                    1
                )

        if c != orig:
            with open(p, "w", encoding="utf-8") as f:
                f.write(c)
            updated_html += 1
            print("✓ html:", p)

print(f"✓ HTML обновлено: {updated_html}")

# ============================================================
# 7. Дефолтная картинка аватара + папка
# ============================================================
os.makedirs("public/media/avatars", exist_ok=True)

default_avatar = "public/media/avatar-default.png"
if not os.path.exists(default_avatar):
    # берём любую существующую картинку
    candidates = [
        "public/media/tools/tests.png",
        "public/media/tools/flashcards.png",
        "public/media/tools/games.png",
    ]
    copied = False
    for src in candidates:
        if os.path.exists(src):
            shutil.copyfile(src, default_avatar)
            copied = True
            print(f"✓ avatar-default.png создан (копия {src})")
            break
    if not copied:
        # fallback: 1x1 прозрачный PNG
        b64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="
        with open(default_avatar, "wb") as f:
            f.write(base64.b64decode(b64))
        print("✓ avatar-default.png создан (base64 1x1)")
else:
    print("… avatar-default.png уже существует")

print("\nГотово. Перезапустите сервер: go run ./cmd/server")