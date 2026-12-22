#!/usr/bin/env python3
import os, sqlite3, shutil, struct, zlib

OUT_DIR = os.path.join("public", "media", "profile")
os.makedirs(OUT_DIR, exist_ok=True)

try:
    from PIL import Image, ImageDraw
    HAS_PIL = True
except ImportError:
    HAS_PIL = False
    print("⚠ Pillow не установлен — будут скопированы существующие PNG-заглушки.")
    print("  Для уникальных иконок в стиле тестов: pip install pillow && python3 update_profile_assets.py")

# Палитра приложения (RGB)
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
GREY       = (138, 138, 138)

# ===================== БАЗА В СТИЛЕ ТЕСТОВ =====================

def soft_bg(d, c1, c2):
    W = 512
    for y in range(W):
        t = y / (W - 1)
        r = int(c1[0] * (1 - t) + c2[0] * t)
        g = int(c1[1] * (1 - t) + c2[1] * t)
        b = int(c1[2] * (1 - t) + c2[2] * t)
        d.line([(0, y), (W, y)], fill=(r, g, b))

def draw_base(c1, c2):
    im = Image.new("RGB", (512, 512), c1)
    d = ImageDraw.Draw(im)
    soft_bg(d, c1, c2)
    # Декоративные круги (как в тестах)
    d.ellipse((330, -60, 570, 180), fill=WHITE)
    d.ellipse((-80, 360, 190, 620), fill=WHITE)
    d.ellipse((345, -45, 555, 165), fill=c2)
    d.ellipse((-65, 375, 175, 605), fill=c1)
    # «Подставка»
    d.ellipse((110, 420, 402, 486), fill=GREEN_D)
    return im, d

def finish(im, name):
    im = im.resize((256, 256), Image.LANCZOS)
    im.save(os.path.join(OUT_DIR, name + ".png"), "PNG")
    print("✓", name + ".png")

# ===================== ИЛЛЮСТРАЦИИ =====================

def draw_clipboard(d, check=False):
    d.rounded_rectangle((140, 90, 372, 430), radius=34, fill=WHITE, outline=GREEN_D, width=14)
    d.rounded_rectangle((206, 58, 306, 116), radius=24, fill=GREEN_L, outline=GREEN_A, width=10)
    if check:
        d.line((196, 270, 246, 320), fill=GREEN_A, width=30)
        d.line((246, 320, 334, 218), fill=GREEN_A, width=30)
    else:
        for y in (200, 262, 324):
            d.rounded_rectangle((180, y, 210, y + 30), radius=8, fill=GREEN_L, outline=GREEN_A, width=4)
            d.line((232, y + 15, 330, y + 15), fill=GREEN_D, width=12)

def draw_cards(d):
    d.rounded_rectangle((96, 150, 300, 392), radius=34, fill=PINK, outline=GREEN_D, width=14)
    d.rounded_rectangle((204, 118, 408, 360), radius=34, fill=WHITE, outline=GREEN_A, width=14)
    for x1, y1, x2, y2 in ((244, 190, 368, 190), (244, 240, 336, 240), (244, 290, 360, 290)):
        d.line((x1, y1, x2, y2), fill=GREEN_D, width=14)

def draw_flame(d):
    d.pieslice((130, 160, 382, 440), 180, 360, fill=GOLD)
    d.polygon([(256, 60), (352, 260), (288, 350), (224, 350), (160, 260)], fill=GOLD)
    d.polygon([(256, 170), (312, 300), (256, 380), (200, 300)], fill=(246, 150, 50))
    d.polygon([(256, 250), (286, 330), (256, 380), (226, 330)], fill=WHITE)

def draw_star(d):
    import math
    cx, cy, R, r = 256, 256, 176, 76
    pts = []
    for i in range(10):
        ang = -math.pi / 2 + i * math.pi / 5
        rad = R if i % 2 == 0 else r
        pts.append((cx + rad * math.cos(ang), cy + rad * math.sin(ang)))
    d.polygon(pts, fill=GOLD, outline=GREEN_A)
    d.line(pts + [pts[0]], fill=GREEN_A, width=14)

def draw_quiz(d):
    d.ellipse((92, 92, 420, 420), fill=GREEN_L, outline=GREEN_A, width=22)
    d.arc((176, 140, 336, 300), 180, 360, fill=GREEN_A, width=24)
    d.line((256, 300, 256, 344), fill=GREEN_A, width=24)
    d.ellipse((240, 368, 272, 400), fill=GREEN_A)

