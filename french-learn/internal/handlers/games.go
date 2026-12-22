package handlers

import (
	"database/sql"
	"encoding/json"
	"net/http"
)

func HangmanWord(w http.ResponseWriter, r *http.Request) {
	var word, hint, translation sql.NullString
	err := DB.QueryRow(`
		SELECT word, hint, translation FROM hangman_words
		ORDER BY RANDOM() LIMIT 1
	`).Scan(&word, &hint, &translation)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	writeJSON(w, 200, map[string]string{
		"word":        word.String,
		"hint":        hint.String,
		"translation": translation.String,
	})
}

func WordleWord(w http.ResponseWriter, r *http.Request) {
	var word, hint sql.NullString
	err := DB.QueryRow(`
		SELECT word, hint FROM wordle_words
		WHERE LENGTH(word) = 5
		ORDER BY RANDOM() LIMIT 1
	`).Scan(&word, &hint)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	writeJSON(w, 200, map[string]string{
		"word": word.String,
		"hint": hint.String,
	})
}

type crosswordEntry struct {
	Number    int    `json:"number"`
	Direction string `json:"direction"`
	Row       int    `json:"row"`
	Col       int    `json:"col"`
	Word      string `json:"word"`
	Clue      string `json:"clue"`
}

func CrosswordPuzzle(w http.ResponseWriter, r *http.Request) {
	var id, rows, cols int
	var title sql.NullString
	err := DB.QueryRow(`
		SELECT id, title, rows, cols FROM crosswords
		ORDER BY RANDOM() LIMIT 1
	`).Scan(&id, &title, &rows, &cols)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}

	entryRows, err := DB.Query(`
		SELECT number, direction, row, col, word, clue
		FROM crossword_entries WHERE crossword_id = ?
		ORDER BY number
	`, id)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	defer entryRows.Close()

	var entries []crosswordEntry
	for entryRows.Next() {
		var e crosswordEntry
		if err := entryRows.Scan(&e.Number, &e.Direction, &e.Row, &e.Col, &e.Word, &e.Clue); err != nil {
			writeError(w, 500, err.Error())
			return
		}
		entries = append(entries, e)
	}

	writeJSON(w, 200, map[string]interface{}{
		"rows":    rows,
		"cols":    cols,
		"entries": entries,
	})
}

// vocabWordPayload — гибкий формат слова из игр/карточек.
// Фронтенд может прислать known, correct или isKnown.
type vocabWordPayload struct {
	Word        string `json:"word"`
	Translation string `json:"translation"`
	Known       *bool  `json:"known"`
	Correct     *bool  `json:"correct"`
	IsKnown     *bool  `json:"isKnown"`
}

func (v vocabWordPayload) isKnown() bool {
	if v.Known != nil {
		return *v.Known
	}
	if v.Correct != nil {
		return *v.Correct
	}
	if v.IsKnown != nil {
		return *v.IsKnown
	}
	return false
}

func LogGameFinish(w http.ResponseWriter, r *http.Request) {
	uid, ok := requireAuth(w, r)
	if !ok {
		return
	}
	game := r.PathValue("game")

	var body struct {
		Title       string             `json:"title"`
		Detail      string             `json:"detail"`
		Score       int                `json:"score"`
		Word        string             `json:"word"`
		Translation string             `json:"translation"`
		Correct     bool               `json:"correct"`
		Known       *bool              `json:"known"`
		Words       []vocabWordPayload `json:"words"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeError(w, 400, "bad json")
		return
	}
	if body.Title == "" {
		body.Title = game
	}
	logActivity(uid, game, body.Title, body.Detail, body.Score)

	if body.Word != "" {
		correct := body.Correct
		if body.Known != nil {
			correct = *body.Known
		}
		upsertVocab(uid, body.Word, body.Translation, correct)
	}
	for _, wd := range body.Words {
		if wd.Word != "" {
			upsertVocab(uid, wd.Word, wd.Translation, wd.isKnown())
		}
	}

	writeJSON(w, 200, map[string]bool{"ok": true})
}
