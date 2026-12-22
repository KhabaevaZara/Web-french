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
	Icon          string `json:"icon"`
	Description   string `json:"description"`
	QuestionCount int    `json:"question_count"`
	BestScore     *int   `json:"best_score"`
	BestTotal     int    `json:"best_total"`
	AttemptsCount int    `json:"attempts_count"`
}

type testQuestion struct {
	Text         string   `json:"text"`
	Options      []string `json:"options"`
	CorrectIndex int      `json:"correct_index"`
}

type testDetail struct {
	ID          int            `json:"id"`
	Title       string         `json:"title"`
	Category    string         `json:"category"`
	Level       string         `json:"level"`
	Icon        string         `json:"icon"`
	Description string         `json:"description"`
	AudioSrc    string         `json:"audio_src"`
	Total       int            `json:"total"`
	Questions   []testQuestion `json:"questions"`
}

func ListTests(w http.ResponseWriter, r *http.Request) {
	category := r.URL.Query().Get("category")
	uid := getCurrentUserID(r)

	rows, err := DB.Query(`
		SELECT t.id, t.title, t.category, t.level,
		       COALESCE(t.icon,''), COALESCE(t.description,''),
		       COUNT(q.id) AS qc,
		       COALESCE((SELECT a.score FROM test_attempts a
		                 WHERE a.test_id = t.id AND a.user_id = ?
		                   AND a.total = (SELECT COUNT(*) FROM test_questions q2 WHERE q2.test_id = t.id)
		                 ORDER BY a.score DESC, a.created_at DESC LIMIT 1), -1) AS best_score,
		       COALESCE((SELECT a.total FROM test_attempts a
		                 WHERE a.test_id = t.id AND a.user_id = ?
		                   AND a.total = (SELECT COUNT(*) FROM test_questions q2 WHERE q2.test_id = t.id)
		                 ORDER BY a.score DESC, a.created_at DESC LIMIT 1), 0) AS best_total,
		       COALESCE((SELECT COUNT(*) FROM test_attempts a
		                 WHERE a.test_id = t.id AND a.user_id = ?
		                   AND a.total = (SELECT COUNT(*) FROM test_questions q2 WHERE q2.test_id = t.id)), 0) AS attempts
		FROM tests t
		LEFT JOIN test_questions q ON q.test_id = t.id
		WHERE (? = '' OR t.category = ?)
		GROUP BY t.id
		ORDER BY t.id
	`, uid, uid, uid, category, category)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	defer rows.Close()

	var list []testSummary
	for rows.Next() {
		var t testSummary
		var best int
		if err := rows.Scan(
			&t.ID, &t.Title, &t.Category, &t.Level,
			&t.Icon, &t.Description, &t.QuestionCount,
			&best, &t.BestTotal, &t.AttemptsCount,
		); err != nil {
			writeError(w, 500, err.Error())
			return
		}
		if best >= 0 {
			v := best
			t.BestScore = &v
		}
		list = append(list, t)
	}
	writeJSON(w, 200, map[string]interface{}{"tests": list})
}

func GetTest(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var t testDetail
	err := DB.QueryRow(`
		SELECT id, title, category, level,
		       COALESCE(icon,''), COALESCE(description,''), COALESCE(audio_src,'')
		FROM tests WHERE id = ?
	`, id).Scan(&t.ID, &t.Title, &t.Category, &t.Level, &t.Icon, &t.Description, &t.AudioSrc)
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
	t.Total = len(t.Questions)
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
	if body.Total <= 0 || body.Score < 0 || body.Score > body.Total {
		writeError(w, 400, "invalid score/total")
		return
	}

	if _, err := DB.Exec(`
		INSERT INTO test_attempts (user_id, test_id, score, total) VALUES (?, ?, ?, ?)
	`, uid, id, body.Score, body.Total); err != nil {
		writeError(w, 500, err.Error())
		return
	}

	var title string
	_ = DB.QueryRow("SELECT title FROM tests WHERE id = ?", id).Scan(&title)
	if title == "" {
		title = "Тест"
	}

	logActivity(uid, "test", title, fmt.Sprintf("%d / %d", body.Score, body.Total), body.Score)

	writeJSON(w, 200, map[string]bool{"ok": true})
}
