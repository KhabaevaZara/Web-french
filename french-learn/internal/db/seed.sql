INSERT INTO users (id, name, email, level, level_progress, joined_at) VALUES
(2, 'Мария Петрова',   'maria@example.com',   'A1', 20, '2024-02-10 11:30:00'),
(3, 'Алексей Смирнов', 'alexey@example.com',  'B1', 70, '2024-01-05 08:15:00'),
(4, 'Ольга Кузнецова', 'olga@example.com',    'A2', 55, '2024-03-01 14:00:00'),
(5, 'Дмитрий Попов',   'dmitry@example.com',  'B2', 35, '2024-02-20 19:45:00'),
(6, 'Анна Соколова',   'anna@example.com',    'A1', 10, '2024-03-12 10:20:00'),
(7, 'Сергей Лебедев',  'sergey@example.com',  'A2', 80, '2024-01-22 16:05:00'),
(8, 'Екатерина Новикова','ekaterina@example.com','B1', 45, '2024-02-28 12:40:00');


INSERT INTO tests (id, title, category, level) VALUES
(4, 'Imparfait',                'grammar',    'A2'),
(5, 'Futur simple',             'grammar',    'B1'),
(6, 'Article défini/indéfini',  'grammar',    'A1'),
(7, 'Приветствия и вежливость', 'vocabulary', 'A1'),
(8, 'Числа от 1 до 20',         'vocabulary', 'A1'),
(9, 'Глаголы движения',         'vocabulary', 'A2'),
(10,'Subjonctif présent',       'grammar',    'B1');

INSERT INTO test_questions (test_id, position, text, options, correct_index) VALUES

(4, 1, 'Quand j''étais petit, je ___ souvent au parc.', '["vais","allais","irai","aille"]', 1),
(4, 2, 'Nous ___ la télé le soir.',                     '["regardons","regardions","regarderons","regardâmes"]', 1),
(4, 3, 'Il ___ toujours en retard.',                    '["est","était","sera","soit"]', 1),
(4, 4, 'Vous ___ contents de partir.',                  '["étiez","êtes","serez","fussiez"]', 0),

(5, 1, 'Demain, je ___ à la plage.',                    '["vais","irai","allais","aille"]', 1),
(5, 2, 'Tu ___ tes devoirs ce soir.',                   '["fais","feras","faisais","fisses"]', 1),
(5, 3, 'Nous ___ le musée samedi.',                     '["visitons","visiterons","visitions","visitassions"]', 1),
(5, 4, 'Ils ___ contents de te voir.',                  '["sont","seront","étaient","soient"]', 1),

(6, 1, 'Je mange ___ pain.',                            '["le","un","du","au"]', 2),
(6, 2, '___ fille est grande.',                         '["Un","Une","La","Le"]', 2),
(6, 3, 'J''ai ___ chat et ___ chien.',                  '["un / un","le / le","du / du","une / une"]', 0),
(6, 4, 'Il boit ___ eau.',                              '["le","de l''","un","la"]', 1),

(7, 1, '« Bonsoir » используется…',                     '["утром","днём","вечером","ночью"]', 2),
(7, 2, '« Comment ça va ? » — это…',                    '["Как дела?","Сколько стоит?","Где ты?","Который час?"]', 0),
(7, 3, '« S''il vous plaît » — это…',                   '["спасибо","пожалуйста","извините","до свидания"]', 1),
(7, 4, '« Excusez-moi » — это…',                        '["извините","спасибо","привет","пока"]', 0),

(8, 1, 'Как по-французски «5»?',                        '["cinq","six","sept","quatre"]', 0),
(8, 2, 'Как по-французски «12»?',                       '["douze","onze","treize","dix"]', 0),
(8, 3, 'Как по-французски «20»?',                       '["dix","quinze","vingt","trente"]', 2),
(8, 4, 'Как по-французски «8»?',                        '["huit","neuf","sept","six"]', 0),

