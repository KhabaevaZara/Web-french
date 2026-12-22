#!/usr/bin/env python3
import os, sqlite3, json, shutil, zlib, struct

try:
    from PIL import Image, ImageDraw
    HAS_PIL = True
except ImportError:
    HAS_PIL = False
    print("⚠ Pillow не установлен — будут использованы существующие PNG из /media/tools и /media/games.")
    print("  Для красивых уникальных PNG: pip install pillow && python3 update_tests_png.py")

ROOT_PUBLIC = "public"
OUT_DIR = os.path.join(ROOT_PUBLIC, "media", "tests")
os.makedirs(OUT_DIR, exist_ok=True)

# Удаляем старые SVG
for fn in os.listdir(OUT_DIR):
    if fn.endswith(".svg"):
        try:
            os.remove(os.path.join(OUT_DIR, fn))
        except OSError:
            pass

# Палитра приложения
PINK       = (246, 226, 233)
PINK_DEEP  = (234, 194, 207)
CREAM      = (254, 250, 243)
GREEN_L    = (184, 207, 179)
GREEN_D    = (132, 162, 130)
GREEN_A    = (90, 128, 83)
DARK       = (43, 58, 45)
GOLD       = (232, 168, 56)
RED        = (209, 73, 91)
WHITE      = (255, 255, 255)

def rr(d, box, r, fill, outline=None, width=1):
    d.rounded_rectangle(box, radius=r, fill=fill, outline=outline, width=width)

def soft_bg(img_draw, c1, c2):
    # диагональный градиент на 512x512
    W = 512
    for y in range(W):
        t = y / (W - 1)
        r = int(c1[0] * (1 - t) + c2[0] * t)
        g = int(c1[1] * (1 - t) + c2[1] * t)
        b = int(c1[2] * (1 - t) + c2[2] * t)
        img_draw.line([(0, y), (W, y)], fill=(r, g, b))

def draw_base(c1, c2):
    im = Image.new("RGB", (512, 512), c1)
    d = ImageDraw.Draw(im)
    soft_bg(d, c1, c2)
    # декоративные круги
    d.ellipse((330, -60, 570, 180), fill=WHITE)
    d.ellipse((-80, 360, 190, 620), fill=WHITE)
    # лёгкая прозрачность через повторный круг
    d.ellipse((345, -45, 555, 165), fill=c2)
    d.ellipse((-65, 375, 175, 605), fill=c1)
    # нижняя «подставка»
    d.ellipse((110, 420, 402, 486), fill=(132, 162, 130))
    return im, d

def finish(im, name):
    im = im.resize((256, 256), Image.LANCZOS)
    im.save(os.path.join(OUT_DIR, f"{name}.png"), "PNG")
    print("✓", name + ".png")

