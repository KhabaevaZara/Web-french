-- Начальные данные. Выполняется один раз (когда tests пуст).

INSERT INTO users (id, name, email, level, level_progress, joined_at) VALUES
(1, 'Иван Иванов', 'ivan@example.com', 'A2', 45, '2024-01-15 09:00:00');

-- ===== TESTS =====
INSERT INTO tests (id, title, category, level) VALUES
(1, 'Présent de l''indicatif', 'grammar', 'A1'),
(2, 'Passé composé', 'grammar', 'A2'),
(3, 'Базовые слова', 'vocabulary', 'A1');

INSERT INTO test_questions (test_id, position, text, options, correct_index) VALUES
(1, 1, 'Je ___ français.',               '["parle","parles","parlons","parlent"]', 0),
(1, 2, 'Tu ___ à Paris.',               '["habite","habites","habitent","habitez"]', 1),
(1, 3, 'Nous ___ étudiants.',           '["êtes","sont","sommes","est"]', 2),
(2, 1, 'Hier, j''___ mangé une pomme.', '["ai","as","a","avons"]', 0),
(2, 2, 'Elle ___ allée au cinéma.',     '["a","est","sont","as"]', 1),
(3, 1, '« Bonjour » — это…',            '["пока","привет","здравствуйте","спасибо"]', 2),
(3, 2, '« Merci » — это…',              '["пожалуйста","спасибо","извините","до свидания"]', 1);

-- ===== QUIZZES =====
INSERT INTO quizzes (id, title, icon, time_per_question) VALUES
(1, 'Культура Франции', '🏛️', 30),
(2, 'Французская кухня', '🍽️', 25);

INSERT INTO quiz_questions (quiz_id, position, text, options, correct_index) VALUES
(1, 1, 'Столица Франции?',             '["Лион","Париж","Марсель","Ницца"]', 1),
(1, 2, 'Кто построил Эйфелеву башню?', '["Гюстав Эйфель","Ле Корбюзье","Жан Нувель","Франк Гери"]', 0),
(2, 1, 'Какое блюдо НЕ французское?',  '["Рататуй","Круассан","Паэлья","Буйабес"]', 2),
(2, 2, 'Из чего делают багет?',        '["Мука, вода, дрожжи, соль","Картофель","Рис","Кукуруза"]', 0);

-- ===== HANGMAN =====
INSERT INTO hangman_words (word, hint, translation) VALUES
('BONJOUR',    'Приветствие',  'привет'),
('CROISSANT',  'Выпечка',      'круассан'),
('BAGUETTE',   'Хлеб',         'багет'),
('PARIS',      'Город',        'Париж'),
('FROMAGE',    'Еда',          'сыр'),
('CHAMPAGNE',  'Напиток',      'шампанское');

-- ===== WORDLE (только 5 букв) =====
INSERT INTO wordle_words (word, hint) VALUES
('PARIS',  'Столица Франции'),
('CHIEN',  'Собака'),
('MAISON', 'Дом'),
('POMME',  'Яблоко'),
('FLEUR',  'Цветок'),
('SOLEIL', 'Солнце');

-- ===== CROSSWORD =====
-- Сетка 3×5:
-- P A R I S
-- . M . . .
-- . I L E .
INSERT INTO crosswords (id, title, rows, cols) VALUES
(1, 'Mini-кроссворд', 3, 5);

INSERT INTO crossword_entries (crossword_id, number, direction, row, col, word, clue) VALUES
(1, 1, 'across', 0, 0, 'PARIS', 'Столица Франции'),
(1, 2, 'down',   0, 1, 'AMI',   'Друг'),
(1, 3, 'across', 2, 1, 'ILE',   'Остров');

-- ===== FLASHCARDS =====
INSERT INTO decks (id, name) VALUES
(1, 'Базовые слова'),
(2, 'Еда и напитки'),
(3, 'Путешествия');

INSERT INTO flashcards (deck_id, word, translation, transcription, example, audio_src) VALUES
(1, 'bonjour',   'привет',     '[bɔ̃.ʒuʁ]',        'Bonjour, comment allez-vous ?', '/media/audio/bonjour.mp3'),
(1, 'merci',     'спасибо',    '[mɛʁ.si]',         'Merci beaucoup !',              '/media/audio/merci.mp3'),
(1, 'au revoir', 'до свидания', '[o ʁə.vwaʁ]',      'Au revoir, à demain !',          NULL),
(2, 'pain',      'хлеб',       '[pɛ̃]',             'Je mange du pain.',              NULL),
(2, 'fromage',   'сыр',        '[fʁɔ.maʒ]',        'Le fromage est délicieux.',      NULL),
(2, 'eau',       'вода',       '[o]',              'Un verre d''eau, s''il vous plaît.', NULL),
(3, 'gare',      'вокзал',     '[ɡaʁ]',            'La gare est loin.',              NULL),
(3, 'avion',     'самолёт',    '[a.vjɔ̃]',         'L''avion décolle à midi.',       NULL),
(3, 'hôtel',     'отель',      '[o.tɛl]',          'Nous avons réservé un hôtel.',   NULL);