(9, 1, 'Je ___ à l''école à pied.',                     '["vais","suis","ai","fais"]', 0),
(9, 2, 'Nous ___ en train.',                            '["allons","sommes","avons","faisons"]', 0),
(9, 3, 'Elle ___ de Paris.',                            '["viens","vient","venons","venez"]', 1),
(9, 4, 'Ils ___ au cinéma hier.',                       '["sont allés","ont allé","sont allé","ont allés"]', 0),

(10,1, 'Il faut que tu ___ à l''heure.',               '["viens","viennes","viendras","venais"]', 1),
(10,2, 'Je veux que nous ___ ensemble.',                '["partons","partions","partions","partent"]', 1),
(10,3, 'Bien que tu ___ fatigué, continue.',            '["es","sois","seras","étais"]', 1),
(10,4, 'Il est nécessaire qu''ils ___ là.',             '["sont","soient","seront","étaient"]', 1);



INSERT INTO quizzes (id, title, icon, time_per_question) VALUES
(3, 'Достопримечательности Парижа', '🗼', 30),
(4, 'Праздники Франции',            '🎉', 25),
(5, 'Французские регионы',          '🗺️', 30);

INSERT INTO quiz_questions (quiz_id, position, text, options, correct_index) VALUES
(3, 1, 'Какой музей самый посещаемый в Париже?',      '["Лувр","Орсе","Помпиду","Родена"]', 0),
(3, 2, 'На какой реке стоит Париж?',                   '["Сена","Луара","Рона","Гаронна"]', 0),
(3, 3, 'Собор Нотр-Дам находится на острове…',         '["Ситэ","Сен-Луи","Ла Сите","Иль-де-Франс"]', 0),
(3, 4, 'Триумфальная арка стоит на площади…',          '["Этуаль","Согласия","Вандом","Бастилии"]', 0),
(4, 1, 'Какой праздник отмечают 14 июля?',             '["День взятия Бастилии","Рождество","Пасха","День труда"]', 0),
(4, 2, 'Что дарят на «Fête des Rois»?',                '["Галетт с сюрпризом","Ёлку","Яйца","Тыкву"]', 0),
(4, 3, 'Какой праздник 1 мая?',                        '["День труда","День победы","Новый год","День матери"]', 0),
(4, 4, 'Что празднуют 25 декабря?',                    '["Рождество","Пасху","Хэллоуин","День святого Валентина"]', 0),
(5, 1, 'Какой регион известен лавандой?',              '["Прованс","Бретань","Нормандия","Эльзас"]', 0),
(5, 2, 'Какой регион известен яблочным сидром?',       '["Нормандия","Прованс","Бордо","Эльзас"]', 0),
(5, 3, 'Где производят шампанское?',                   '["Шампань","Бургундия","Бордо","Луара"]', 0),
(5, 4, 'Какой регион находится на северо-западе?',     '["Бретань","Прованс","Корсика","Эльзас"]', 0);



INSERT INTO hangman_words (word, hint, translation) VALUES
('ÉCOLE',      'Учебное заведение', 'школа'),
('JARDIN',     'Место с цветами',   'сад'),
('LIVRE',      'Издание',           'книга'),
('SOLEIL',     'Светило',           'солнце'),
('MONTAGNE',   'Возвышенность',     'гора'),
('RIVIÈRE',    'Водный поток',      'река'),
('CHÂTEAU',    'Замок',             'замок'),
('FROMAGE',    'Молочный продукт',  'сыр'),
('VOITURE',    'Транспорт',         'машина'),
('MUSIQUE',    'Искусство звуков',  'музыка');



INSERT INTO wordle_words (word, hint) VALUES
('LIVRE',   'Книга'),
('ÉCOLE',   'Школа'),
('JARDIN',  'Сад'),
('MUSIQUE', 'Музыка'),
('VOITURE', 'Машина'),
('MONTAGNE','Гора'),
('RIVIÈRE', 'Река'),
('CHÂTEAU', 'Замок'),
('NUAGE',   'Облако'),
('FORÊT',   'Лес');


INSERT INTO crosswords (id, title, rows, cols) VALUES
(2, 'Город и природа', 4, 6),
(3, 'Еда и напитки',   3, 6);

