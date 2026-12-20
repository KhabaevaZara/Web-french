package handlers

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"net/http"
)

type testSummary struct {
	ID            int    `json:"id"`
	Title         string `json:"title"`
	Category      string `json:"category"`
	Level         string `json:"level"`
	QuestionCount int    `json:"question_count"`
}

type testQuestion struct {
	Text         string   `json:"text"`
	Options      []string `json:"options"`
	CorrectIndex int      `json:"correct_index"`
}

type testDetail struct {
	ID        int            `json:"id"`
	Title     string         `json:"title"`
	Level     string         `json:"level"`
	Questions []testQuestion `json:"questions"`
}

func ListTests(w http.ResponseWriter, r *http.Request) {
	category := r.URL.Query().Get("category")
	rows, err := DB.Query(`
		SELECT t.id, t.title, t.category, t.level, COUNT(q.id)
		FROM tests t
		LEFT JOIN test_questions q ON q.test_id = t.id
		WHERE (? = '' OR t.category = ?)
		GROUP BY t.id
		ORDER BY t.id
	`, category, category)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	defer rows.Close()

	var list []testSummary
	for rows.Next() {
		var t testSummary
		if err := rows.Scan(&t.ID, &t.Title, &t.Category, &t.Level, &t.QuestionCount); err != nil {
			writeError(w, 500, err.Error())
			return
		}
		list = append(list, t)
	}
	writeJSON(w, 200, map[string]interface{}{"tests": list})
}

func GetTest(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var t testDetail
	err := DB.QueryRow("SELECT id, title, level FROM tests WHERE id = ?", id).
		Scan(&t.ID, &t.Title, &t.Level)
	if err == sql.ErrNoRows {
		writeError(w, 404, "test not found")
		return
	}
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}

	rows, err := DB.Query(`
		SELECT text, options, correct_index
		FROM test_questions WHERE test_id = ? ORDER BY position
	`, id)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	defer rows.Close()

	for rows.Next() {
		var q testQuestion
		var optsRaw string
		if err := rows.Scan(&q.Text, &optsRaw, &q.CorrectIndex); err != nil {
			writeError(w, 500, err.Error())
			return
		}
		_ = json.Unmarshal([]byte(optsRaw), &q.Options)
		t.Questions = append(t.Questions, q)
	}
	writeJSON(w, 200, t)
}

func SubmitTest(w http.ResponseWriter, r *http.Request) {
	uid, ok := requireAuth(w, r)
	if !ok {
		return
	}
	id := r.PathValue("id")
	var body struct {
		Score int `json:"score"`
		Total int `json:"total"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeError(w, 400, "bad json")
		return
	}

	// 1. Запись в test_attempts (для таблицы "Пройденные тесты")
	if _, err := DB.Exec(`
		INSERT INTO test_attempts (user_id, test_id, score, total) VALUES (?, ?, ?, ?)
	`, uid, id, body.Score, body.Total); err != nil {
		writeError(w, 500, err.Error())
		return
	}

	// 2. Получаем название теста для лога активности
	var title string
	_ = DB.QueryRow("SELECT title FROM tests WHERE id = ?", id).Scan(&title)
	if title == "" {
		title = "Тест"
	}

	// 3. Пишем в activity_log
	logActivity(uid, "test", title, fmt.Sprintf("%d / %d", body.Score, body.Total), body.Score)

	writeJSON(w, 200, map[string]bool{"ok": true})
}
