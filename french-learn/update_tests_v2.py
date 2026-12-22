#!/usr/bin/env python3
import sqlite3, json, os

conn = sqlite3.connect("app.db")
cur = conn.cursor()

# 1. Колонки
cols = [r[1] for r in cur.execute("PRAGMA table_info(tests)").fetchall()]
for col, ctype in [("description", "TEXT"), ("icon", "TEXT")]:
    if col not in cols:
        cur.execute(f"ALTER TABLE tests ADD COLUMN {col} {ctype}")
        print("added column:", col)

MEDIA_DIR = "public/media/tests"
os.makedirs(MEDIA_DIR, exist_ok=True)

# SVG-генератор картинок в палитре приложения
def make_svg(bg1, bg2, accent, symbol, subtext):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="{bg1}"/>
      <stop offset="100%" stop-color="{bg2}"/>
    </linearGradient>
  </defs>
  <rect width="128" height="128" rx="24" fill="url(#g)"/>
  <circle cx="96" cy="28" r="22" fill="#fff" opacity=".35"/>
  <circle cx="26" cy="102" r="26" fill="#fff" opacity=".25"/>
  <text x="64" y="68" text-anchor="middle" font-family="Georgia, serif" font-size="44" font-weight="700" fill="{accent}">{symbol}</text>
  <text x="64" y="98" text-anchor="middle" font-family="system-ui, sans-serif" font-size="15" font-weight="700" fill="{accent}" opacity=".85">{subtext}</text>