# ---------- Иллюстрации тестов ----------
def gen_test_icons():
    # 1. present
    im, d = draw_base(PINK, GREEN_L)
    d.ellipse((150, 90, 362, 302), fill=WHITE, outline=GREEN_A, width=10)
    d.line((256, 196, 256, 130), fill=GREEN_A, width=12)
    d.line((256, 196, 318, 220), fill=GREEN_A, width=12)
    d.ellipse((244, 184, 268, 208), fill=GOLD)
    rr(d, (90, 340, 422, 440), 28, WHITE, GREEN_D, 6)
    d.ellipse((130, 368, 170, 408), fill=PINK_DEEP)
    d.line((200, 388, 360, 388), fill=GREEN_D, width=14)
    finish(im, "present")

    # 2. passe
    im, d = draw_base(PINK_DEEP, PINK)
    d.polygon([(190, 120), (322, 120), (322, 170), (256, 200), (190, 170)], fill=WHITE, outline=GREEN_A)
    d.polygon([(190, 390), (322, 390), (322, 340), (256, 310), (190, 340)], fill=WHITE, outline=GREEN_A)
    d.rectangle((190, 168, 322, 342), outline=GREEN_A, width=8)
    d.ellipse((216, 230, 296, 290), fill=GOLD)
    d.arc((130, 190, 380, 320), 20, 160, fill=GREEN_A, width=10)
    finish(im, "passe")

    # 3. imparfait
    im, d = draw_base(GREEN_L, PINK)
    rr(d, (110, 120, 402, 380), 28, WHITE, GREEN_D, 8)
    rr(d, (132, 142, 380, 300), 18, PINK_DEEP)
    d.ellipse((240, 180, 330, 270), fill=GOLD)
    d.polygon([(140, 360), (230, 280), (320, 360)], fill=GREEN_D)
    d.polygon([(280, 360), (350, 300), (395, 360)], fill=GREEN_A)
    finish(im, "imparfait")

    # 4. futur
    im, d = draw_base(PINK, PINK_DEEP)
    d.polygon([(256, 90), (340, 260), (300, 260), (300, 400), (212, 400), (212, 260), (172, 260)], fill=WHITE, outline=GREEN_A, width=8)
    d.ellipse((226, 200, 286, 260), fill=GREEN_L, outline=GREEN_A, width=6)
    d.polygon([(206, 360), (170, 420), (230, 400)], fill=GOLD)
    d.polygon([(306, 360), (342, 420), (282, 400)], fill=GOLD)
    finish(im, "futur")

    # 5. articles
    im, d = draw_base(GREEN_L, CREAM)
    for i, (x, col) in enumerate([(80, PINK_DEEP), (196, GREEN_L), (312, WHITE)]):
        rr(d, (x, 150, x + 110, 380), 20, col, GREEN_A, 6)
        d.ellipse((x + 35, 180, x + 75, 220), fill=GREEN_A)
    finish(im, "articles")

    # 6. pronoms
    im, d = draw_base(PINK, GREEN_L)
    for x, y, r in [(170, 180, 50), (256, 150, 56), (342, 180, 50)]:
        d.ellipse((x - r, y - r, x + r, y + r), fill=WHITE, outline=GREEN_A, width=8)
        d.ellipse((x - 16, y - 10, x - 4, y + 2), fill=GREEN_A)
        d.ellipse((x + 4, y - 10, x + 16, y + 2), fill=GREEN_A)
        d.arc((x - 20, y + 2, x + 20, y + 34), 15, 165, fill=GREEN_A, width=6)
        rr(d, (x - 62, y + 62, x + 62, y + 180), 36, PINK_DEEP if x != 256 else GREEN_L, GREEN_A, 6)
    finish(im, "pronoms")

    # 7. negation
    im, d = draw_base(PINK_DEEP, GREEN_L)
    d.ellipse((130, 110, 382, 362), fill=WHITE, outline=RED, width=14)
    d.line((180, 160, 332, 312), fill=RED, width=18)
    d.line((332, 160, 180, 312), fill=RED, width=18)
    finish(im, "negation")

    # 8. questions
    im, d = draw_base(GREEN_L, PINK_DEEP)
    d.ellipse((140, 100, 372, 332), fill=WHITE, outline=GREEN_A, width=12)
    d.arc((205, 150, 307, 250), 180, 420, fill=GREEN_A, width=16)
    d.line((256, 250, 256, 288), fill=GREEN_A, width=16)
    d.ellipse((244, 300, 268, 324), fill=GOLD)
    finish(im, "questions")

    # 9. base
    im, d = draw_base(PINK, GREEN_L)
    rr(d, (80, 120, 360, 260), 42, WHITE, GREEN_A, 8)
    d.polygon([(140, 260), (180, 320), (200, 260)], fill=WHITE, outline=GREEN_A)
    rr(d, (170, 250, 430, 390), 42, GREEN_L, GREEN_A, 8)
    d.polygon([(360, 390), (400, 450), (410, 390)], fill=GREEN_L, outline=GREEN_A)
    finish(im, "base")

    # 10. food
    im, d = draw_base(PINK, PINK_DEEP)
    # круассан
    d.pieslice((100, 160, 300, 380), 180, 360, fill=GOLD, outline=GREEN_A, width=6)
    d.arc((150, 200, 260, 340), 180, 360, fill=GREEN_D, width=6)
    # чашка
    rr(d, (280, 240, 420, 380), 24, WHITE, GREEN_A, 8)
    d.arc((370, 270, 450, 350), 270, 90, fill=GREEN_A, width=8)
    d.ellipse((300, 258, 400, 300), fill=PINK_DEEP)
    finish(im, "food")

    # 11. travel
    im, d = draw_base(GREEN_L, PINK)
    d.polygon([(90, 260), (420, 170), (300, 340), (250, 290)], fill=WHITE, outline=GREEN_A)
    d.polygon([(250, 290), (220, 390), (285, 350)], fill=PINK_DEEP, outline=GREEN_A)
    d.ellipse((350, 100, 430, 180), fill=GOLD)
    finish(im, "travel")

    # 12. family
    im, d = draw_base(PINK_DEEP, GREEN_L)
    d.polygon([(256, 120), (420, 250), (92, 250)], fill=GREEN_D, outline=GREEN_A)
    rr(d, (120, 250, 392, 420), 16, WHITE, GREEN_A, 8)
    d.ellipse((230, 300, 282, 352), fill=RED)
    finish(im, "family")

    # 13. numbers
    im, d = draw_base(GREEN_L, CREAM)
    for i, (x, y, col) in enumerate([(110, 180, PINK_DEEP), (210, 120, GREEN_L), (310, 200, GOLD)]):
        rr(d, (x, y, x + 100, y + 130), 20, col, GREEN_A, 8)
        d.ellipse((x + 38, y + 35, x + 62, y + 59), fill=GREEN_A)
        d.ellipse((x + 38, y + 75, x + 62, y + 99), fill=GREEN_A)
    finish(im, "numbers")

    # 14. colors
    im, d = draw_base(PINK, PINK_DEEP)
    d.ellipse((130, 120, 390, 380), fill=WHITE, outline=GREEN_A, width=10)
    for cx, cy, col in [(200, 190, PINK_DEEP), (256, 160, GOLD), (312, 190, GREEN_L), (220, 250, GREEN_D), (290, 250, RED)]:
        d.ellipse((cx - 28, cy - 28, cx + 28, cy + 28), fill=col, outline=WHITE, width=4)
    d.ellipse((238, 250, 282, 294), fill=WHITE)
    finish(im, "colors")

    # 15. verbs
    im, d = draw_base(GREEN_L, PINK_DEEP)
    d.ellipse((226, 110, 286, 170), fill=WHITE, outline=GREEN_A, width=8)
    d.line((256, 175, 230, 280), fill=GREEN_A, width=18)
    d.line((230, 280, 180, 380), fill=GREEN_A, width=16)
    d.line((230, 280, 310, 370), fill=GREEN_A, width=16)
    d.line((240, 200, 150, 240), fill=GREEN_A, width=14)
    d.line((270, 200, 360, 150), fill=GREEN_A, width=14)
    d.line((100, 150, 160, 150), fill=GOLD, width=10)
    finish(im, "verbs")

    # 16. listen_cafe
    im, d = draw_base(PINK, GREEN_L)
    d.arc((150, 110, 362, 320), 180, 360, fill=GREEN_A, width=22)
    rr(d, (126, 210, 180, 320), 22, GREEN_D)
    rr(d, (332, 210, 386, 320), 22, GREEN_D)
    rr(d, (190, 270, 322, 390), 20, WHITE, GREEN_A, 8)
    d.arc((300, 300, 370, 370), 270, 90, fill=GREEN_A, width=8)
    d.ellipse((210, 286, 302, 320), fill=PINK_DEEP)
    finish(im, "listen_cafe")

    # 17. listen_air
    im, d = draw_base(GREEN_L, PINK)
    d.arc((130, 100, 382, 340), 180, 360, fill=GREEN_A, width=20)
    rr(d, (108, 200, 160, 310), 20, GREEN_D)
    rr(d, (352, 200, 404, 310), 20, GREEN_D)
    d.polygon([(190, 320), (350, 270), (300, 360), (265, 330)], fill=WHITE, outline=GREEN_A)
    d.polygon([(265, 330), (245, 395), (285, 370)], fill=PINK_DEEP, outline=GREEN_A)
    finish(im, "listen_air")

    # 18. listen_intro
    im, d = draw_base(PINK_DEEP, GREEN_L)
    d.arc((130, 100, 382, 340), 180, 360, fill=GREEN_A, width=20)
    rr(d, (108, 200, 160, 310), 20, GREEN_D)
    rr(d, (352, 200, 404, 310), 20, GREEN_D)
    rr(d, (140, 290, 300, 390), 24, WHITE, GREEN_A, 8)
    rr(d, (230, 230, 390, 330), 24, PINK, GREEN_A, 8)
    finish(im, "listen_intro")

    # 19. listen_hotel
    im, d = draw_base(GREEN_L, CREAM)
    d.arc((130, 100, 382, 340), 180, 360, fill=GREEN_A, width=20)
    rr(d, (108, 200, 160, 310), 20, GREEN_D)
    rr(d, (352, 200, 404, 310), 20, GREEN_D)
    rr(d, (190, 190, 322, 410), 14, WHITE, GREEN_A, 8)
    for wy in (230, 290, 350):
        d.rectangle((225, wy, 287, wy + 30), fill=GREEN_L, outline=GREEN_A)
    d.polygon([(190, 190), (256, 140), (322, 190)], fill=PINK_DEEP, outline=GREEN_A)
    d.ellipse((246, 120, 266, 140), fill=GOLD)
    finish(im, "listen_hotel")

