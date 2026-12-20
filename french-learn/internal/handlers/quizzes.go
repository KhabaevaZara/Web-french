package handlers

import (
	"database/sql"
	"encoding/json"
	"net/http"
)

func ListQuizzes(w http.ResponseWriter, r *http.Request) {
	rows, err := DB.Query(`
		SELECT q.id, q.title, COALESCE(q.icon,'🎯'),
		       (SELECT COUNT(*) FROM quiz_questions WHERE quiz_id = q.id) AS qc,
		       (SELECT MAX(points) FROM quiz_attempts WHERE quiz_id = q.id AND user_id = ?) AS best
		FROM quizzes q ORDER BY q.id
	`, DefaultUserID)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	defer rows.Close()

	type quiz struct {
		ID            int    `json:"id"`
		Title         string `json:"title"`
		Icon          string `json:"icon"`
		QuestionCount int    `json:"question_count"`
		BestScore     *int   `json:"best_score"`
	}
	var quizzes []quiz
	for rows.Next() {
		var q quiz
		var best sql.NullInt64
		if err := rows.Scan(&q.ID, &q.Title, &q.Icon, &q.QuestionCount, &best); err != nil {
			writeError(w, 500, err.Error())
			return
		}
		if best.Valid {
			v := int(best.Int64)
			q.BestScore = &v
		}
		quizzes = append(quizzes, q)
	}
	writeJSON(w, 200, map[string]interface{}{"quizzes": quizzes})
}

func GetQuiz(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")

	var title string
	var timePerQ int
	err := DB.QueryRow("SELECT title, time_per_question FROM quizzes WHERE id = ?", id).
		Scan(&title, &timePerQ)
	if err == sql.ErrNoRows {
		writeError(w, 404, "quiz not found")
		return
	}
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}

	rows, err := DB.Query(`
		SELECT text, options, correct_index
		FROM quiz_questions WHERE quiz_id = ? ORDER BY position
	`, id)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	defer rows.Close()

	type q struct {
		Text         string   `json:"text"`
		Options      []string `json:"options"`
		CorrectIndex int      `json:"correct_index"`
	}
	var questions []q
	for rows.Next() {
		var x q
		var optsRaw string
		if err := rows.Scan(&x.Text, &optsRaw, &x.CorrectIndex); err != nil {
			writeError(w, 500, err.Error())
			return
		}
		_ = json.Unmarshal([]byte(optsRaw), &x.Options)
		questions = append(questions, x)
	}

	writeJSON(w, 200, map[string]interface{}{
		"id":                id,
		"title":             title,
		"time_per_question": timePerQ,
		"questions":         questions,
	})
}

func SubmitQuiz(w http.ResponseWriter, r *http.Request) {
	uid, ok := requireAuth(w, r)
	if !ok {
		return
	}
	id := r.PathValue("id")
	var body struct {
		Points int `json:"points"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeError(w, 400, "bad json")
		return
	}
	if _, err := DB.Exec(`
		INSERT INTO quiz_attempts (user_id, quiz_id, points) VALUES (?, ?, ?)
	`, uid, id, body.Points); err != nil {
		writeError(w, 500, err.Error())
		return
	}
	writeJSON(w, 200, map[string]bool{"ok": true})
}
