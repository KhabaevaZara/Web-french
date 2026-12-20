package handlers

import (
	"database/sql"
	"encoding/json"
	"net/http"
)

func MatchingPairs(w http.ResponseWriter, r *http.Request) {
	rows, err := DB.Query("SELECT id, fr, ru FROM phrase_pairs ORDER BY RANDOM() LIMIT 6")
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	defer rows.Close()

	type pair struct {
		ID int    `json:"id"`
		FR string `json:"fr"`
		RU string `json:"ru"`
	}
	var pairs []pair
	for rows.Next() {
		var p pair
		if err := rows.Scan(&p.ID, &p.FR, &p.RU); err != nil {
			writeError(w, 500, err.Error())
			return
		}
		pairs = append(pairs, p)
	}
	writeJSON(w, 200, map[string]interface{}{"pairs": pairs})
}

func PuzzlePhrase(w http.ResponseWriter, r *http.Request) {
	var phrase, translation sql.NullString
	err := DB.QueryRow(`
		SELECT phrase, translation FROM phrase_puzzles
		ORDER BY RANDOM() LIMIT 1
	`).Scan(&phrase, &translation)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	writeJSON(w, 200, map[string]string{
		"phrase":      phrase.String,
		"translation": translation.String,
	})
}

func DragDropPhrase(w http.ResponseWriter, r *http.Request) {
	var partsRaw, answersRaw string
	var bankRaw, translation sql.NullString

	err := DB.QueryRow(`
		SELECT sentence_parts, answers, bank, translation
		FROM phrase_dragdrop ORDER BY RANDOM() LIMIT 1
	`).Scan(&partsRaw, &answersRaw, &bankRaw, &translation)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}

	var parts, answers, bank []string
	_ = json.Unmarshal([]byte(partsRaw), &parts)
	_ = json.Unmarshal([]byte(answersRaw), &answers)
	if bankRaw.Valid && bankRaw.String != "" {
		_ = json.Unmarshal([]byte(bankRaw.String), &bank)
	}

	writeJSON(w, 200, map[string]interface{}{
		"sentence_parts": parts,
		"answers":        answers,
		"bank":           bank,
		"translation":    translation.String,
	})
}