INSERT INTO crossword_entries (crossword_id, number, direction, row, col, word, clue) VALUES
(2, 1, 'across', 0, 0, 'PARIS',  'Столица Франции'),
(2, 2, 'down',   0, 0, 'PAIN',   'Хлеб'),
(2, 3, 'across', 2, 0, 'ARBRE',  'Дерево'),
(2, 4, 'down',   0, 4, 'SEINE',  'Река в Париже'),
(3, 1, 'across', 0, 0, 'FROMAGE','Сыр'),
(3, 2, 'down',   0, 0, 'FRAISE', 'Ягода'),
(3, 3, 'across', 2, 0, 'BAGUETTE','Хлеб'),
(3, 4, 'down',   0, 4, 'EAU',    'Вода');


INSERT INTO decks (id, name) VALUES
(4, 'Глаголы'),
(5, 'Прилагательные'),
(6, 'Числа'),
(7, 'Дом и быт'),
(8, 'Одежда');

INSERT INTO flashcards (deck_id, word, translation, transcription, example, audio_src) VALUES

(4, 'aller',    'идти',       '[a.le]',      'Je vais à l''école.',           NULL),
(4, 'venir',    'приходить',  '[və.niʁ]',    'Tu viens avec moi ?',           NULL),
(4, 'manger',   'есть',       '[mɑ̃.ʒe]',    'Nous mangeons à midi.',         NULL),
(4, 'boire',    'пить',       '[bwaʁ]',      'Il boit du café.',              NULL),
(4, 'dormir',   'спать',      '[dɔʁ.miʁ]',   'Je dors huit heures.',          NULL),
(4, 'lire',     'читать',     '[liʁ]',       'Elle lit un livre.',            NULL),


(5, 'grand',    'большой',    '[ɡʁɑ̃]',      'Un grand immeuble.',            NULL),
(5, 'petit',    'маленький',  '[pə.ti]',     'Un petit chat.',                NULL),
(5, 'beau',     'красивый',   '[bo]',        'Un beau paysage.',              NULL),
(5, 'nouveau',  'новый',      '[nu.vo]',     'Un nouveau téléphone.',         NULL),
(5, 'ancien',   'старый',     '[ɑ̃.sjɛ̃]',    'Un ancien château.',            NULL),

(6, 'un',       'один',       '[œ̃]',         'Un café, s''il vous plaît.',    NULL),
(6, 'deux',     'два',        '[dø]',        'Deux baguettes.',               NULL),
(6, 'trois',    'три',        '[tʁwa]',      'Trois enfants.',                NULL),
(6, 'quatre',   'четыре',     '[katʁ]',      'Quatre saisons.',               NULL),
(6, 'cinq',     'пять',       '[sɛ̃k]',       'Cinq minutes.',                 NULL),


(7, 'table',    'стол',       '[tabl]',      'La table est grande.',          NULL),
(7, 'chaise',   'стул',       '[ʃɛz]',       'Une chaise bleue.',             NULL),
(7, 'fenêtre',  'окно',       '[fə.nɛtʁ]',   'La fenêtre est ouverte.',       NULL),
(7, 'porte',    'дверь',      '[pɔʁt]',      'Ferme la porte.',               NULL),
(7, 'lit',      'кровать',    '[li]',        'Le lit est confortable.',       NULL),


(8, 'chemise',  'рубашка',    '[ʃə.miz]',    'Une chemise blanche.',          NULL),
(8, 'pantalon', 'брюки',      '[pɑ̃.ta.lɔ̃]', 'Un pantalon noir.',             NULL),
(8, 'robe',     'платье',     '[ʁɔb]',       'Une robe rouge.',               NULL),
(8, 'chaussures','обувь',     '[ʃo.syʁ]',    'Des chaussures neuves.',        NULL);



INSERT INTO phrase_pairs (fr, ru) VALUES
('Bonsoir',           'Добрый вечер'),
('Bonne nuit',        'Спокойной ночи'),
('À bientôt',         'До скорого'),
('De rien',           'Не за что'),
('Pardon',            'Простите'),
('Je ne comprends pas','Я не понимаю'),
('Pouvez-vous répéter ?','Можете повторить?'),
('Où sont les toilettes ?','Где туалет?'),
('Combien ça coûte ?','Сколько это стоит?'),
('Je m''appelle…',    'Меня зовут…');

