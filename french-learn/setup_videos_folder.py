#!/usr/bin/env python3
import os, sqlite3

VID_DIR = os.path.join("public", "media", "videos")
THUMB_DIR = os.path.join(VID_DIR, "thumbs")
os.makedirs(THUMB_DIR, exist_ok=True)

VIDEOS = [
    # slug, title, topic, duration, description
    ("society", "La société française",      "Общество",    "5:30", "Французское общество"),
    ("cities",  "Les villes de France",      "Общество",    "4:15", "Города Франции"),
    ("people",  "Les gens et les émotions",  "Люди",        "4:15", "Люди и эмоции"),
    ("animals", "Les animaux de compagnie",  "Животные",    "3:45", "Домашние животные"),
    ("food",    "La cuisine française",      "Еда",         "6:20", "Французская кухня"),
]

# README
readme = os.path.join(VID_DIR, "README.txt")
with open(readme, "w", encoding="utf-8") as f:
    f.write(
        "Папка для видеоуроков.\n\n"
        "Можно положить файлы вручную с такими именами (MP4 / WebM / MOV):\n\n"
    )
    for slug, title, topic, dur, desc in VIDEOS:
        f.write(f"  {slug}.mp4  —  {title}  [{topic}, {dur}]\n")
    f.write(
        "\nПревью (необязательно) кладите в папку thumbs/ с тем же именем:\n"
        "  thumbs/society.jpg, thumbs/cities.jpg и т.д.\n\n"
        "Также можно загрузить видео прямо из интерфейса на странице «Видеоуроки» —\n"
        "файл сохранится как video_<id>.mp4 и автоматически привяжется к уроку.\n"
    )
print("✓ README:", readme)

# Обновляем БД
if os.path.exists("app.db"):
    conn = sqlite3.connect("app.db")
    cur = conn.cursor()

    # Убрать эмодзи из иконок тем (если есть) — ставим PNG-заглушку
    cur.execute("SELECT id, icon FROM video_topics")
    for tid, icon in cur.fetchall():
        if icon and not str(icon).startswith("/"):
            cur.execute(
                "UPDATE video_topics SET icon=? WHERE id=?",
                ("/media/tools/videos.png", tid),
            )

    for slug, title, topic, dur, desc in VIDEOS:
        src = f"/media/videos/{slug}.mp4"
        cur.execute("UPDATE videos SET src=? WHERE title=?", (src, title))
        if cur.rowcount == 0:
            # если такого видео ещё нет — добавим в первую тему по названию
            cur.execute("SELECT id FROM video_topics WHERE name=?", (topic,))
            row = cur.fetchone()
            if row:
                cur.execute(
                    "INSERT INTO videos (topic_id, title, level, duration, description, src, transcript) "
                    "VALUES (?, ?, 'A2', ?, ?, ?, '[]')",
                    (row[0], title, dur, desc, src),
                )

    conn.commit()
    conn.close()
    print("✓ БД: пути videos.src обновлены на /media/videos/<slug>.mp4")
else:
    print("! app.db не найден")

# Проверка наличия файлов
print("\nСтатус файлов в public/media/videos/:")
for slug, title, *_ in VIDEOS:
    p = os.path.join(VID_DIR, f"{slug}.mp4")
    if os.path.exists(p) and os.path.getsize(p) > 0:
        print(f"  ✓ {slug}.mp4  ({os.path.getsize(p)//1024} КБ)")
    else:
        print(f"  … {slug}.mp4  — положите сюда файл для «{title}»")

print("\nГотово. Теперь можно копировать видео в public/media/videos/ или загружать через страницу.")