#!/usr/bin/env python3
import os, re

ROOT = "public"

CSS = '''
/* ===================== ЕДИНАЯ ШАПКА (как на главной) ===================== */
.header-inner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 14px 32px;
  gap: 16px;
  max-width: 1320px;
  margin: 0 auto;
}
.logo {
  display: flex;
  align-items: center;
  font-family: var(--font-heading);
  font-size: 24px;
  font-weight: 700;
  gap: 10px;
  color: var(--color-green-accent);
  flex-shrink: 0;
  text-decoration: none;
}
.eiffel-icon {
  width: 26px;
  height: 32px;
  color: var(--color-green-accent);
  filter: drop-shadow(0 2px 4px rgba(132, 162, 130, .3));
  flex-shrink: 0;
}
.nav-toggle {
  display: none;
  background: var(--color-pink);
  border: 1px solid var(--color-pink-deep);
  color: var(--primary-text);
  padding: 8px 14px;
  border-radius: 10px;
  font-size: 18px;
  cursor: pointer;
}
.main-nav ul {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 13.5px;
  font-weight: 500;
}
.main-nav a {
  display: inline-block;
  padding: 6px 12px;
  border-radius: 999px;
  color: var(--light-text);
  transition: .2s;
  text-decoration: none;
}
.main-nav a:hover { background: var(--color-pink); color: var(--primary-text); }
.main-nav a.is-active,
.main-nav a.active,
.main-nav li.active a {
  background: rgba(184, 207, 179, .45);
  border: 1px solid var(--color-dark-green);
  color: var(--primary-text);
  font-weight: 600;
}
.header-buttons {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
  align-items: center;
}
.header-buttons .btn {
  padding: 8px 16px;
  font-size: 13px;
  border-radius: 999px;
  text-decoration: none;
}

@media (max-width: 920px) {
  .nav-toggle { display: inline-flex; }
  .header-buttons { display: none; }
  .main-nav {
    position: absolute;
    top: 100%; left: 0; right: 0;
    background: var(--color-cream);
    border-bottom: 1px solid var(--glass-border);
    max-height: 0;
    overflow: hidden;
    transition: max-height .35s ease;
  }
  .main-nav.open { max-height: 520px; }
  .main-nav ul { flex-direction: column; padding: 16px 32px; }
}
'''

# Маркер, чтобы не добавлять повторно
MARKER = "ЕДИНАЯ ШАПКА (как на главной)"

style_open = re.compile(r'<style\b[^>]*>', re.IGNORECASE)
style_close = re.compile(r'</style>', re.IGNORECASE)
head_close = re.compile(r'</head>', re.IGNORECASE)

updated, skipped = 0, 0

for dirpath, _, files in os.walk(ROOT):
    for fn in files:
        if not fn.endswith(".html"):
            continue
        path = os.path.join(dirpath, fn)
        with open(path, "r", encoding="utf-8") as f:
            content = f.read()

        if MARKER in content:
            skipped += 1
            continue

        # 1. Если есть <style> ... </style> — вставляем перед </style>
        m = style_close.search(content)
        if m:
            new_content = content[:m.start()] + CSS + "\n" + content[m.start():]
            with open(path, "w", encoding="utf-8") as f:
                f.write(new_content)
            updated += 1
            print("updated (in <style>):", path)
            continue

        # 2. Если <style> нет — создаём перед </head>
        m = head_close.search(content)
        if m:
            snippet = f"\n  <style>{CSS}</style>\n"
            new_content = content[:m.start()] + snippet + content[m.start():]
            with open(path, "w", encoding="utf-8") as f:
                f.write(new_content)
            updated += 1
            print("updated (new <style>):", path)
            continue

        print("skipped (no </head>):", path)
        skipped += 1

print(f"\nИтого: обновлено {updated}, пропущено {skipped}")