package main

import (
	"log"
	"net/http"

	"french-learn/internal/db"
	"french-learn/internal/handlers"
)

func main() {
	if err := db.Init("app.db"); err != nil {
		log.Fatalf("db init: %v", err)
	}
	defer db.Close()
	handlers.DB = db.Instance()
	handlers.EnsureSeedPassword()

	mux := http.NewServeMux()

	apiMux := http.NewServeMux()
	registerAPIRoutes(apiMux)

	mux.Handle("/api/", handlers.AuthMiddleware(apiMux))
	mux.Handle("/", http.FileServer(http.Dir("public")))

	log.Println("🇫🇷 Français server on http://localhost:8080")
	log.Fatal(http.ListenAndServe(":8080", mux))
}

func registerAPIRoutes(mux *http.ServeMux) {
	// Auth
	mux.HandleFunc("POST /api/auth/register", handlers.Register)
	mux.HandleFunc("POST /api/auth/login", handlers.Login)
	mux.HandleFunc("POST /api/auth/logout", handlers.Logout)
	mux.HandleFunc("GET /api/auth/me", handlers.Me)

	// Тесты
	mux.HandleFunc("GET /api/tests", handlers.ListTests)
	mux.HandleFunc("GET /api/tests/{id}", handlers.GetTest)
	mux.HandleFunc("POST /api/tests/{id}/submit", handlers.SubmitTest)

	// Викторины
	mux.HandleFunc("GET /api/quizzes", handlers.ListQuizzes)
	mux.HandleFunc("GET /api/quizzes/{id}", handlers.GetQuiz)
	mux.HandleFunc("POST /api/quizzes/{id}/submit", handlers.SubmitQuiz)

	// Игры
	mux.HandleFunc("GET /api/games/hangman/word", handlers.HangmanWord)
	mux.HandleFunc("GET /api/games/wordle/word", handlers.WordleWord)
	mux.HandleFunc("GET /api/games/crossword/puzzle", handlers.CrosswordPuzzle)

	// Карточки
	mux.HandleFunc("GET /api/flashcards/decks", handlers.ListDecks)
	mux.HandleFunc("GET /api/flashcards/decks/{id}/words", handlers.DeckWords)
	mux.HandleFunc("POST /api/flashcards/progress", handlers.SaveFlashcardProgress)

	// Игры для фраз
	mux.HandleFunc("GET /api/phrase-games/matching", handlers.MatchingPairs)
	mux.HandleFunc("GET /api/phrase-games/puzzle", handlers.PuzzlePhrase)
	mux.HandleFunc("GET /api/phrase-games/dragdrop", handlers.DragDropPhrase)

	// Аудио / голос / носители / видео
	mux.HandleFunc("GET /api/audio/tracks", handlers.ListAudio)
	mux.HandleFunc("GET /api/voice/phrase", handlers.VoicePhrase)
	mux.HandleFunc("POST /api/voice/compare", handlers.VoiceCompare)
	mux.HandleFunc("GET /api/speakers/regions", handlers.SpeakerRegions)
	mux.HandleFunc("GET /api/speakers", handlers.ListSpeakers)
	mux.HandleFunc("GET /api/videos/topics", handlers.VideoTopics)
	mux.HandleFunc("GET /api/videos", handlers.ListVideos)
	mux.HandleFunc("GET /api/videos/{id}", handlers.GetVideo)

	// Профиль
	mux.HandleFunc("GET /api/profile", handlers.GetProfile)
	mux.HandleFunc("GET /api/profile/tests", handlers.ProfileTests)
}
