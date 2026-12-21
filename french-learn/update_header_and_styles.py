#!/usr/bin/env python3
import os, re

ROOT = "public"

HEADER = '''<header class="site-header">
  <div class="container header-inner">
    <a href="/index.html" class="logo">
      <svg class="eiffel-icon" width="26" height="32" viewBox="0 0 48 60" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <line x1="24" y1="2" x2="24" y2="9" stroke-width="2.2" />
        <line x1="20.5" y1="9" x2="27.5" y2="9" stroke-width="2.4" />
        <path d="M21.5 9L20.5 13H27.5L26.5 9" stroke-width="1.8" />
        <path d="M21 13C20.5 21 19.5 28 18 34" stroke-width="2.4" />
        <path d="M27 13C27.5 21 28.5 28 30 34" stroke-width="2.4" />
        <path d="M20.2 19L27.8 24M27.8 19L20.2 24M19.3 25L28.7 31M28.7 25L19.3 31" stroke-width="1.2" opacity="0.75" />
        <line x1="15.5" y1="34" x2="32.5" y2="34" stroke-width="2.6" />
        <line x1="16.5" y1="36.5" x2="31.5" y2="36.5" stroke-width="1.6" />
        <path d="M17.5 36.5C16.2 40.5 14.8 43.5 13 46" stroke-width="2.5" />
        <path d="M30.5 36.5C31.8 40.5 33.2 43.5 35 46" stroke-width="2.5" />
        <path d="M16.5 38L32.5 44.5M31.5 38L15.5 44.5" stroke-width="1.3" opacity="0.75" />
        <line x1="10.5" y1="46" x2="37.5" y2="46" stroke-width="2.8" />
        <line x1="11.5" y1="48.5" x2="36.5" y2="48.5" stroke-width="1.6" />
        <path d="M12.5 48.5C10.5 52.5 8.2 55.5 5.5 58" stroke-width="2.8" />
        <path d="M35.5 48.5C37.5 52.5 39.8 55.5 42.5 58" stroke-width="2.8" />
        <path d="M17.5 48.5C16.5 52.5 15.2 55.5 13.5 58" stroke-width="2" />
        <path d="M30.5 48.5C31.5 52.5 32.8 55.5 34.5 58" stroke-width="2" />
        <path d="M15.2 55C17.5 50.5 30.5 50.5 32.8 55" stroke-width="2.2" />
        <line x1="3.5" y1="58" x2="15.5" y2="58" stroke-width="2.8" />
        <line x1="32.5" y1="58" x2="44.5" y2="58" stroke-width="2.8" />
      </svg>
      <span>Bonjour</span>
    </a>

    <button class="nav-toggle" id="navToggle" aria-label="Открыть меню">&#9776;</button>

    <nav class="main-nav" id="mainNav">
      <ul>
        <li><a href="/index.html">Главная</a></li>
        <li><a href="/tests.html">Тесты</a></li>
        <li><a href="/quizzes.html">Викторины</a></li>
        <li><a href="/games.html">Игры</a></li>
        <li><a href="/flashcards.html">Карточки</a></li>
        <li><a href="/phrase-games.html">Фразы</a></li>
        <li><a href="/audio.html">Аудио</a></li>
        <li><a href="/voice-recording.html">Мой голос</a></li>
        <li><a href="/native-speakers.html">Носители</a></li>
        <li><a href="/video-lessons.html">Видео</a></li>
        <li><a href="/alphabet.html">Алфавит</a></li>
        <li><a href="/profile.html">Кабинет</a></li>
      </ul>
    </nav>

    <div class="header-buttons" id="headerButtons" data-auth>
      <a href="/login.html" class="btn btn-outline">Войти</a>
      <a href="/register.html" class="btn btn-primary">Начать</a>
    </div>
  </div>
</header>'''

AVATAR_CSS = '''
/* ===================== АВАТАР В ШАПКЕ ===================== */
.auth-avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  object-fit: cover;
  display: inline-block;
  vertical-align: middle;
  border: 2px solid var(--color-pink-deep);
  background: #fff;
  margin-right: 6px;
}

.auth-link--name {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.btn.auth-btn-with-avatar {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding-left: 6px;
}

/* Аватар-ссылка в шапке */
.auth-avatar-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border-radius: 50%;
  text-decoration: none;
  background: transparent;
}

.auth-avatar-link.btn {
  padding: 4px;
  border: 1.5px solid var(--color-dark-green);
  background: rgba(255, 255, 255, .55);
}

.auth-avatar-link.btn .auth-avatar {
  margin-right: 0;
  width: 28px;
  height: 28px;
}

.auth-avatar-link .auth-avatar {
  margin-right: 0;
}

/* Аватар в профиле */
.profile-hero__avatar img {
  width: 96px;
  height: 96px;
  border-radius: 50%;
  object-fit: cover;
  border: 3px solid var(--color-pink-deep);
  background: #fff;
  display: block;
}

.profile-hero__avatar .btn {
  position: static;
  margin-top: 8px;
}

.profile-hero__avatar {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  position: relative;
}
'''

# ===== 1. Обновление шапки =====
pat_header = re.compile(r'<header class="site-header">.*?</header>', re.S)

# ===== 2. Добавление стилей аватара =====
# Маркер обновился — используем то же имя, что и раньше, чтобы не добавлять повторно.
MARKER = "АВАТАР В ШАПКЕ"
style_close = re.compile(r'</style>', re.IGNORECASE)
head_close = re.compile(r'</head>', re.IGNORECASE)

updated_header = 0
updated_css = 0
skipped_css = 0

for dirpath, _, files in os.walk(ROOT):
    for fn in files:
        if not fn.endswith(".html"):
            continue
        path = os.path.join(dirpath, fn)

        with open(path, "r", encoding="utf-8") as f:
            content = f.read()
        original = content

        # 1) шапка
        if '<header class="site-header">' in content:
            content = pat_header.sub(HEADER, content, count=1)
            if content != original:
                updated_header += 1
                print("header updated:", path)

        # 2) стили аватара (если ещё не добавлены)
        if MARKER not in content:
            m = style_close.search(content)
            if m:
                content = content[:m.start()] + AVATAR_CSS + "\n" + content[m.start():]
                updated_css += 1
                print("avatar css added (in <style>):", path)
            else:
                m2 = head_close.search(content)
                if m2:
                    snippet = f"\n  <style>{AVATAR_CSS}</style>\n"
                    content = content[:m2.start()] + snippet + content[m2.start():]
                    updated_css += 1
                    print("avatar css added (new <style>):", path)
                else:
                    print("skip (no </style> and no </head>):", path)
                    skipped_css += 1
        else:
            skipped_css += 1

        if content != original:
            with open(path, "w", encoding="utf-8") as f:
                f.write(content)

print(f"\nИтого: шапка обновлена {updated_header}, CSS аватара добавлен {updated_css}, пропущено {skipped_css}")