#!/usr/bin/env python3
import os, re

ROOT = "public"
EXCLUDE = {"profile.html"}   # на этой странице «Выйти» оставляем

# Ищем кнопки/ссылки "Выйти" в шапке:
#  <a ...>Выйти</a>, <button ...>Выйти</button>
# (внутри header — но проще по всему файлу,
#  т.к. "Выйти" встречается только в шапке)
pat_a = re.compile(r'<a\b[^>]*>\s*Выйти\s*</a>', re.IGNORECASE | re.S)
pat_btn = re.compile(r'<button\b[^>]*>\s*Выйти\s*</button>', re.IGNORECASE | re.S)

updated, skipped = 0, 0

for dirpath, _, files in os.walk(ROOT):
    for fn in files:
        if not fn.endswith(".html"):
            continue
        path = os.path.join(dirpath, fn)

        # исключаем profile.html (и путь public/profile.html)
        if fn in EXCLUDE or path.endswith("/profile.html"):
            skipped += 1
            continue

        with open(path, "r", encoding="utf-8") as f:
            content = f.read()

        new = pat_a.sub("", content)
        new = pat_btn.sub("", new)

        if new != content:
            with open(path, "w", encoding="utf-8") as f:
                f.write(new)
            updated += 1
            print("updated:", path)
        else:
            print("no logout button:", path)

print(f"\nИтого: обновлено {updated}, пропущено {skipped}")