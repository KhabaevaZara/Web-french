#!/usr/bin/env python3
import os, re

ROOT = "public"

# 1. Удаляем пункт меню <li>...Кабинет...</li> из <nav>
pat_cabinet_li = re.compile(
    r'<li>\s*<a\b[^>]*>\s*Кабинет\s*</a>\s*</li>',
    re.IGNORECASE | re.S
)

updated, skipped = 0, 0
for dirpath, _, files in os.walk(ROOT):
    for fn in files:
        if not fn.endswith(".html"):
            continue
        path = os.path.join(dirpath, fn)
        with open(path, "r", encoding="utf-8") as f:
            content = f.read()

        new = pat_cabinet_li.sub("", content)

        if new != content:
            with open(path, "w", encoding="utf-8") as f:
                f.write(new)
            updated += 1
            print("cabinet removed:", path)
        else:
            skipped += 1

print(f"\nИтого: удалено {updated}, не найдено {skipped}")


# 2. Патчим main.js — аватарка вместо имени
MAIN_JS = os.path.join(ROOT, "js", "main.js")

# Новая версия fillAuthBlock / fillHeaderButtons с аватаркой-кнопкой
REPLACEMENT = r'''  function avatarUrl(me) {
    if (me.avatar && me.avatar !== '') {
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
  }'''

if os.path.exists(MAIN_JS):
    with open(MAIN_JS, "r", encoding="utf-8") as f:
        js = f.read()

    # Находим блок от "function fillAuthBlock" до "async function doLogout" и заменяем
    pat_js = re.compile(
        r'function fillAuthBlock\(container, me\)\s*\{.*?\n  async function doLogout\(',
        re.S
    )
    m = pat_js.search(js)
    if not m:
        # Альтернативный паттерн: от fillAuthBlock до конца fillHeaderButtons (перед doLogout)
        pat_js = re.compile(
            r'function fillAuthBlock\(container, me\)\s*\{.*?function fillHeaderButtons\(container, me\)\s*\{.*?\n  \}\n',
            re.S
        )
        m = pat_js.search(js)

    if m:
        old_block = m.group(0)
        # сохраняем начало doLogout, если он есть в захваченном блоке
        if "async function doLogout(" in old_block:
            js = js.replace(
                old_block,
                REPLACEMENT + "\n\n  async function doLogout(",
                1
            )
        else:
            js = js.replace(old_block, REPLACEMENT + "\n", 1)

        with open(MAIN_JS, "w", encoding="utf-8") as f:
            f.write(js)
        print("main.js updated (avatar only)")
    else:
        print("main.js: fillAuthBlock not found — обновите вручную")
else:
    print("main.js not found")