package handlers

import (
	"database/sql"
	"fmt"
	"net/http"
)

func GetProfile(w http.ResponseWriter, r *http.Request) {
	var name, email, level string
	var progress int
	var joined sql.NullString

	err := DB.QueryRow(`
		SELECT name, email, level, level_progress, joined_at
		FROM users WHERE id = ?
	`, DefaultUserID).Scan(&name, &email, &level, &progress, &joined)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}

	stats := map[string]int{
		"tests":  0,
		"words":  0,
		"streak": 7, // заглушка
		"points": 0,
	}

	var testsCount, wordsCount, pointsCount int
	_ = DB.QueryRow("SELECT COUNT(*) FROM test_attempts WHERE user_id = ?", DefaultUserID).
		Scan(&testsCount)
	_ = DB.QueryRow("SELECT COALESCE(SUM(known),0) FROM flashcard_progress WHERE user_id = ?", DefaultUserID).
		Scan(&wordsCount)
	_ = DB.QueryRow("SELECT COALESCE(SUM(points),0) FROM quiz_attempts WHERE user_id = ?", DefaultUserID).
		Scan(&pointsCount)

	stats["tests"] = testsCount
	stats["words"] = wordsCount
	stats["points"] = pointsCount

	type achievement struct {
		Icon  string `json:"icon"`
		Title string `json:"title"`
	}

	var achievements []achievement
	achRows, err := DB.Query(`
		SELECT COALESCE(icon,'🏅'), title FROM achievements WHERE user_id = ?
	`, DefaultUserID)
	if err == nil {
		defer achRows.Close()
		for achRows.Next() {
			var a achievement
			if err := achRows.Scan(&a.Icon, &a.Title); err == nil {
				achievements = append(achievements, a)
			}
		}
	}

	writeJSON(w, 200, map[string]interface{}{
		"name":           name,
		"email":          email,
		"joined":         shortDate(joined.String),
		"level":          level,
		"level_progress": progress,
		"stats":          stats,
		"achievements":   achievements,
	})
}

func ProfileTests(w http.ResponseWriter, r *http.Request) {
	rows, err := DB.Query(`
		SELECT t.title, t.category, a.score, a.total, a.created_at
		FROM test_attempts a
		JOIN tests t ON t.id = a.test_id
		WHERE a.user_id = ?
		ORDER BY a.created_at DESC
	`, DefaultUserID)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	defer rows.Close()

	type testRow struct {
		Title    string `json:"title"`
		Category string `json:"category"`
		Result   string `json:"result"`
		Date     string `json:"date"`
	}
	var tests []testRow
	for rows.Next() {
		var title, category, date string
		var score, total int
		if err := rows.Scan(&title, &category, &score, &total, &date); err != nil {
			writeError(w, 500, err.Error())
			return
		}
		tests = append(tests, testRow{
			Title:    title,
			Category: category,
			Result:   fmt.Sprintf("%d / %d", score, total),
			Date:     shortDate(date),
		})
	}
	writeJSON(w, 200, map[string]interface{}{"tests": tests})
}

func shortDate(s string) string {
	if len(s) > 10 {
		return s[:10]
	}
	return s
}
