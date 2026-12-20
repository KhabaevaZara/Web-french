package handlers

import (
	"database/sql"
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
