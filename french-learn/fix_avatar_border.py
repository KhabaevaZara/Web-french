#!/usr/bin/env python3
import os, re

ROOT = "public"
MAIN_CSS = os.path.join(ROOT, "css", "main.css")
MAIN_JS = os.path.join(ROOT, "js", "main.js")

CSS_FIX = '''
/* ===================== ФИКС АВАТАРА В ШАПКЕ (без лишней обводки) ===================== */
.auth-avatar-link,
.auth-avatar-link.btn,
.auth-avatar-link.btn-outline,
.header-buttons .auth-avatar-link,
.header-buttons .auth-avatar-link.btn,
.header-buttons .auth-avatar-link.btn-outline,
.nav .auth-avatar-link,
.auth-block .auth-avatar-link {
  padding: 0 !important;
  margin: 0 !important;
  border: none !important;
  outline: none !important;
  background: transparent !important;
  box-shadow: none !important;
  border-radius: 50% !important;
  width: auto !important;
  height: auto !important;
  min-width: 0 !important;
  min-height: 0 !important;
  line-height: 0 !important;
  gap: 0 !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  transition: transform .2s ease;
}

.auth-avatar-link:hover,
.auth-avatar-link.btn:hover,
.auth-avatar-link.btn-outline:hover {
  transform: scale(1.06);
  border: none !important;
  background: transparent !important;
  box-shadow: none !important;
}

.auth-avatar-link .auth-avatar,
.auth-avatar-link.btn .auth-avatar,
.auth-avatar-link.btn-outline .auth-avatar {
  margin: 0 !important;
  padding: 0 !important;
  width: 28px !important;
  height: 28px !important;
  border-radius: 50% !important;
  border: 2px solid var(--color-pink-deep) !important;
  background: #fff;
  object-fit: cover;
  display: block;
}
'''

MARKER = "ФИКС АВАТАРА В ШАПКЕ (без лишней обводки)"

# 1. main.css
if os.path.exists(MAIN_CSS):
    with open(MAIN_CSS, "r", encoding="utf-8") as f:
        css = f.read()
    if MARKER not in css:
        with open(MAIN_CSS, "a", encoding="utf-8") as f:
            f.write("\n" + CSS_FIX + "\n")
        print("✓ main.css: добавлен фикс аватара")
    else:
        print("… main.css: фикс уже есть")
else:
    print("! main.css не найден")

# 2. main.js
if os.path.exists(MAIN_JS):
    with open(MAIN_JS, "r", encoding="utf-8") as f:
        js = f.read()
    orig = js

    # Убираем передачу 'btn btn-outline' в makeAvatarLink
    js = re.sub(
        r"makeAvatarLink\(\s*me\s*,\s*['\"]btn\s+btn-outline['\"]\s*\)",
        "makeAvatarLink(me)",
        js
    )
    js = re.sub(
        r"makeAvatarLink\(\s*me\s*,\s*['\"][^'\"]*btn[^'\"]*['\"]\s*\)",
        "makeAvatarLink(me)",
        js
    )

    # Внутри makeAvatarLink не добавляем extraClass
    js = re.sub(
        r"a\.className\s*=\s*['\"]auth-avatar-link\s*['\"]\s*\+\s*\(extraClass\s*\|\|\s*['\"]['\"]\)\s*;",
        "a.className = 'auth-avatar-link';",
        js
    )
    js = re.sub(
        r"a\.className\s*=\s*['\"]auth-avatar-link\s*['\"]\s*\+\s*\(extraClass\s*\|\|\s*['\"]['\"]\)\s*;",
        "a.className = 'auth-avatar-link';",
        js
    )

    # Если функция makeAvatarLink(me, extraClass) — оставляем совместимость,
    # но класс всё равно только auth-avatar-link
    js = js.replace(
        "a.className = 'auth-avatar-link ' + (extraClass || '');",
        "a.className = 'auth-avatar-link';"
    )

    if js != orig:
        with open(MAIN_JS, "w", encoding="utf-8") as f:
            f.write(js)
        print("✓ main.js: убраны лишние классы у аватара")
    else:
        print("… main.js: изменений не потребовалось (или паттерн не найден)")
else:
    print("! main.js не найден")

print("\nГотово. Обновите страницу с Ctrl+F5 / Cmd+Shift+R.")