INSERT INTO phrase_puzzles (phrase, translation) VALUES
('Je ne comprends pas',          'Я не понимаю'),
('Pouvez-vous répéter, s''il vous plaît ?', 'Можете повторить, пожалуйста?'),
('Où sont les toilettes ?',      'Где туалет?'),
('Combien ça coûte ?',           'Сколько это стоит?'),
('Je voudrais réserver une table','Я хотел бы забронировать столик');

INSERT INTO phrase_dragdrop (sentence_parts, answers, bank, translation) VALUES
('["Je","___","le","français"]',                '["parle"]',  '["parles","parlent"]',  'Я говорю по-французски'),
('["Nous","___","au","cinéma"]',                '["allons"]', '["allez","vont"]',      'Мы идём в кино'),
('["Elle","___","un","livre"]',                 '["lit"]',    '["lis","lisons"]',      'Она читает книгу'),
('["Tu","___","du","café","?"]',                '["veux"]',   '["veut","voulons"]',    'Ты хочешь кофе?'),
('["Ils","___","à","l''école"]',                '["vont"]',   '["va","allez"]',        'Они идут в школу'),
('["Vous","___","français","?"]',               '["parlez"]', '["parle","parlent"]',   'Вы говорите по-французски?');



INSERT INTO audio_tracks (title, level, duration, src, transcript) VALUES
('В ресторане',      'A1', '2:10', '/media/audio/restaurant.mp3',
 '["— Bonsoir, avez-vous une table pour deux ?","— Oui, suivez-moi s''il vous plaît.","— Merci."]'),
('Покупки в магазине','A2', '2:45', '/media/audio/magasin.mp3',
 '["— Combien coûte cette chemise ?","— Elle coûte vingt-cinq euros.","— Je la prends."]'),
('На вокзале',       'A2', '3:00', '/media/audio/gare.mp3',
 '["— À quelle heure part le train pour Lyon ?","— Il part à quatorze heures trente.","— Merci beaucoup."]'),
('В отеле',          'A2', '2:20', '/media/audio/hotel.mp3',
 '["— Bonjour, j''ai une réservation au nom de Petrov.","— Oui, chambre 204, troisième étage."]'),
('Погода',           'A1', '1:30', '/media/audio/meteo.mp3',
 '["— Quel temps fait-il aujourd''hui ?","— Il fait beau et chaud."]'),
('В аэропорту',      'A2', '2:30', '/media/audio/aeroport.mp3',
 '["— Bonjour, où est la porte d''embarquement 12 ?","— Elle est à droite, après le contrôle de sécurité."]');


INSERT INTO speaker_regions (id, name) VALUES
(4, 'Лион'),
(5, 'Бордо'),
(6, 'Тулуза');

INSERT INTO speakers (region_id, name, city, country, age, photo, audio_src, transcript, samples_count) VALUES
(1, 'Sophie', 'Париж',   'Франция', 27, '/media/speakers/4.jpg', '/media/speakers/sophie.mp3', 'Bonjour, je m''appelle Sophie. J''adore la musique.', 18),
(2, 'Émilie', 'Монреаль', 'Канада', 33, '/media/speakers/5.jpg', '/media/speakers/emilie.mp3', 'Salut ! Moi c''est Émilie, je viens de Montréal.', 14),
(4, 'Paul',   'Лион',    'Франция', 45, '/media/speakers/6.jpg', '/media/speakers/paul.mp3',   'Bonjour, je suis Paul, j''habite à Lyon.', 11),
(5, 'Claire', 'Бордо',   'Франция', 38, '/media/speakers/7.jpg', '/media/speakers/claire.mp3', 'Bonjour à tous, je m''appelle Claire.', 10),
(6, 'Thomas', 'Тулуза',  'Франция', 31, '/media/speakers/8.jpg', '/media/speakers/thomas.mp3', 'Salut, moi c''est Thomas, de Toulouse.', 8);



