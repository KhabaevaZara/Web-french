package main

import (
	"log"
	"net/http"
	"net/url"
	"strings"
	"time"

	"french-learn/internal/db"
	"french-learn/internal/handlers"
)

var publicPages = map[string]bool{
	"/":              true,
	"/index.html":    true,
	"/login.html":    true,
	"/register.html": true,
	"/alphabet.html": true,
}

var publicPrefixes = []string{
	"/css/",
	"/js/",
	"/media/",
	"/favicon",
}

func main() {
	if err := db.Init("app.db"); err != nil {
		log.Fatalf("db init: %v", err)
	}
	defer db.Close()
	handlers.DB = db.Instance()
	handlers.EnsureSeedPassword()

	apiMux := http.NewServeMux()
	registerAPIRoutes(apiMux)

	apiHandler := handlers.AuthMiddleware(apiMux)

	fileServer := http.FileServer(http.Dir("public"))

	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		path := r.URL.Path

		if strings.HasPrefix(path, "/api/") {
			apiHandler.ServeHTTP(w, r)
			return
		}

		if isPublicStatic(path) {
			fileServer.ServeHTTP(w, r)
			return
		}

		if publicPages[path] {
			fileServer.ServeHTTP(w, r)
			return
		}

		handlers.AuthMiddleware(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if !handlers.IsAuthenticated(r) {
				next := r.URL.Path
				if r.URL.RawQuery != "" {
					next += "?" + r.URL.RawQuery
				}

				if !strings.HasPrefix(next, "/") || strings.HasPrefix(next, "//") {
					next = "/"
				}
				http.Redirect(w, r, "/login.html?next="+url.QueryEscape(next), http.StatusFound)
				return
			}
			fileServer.ServeHTTP(w, r)
		})).ServeHTTP(w, r)
	})

	srv := &http.Server{
		Addr:              ":8080",
		Handler:           handler,
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       30 * time.Second,
		WriteTimeout:      60 * time.Second,
		IdleTimeout:       120 * time.Second,
	}

	log.Println("🇫🇷 Français server on http://localhost:8080")
	log.Fatal(srv.ListenAndServe())
}

func isPublicStatic(p string) bool {
	for _, pre := range publicPrefixes {
		if strings.HasPrefix(p, pre) {
			return true
		}
	}
	return false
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
	mux.HandleFunc("POST /api/games/{game}/finish", handlers.LogGameFinish)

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
	mux.HandleFunc("POST /api/videos/{id}/upload", handlers.UploadVideo)

	// Профиль
	mux.HandleFunc("GET /api/profile", handlers.GetProfile)
	mux.HandleFunc("GET /api/profile/tests", handlers.ProfileTests)
	mux.HandleFunc("GET /api/profile/dashboard", handlers.ProfileDashboard)
	mux.HandleFunc("GET /api/profile/vocabulary", handlers.ProfileVocabulary)
	mux.HandleFunc("POST /api/profile/avatar", handlers.ProfileAvatar)

	// Алфавит
	mux.HandleFunc("GET /api/alphabet", handlers.ListAlphabet)
	mux.HandleFunc("POST /api/alphabet/progress", handlers.SaveAlphabetProgress)
	mux.HandleFunc("GET /api/alphabet/progress", handlers.AlphabetProgress)
}