</svg>'''

IMAGES = {
    "present":     ("#F6E2E9", "#B8CFB3", "#5A8053", "Pr", "Présent"),
    "passe":       ("#EAC2CF", "#F6E2E9", "#5A8053", "PC", "Passé"),
    "imparfait":   ("#B8CFB3", "#F6E2E9", "#3f6b3a", "Im", "Imparfait"),
    "futur":       ("#F6E2E9", "#EAC2CF", "#5A8053", "Fu", "Futur"),
    "articles":    ("#B8CFB3", "#FEFAF3", "#5A8053", "le", "Articles"),
    "pronoms":     ("#F6E2E9", "#B8CFB3", "#3f6b3a", "je", "Pronoms"),
    "negation":    ("#EAC2CF", "#B8CFB3", "#5A8053", "ne", "Négation"),
    "questions":   ("#B8CFB3", "#EAC2CF", "#3f6b3a", "?", "Questions"),
    "base":        ("#F6E2E9", "#B8CFB3", "#5A8053", "Aa", "Mots"),
    "food":        ("#F6E2E9", "#EAC2CF", "#5A8053", "🥐", "Café"),
    "travel":      ("#B8CFB3", "#F6E2E9", "#3f6b3a", "✈", "Voyage"),
    "family":      ("#EAC2CF", "#F6E2E9", "#5A8053", "Fam", "Famille"),
    "numbers":     ("#B8CFB3", "#FEFAF3", "#3f6b3a", "1-20", "Nombres"),
    "colors":      ("#F6E2E9", "#EAC2CF", "#5A8053", "Coul", "Couleurs"),
    "verbs":       ("#B8CFB3", "#F6E2E9", "#3f6b3a", "Ver", "Verbes"),
    "listen_cafe": ("#F6E2E9", "#B8CFB3", "#5A8053", "🎧", "Café"),
    "listen_air":  ("#B8CFB3", "#EAC2CF", "#3f6b3a", "🎧", "Aéro"),
    "listen_intro":("#EAC2CF", "#F6E2E9", "#5A8053", "🎧", "Intro"),
    "listen_hotel":("#B8CFB3", "#FEFAF3", "#3f6b3a", "🎧", "Hôtel"),
}

for slug, params in IMAGES.items():
    path = os.path.join(MEDIA_DIR, f"{slug}.svg")
    with open(path, "w", encoding="utf-8") as f:
        f.write(make_svg(*params))
print(f"✓ создано SVG-картинок: {len(IMAGES)} в {MEDIA_DIR}")

# 2. Тесты: (slug, title, category, level, description, questions)
# question: (text, options[], correct_index)
TESTS = [
    ("present", "Présent de l'indicatif", "grammar", "A1",
     "Спряжение основных глаголов I и II групп в настоящем времени.",
     [
         ("Je ___ français.", ["parle", "parles", "parlons", "parlent"], 0),
         ("Tu ___ à Paris.", ["habite", "habites", "habitent", "habitez"], 1),
         ("Nous ___ étudiants.", ["êtes", "sont", "sommes", "est"], 2),
         ("Ils ___ le café le matin.", ["boit", "buvons", "boivent", "bois"], 2),
         ("Vous ___ au cinéma ce soir.", ["allez", "allons", "vont", "vas"], 0),
         ("Elle ___ ses devoirs.", ["fais", "fait", "faisons", "font"], 1),
     ]),
    ("passe", "Passé composé", "grammar", "A2",
     "Выбор вспомогательного глагола avoir/être и согласование причастий.",
     [
         ("Hier, j'___ mangé une pomme.", ["ai", "as", "a", "avons"], 0),
         ("Elle ___ allée au cinéma.", ["a", "est", "sont", "as"], 1),
         ("Nous ___ visité le musée.", ["sommes", "avons", "avez", "ont"], 1),
         ("Ils ___ partis très tôt.", ["ont", "sont", "avez", "est"], 1),
         ("Tu ___ fini ton travail ?", ["as", "es", "a", "avons"], 0),
         ("Vous ___ arrivés à midi.", ["avez", "êtes", "sont", "est"], 1),
     ]),
    ("imparfait", "Imparfait", "grammar", "B1",
     "Образование и употребление прошедшего незавершённого времени.",
     [
         ("Quand j'étais petit, je ___ au parc chaque jour.", ["allais", "vais", "suis allé", "irai"], 0),
         ("Il ___ beau hier.", ["faisait", "fait", "a fait", "fera"], 0),
         ("Nous ___ souvent à la plage en été.", ["allions", "allons", "sommes allés", "irons"], 0),
         ("Vous ___ le français à l'école ?", ["appreniez", "apprenez", "avez appris", "apprendrez"], 0),
         ("Elles ___ toujours contentes.", ["étaient", "sont", "ont été", "seront"], 0),
     ]),
    ("futur", "Futur simple", "grammar", "A2",
     "Простое будущее время: образование и основные глаголы.",
     [
         ("Demain, je ___ à Paris.", ["irai", "vais", "suis allé", "allais"], 0),
         ("Tu ___ le film ce soir.", ["verras", "vois", "as vu", "voyais"], 0),
         ("Nous ___ nos amis samedi.", ["verrons", "voyons", "avons vu", "voyions"], 0),
         ("Ils ___ en France l'année prochaine.", ["iront", "vont", "sont allés", "allaient"], 0),
         ("Vous ___ le résultat demain.", ["saurez", "savez", "avez su", "saviez"], 0),
     ]),
    ("articles", "Артикли: le, la, un, une, des", "grammar", "A1",
     "Определённые и неопределённые артикли, род и число существительных.",
     [
         ("J'ai ___ chat et deux chiens.", ["un", "une", "le", "des"], 0),
         ("___ livre est sur la table.", ["Le", "La", "Un", "Les"], 0),
         ("Elle achète ___ pommes au marché.", ["des", "un", "le", "la"], 0),
         ("Voici ___ amie de Marie.", ["une", "un", "le", "les"], 0),
         ("Je préfère ___ café sans sucre.", ["le", "un", "la", "les"], 0),
     ]),
    ("pronoms", "Личные местоимения", "grammar", "A1",
     "je, tu, il/elle, nous, vous, ils/elles и их употребление.",
     [
         ("___ suis étudiant.", ["Je", "Tu", "Il", "Nous"], 0),
         ("___ es français ?", ["Tu", "Je", "Il", "Vous"], 0),
         ("___ sommes amis.", ["Nous", "Vous", "Ils", "Je"], 0),
         ("___ êtes à Paris.", ["Vous", "Nous", "Ils", "Tu"], 0),
         ("___ sont mes parents.", ["Ils", "Elles", "Nous", "Vous"], 0),
     ]),
    ("negation", "Отрицание ne... pas", "grammar", "A1",
     "Построение отрицательных предложений с ne... pas.",
     [
         ("Je ___ pas français.", ["ne suis", "suis ne", "pas suis", "ne"], 0),
         ("Il n'___ pas à la maison.", ["est", "a", "va", "fait"], 0),
         ("Nous ___ pas le temps.", ["n'avons", "avons n'", "ne avons", "pas"], 0),
         ("Elle ne ___ pas le café.", ["boit", "bois", "boire", "boit pas"], 0),
         ("Vous n'___ pas content ?", ["êtes", "avez", "allez", "faites"], 0),
     ]),
    ("questions", "Вопросы и вопросительные слова", "grammar", "A2",
     "Qui, que, où, quand, comment, pourquoi и интонационный вопрос.",
     [
         ("___ tu t'appelles ?", ["Comment", "Qui", "Quand", "Où"], 0),
         ("___ est la gare ?", ["Où", "Qui", "Comment", "Pourquoi"], 0),
         ("___ tu vas au cinéma ? — Parce que j'aime les films.", ["Pourquoi", "Quand", "Où", "Qui"], 0),
         ("___ est-ce que c'est ? — C'est Marie.", ["Qui", "Où", "Quand", "Comment"], 0),
         ("___ tu arrives ? — Demain.", ["Quand", "Où", "Qui", "Comment"], 0),
     ]),
    ("base", "Базовые слова", "vocabulary", "A1",
     "Приветствия, вежливые слова и повседневные выражения.",
     [
         ("« Bonjour » — это…", ["пока", "привет", "здравствуйте", "спасибо"], 2),
         ("« Merci » — это…", ["пожалуйста", "спасибо", "извините", "до свидания"], 1),
         ("« Au revoir » — это…", ["доброе утро", "до свидания", "спокойной ночи", "привет"], 1),
         ("« S'il vous plaît » — это…", ["извините", "пожалуйста", "спасибо", "здравствуйте"], 1),
         ("« Excusez-moi » — это…", ["извините", "добро пожаловать", "до встречи", "добрый вечер"], 0),
     ]),
    ("food", "Еда и напитки", "vocabulary", "A2",
     "Лексика кафе, ресторана и продуктового магазина.",
     [
         ("« le pain » — это…", ["сыр", "хлеб", "вода", "суп"], 1),
         ("« le fromage » — это…", ["хлеб", "молоко", "сыр", "масло"], 2),
         ("« une baguette » — это…", ["круассан", "багет", "пирожное", "бутерброд"], 1),
         ("« le petit-déjeuner » — это…", ["обед", "ужин", "завтрак", "перекус"], 2),
         ("« une boisson » — это…", ["блюдо", "напиток", "десерт", "закуска"], 1),
     ]),
    ("travel", "Путешествия и транспорт", "vocabulary", "B1",
     "Вокзал, аэропорт, отель и дорожные ситуации.",
     [
         ("« la gare » — это…", ["аэропорт", "вокзал", "порт", "остановка"], 1),
         ("« un billet aller-retour » — это…", ["билет в одну сторону", "билет туда-обратно", "багаж", "посадочный талон"], 1),
         ("« la porte d'embarquement » — это…", ["выход на посадку", "зал ожидания", "таможня", "багажная лента"], 0),
         ("« réserver une chambre » — это…", ["оплатить счёт", "забронировать номер", "заказать такси", "взять билет"], 1),
         ("« le contrôle de sécurité » — это…", ["проверка билетов", "контроль безопасности", "паспортный контроль", "выдача багажа"], 1),
     ]),
    ("family", "Семья и люди", "vocabulary", "A1",
     "Члены семьи, родственники и описания людей.",
     [
         ("« la mère » — это…", ["мать", "сестра", "дочь", "жена"], 0),
         ("« le père » — это…", ["брат", "отец", "дед", "сын"], 1),
         ("« le frère » — это…", ["брат", "сестра", "сын", "дядя"], 0),
         ("« la sœur » — это…", ["мать", "дочь", "сестра", "тётя"], 2),
         ("« les parents » — это…", ["дети", "родители", "соседи", "друзья"], 1),
     ]),
    ("numbers", "Числа и время", "vocabulary", "A1",
     "Числа 1–20, дни недели, месяцы и время.",
     [
         ("« cinq » — это…", ["3", "4", "5", "6"], 2),
         ("« dix » — это…", ["9", "10", "11", "12"], 1),
         ("« quinze » — это…", ["13", "14", "15", "16"], 2),
         ("« vingt » — это…", ["18", "19", "20", "21"], 2),
         ("« lundi » — это…", ["понедельник", "вторник", "среда", "четверг"], 0),
     ]),
    ("colors", "Цвета и одежда", "vocabulary", "A1",
     "Основные цвета и предметы одежды.",
     [
         ("« rouge » — это…", ["синий", "красный", "зелёный", "жёлтый"], 1),
         ("« bleu » — это…", ["синий", "белый", "чёрный", "серый"], 0),
         ("« vert » — это…", ["зелёный", "красный", "розовый", "коричневый"], 0),
         ("« une chemise » — это…", ["рубашка", "брюки", "платье", "куртка"], 0),
         ("« des chaussures » — это…", ["перчатки", "обувь", "шарф", "шапка"], 1),
     ]),
    ("verbs", "Глаголы действия", "vocabulary", "A2",
     "Частотные французские глаголы и их значения.",
     [
         ("« manger » — это…", ["пить", "есть", "спать", "идти"], 1),
         ("« boire » — это…", ["пить", "есть", "читать", "писать"], 0),
         ("« aller » — это…", ["идти/ехать", "стоять", "сидеть", "лежать"], 0),
         ("« parler » — это…", ["слушать", "говорить", "смотреть", "думать"], 1),
         ("« travailler » — это…", ["отдыхать", "работать", "учиться", "играть"], 1),
     ]),
    ("listen_cafe", "Аудирование: В кафе", "listening", "A1",
     "Диалог: — Bonjour, je voudrais un café, s'il vous plaît. — Très bien, monsieur. Avec du sucre ? — Non merci, sans sucre.",
     [
         ("Что заказывает клиент?", ["чай", "кофе", "круассан", "воду"], 1),
         ("С сахаром или без сахара?", ["с сахаром", "без сахара", "с молоком", "с лимоном"], 1),
         ("Как официант обращается к клиенту?", ["мадам", "месье", "мадемуазель", "друг"], 1),
     ]),
    ("listen_air", "Аудирование: В аэропорту", "listening", "A2",
     "Диалог: — Bonjour, où est la porte d'embarquement 12 ? — Elle est à droite, après le contrôle de sécurité.",
     [
         ("Что ищет пассажир?", ["выход на посадку 12", "багажную ленту", "кассу", "такси"], 0),
         ("Где находится выход?", ["слева", "справа", "напротив", "на втором этаже"], 1),
         ("Что нужно пройти перед выходом?", ["контроль безопасности", "паспортный стол", "магазин", "кафе"], 0),
     ]),
    ("listen_intro", "Аудирование: Знакомство", "listening", "A1",
     "Диалог: — Comment tu t'appelles ? — Je m'appelle Marie. Et toi ? — Moi, c'est Pierre.",
     [
         ("Как зовут девушку?", ["Мари", "Пьер", "Иван", "Люси"], 0),
         ("Как зовут собеседника?", ["Поль", "Пьер", "Люк", "Жан"], 1),
         ("О чём этот диалог?", ["о погоде", "о знакомстве", "о еде", "о транспорте"], 1),
     ]),
    ("listen_hotel", "Аудирование: В отеле", "listening", "A2",
     "Диалог: — Bonjour, j'ai réservé une chambre pour deux nuits. — À quel nom ? — Au nom de Martin.",
     [
         ("На сколько ночей забронирована комната?", ["на одну", "на две", "на три", "на неделю"], 1),
         ("На какое имя бронь?", ["Мартен", "Мари", "Морис", "Мишель"], 0),
         ("Куда пришёл гость?", ["в ресторан", "в отель", "в аэропорт", "в музей"], 1),
     ]),
]

for slug, title, category, level, description, questions in TESTS:
    icon_path = f"/media/tests/{slug}.svg"
    cur.execute("SELECT id FROM tests WHERE title = ?", (title,))
    row = cur.fetchone()
    if row:
        tid = row[0]
        cur.execute(
            "UPDATE tests SET category=?, level=?, icon=?, description=? WHERE id=?",
            (category, level, icon_path, description, tid),
        )
    else:
        cur.execute(
            "INSERT INTO tests (title, category, level, icon, description) VALUES (?, ?, ?, ?, ?)",
            (title, category, level, icon_path, description),
        )
        tid = cur.lastrowid

    cur.execute("DELETE FROM test_questions WHERE test_id = ?", (tid,))
    for pos, (text, options, correct) in enumerate(questions, start=1):
        cur.execute(
            "INSERT INTO test_questions (test_id, position, text, options, correct_index) VALUES (?, ?, ?, ?, ?)",
            (tid, pos, text, json.dumps(options, ensure_ascii=False), correct),
        )
    print(f"✓ {title} ({category}, {level}) → {icon_path} ({len(questions)} вопр.)")

conn.commit()
conn.close()
print("\nГотово: 18 тестов + SVG-картинки.")