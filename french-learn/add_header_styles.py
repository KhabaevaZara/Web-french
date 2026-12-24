#!/usr/bin/env python3
import os
import re
import sys

ROOT = "public"

MARKER = "/* HEADER-CSS-V1: ЕДИНАЯ ШАПКА (как на главной) */"

CSS = MARKER + '''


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

style_open_re = re.compile(r'<style\b[^>]*>', re.IGNORECASE)
style_close_re = re.compile(r'</style\s*>', re.IGNORECASE)
head_close_re = re.compile(r'</head\s*>', re.IGNORECASE)


def add_to_existing_style(content: str):
    last_end = None
    pos = 0
    while True:
        m = style_close_re.search(content, pos)
        if not m:
            break
        
        if style_open_re.search(content, pos, m.start()):
            last_end = m
        pos = m.end()

    if last_end is None:
        return content, False

    insert_at = last_end.start()

    prefix = "\n" if insert_at > 0 and content[insert_at - 1] != "\n" else ""
    new_content = (
        content[:insert_at]
        + prefix
        + CSS
        + "\n"
        + content[insert_at:]
    )
    return new_content, True


def add_new_style_before_head(content: str):
    """Вставить новый <style> перед </head>. Возвращает (new_content, ok)."""
    m = head_close_re.search(content)
    if not m:
        return content, False
    snippet = "\n  <style>\n" + CSS + "\n  </style>\n"
    new_content = content[:m.start()] + snippet + content[m.start():]
    return new_content, True


def main():
    if not os.path.isdir(ROOT):
        print(f"Ошибка: папка {ROOT!r} не найдена", file=sys.stderr)
        sys.exit(1)

    updated = skipped = failed = 0

    for dirpath, _, files in os.walk(ROOT):
        for fn in sorted(files):
            if not fn.endswith(".html"):
                continue
            path = os.path.join(dirpath, fn)
            try:
                with open(path, "r", encoding="utf-8") as f:
                    content = f.read()
            except (OSError, UnicodeDecodeError) as e:
                print(f"не прочитан: {path}: {e}")
                failed += 1
                continue

            if MARKER in content:
                skipped += 1
                continue

            new_content, ok = add_to_existing_style(content)
            if ok:
                msg = "updated (in <style>)"
            else:
                new_content, ok = add_new_style_before_head(content)
                msg = "updated (new <style>)"

            if not ok:
                print(f"skipped (no </head>): {path}")
                skipped += 1
                continue

            try:
                with open(path, "w", encoding="utf-8") as f:
                    f.write(new_content)
            except OSError as e:
                print(f"не записан: {path}: {e}")
                failed += 1
                continue

            updated += 1
            print(f"{msg}: {path}")

    print(f"\nИтого: обновлено {updated}, пропущено {skipped}, ошибок {failed}")


if __name__ == "__main__":
    main()