-- ===== PHRASE GAMES =====
INSERT INTO phrase_pairs (fr, ru) VALUES
('Bonjour',         'Здравствуйте'),
('Merci',           'Спасибо'),
('Au revoir',       'До свидания'),
('S''il vous plaît','Пожалуйста'),
('Comment ça va ?', 'Как дела?'),
('Excusez-moi',     'Извините');

INSERT INTO phrase_puzzles (phrase, translation) VALUES
('Je voudrais un café',       'Я хотел бы кофе'),
('Où est la gare ?',          'Где вокзал?'),
('Comment tu t''appelles ?',  'Как тебя зовут?');

INSERT INTO phrase_dragdrop (sentence_parts, answers, bank, translation) VALUES
('["Je","___","un","café"]',                  '["voudrais"]', '["veux","peux"]',  'Я хочу кофе'),
('["Comment","___","tu","t''appelles","?"]',  '["tu"]',       '["il","elle"]',   'Как тебя зовут?'),
('["Je","___","à","Paris"]',                  '["vais"]',     '["suis","ai"]',   'Я еду в Париж');

-- ===== AUDIO =====
INSERT INTO audio_tracks (title, level, duration, src, transcript) VALUES
('Диалог в кафе',   'A1', '1:45', '/media/audio/cafe.mp3',
 '["— Bonjour, je voudrais un café, s''il vous plaît.","— Très bien, monsieur. Avec du sucre ?","— Non merci, sans sucre."]'),
('В аэропорту',     'A2', '2:30', '/media/audio/aeroport.mp3',
 '["— Bonjour, où est la porte d''embarquement 12 ?","— Elle est à droite, après le contrôle de sécurité."]'),
('Знакомство',      'A1', '1:15', '/media/audio/intro.mp3',
 '["— Comment tu t''appelles ?","— Je m''appelle Marie. Et toi ?","— Moi, c''est Pierre."]');

-- ===== SPEAKERS =====
INSERT INTO speaker_regions (id, name) VALUES
(1, 'Париж'),
(2, 'Квебек'),
(3, 'Марсель');

INSERT INTO speakers (region_id, name, city, country, age, photo, audio_src, transcript, samples_count) VALUES
(1, 'Marie', 'Париж',   'Франция', 34, '/media/speakers/1.jpg', '/media/speakers/marie.mp3', 'Bonjour, je m''appelle Marie. J''habite à Paris depuis toujours.', 15),
(2, 'Jean',  'Квебек',  'Канада',  41, '/media/speakers/2.jpg', '/media/speakers/jean.mp3',  'Salut, moi c''est Jean. Je viens du Québec.', 12),
(3, 'Luc',   'Марсель', 'Франция', 29, '/media/speakers/3.jpg', '/media/speakers/luc.mp3',   'Bonjour à tous ! J''habite à Marseille.', 9);

-- ===== VIDEOS =====
INSERT INTO video_topics (id, name, icon) VALUES
(1, 'Общество',     '🏙️'),
(2, 'Люди',         '👥'),
(3, 'Животные',     '🐾'),
(4, 'Еда',          '🍽️'),
(5, 'Путешествия',  '✈️'),
(6, 'Культура',     '🎭');

INSERT INTO videos (topic_id, title, level, duration, description, src, transcript) VALUES
(1, 'La société française',     'A2', '5:30', 'Французское общество',   '/media/videos/society.mp4', '["Bonjour et bienvenue..."]'),
(1, 'Les villes de France',     'A2', '4:15', 'Города Франции',         '/media/videos/cities.mp4',  '["Paris est la capitale..."]'),
(2, 'Les gens et les émotions', 'A1', '4:15', 'Люди и эмоции',          '/media/videos/people.mp4',  '["Comment allez-vous ?"]'),
(3, 'Les animaux de compagnie', 'A1', '3:45', 'Домашние животные',      '/media/videos/animals.mp4', '["J''ai un chat."]'),
(4, 'La cuisine française',     'A2', '6:20', 'Французская кухня',      '/media/videos/food.mp4',    '["Aujourd''hui, on prépare..."]');

-- ===== VOICE =====
INSERT INTO voice_phrases (phrase, translation, audio_src) VALUES
('Bonjour, comment allez-vous ?', 'Здравствуйте, как у вас дела?', '/media/audio/voice-bonjour.mp3'),
('Je m''appelle Ivan.',           'Меня зовут Иван.',               '/media/audio/voice-ivan.mp3'),
('Je voudrais un café, s''il vous plaît.', 'Я хотел бы кофе, пожалуйста.', NULL);

-- ===== ACHIEVEMENTS =====
INSERT INTO achievements (user_id, icon, title) VALUES
(1, '🏅', 'Первый тест'),
(1, '🎯', '100 слов'),
(1, '🔥', '7 дней подряд');