INSERT INTO videos (topic_id, title, level, duration, description, src, transcript) VALUES
(2, 'La famille française',      'A1', '4:00', 'Французская семья',       '/media/videos/famille.mp4', '["Voici ma famille..."]'),
(4, 'Les fromages de France',    'A2', '5:10', 'Сыры Франции',            '/media/videos/fromages.mp4', '["La France produit..."]'),
(5, 'Paris, ville lumière',      'A2', '6:00', 'Париж — город света',     '/media/videos/paris.mp4',   '["Paris est célèbre..."]'),
(6, 'La musique française',      'B1', '7:15', 'Французская музыка',      '/media/videos/musique.mp4', '["La chanson française..."]'),
(3, 'Les oiseaux de Paris',      'A1', '3:30', 'Птицы Парижа',            '/media/videos/oiseaux.mp4', '["Regardez les oiseaux..."]'),
(4, 'Le vin français',           'B1', '6:45', 'Французское вино',        '/media/videos/vin.mp4',     '["Le vin est un art..."]');

INSERT INTO voice_phrases (phrase, translation, audio_src) VALUES
('Bonsoir, comment ça va ?',              'Добрый вечер, как дела?',       '/media/audio/voice-bonsoir.mp3'),
('Je voudrais réserver une table.',       'Я хотел бы забронировать столик.','/media/audio/voice-reserver.mp3'),
('Où est la gare, s''il vous plaît ?',    'Где вокзал, пожалуйста?',        '/media/audio/voice-gare.mp3'),
('Combien coûte ce livre ?',              'Сколько стоит эта книга?',      '/media/audio/voice-livre.mp3'),
('Je ne comprends pas, répétez.',         'Я не понимаю, повторите.',      '/media/audio/voice-comprends.mp3');





INSERT INTO achievements (user_id, icon, title) VALUES
(2, '🌱', 'Первые шаги'),
(2, '📚', '10 уроков'),
(3, '🏆', 'Мастер грамматики'),
(3, '💬', '50 диалогов'),
(4, '🎧', 'Аудиоманьяк'),
(4, '🔥', '30 дней подряд'),
(5, '🥇', 'Лучший результат'),
(5, '🎬', '10 видео'),
(6, '👋', 'Первый вход'),
(7, '✍️', '100 упражнений'),
(8, '🌟', 'Отличник');


INSERT INTO test_attempts (user_id, test_id, score, total, created_at) VALUES
(2, 1, 5,  10, '2024-02-12 10:15:00'),
(2, 3, 12, 20, '2024-02-15 14:20:00'),
(3, 2, 9,  10, '2024-01-10 09:00:00'),
(3, 4, 8,  10, '2024-01-18 11:30:00'),
(3, 5, 7,  10, '2024-02-05 16:45:00'),
(4, 1, 7,  10, '2024-03-03 13:10:00'),
(4, 6, 9,  10, '2024-03-05 15:00:00'),
(5, 5, 6,  10, '2024-02-22 18:30:00'),
(5,10, 8,  10, '2024-03-01 20:00:00'),
(6, 7, 6,  10, '2024-03-13 11:00:00'),
(7, 2, 9,  10, '2024-01-25 10:00:00'),
(7, 4, 7,  10, '2024-02-02 17:00:00'),
(8, 5, 8,  10, '2024-03-02 12:00:00'),
(8,10, 9,  10, '2024-03-08 14:30:00');


INSERT INTO alphabet_letters
  (letter, name, ipa, pronunciation, example_word, example_translation, example_ipa, position, is_letter)
VALUES
  ('Æ','a e dans l''a','[e]','«э» в «а»','et cætera','и так далее','[ɛt.se.te.ʁa]',42,0),
  ('Œ','e dans l''o','[œ]','«э» в «о»','sœur','сестра','[sœʁ]',43,0),
  ('œ','e dans l''o minuscule','[œ]','«э» в «о»','cœur','сердце','[kœʁ]',44,0),
  ('ß','eszett','[s]','эсцет (нем.)','—','—','',45,0),
  ('&','et','[e]','амперсанд','—','—','',46,0);