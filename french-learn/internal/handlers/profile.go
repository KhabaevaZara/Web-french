package handlers

import (
	"database/sql"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"
)

func GetProfile(w http.ResponseWriter, r *http.Request) {
	uid, ok := requireAuth(w, r)
	if !ok {
		return
	}

	var name, email, level string
	var progress int
	var joined sql.NullString

	err := DB.QueryRow(`SELECT name, email, level, level_progress, joined_at FROM users WHERE id = ?`, uid).
		Scan(&name, &email, &level, &progress, &joined)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}

	var testsCount, wordsCount, pointsCount, streak int
	_ = DB.QueryRow("SELECT COUNT(*) FROM test_attempts WHERE user_id = ?", uid).Scan(&testsCount)
	_ = DB.QueryRow("SELECT COALESCE(SUM(known),0) FROM flashcard_progress WHERE user_id = ?", uid).Scan(&wordsCount)
	_ = DB.QueryRow("SELECT COALESCE(SUM(points),0) FROM quiz_attempts WHERE user_id = ?", uid).Scan(&pointsCount)

	// серия: количество последних дней подряд, когда были действия
	rows, _ := DB.Query(`
		SELECT DISTINCT date(created_at) FROM activity_log
		WHERE user_id = ? ORDER BY date(created_at) DESC LIMIT 30
	`, uid)
	if rows != nil {
		defer rows.Close()
		var prev string
		for rows.Next() {
			var d string
			_ = rows.Scan(&d)
			if prev == "" {
				streak = 1
			} else if isPrevDay(d, prev) {
				streak++
			} else {
				break
			}
			prev = d
		}
	}

	stats := map[string]int{
		"tests":  testsCount,
		"words":  wordsCount,
		"streak": streak,
		"points": pointsCount,
	}

	type achievement struct {
		Icon  string `json:"icon"`
		Title string `json:"title"`
	}
	var achievements []achievement
	achRows, err := DB.Query(`SELECT COALESCE(icon,'🏅'), title FROM achievements WHERE user_id = ?`, uid)
	if err == nil {
		defer achRows.Close()
		for achRows.Next() {
			var a achievement
			if err := achRows.Scan(&a.Icon, &a.Title); err == nil {
				achievements = append(achievements, a)
			}
		}
	}

	var avatar sql.NullString
	_ = DB.QueryRow(`SELECT avatar FROM users WHERE id = ?`, uid).Scan(&avatar)

	writeJSON(w, 200, map[string]interface{}{
		"name":           name,
		"email":          email,
		"avatar":         avatar.String,
		"joined":         shortDate(joined.String),
		"level":          level,
		"level_progress": progress,
		"stats":          stats,
		"achievements":   achievements,
	})
}

func ProfileTests(w http.ResponseWriter, r *http.Request) {
	uid, ok := requireAuth(w, r)
	if !ok {
		return
	}
	rows, err := DB.Query(`
		SELECT t.title, t.category, a.score, a.total, a.created_at
		FROM test_attempts a JOIN tests t ON t.id = a.test_id
		WHERE a.user_id = ? ORDER BY a.created_at DESC
	`, uid)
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

// ProfileDashboard — история всех действий
func ProfileDashboard(w http.ResponseWriter, r *http.Request) {
	uid, ok := requireAuth(w, r)
	if !ok {
		return
	}
	rows, err := DB.Query(`
		SELECT kind, title, COALESCE(detail,''), score, created_at
		FROM activity_log WHERE user_id = ?
		ORDER BY created_at DESC LIMIT 100
	`, uid)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	defer rows.Close()

	type item struct {
		Kind   string `json:"kind"`
		Title  string `json:"title"`
		Detail string `json:"detail"`
		Score  int    `json:"score"`
		Date   string `json:"date"`
	}
	var items []item
	for rows.Next() {
		var it item
		var date string
		if err := rows.Scan(&it.Kind, &it.Title, &it.Detail, &it.Score, &date); err != nil {
			writeError(w, 500, err.Error())
			return
		}
		it.Date = shortDate(date)
		items = append(items, it)
	}
	writeJSON(w, 200, map[string]interface{}{"activities": items})
}

// ProfileVocabulary — словарь пользователя
func ProfileVocabulary(w http.ResponseWriter, r *http.Request) {
	uid, ok := requireAuth(w, r)
	if !ok {
		return
	}
	rows, err := DB.Query(`
		SELECT word, COALESCE(translation,''), status, correct_count, wrong_count
		FROM user_vocab WHERE user_id = ?
		ORDER BY updated_at DESC
	`, uid)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	defer rows.Close()

	type vocab struct {
		Word         string `json:"word"`
		Translation  string `json:"translation"`
		Status       string `json:"status"`
		CorrectCount int    `json:"correct_count"`
		WrongCount   int    `json:"wrong_count"`
	}
	var known, learning, errors []vocab
	for rows.Next() {
		var v vocab
		if err := rows.Scan(&v.Word, &v.Translation, &v.Status, &v.CorrectCount, &v.WrongCount); err != nil {
			writeError(w, 500, err.Error())
			return
		}
		switch v.Status {
		case "known":
			known = append(known, v)
		case "error":
			errors = append(errors, v)
		default:
			learning = append(learning, v)
		}
	}
	writeJSON(w, 200, map[string]interface{}{
		"known":    known,
		"learning": learning,
		"errors":   errors,
	})
}

func shortDate(s string) string {
	if len(s) > 10 {
		return s[:10]
	}
	return s
}

// isPrevDay проверяет, что day — это ровно следующий день за prev (или тот же самый).
func isPrevDay(day, prev string) bool {
	d1, err1 := time.Parse("2006-01-02", day)
	d2, err2 := time.Parse("2006-01-02", prev)
	if err1 != nil || err2 != nil {
		return false
	}
	diff := d2.Sub(d1)
	return diff == 24*time.Hour || diff == 0
}

// ProfileAvatar — загрузка аватара пользователя.
// Принимает multipart/form-data, поле "avatar".
func ProfileAvatar(w http.ResponseWriter, r *http.Request) {
	uid, ok := requireAuth(w, r)
	if !ok {
		return
	}

	if err := r.ParseMultipartForm(10 << 20); err != nil { // 10 MB
		writeError(w, 400, "form parse error")
		return
	}

	file, header, err := r.FormFile("avatar")
	if err != nil {
		writeError(w, 400, "avatar file is required")
		return
	}
	defer file.Close()

	// Проверяем расширение
	ext := strings.ToLower(filepath.Ext(header.Filename))
	allowed := map[string]bool{".png": true, ".jpg": true, ".jpeg": true, ".webp": true, ".gif": true}
	if !allowed[ext] {
		writeError(w, 400, "unsupported image format")
		return
	}

	// Папка для аватаров
	dir := "public/media/avatars"
	if err := os.MkdirAll(dir, 0755); err != nil {
		writeError(w, 500, err.Error())
		return
	}

	// Имя файла: user_<id>.<ext> (перезаписывается при каждой загрузке)
	filename := fmt.Sprintf("user_%d%s", uid, ext)
	fullPath := filepath.Join(dir, filename)

	dst, err := os.Create(fullPath)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	defer dst.Close()

	if _, err := io.Copy(dst, file); err != nil {
		writeError(w, 500, err.Error())
		return
	}

	urlPath := "/media/avatars/" + filename

	if _, err := DB.Exec(`UPDATE users SET avatar = ? WHERE id = ?`, urlPath, uid); err != nil {
		writeError(w, 500, err.Error())
		return
	}

	writeJSON(w, 200, map[string]interface{}{
		"ok":     true,
		"avatar": urlPath,
	})
}
