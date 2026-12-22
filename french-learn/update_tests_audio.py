#!/usr/bin/env python3
import sqlite3, os

conn = sqlite3.connect("app.db")
cur = conn.cursor()

cols = [r[1] for r in cur.execute("PRAGMA table_info(tests)").fetchall()]
if "audio_src" not in cols:
    cur.execute("ALTER TABLE tests ADD COLUMN audio_src TEXT")
    print("added column: audio_src")

UPDATES = {
    "Аудирование: В кафе": "/media/audio/cafe.mp3",
    "Аудирование: В аэропорту": "/media/audio/aeroport.mp3",
    "Аудирование: Знакомство": "/media/audio/intro.mp3",
    "Аудирование: В отеле": "/media/audio/hotel.mp3",
}

for title, src in UPDATES.items():
    cur.execute("UPDATE tests SET audio_src=? WHERE title=?", (src, title))
    full = os.path.join("public", src.lstrip("/"))
    mark = "✓ файл есть" if os.path.exists(full) else "… файла нет (будет озвучка через Web Speech API)"
    print(f"✓ {title} → {src}  [{mark}]")

conn.commit()
conn.close()
print("\nГотово.")