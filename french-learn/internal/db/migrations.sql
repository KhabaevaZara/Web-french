-- Схема БД. Идемпотентна благодаря IF NOT EXISTS.

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    avatar TEXT,
    level TEXT DEFAULT 'A1',
    level_progress INTEGER DEFAULT 0,
    joined_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS tests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    category TEXT NOT NULL,   -- grammar | vocabulary | listening
    level TEXT NOT NULL       -- A1 / A2 / B1 / ...
);

CREATE TABLE IF NOT EXISTS test_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    test_id INTEGER NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    text TEXT NOT NULL,
    options TEXT NOT NULL,    -- JSON array строк
    correct_index INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS test_attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    test_id INTEGER NOT NULL REFERENCES tests(id),
    score INTEGER NOT NULL,
    total INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS quizzes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    icon TEXT,
    time_per_question INTEGER DEFAULT 30
);

CREATE TABLE IF NOT EXISTS quiz_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    quiz_id INTEGER NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    text TEXT NOT NULL,
    options TEXT NOT NULL,
    correct_index INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS quiz_attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    quiz_id INTEGER NOT NULL REFERENCES quizzes(id),
    points INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hangman_words (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    word TEXT NOT NULL,
    hint TEXT,
    translation TEXT
);

CREATE TABLE IF NOT EXISTS wordle_words (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    word TEXT NOT NULL,
    hint TEXT
);

CREATE TABLE IF NOT EXISTS crosswords (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT,
    rows INTEGER NOT NULL,
    cols INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS crossword_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    crossword_id INTEGER NOT NULL REFERENCES crosswords(id) ON DELETE CASCADE,
    number INTEGER NOT NULL,
    direction TEXT NOT NULL,  -- across | down
    row INTEGER NOT NULL,
    col INTEGER NOT NULL,
    word TEXT NOT NULL,
    clue TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS decks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS flashcards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    deck_id INTEGER NOT NULL REFERENCES decks(id) ON DELETE CASCADE,
    word TEXT NOT NULL,
    translation TEXT NOT NULL,
    transcription TEXT,
    example TEXT,
    audio_src TEXT
);

CREATE TABLE IF NOT EXISTS flashcard_progress (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    deck_id INTEGER NOT NULL REFERENCES decks(id),
    known INTEGER NOT NULL,
    unknown INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS phrase_pairs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fr TEXT NOT NULL,
    ru TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS phrase_puzzles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    phrase TEXT NOT NULL,
    translation TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS phrase_dragdrop (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sentence_parts TEXT NOT NULL, -- JSON array: ["Je","___","un","café"]
    answers TEXT NOT NULL,        -- JSON array: ["voudrais"]
    bank TEXT,                    -- JSON array: ["veux","peux"]
    translation TEXT
);

CREATE TABLE IF NOT EXISTS audio_tracks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    level TEXT,
    duration TEXT,
    src TEXT NOT NULL,
    transcript TEXT               -- JSON array строк
);

CREATE TABLE IF NOT EXISTS speaker_regions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS speakers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    region_id INTEGER NOT NULL REFERENCES speaker_regions(id),
    name TEXT NOT NULL,
    city TEXT,
    country TEXT,
    age INTEGER,
    photo TEXT,
    audio_src TEXT,
    transcript TEXT,
    samples_count INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS video_topics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    icon TEXT
);

CREATE TABLE IF NOT EXISTS videos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    topic_id INTEGER NOT NULL REFERENCES video_topics(id),
    title TEXT NOT NULL,
    level TEXT,
    duration TEXT,
    description TEXT,
    src TEXT NOT NULL,
    transcript TEXT               -- JSON array строк
);

CREATE TABLE IF NOT EXISTS voice_phrases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    phrase TEXT NOT NULL,
    translation TEXT,
    audio_src TEXT
);

CREATE TABLE IF NOT EXISTS achievements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    icon TEXT,
    title TEXT NOT NULL,
    earned_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    expires_at DATETIME NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS activity_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,       -- test | quiz | hangman | wordle | crossword | flashcards | phrase-game
    title TEXT NOT NULL,
    detail TEXT,
    score INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_activity_user ON activity_log(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS user_vocab (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    word TEXT NOT NULL,
    translation TEXT,
    status TEXT NOT NULL DEFAULT 'learning',  -- known | learning | error
    correct_count INTEGER DEFAULT 0,
    wrong_count INTEGER DEFAULT 0,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, word)
);
CREATE INDEX IF NOT EXISTS idx_vocab_user_status ON user_vocab(user_id, status);

CREATE TABLE IF NOT EXISTS alphabet_letters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    letter TEXT NOT NULL,
    name TEXT NOT NULL,           -- название буквы (например, "a", "bé")
    ipa TEXT NOT NULL,            -- транскрипция [a], [be]
    pronunciation TEXT,           -- пояснение по-русски
    example_word TEXT,            -- пример слова
    example_translation TEXT,     -- перевод примера
    example_ipa TEXT,             -- транскрипция примера
    position INTEGER NOT NULL,    -- порядок в алфавите
    is_letter INTEGER DEFAULT 1   -- 1 = базовая, 0 = с диакритикой
);

CREATE TABLE IF NOT EXISTS alphabet_progress (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    letter_id INTEGER NOT NULL REFERENCES alphabet_letters(id),
    correct INTEGER DEFAULT 0,
    wrong INTEGER DEFAULT 0,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, letter_id)
);
CREATE INDEX IF NOT EXISTS idx_alphabet_progress_user ON alphabet_progress(user_id);