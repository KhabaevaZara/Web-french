#!/usr/bin/env python3
import sqlite3

conn = sqlite3.connect("app.db")
cur = conn.cursor()

# 1. Добавить колонки description и icon в tests, если их нет
cols = [r[1] for r in cur.execute("PRAGMA table_info(tests)").fetchall()]
for col, ctype in [("description", "TEXT"), ("icon", "TEXT")]:
    if col not in cols:
        cur.execute(f"ALTER TABLE tests ADD COLUMN {col} {ctype}")
        print("added column:", col)

# 2. Данные: (title, category, level, icon, description, questions)
# Вопросы: (text, options_json, correct_index)
TESTS = [
    (
        "Présent de l'indicatif", "grammar", "A1", "📝",
        "Спряжение основных глаголов I и II групп в настоящем времени.",
        [
            ("Je ___ français.", ["parle", "parles", "parlons", "parlent"], 0),
            ("Tu ___ à Paris.", ["habite", "habites", "habitent", "habitez"], 1),
            ("Nous ___ étudiants.", ["êtes", "sont", "sommes", "est"], 2),
            ("Ils ___ le café le matin.", ["boit", "buvons", "boivent", "bois"], 2),
            ("Vous ___ au cinéma ce soir.", ["allez", "allons", "vont", "vas"], 0),
            ("Elle ___ ses devoirs.", ["fais", "fait", "faisons", "font"], 1),
        ],
    ),
    (
        "Passé composé", "grammar", "A2", "⏳",
        "Выбор вспомогательного глагола avoir/être и согласование причастий.",
        [
            ("Hier, j'___ mangé une pomme.", ["ai", "as", "a", "avons"], 0),
            ("Elle ___ allée au cinéma.", ["a", "est", "sont", "as"], 1),
            ("Nous ___ visité le musée.", ["sommes", "avons", "avez", "ont"], 1),
            ("Ils ___ partis très tôt.", ["ont", "sont", "avez", "est"], 1),
            ("Tu ___ fini ton travail ?", ["as", "es", "a", "avons"], 0),
        ],
    ),
    (
        "Imparfait", "grammar", "B1", "📖",
        "Образование и употребление прошедшего незавершённого времени.",
        [
            ("Quand j'étais petit, je ___ au parc chaque jour.", ["allais", "vais", "suis allé", "irai"], 0),
            ("Il ___ beau hier.", ["faisait", "fait", "a fait", "fera"], 0),
            ("Nous ___ souvent à la plage en été.", ["allions", "allons", "sommes allés", "irons"], 0),
            ("Vous ___ le français à l'école ?", ["appreniez", "apprenez", "avez appris", "apprendrez"], 0),
        ],
    ),
    (
        "Артикли: le, la, un, une, des", "grammar", "A1", "🔤",
        "Определённые и неопределённые артикли, род и число существительных.",
        [
            ("J'ai ___ chat et deux chiens.", ["un", "une", "le", "des"], 0),
            ("___ livre est sur la table.", ["Le", "La", "Un", "Les"], 0),
            ("Elle achète ___ pommes au marché.", ["des", "un", "le", "la"], 0),
            ("Voici ___ amie de Marie.", ["une", "un", "le", "les"], 0),
            ("Je préfère ___ café sans sucre.", ["le", "un", "la", "les"], 0),
        ],
    ),
    (
        "Базовые слова", "vocabulary", "A1", "🧩",
        "Приветствия, вежливые слова и повседневные выражения.",
        [
            ("« Bonjour » — это…", ["пока", "привет", "здравствуйте", "спасибо"], 2),
            ("« Merci » — это…", ["пожалуйста", "спасибо", "извините", "до свидания"], 1),
            ("« Au revoir » — это…", ["доброе утро", "до свидания", "спокойной ночи", "привет"], 1),
            ("« S'il vous plaît » — это…", ["извините", "пожалуйста", "спасибо", "здравствуйте"], 1),
            ("« Excusez-moi » — это…", ["извините", "добро пожаловать", "до встречи", "добрый вечер"], 0),
        ],
    ),
    (
        "Еда и напитки", "vocabulary", "A2", "🥐",
        "Лексика кафе, ресторана и продуктового магазина.",
        [
            ("« le pain » — это…", ["сыр", "хлеб", "вода", "суп"], 1),
            ("« le fromage » — это…", ["хлеб", "молоко", "сыр", "масло"], 2),
            ("« une baguette » — это…", ["круассан", "багет", "пирожное", "бутерброд"], 1),
            ("« le petit-déjeuner » — это…", ["обед", "ужин", "завтрак", "перекус"], 2),
            ("« une boisson » — это…", ["блюдо", "напиток", "десерт", "закуска"], 1),
        ],
    ),
    (
        "Путешествия и транспорт", "vocabulary", "B1", "✈️",
        "Вокзал, аэропорт, отель и дорожные ситуации.",
        [
            ("« la gare » — это…", ["аэропорт", "вокзал", "порт", "остановка"], 1),
            ("« un billet aller-retour » — это…", ["билет в одну сторону", "билет туда-обратно", "багаж", "посадочный талон"], 1),
            ("« la porte d'embarquement » — это…", ["выход на посадку", "зал ожидания", "таможня", "багажная лента"], 0),
            ("« réserver une chambre » — это…", ["оплатить счёт", "забронировать номер", "заказать такси", "взять билет"], 1),
            ("« le contrôle de sécurité » — это…", ["проверка билетов", "контроль безопасности", "паспортный контроль", "выдача багажа"], 1),
        ],
    ),
    (
        "Аудирование: В кафе", "listening", "A1", "🎧",
        "Диалог: — Bonjour, je voudrais un café, s'il vous plaît. — Très bien, monsieur. Avec du sucre ? — Non merci, sans sucre.",
        [
            ("Что заказывает клиент?", ["чай", "кофе", "круассан", "воду"], 1),
            ("С сахаром или без сахара?", ["с сахаром", "без сахара", "с молоком", "с лимоном"], 1),
            ("Как официант обращается к клиенту?", ["мадам", "месье", "мадемуазель", "друг"], 1),
        ],
    ),
    (
        "Аудирование: В аэропорту", "listening", "A2", "🛫",
        "Диалог: — Bonjour, où est la porte d'embarquement 12 ? — Elle est à droite, après le contrôle de sécurité.",
        [
            ("Что ищет пассажир?", ["выход на посадку 12", "багажную ленту", "кассу", "такси"], 0),
            ("Где находится выход?", ["слева", "справа", "напротив", "на втором этаже"], 1),
            ("Что нужно пройти перед выходом?", ["контроль безопасности", "паспортный стол", "магазин", "кафе"], 0),
        ],
    ),
    (
        "Аудирование: Знакомство", "listening", "A1", "👋",
        "Диалог: — Comment tu t'appelles ? — Je m'appelle Marie. Et toi ? — Moi, c'est Pierre.",
        [
            ("Как зовут девушку?", ["Мари", "Пьер", "Иван", "Люси"], 0),
            ("Как зовут собеседника?", ["Поль", "Пьер", "Люк", "Жан"], 1),
            ("О чём этот диалог?", ["о погоде", "о знакомстве", "о еде", "о транспорте"], 1),
        ],
    ),
]

import json

for title, category, level, icon, description, questions in TESTS:
    cur.execute("SELECT id FROM tests WHERE title = ?", (title,))
    row = cur.fetchone()
    if row:
        tid = row[0]
        cur.execute(
            "UPDATE tests SET category=?, level=?, icon=?, description=? WHERE id=?",
            (category, level, icon, description, tid),
        )
    else:
        cur.execute(
            "INSERT INTO tests (title, category, level, icon, description) VALUES (?, ?, ?, ?, ?)",
            (title, category, level, icon, description),
        )
        tid = cur.lastrowid

    # Перезаписываем вопросы теста (id попыток привязаны к tests.id, не к вопросам)
    cur.execute("DELETE FROM test_questions WHERE test_id = ?", (tid,))
    for pos, (text, options, correct) in enumerate(questions, start=1):
        cur.execute(
            "INSERT INTO test_questions (test_id, position, text, options, correct_index) VALUES (?, ?, ?, ?, ?)",
            (tid, pos, text, json.dumps(options, ensure_ascii=False), correct),
        )
    print(f"✓ {title} ({category}, {level}): {len(questions)} вопросов")

conn.commit()
conn.close()
print("\nГотово. Тесты обновлены.")