def draw_hangman(d):
    d.line((96, 420, 352, 420), fill=GREEN_D, width=22)
    d.line((160, 420, 160, 96), fill=GREEN_A, width=22)
    d.line((160, 96, 340, 96), fill=GREEN_A, width=22)
    d.line((160, 160, 222, 96), fill=GREEN_A, width=16)
    d.line((320, 96, 320, 150), fill=GREEN_D, width=14)
    d.ellipse((286, 150, 354, 218), fill=PINK, outline=DARK, width=14)
    d.line((320, 218, 320, 318), fill=DARK, width=14)
    d.line((320, 250, 272, 304), fill=DARK, width=12)
    d.line((320, 250, 368, 304), fill=DARK, width=12)
    d.line((320, 318, 276, 390), fill=DARK, width=12)
    d.line((320, 318, 364, 390), fill=DARK, width=12)

def draw_wordle(d):
    colors = [GREEN_A, GOLD, GREY, GREEN_L, GREEN_A, GREY]
    size, gap = 90, 18
    total_w = 3 * size + 2 * gap
    x0 = (512 - total_w) // 2
    y0 = (512 - (2 * size + gap)) // 2
    idx = 0
    for row in range(2):
        for col in range(3):
            x = x0 + col * (size + gap)
            y = y0 + row * (size + gap)
            d.rounded_rectangle((x, y, x + size, y + size), radius=18, fill=colors[idx])
            idx += 1

def draw_crossword(d):
    grid = [
        (WHITE, WHITE, DARK),
        (WHITE, GREEN_L, WHITE),
        (DARK, WHITE, WHITE),
    ]
    size, gap = 84, 12
    total = 3 * size + 2 * gap
    x0 = (512 - total) // 2
    y0 = (512 - total) // 2
    for r in range(3):
        for c in range(3):
            x = x0 + c * (size + gap)
            y = y0 + r * (size + gap)
            col = grid[r][c]
            outline = DARK if col == DARK else GREEN_A
            d.rounded_rectangle((x, y, x + size, y + size), radius=10, fill=col, outline=outline, width=6)

def draw_flashcards(d):
    d.rounded_rectangle((108, 152, 308, 392), radius=30, fill=PINK, outline=GREEN_D, width=14)
    d.rounded_rectangle((204, 120, 404, 360), radius=30, fill=WHITE, outline=GREEN_A, width=14)
    for y, w in ((190, 130), (240, 100), (290, 120)):
        d.line((244, y, 244 + w, y), fill=GREEN_D, width=14)

def draw_phrase(d):
    d.rounded_rectangle((84, 118, 300, 272), radius=40, fill=PINK, outline=GREEN_D, width=14)
    d.polygon([(120, 260), (108, 330), (170, 272)], fill=PINK, outline=GREEN_D)
    d.rounded_rectangle((212, 240, 428, 394), radius=40, fill=GREEN_L, outline=GREEN_A, width=14)
    d.polygon([(380, 384), (398, 444), (336, 394)], fill=GREEN_L, outline=GREEN_A)
    for cx in (150, 192, 234):
        d.ellipse((cx - 14, 180, cx + 14, 208), fill=WHITE, outline=GREEN_A, width=4)
    for cx in (278, 320, 362):
        d.ellipse((cx - 14, 302, cx + 14, 330), fill=WHITE, outline=GREEN_A, width=4)

def draw_default_badge(d):
    d.ellipse((88, 88, 424, 424), fill=PINK, outline=GREEN_D, width=22)
    d.ellipse((176, 176, 336, 336), fill=GREEN_L, outline=GREEN_A, width=14)
    d.ellipse((232, 232, 280, 280), fill=WHITE, outline=GREEN_A, width=6)

def draw_medal(d, symbol):
    d.polygon([(170, 60), (256, 212), (342, 60), (296, 60), (256, 152), (216, 60)], fill=RED)
    d.ellipse((132, 180, 380, 428), fill=GOLD, outline=GREEN_A, width=20)
    if symbol == "check":
        d.line((196, 300, 244, 348), fill=WHITE, width=28)
        d.line((244, 348, 320, 254), fill=WHITE, width=28)
    elif symbol == "words":
        d.rounded_rectangle((200, 264, 312, 356), radius=12, fill=WHITE, outline=GREEN_A, width=6)
        d.line((222, 292, 290, 292), fill=GREEN_A, width=12)
        d.line((222, 326, 274, 326), fill=GREEN_A, width=12)
    elif symbol == "flame":
        d.polygon([(256, 238), (304, 330), (256, 382), (208, 330)], fill=WHITE)
    else:
        d.ellipse((224, 284, 288, 348), fill=WHITE, outline=GREEN_A, width=6)