# ---------- Иконки категорий и мета ----------
def gen_small_icons():
    # cat-all
    im = Image.new("RGB", (128, 128), CREAM)
    d = ImageDraw.Draw(im)
    rr(d, (14, 14, 114, 114), 26, PINK)
    for x, y in [(34, 34), (74, 34), (34, 74), (74, 74)]:
        rr(d, (x, y, x + 22, y + 22), 6, GREEN_A)
    im.save(os.path.join(OUT_DIR, "cat-all.png"))
    print("✓ cat-all.png")

    # cat-grammar
    im = Image.new("RGB", (128, 128), CREAM)
    d = ImageDraw.Draw(im)
    rr(d, (10, 10, 118, 118), 26, GREEN_L)
    d.polygon([(30, 40), (64, 28), (64, 92), (30, 80)], fill=WHITE, outline=GREEN_A)
    d.polygon([(98, 40), (64, 28), (64, 92), (98, 80)], fill=PINK, outline=GREEN_A)
    im.save(os.path.join(OUT_DIR, "cat-grammar.png"))
    print("✓ cat-grammar.png")

    # cat-vocabulary
    im = Image.new("RGB", (128, 128), CREAM)
    d = ImageDraw.Draw(im)
    rr(d, (10, 10, 118, 118), 26, PINK)
    rr(d, (28, 24, 100, 66), 10, WHITE, GREEN_A, 3)
    rr(d, (28, 62, 100, 104), 10, GREEN_L, GREEN_A, 3)
    d.line((38, 44, 84, 44), fill=GREEN_A, width=4)
    d.line((38, 82, 84, 82), fill=GREEN_A, width=4)
    im.save(os.path.join(OUT_DIR, "cat-vocabulary.png"))
    print("✓ cat-vocabulary.png")

    # cat-listening
    im = Image.new("RGB", (128, 128), CREAM)
    d = ImageDraw.Draw(im)
    rr(d, (10, 10, 118, 118), 26, GREEN_L)
    d.arc((26, 22, 102, 94), 180, 360, fill=GREEN_A, width=8)
    rr(d, (22, 54, 40, 86), 8, GREEN_A)
    rr(d, (88, 54, 106, 86), 8, GREEN_A)
    im.save(os.path.join(OUT_DIR, "cat-listening.png"))
    print("✓ cat-listening.png")

    # meta-questions
    im = Image.new("RGB", (64, 64), (0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle((14, 10, 50, 54), fill=GREEN_A)
    d.rectangle((18, 14, 46, 50), fill=WHITE)
    for y in (22, 30, 38):
        d.line((22, y, 42, y), fill=GREEN_A, width=2)
    im.save(os.path.join(OUT_DIR, "meta-questions.png"))
    print("✓ meta-questions.png")

    # meta-time
    im = Image.new("RGB", (64, 64), (0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse((8, 8, 56, 56), fill=WHITE, outline=GREEN_A, width=4)
    d.line((32, 32, 32, 16), fill=GREEN_A, width=4)
    d.line((32, 32, 44, 38), fill=GREEN_A, width=4)
    im.save(os.path.join(OUT_DIR, "meta-time.png"))
    print("✓ meta-time.png")

    # meta-attempts
    im = Image.new("RGB", (64, 64), (0, 0, 0))
    d = ImageDraw.Draw(im)
    d.arc((10, 14, 54, 52), 30, 300, fill=GREEN_A, width=6)
    d.polygon([(48, 12), (58, 24), (42, 26)], fill=GREEN_A)
    im.save(os.path.join(OUT_DIR, "meta-attempts.png"))
    print("✓ meta-attempts.png")

    # meta-best (кубок)
    im = Image.new("RGB", (64, 64), (0, 0, 0))
    d = ImageDraw.Draw(im)
    d.pieslice((14, 8, 50, 40), 0, 180, fill=GOLD)
    d.rectangle((28, 34, 36, 46), fill=GOLD)
    d.rectangle((18, 46, 46, 54), fill=GOLD)
    d.arc((8, 14, 22, 30), 90, 270, fill=GOLD, width=4)
    d.arc((42, 14, 56, 30), 270, 90, fill=GOLD, width=4)
    im.save(os.path.join(OUT_DIR, "meta-best.png"))
    print("✓ meta-best.png")

def fallback_copy():
    mapping = {
        "present": "alphabet.png", "passe": "tests.png", "imparfait": "videos.png",
        "futur": "games.png", "articles": "phrases.png", "pronoms": "speakers.png",
        "negation": "tests.png", "questions": "quezzes.png", "base": "flashcards.png",
        "food": "flashcards.png", "travel": "videos.png", "family": "speakers.png",
        "numbers": "tests.png", "colors": "flashcards.png", "verbs": "games.png",
        "listen_cafe": "audio.png", "listen_air": "audio.png",
        "listen_intro": "voic.png", "listen_hotel": "audio.png",
        "cat-all": "tests.png", "cat-grammar": "alphabet.png",
        "cat-vocabulary": "flashcards.png", "cat-listening": "audio.png",
        "meta-questions": "tests.png", "meta-time": "tests.png",
        "meta-attempts": "games.png", "meta-best": "quezzes.png",
    }
    for name, src_name in mapping.items():
        dst = os.path.join(OUT_DIR, name + ".png")
        src = os.path.join(ROOT_PUBLIC, "media", "tools", src_name)
        if os.path.exists(src):
            shutil.copyfile(src, dst)
        else:
            # минимальный валидный 1x1 PNG fallback
            raw = b"\x89PNG\r\n\x1a\n" + struct.pack(">I", 13) + b"IHDR" + struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0) + struct.pack(">I", 0) + struct.pack(">I", 12) + b"IDAT" + zlib.compress(b"\x00\x84\xa2\x82") + struct.pack(">I", 0) + struct.pack(">I", 0) + b"IEND" + struct.pack(">I", 0)
            with open(dst, "wb") as f:
                f.write(raw)
        print("✓ fallback:", name + ".png")

if HAS_PIL:
    gen_test_icons()
    gen_small_icons()
else:
    fallback_copy()

# ================= БД =================
conn = sqlite3.connect("app.db")
cur = conn.cursor()

# На всякий случай колонки
cols = [r[1] for r in cur.execute("PRAGMA table_info(tests)").fetchall()]
for col, ctype in [("description", "TEXT"), ("icon", "TEXT")]:
    if col not in cols:
        cur.execute(f"ALTER TABLE tests ADD COLUMN {col} {ctype}")

SLUGS = {
    "Présent de l'indicatif": "present",
    "Passé composé": "passe",
    "Imparfait": "imparfait",
    "Futur simple": "futur",
    "Артикли: le, la, un, une, des": "articles",
    "Личные местоимения": "pronoms",
    "Отрицание ne... pas": "negation",
    "Вопросы и вопросительные слова": "questions",
    "Базовые слова": "base",
    "Еда и напитки": "food",
    "Путешествия и транспорт": "travel",
    "Семья и люди": "family",
    "Числа и время": "numbers",
    "Цвета и одежда": "colors",
    "Глаголы действия": "verbs",
    "Аудирование: В кафе": "listen_cafe",
    "Аудирование: В аэропорту": "listen_air",
    "Аудирование: Знакомство": "listen_intro",
    "Аудирование: В отеле": "listen_hotel",
}

for title, slug in SLUGS.items():
    cur.execute(
        "UPDATE tests SET icon = ? WHERE title = ?",
        (f"/media/tests/{slug}.png", title),
    )

# Удаляем устаревшие попытки, у которых total не совпадает с текущим числом вопросов
cur.execute("""
    DELETE FROM test_attempts
    WHERE total != (
        SELECT COUNT(*) FROM test_questions q WHERE q.test_id = test_attempts.test_id
    )
""")
deleted = cur.rowcount
print(f"✓ удалено несовместимых test_attempts: {deleted}")

conn.commit()
conn.close()
print("\nГотово: PNG-картинки сгенерированы, tests.icon обновлены на .png.")