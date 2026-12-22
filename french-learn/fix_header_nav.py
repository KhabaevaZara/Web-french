#!/usr/bin/env python3
import os, re

ROOT = "public"
MAIN_CSS = os.path.join(ROOT, "css", "main.css")
MARKER = "ФИКС ШАПКИ: БАШНЯ И ОДНА СТРОКА МЕНЮ"

CSS_FIX = """
/* ===================== ФИКС ШАПКИ: БАШНЯ И ОДНА СТРОКА МЕНЮ ===================== */
.header-inner {
  gap: 8px !important;
  padding: 12px 18px !important;
}
.logo {
  margin-left: -16px !important;   /* подвинуть логотип-башню влево */
  margin-right: 4px !important;
  gap: 6px !important;
  font-size: 21px !important;
}
.logo .eiffel-icon,
.eiffel-icon {
  width: 22px !important;
  height: 27px !important;
}
.main-nav {
  flex: 1 1 auto;
  min-width: 0;
}
.main-nav ul {
  flex-wrap: nowrap !important;
  gap: 2px !important;
  font-size: 12.8px !important;
  justify-content: center;
}
.main-nav a {
  padding: 5px 8px !important;
  white-space: nowrap !important;
}
.header-buttons {
  margin-left: 4px;
}
.header-buttons .btn {
  padding: 7px 13px !important;
  font-size: 12.5px !important;
}
@media (max-width: 1080px) {
  .main-nav ul {
    flex-wrap: wrap !important;
  }
  .logo {
    margin-left: -6px !important;
  }
}
"""

# 1. main.css
if os.path.exists(MAIN_CSS):
    with open(MAIN_CSS, "r", encoding="utf-8") as f:
        css = f.read()
    if MARKER not in css:
        with open(MAIN_CSS, "a", encoding="utf-8") as f:
            f.write("\n" + CSS_FIX + "\n")
        print("✓ main.css: добавлен фикс шапки")
    else:
        print("… main.css: фикс уже есть")
else:
    print("! main.css не найден")

# 2. HTML-страницы (перекрываем inline-<style>)
style_close = re.compile(r'</style>', re.I)
head_close = re.compile(r'</head>', re.I)

updated = 0
for dirpath, _, files in os.walk(ROOT):
    for fn in files:
        if not fn.endswith(".html"):
            continue
        path = os.path.join(dirpath, fn)
        with open(path, "r", encoding="utf-8") as f:
            content = f.read()

        if MARKER in content:
            continue

        m = style_close.search(content)
        if m:
            content = content[:m.start()] + CSS_FIX + "\n" + content[m.start():]
        else:
            m2 = head_close.search(content)
            if m2:
                content = content[:m2.start()] + f"\n  <style>{CSS_FIX}</style>\n" + content[m2.start():]

        with open(path, "w", encoding="utf-8") as f:
            f.write(content)
        updated += 1
        print("✓ обновлён:", path)

print(f"\nГотово: HTML обновлено {updated}.")