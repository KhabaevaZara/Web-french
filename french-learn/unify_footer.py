#!/usr/bin/env python3
import os, re

ROOT = "public"

FOOTER_HTML = """  <footer>
    <div class="container">
      <div class="footer-cta">
        <h2>Готовы сказать своё первое «Bonjour»?</h2>
        <p>Выберите любой раздел и начните практику прямо сейчас бесплатно.</p>
        <a href="/tests.html" class="btn btn-primary">
          Начать обучение
          <span class="btn-arrow">&#8594;</span>
        </a>
      </div>

      <div class="footer-bottom">
        <div class="footer-logo">
          <svg class="eiffel-icon" width="18" height="22" viewBox="0 0 48 60" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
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
          <span>Bonjour — Apprendre en s'amusant</span>
        </div>

        <div class="footer-links">
          <a href="/tests.html">Тесты</a>
          <a href="/quizzes.html">Викторины</a>
          <a href="/games.html">Игры</a>
          <a href="/flashcards.html">Карточки</a>
          <a href="/phrase-games.html">Фразы</a>
          <a href="/audio.html">Аудио</a>
          <a href="/video-lessons.html">Видео</a>
          <a href="/alphabet.html">Алфавит</a>
        </div>

        <div>&copy; 2026 Bonjour</div>
      </div>
    </div>
  </footer>"""

FOOTER_CSS = """
/* ===================== ЕДИНЫЙ ФУТЕР (как на главной) ===================== */
footer {
  background: linear-gradient(to top, rgba(254, 250, 243, 0.98), rgba(246, 226, 233, 0.35));
  padding: 50px 0 28px;
  border-top: 1px solid var(--glass-border);
  margin-top: 60px;
  text-align: left;
  font-size: 13px;
  color: var(--light-text);
}
footer .container {
  padding: 0 32px;
  max-width: 1320px;
  margin: 0 auto;
  width: 100%;
}
.footer-cta { text-align: center; margin-bottom: 44px; }
.footer-cta h2 {
  font-family: var(--font-heading);
  font-size: clamp(26px, 3vw, 34px);
  margin-bottom: 10px;
  color: var(--primary-text);
}
.footer-cta p { font-size: 14.5px; color: var(--light-text); margin-bottom: 24px; }
.footer-bottom {
  display: flex; justify-content: space-between; align-items: center;
  flex-wrap: wrap; gap: 16px;
  border-top: 1px solid var(--glass-border);
  padding-top: 20px; font-size: 13px; color: var(--light-text);
}
.footer-logo {
  display: flex; align-items: center; gap: 8px;
  font-family: var(--font-heading); font-weight: 700;
  color: var(--color-green-accent);
}
.footer-logo .eiffel-icon { width: 18px; height: 22px; }
.footer-links { display: flex; flex-wrap: wrap; gap: 18px; }
.footer-links a { color: inherit; text-decoration: none; }
.footer-links a:hover { color: var(--color-green-accent); }
@media (max-width: 700px) {
  footer { padding: 36px 0 22px; }
  footer .container { padding: 0 18px; }
  .footer-bottom { flex-direction: column; align-items: flex-start; }
}
"""

CSS_MARKER = "ЕДИНЫЙ ФУТЕР (как на главной)"

pat_footer = re.compile(r'<footer\b[^>]*>.*?</footer>', re.S | re.I)
pat_style_close = re.compile(r'</style>', re.I)
pat_head_close = re.compile(r'</head>', re.I)
pat_body_close = re.compile(r'</body>', re.I)

updated = 0
skipped = 0
css_added = 0

for dirpath, _, files in os.walk(ROOT):
    for fn in files:
        if not fn.endswith(".html"):
            continue
        path = os.path.join(dirpath, fn)
        with open(path, "r", encoding="utf-8") as f:
            content = f.read()
        orig = content

        # 1) Замена футера
        if pat_footer.search(content):
            content = pat_footer.sub(FOOTER_HTML, content, count=1)
        else:
            if pat_body_close.search(content):
                content = pat_body_close.sub(FOOTER_HTML + "\n</body>", content, count=1)
            else:
                content = content + "\n" + FOOTER_HTML

        # 2) Добавление CSS, если ещё нет
        if CSS_MARKER not in content:
            m = pat_style_close.search(content)
            if m:
                content = content[:m.start()] + FOOTER_CSS + "\n" + content[m.start():]
                css_added += 1
            else:
                m2 = pat_head_close.search(content)
                if m2:
                    content = content[:m2.start()] + f"\n  <style>{FOOTER_CSS}</style>\n" + content[m2.start():]
                    css_added += 1
                else:
                    print("! нет </style> и </head>:", path)

        if content != orig:
            with open(path, "w", encoding="utf-8") as f:
                f.write(content)
            updated += 1
            print("✓ обновлён:", path)
        else:
            skipped += 1

print(f"\nГотово: обновлено {updated}, пропущено {skipped}, CSS добавлен на {css_added} стр.")