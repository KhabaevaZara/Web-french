package handlers

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"net/http"
)

type quizSummary struct {
	ID              int    `json:"id"`
	Title           string `json:"title"`
	Category        string `json:"category"`
	Icon            string `json:"icon"`
	Description     string `json:"description"`
	QuestionCount   int    `json:"question_count"`
	TimePerQuestion int    `json:"time_per_question"`
	BestScore       *int   `json:"best_score"`
	AttemptsCount   int    `json:"attempts_count"`
	MaxPoints       int    `json:"max_points"`
}

func ListQuizzes(w http.ResponseWriter, r *http.Request) {
	uid := getCurrentUserID(r)
	rows, err := DB.Query(`
		SELECT q.id, q.title, COALESCE(q.category,''), COALESCE(q.icon,''),
		       COALESCE(q.description,''), COALESCE(q.time_per_question,30),
		       (SELECT COUNT(*) FROM quiz_questions WHERE quiz_id = q.id) AS qc,
		       COALESCE((SELECT MAX(points) FROM quiz_attempts
		                 WHERE quiz_id = q.id AND user_id = ?), -1) AS best,
		       COALESCE((SELECT COUNT(*) FROM quiz_attempts
		                 WHERE quiz_id = q.id AND user_id = ?), 0) AS attempts
		FROM quizzes q ORDER BY q.id
	`, uid, uid)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	defer rows.Close()

	var list []quizSummary
	for rows.Next() {
		var q quizSummary
		var best int
		if err := rows.Scan(
			&q.ID, &q.Title, &q.Category, &q.Icon,
			&q.Description, &q.TimePerQuestion, &q.QuestionCount,
			&best, &q.AttemptsCount,
		); err != nil {
			writeError(w, 500, err.Error())
			return
		}
		if best >= 0 {
			v := best
			q.BestScore = &v
		}
		q.MaxPoints = q.QuestionCount * 10
		list = append(list, q)
	}
	writeJSON(w, 200, map[string]interface{}{"quizzes": list})
}

func GetQuiz(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")

	var title, category, icon, description string
	var timePerQ int
	err := DB.QueryRow(`
		SELECT title, COALESCE(category,''), COALESCE(icon,''),
		       COALESCE(description,''), COALESCE(time_per_question,30)
		FROM quizzes WHERE id = ?
	`, id).Scan(&title, &category, &icon, &description, &timePerQ)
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
		"category":          category,
		"icon":              icon,
		"description":       description,
		"time_per_question": timePerQ,
		"questions":         questions,
		"total":             len(questions),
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
	if body.Points < 0 {
		writeError(w, 400, "invalid points")
		return
	}

	if _, err := DB.Exec(`
		INSERT INTO quiz_attempts (user_id, quiz_id, points) VALUES (?, ?, ?)
	`, uid, id, body.Points); err != nil {
		writeError(w, 500, err.Error())
		return
	}

	var title string
	_ = DB.QueryRow("SELECT title FROM quizzes WHERE id = ?", id).Scan(&title)
	if title == "" {
		title = "Викторина"
	}
	logActivity(uid, "quiz", title, fmt.Sprintf("Очки: %d", body.Points), body.Points)

	writeJSON(w, 200, map[string]bool{"ok": true})
}
