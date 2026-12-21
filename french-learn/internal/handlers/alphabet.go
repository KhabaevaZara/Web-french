package handlers

import (
	"encoding/json"
	"net/http"
)

type alphabetLetter struct {
	ID                 int    `json:"id"`
	Letter             string `json:"letter"`
	Name               string `json:"name"`
	IPA                string `json:"ipa"`
	Pronunciation      string `json:"pronunciation"`
	ExampleWord        string `json:"example_word"`
	ExampleTranslation string `json:"example_translation"`
	ExampleIPA         string `json:"example_ipa"`
	Position           int    `json:"position"`
	IsLetter           int    `json:"is_letter"`
}

// ListAlphabet — возвращает все буквы, отсортированные по position.
// Публичный эндпоинт: доступен без входа.
func ListAlphabet(w http.ResponseWriter, r *http.Request) {
	rows, err := DB.Query(`
		SELECT id, letter, name, ipa,
		       COALESCE(pronunciation,''), COALESCE(example_word,''),
		       COALESCE(example_translation,''), COALESCE(example_ipa,''),
		       position, COALESCE(is_letter,1)
		FROM alphabet_letters ORDER BY position
	`)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	defer rows.Close()

	var letters []alphabetLetter
	for rows.Next() {
		var l alphabetLetter
		if err := rows.Scan(&l.ID, &l.Letter, &l.Name, &l.IPA,
			&l.Pronunciation, &l.ExampleWord, &l.ExampleTranslation,
			&l.ExampleIPA, &l.Position, &l.IsLetter); err != nil {
			writeError(w, 500, err.Error())
			return
		}
		letters = append(letters, l)
	}
	writeJSON(w, 200, map[string]interface{}{"letters": letters})
}

// SaveAlphabetProgress — отмечает ответ пользователя по букве.
// Тело: {"letter_id": 1, "correct": true/false}
func SaveAlphabetProgress(w http.ResponseWriter, r *http.Request) {
	uid, ok := requireAuth(w, r)
	if !ok {
		return
	}
	var body struct {
		LetterID int  `json:"letter_id"`
		Correct  bool `json:"correct"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeError(w, 400, "bad json")
		return
	}
	if body.LetterID == 0 {
		writeError(w, 400, "letter_id required")
		return
	}

	var id, c, wr int
	err := DB.QueryRow(`SELECT id, correct, wrong FROM alphabet_progress WHERE user_id=? AND letter_id=?`,
		uid, body.LetterID).Scan(&id, &c, &wr)
	if err != nil {
		cc, ww := 0, 0
		if body.Correct {
			cc = 1
		} else {
			ww = 1
		}
		_, execErr := DB.Exec(`
			INSERT INTO alphabet_progress (user_id, letter_id, correct, wrong)
			VALUES (?, ?, ?, ?)
		`, uid, body.LetterID, cc, ww)
		if execErr != nil {
			writeError(w, 500, execErr.Error())
			return
		}
	} else {
		if body.Correct {
			c++
		} else {
			wr++
		}
		_, execErr := DB.Exec(`
			UPDATE alphabet_progress
			SET correct=?, wrong=?, updated_at=CURRENT_TIMESTAMP
			WHERE id=?
		`, c, wr, id)
		if execErr != nil {
			writeError(w, 500, execErr.Error())
			return
		}
	}
	writeJSON(w, 200, map[string]bool{"ok": true})
}

// AlphabetProgress — сводка прогресса по буквам для текущего пользователя.
func AlphabetProgress(w http.ResponseWriter, r *http.Request) {
	uid, ok := requireAuth(w, r)
	if !ok {
		return
	}
	rows, err := DB.Query(`
		SELECT letter_id, correct, wrong FROM alphabet_progress WHERE user_id = ?
	`, uid)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	defer rows.Close()

	type item struct {
		LetterID int `json:"letter_id"`
		Correct  int `json:"correct"`
		Wrong    int `json:"wrong"`
	}
	var items []item
	totalCorrect, totalWrong := 0, 0
	for rows.Next() {
		var it item
		if err := rows.Scan(&it.LetterID, &it.Correct, &it.Wrong); err != nil {
			writeError(w, 500, err.Error())
			return
		}
		items = append(items, it)
		totalCorrect += it.Correct
		totalWrong += it.Wrong
	}
	writeJSON(w, 200, map[string]interface{}{
		"items":         items,
		"total_correct": totalCorrect,
		"total_wrong":   totalWrong,
	})
}