def draw_camera(d):
    d.rounded_rectangle((76, 172, 436, 388), radius=54, fill=WHITE, outline=GREEN_A, width=18)
    d.polygon([(166, 172), (206, 112), (306, 112), (346, 172)], fill=GREEN_L, outline=GREEN_A, width=12)
    d.ellipse((188, 212, 324, 348), fill=PINK, outline=GREEN_A, width=18)
    d.ellipse((232, 256, 280, 304), fill=GREEN_A)
    d.rounded_rectangle((360, 196, 408, 228), radius=8, fill=GOLD, outline=GREEN_A, width=4)

# ===================== ГЕНЕРАЦИЯ =====================

if HAS_PIL:
    def gen(name, c1, c2, fn, *args):
        im, d = draw_base(c1, c2)
        fn(d, *args)
        finish(im, name)

    # Статистика
    gen("stat-tests", PINK, GREEN_L, draw_clipboard, True)
    gen("stat-words", PINK, GREEN_L, draw_cards)
    gen("stat-streak", PINK_DEEP, PINK, draw_flame)
    gen("stat-points", GREEN_L, CREAM, draw_star)

    # Активность
    gen("act-test", GREEN_L, PINK, draw_clipboard, False)
    gen("act-quiz", PINK, PINK_DEEP, draw_quiz)
    gen("act-hangman", GREEN_L, CREAM, draw_hangman)
    gen("act-wordle", GREEN_L, PINK, draw_wordle)
    gen("act-crossword", PINK, GREEN_L, draw_crossword)
    gen("act-flashcards", PINK_DEEP, CREAM, draw_flashcards)
    gen("act-phrase-game", GREEN_L, PINK_DEEP, draw_phrase)
    gen("act-default", PINK, GREEN_L, draw_default_badge)

    # Достижения
    gen("ach-test", PINK, GREEN_L, draw_medal, "check")
    gen("ach-words", PINK, GREEN_L, draw_medal, "words")
    gen("ach-streak", PINK_DEEP, PINK, draw_medal, "flame")
    gen("ach-default", GREEN_L, CREAM, draw_medal, "default")

    # Кнопка редактирования / аватар
    gen("icon-edit", GREEN_L, CREAM, draw_camera)
    gen("edit-avatar", PINK, GREEN_L, draw_camera)
else:
    FALLBACK = {
        "stat-tests": "tests.png", "stat-words": "flashcards.png",
        "stat-streak": "quezzes.png", "stat-points": "games.png",
        "act-test": "tests.png", "act-quiz": "quezzes.png",
        "act-hangman": "games.png", "act-wordle": "games.png",
        "act-crossword": "games.png", "act-flashcards": "flashcards.png",
        "act-phrase-game": "phrases.png", "act-default": "tests.png",
        "ach-test": "tests.png", "ach-words": "flashcards.png",
        "ach-streak": "quezzes.png", "ach-default": "games.png",
        "icon-edit": "speakers.png", "edit-avatar": "speakers.png",
    }

    def write_1x1_png(path, color=(246, 226, 233)):
        w = h = 1
        raw = b"\x00" + bytes(color)
        def chunk(tag, data):
            return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xffffffff)
        sig = b"\x89PNG\r\n\x1a\n"
        ihdr = struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)
        png = sig + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b"")
        with open(path, "wb") as f:
            f.write(png)

    for name, src_name in FALLBACK.items():
        dst = os.path.join(OUT_DIR, name + ".png")
        copied = False
        for base in ("public/media/tools", "public/media/tests"):
            src = os.path.join(base, src_name)
            if os.path.exists(src):
                shutil.copyfile(src, dst)
                copied = True
                print("✓ fallback:", name + ".png <-", src)
                break
        if not copied:
            write_1x1_png(dst)
            print("✓ placeholder:", name + ".png")

# ===================== БД: иконки достижений =====================

if os.path.exists("app.db"):
    conn = sqlite3.connect("app.db")
    cur = conn.cursor()
    try:
        cur.execute("UPDATE achievements SET icon='/media/profile/ach-test.png' WHERE title LIKE '%тест%'")
        cur.execute("UPDATE achievements SET icon='/media/profile/ach-words.png' WHERE title LIKE '%слов%'")
        cur.execute("UPDATE achievements SET icon='/media/profile/ach-streak.png' WHERE title LIKE '%дн%' OR title LIKE '%подряд%'")
        cur.execute("UPDATE achievements SET icon='/media/profile/ach-default.png' WHERE icon IS NULL OR icon NOT LIKE '/media/%'")
        conn.commit()
        print("✓ achievements.icon обновлены на PNG")
    except sqlite3.Error as e:
        print("… achievements не обновлены:", e)
    conn.close()

print("\nГотово: иконки профиля в public/media/profile/ (в стиле тестов, 256×256 PNG).")