#!/usr/bin/env python3
import os, re

MAIN_JS  = "public/js/main.js"
MAIN_CSS = "public/css/main.css"

# 1. main.js
if os.path.exists(MAIN_JS):
    with open(MAIN_JS, "r", encoding="utf-8") as f:
        js = f.read()

    if "is-authenticated" not in js:
        pat = re.compile(r"(const\s+me\s*=\s*await\s+fetchMe\(\)\s*;)")
        if pat.search(js):
            js = pat.sub(
                r"\1\n\n    document.body.classList.toggle('is-authenticated', !!me.authenticated);",
                js, count=1
            )
            with open(MAIN_JS, "w", encoding="utf-8") as f:
                f.write(js)
            print("✓ main.js: добавлен переключатель is-authenticated")
        else:
            print("… main.js: не найден паттерн fetchMe() — добавьте вручную")
    else:
        print("… main.js: уже содержит is-authenticated")
else:
    print("! main.js не найден")

# 2. main.css
CSS_RULE = """
/* Скрыть блок «Готовы сказать своё первое «Bonjour»?» для авторизованных */
body.is-authenticated .footer-cta {
  display: none !important;
}
"""

if os.path.exists(MAIN_CSS):
    with open(MAIN_CSS, "r", encoding="utf-8") as f:
        css = f.read()

    if ".footer-cta" not in css or "is-authenticated .footer-cta" not in css:
        with open(MAIN_CSS, "a", encoding="utf-8") as f:
            f.write(CSS_RULE)
        print("✓ main.css: добавлено правило скрытия .footer-cta")
    else:
        print("… main.css: правило уже есть")
else:
    print("! main.css не найден")

print("\nГотово. Обновите страницы с Ctrl+F5 / Cmd+Shift+R.")