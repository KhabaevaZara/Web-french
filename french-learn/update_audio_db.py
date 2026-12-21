#!/usr/bin/env python3
import sqlite3, json

conn = sqlite3.connect("app.db")
cur = conn.cursor()

# 1. Добавить колонки, если их нет
cols = [r[1] for r in cur.execute("PRAGMA table_info(audio_tracks)").fetchall()]
for col, coltype in [
    ("description", "TEXT"),
    ("translation", "TEXT"),
    ("vocab", "TEXT"),
]:
    if col not in cols:
        cur.execute(f"ALTER TABLE audio_tracks ADD COLUMN {col} {coltype}")
        print("added column:", col)

# 2. Заполнить данные по 3 трекам
tracks = [
    (
        1,
        "Простой диалог о заказе кофе в кафе. Отработка вежливых формул: «je voudrais», «s'il vous plaît», «sans sucre».",
        json.dumps([
            "— Здравствуйте, я хотел бы кофе, пожалуйста.",
            "— Очень хорошо, месье. С сахаром?",
            "— Нет, спасибо, без сахара."
        ], ensure_ascii=False),
        json.dumps([
            {"fr": "un café", "ru": "кофе", "ipa": "[œ̃ kafe]"},
            {"fr": "je voudrais", "ru": "я хотел(а) бы", "ipa": "[ʒə vudʁɛ]"},
            {"fr": "s'il vous plaît", "ru": "пожалуйста", "ipa": "[sil vu plɛ]"},
            {"fr": "avec du sucre", "ru": "с сахаром", "ipa": "[avɛk dy sykʁ]"},
            {"fr": "sans", "ru": "без", "ipa": "[sɑ̃]"}
        ], ensure_ascii=False),
    ),
    (
        2,
        "Ориентация в аэропорту: как найти выход на посадку и пройти контроль безопасности.",
        json.dumps([
            "— Здравствуйте, где выход на посадку 12?",
            "— Он справа, после контроля безопасности."
        ], ensure_ascii=False),
        json.dumps([
            {"fr": "la porte d'embarquement", "ru": "выход на посадку", "ipa": "[la pɔʁt dɑ̃baʁkəmɑ̃]"},
            {"fr": "à droite", "ru": "справа", "ipa": "[a dʁwat]"},
            {"fr": "le contrôle de sécurité", "ru": "контроль безопасности", "ipa": "[lə kɔ̃tʁol də sekyʁite]"},
            {"fr": "où est… ?", "ru": "где находится…?", "ipa": "[u ɛ]"}
        ], ensure_ascii=False),
    ),
    (
        3,
        "Как представиться, спросить имя собеседника и ответить «меня зовут…».",
        json.dumps([
            "— Как тебя зовут?",
            "— Меня зовут Мари. А тебя?",
            "— А я Пьер."
        ], ensure_ascii=False),
        json.dumps([
            {"fr": "s'appeler", "ru": "зваться", "ipa": "[saple]"},
            {"fr": "et toi ?", "ru": "а ты?", "ipa": "[e twa]"},
            {"fr": "moi, c'est…", "ru": "меня зовут…", "ipa": "[mwa sɛ]"},
            {"fr": "enchanté(e)", "ru": "очень приятно", "ipa": "[ɑ̃ʃɑ̃te]"}
        ], ensure_ascii=False),
    ),
]

for tid, desc, trans, vocab in tracks:
    cur.execute(
        "UPDATE audio_tracks SET description=?, translation=?, vocab=? WHERE id=?",
        (desc, trans, vocab, tid)
    )

conn.commit()
conn.close()
print("✓ audio_tracks обновлена (description, translation, vocab)")