-- ===== PROFILE HISTORY =====
INSERT INTO test_attempts (user_id, test_id, score, total, created_at) VALUES
(1, 1, 8,  10, '2024-02-01 10:00:00'),
(1, 3, 18, 20, '2024-01-28 15:30:00');

-- ===== ALPHABET =====
INSERT INTO alphabet_letters
  (letter, name, ipa, pronunciation, example_word, example_translation, example_ipa, position, is_letter)
VALUES
  ('A','a','[a]','открытый «а»','avion','самолёт','[a.vjɔ̃]',1,1),
  ('B','bé','[be]','бэ','bonjour','здравствуйте','[bɔ̃.ʒuʁ]',2,1),
  ('C','cé','[se]','сэ','chat','кот','[ʃa]',3,1),
  ('D','dé','[de]','дэ','doudou','плюшевый мишка','[du.du]',4,1),
  ('E','e','[ə]','нейтральный «э» (шва)','enfant','ребёнок','[ɑ̃.fɑ̃]',5,1),
  ('F','effe','[ɛf]','эфф','fleur','цветок','[flœʁ]',6,1),
  ('G','gé','[ʒe]','жэ','gare','вокзал','[ɡaʁ]',7,1),
  ('H','ache','[aʃ]','аш (не читается)','hôtel','отель','[o.tɛl]',8,1),
  ('I','i','[i]','и','île','остров','[il]',9,1),
  ('J','ji','[ʒi]','жи','jardin','сад','[ʒaʁ.dɛ̃]',10,1),
  ('K','ka','[ka]','ка','kilo','килограмм','[ki.lo]',11,1),
  ('L','elle','[ɛl]','эль','lune','луна','[lyn]',12,1),
  ('M','emme','[ɛm]','эмм','maison','дом','[mɛ.zɔ̃]',13,1),
  ('N','enne','[ɛn]','энн','neige','снег','[nɛʒ]',14,1),
  ('O','o','[o]','о','orange','апельсин','[ɔ.ʁɑ̃ʒ]',15,1),
  ('P','pé','[pe]','пэ','pain','хлеб','[pɛ̃]',16,1),
  ('Q','cu','[ky]','кю','quatre','четыре','[katʁ]',17,1),
  ('R','erre','[ɛʁ]','эрр (грассирующее)','rue','улица','[ʁy]',18,1),
  ('S','esse','[ɛs]','эсс','soleil','солнце','[sɔ.lɛj]',19,1),
  ('T','té','[te]','тэ','table','стол','[tabl]',20,1),
  ('U','u','[y]','«ю» с округлёнными губами','lune','луна','[lyn]',21,1),
  ('V','vé','[ve]','вэ','ville','город','[vil]',22,1),
  ('W','double vé','[dublə ve]','дубль вэ','wagon','вагон','[va.ɡɔ̃]',23,1),
  ('X','ixe','[iks]','икс','xylophone','ксилофон','[ksi.lɔ.fɔn]',24,1),
  ('Y','i grec','[i ɡʁɛk]','и грэк','yeux','глаза','[jø]',25,1),
  ('Z','zède','[zɛd]','зэд','zèbre','зебра','[zɛbʁ]',26,1),

  ('À','a accent grave','[a]','а с грависом','là','там','[la]',27,0),
  ('Â','a accent circonflexe','[ɑ]','а с циркумфлексом','âme','душа','[ɑm]',28,0),
  ('Ç','c cédille','[s]','сэ с седильей','garçon','мальчик','[ɡaʁ.sɔ̃]',29,0),
  ('É','e accent aigu','[e]','закрытый «э»','été','лето','[e.te]',30,0),
  ('È','e accent grave','[ɛ]','открытый «э»','père','отец','[pɛʁ]',31,0),
  ('Ê','e accent circonflexe','[ɛ]','э с циркумфлексом','fête','праздник','[fɛt]',32,0),
  ('Ë','e tréma','[ɛ]','э с двумя точками','Noël','Рождество','[nɔ.ɛl]',33,0),
  ('Î','i accent circonflexe','[i]','и с циркумфлексом','île','остров','[il]',34,0),
  ('Ï','i tréma','[i]','и с двумя точками','naïf','наивный','[na.if]',35,0),
  ('Ô','o accent circonflexe','[o]','о с циркумфлексом','hôtel','отель','[o.tɛl]',36,0),
  ('Œ','e dans l''o','[œ]','«э» в «о»','cœur','сердце','[kœʁ]',37,0),
  ('Ù','u accent grave','[y]','у с грависом','où','где','[u]',38,0),
  ('Û','u accent circonflexe','[y]','у с циркумфлексом','sûr','уверенный','[syʁ]',39,0),
  ('Ü','u tréma','[y]','у с двумя точками','aiguë','острая','[e.ɡy]',40,0),
  ('Ÿ','y tréma','[i]','и грэк с двумя точками','L''Haÿ-les-Roses','Ле-Аи-ле-Роз','',41,0);