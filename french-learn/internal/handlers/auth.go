package handlers

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"log"
	"net/http"
	"strings"

	"golang.org/x/crypto/bcrypt"
)

// AuthMiddleware читает cookie session и кладёт user_id в context.
func AuthMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if cookie, err := r.Cookie("session"); err == nil && cookie.Value != "" {
			var uid int
			err := DB.QueryRow(`
				SELECT user_id FROM sessions
				WHERE token = ? AND expires_at > datetime('now')
			`, cookie.Value).Scan(&uid)
			if err == nil && uid > 0 {
				ctx := context.WithValue(r.Context(), userIDKey{}, uid)
				r = r.WithContext(ctx)
			}
		}
		next.ServeHTTP(w, r)
	})
}

func Register(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Name     string `json:"name"`
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeError(w, 400, "bad json")
		return
	}
	body.Name = strings.TrimSpace(body.Name)
	body.Email = strings.ToLower(strings.TrimSpace(body.Email))

	if body.Name == "" || body.Email == "" || body.Password == "" {
		writeError(w, 400, "name, email and password are required")
		return
	}
	if len(body.Password) < 6 {
		writeError(w, 400, "password must be at least 6 characters")
		return
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(body.Password), bcrypt.DefaultCost)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}

	res, err := DB.Exec(`
		INSERT INTO users (name, email, password_hash, level, level_progress)
		VALUES (?, ?, ?, 'A1', 0)
	`, body.Name, body.Email, string(hash))
	if err != nil {
		if strings.Contains(err.Error(), "UNIQUE") {
			writeError(w, 400, "email already registered")
			return
		}
		writeError(w, 500, err.Error())
		return
	}
	id, _ := res.LastInsertId()

	token, err := createSession(int(id))
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	setSessionCookie(w, token)

	writeJSON(w, 200, map[string]interface{}{
		"id":    id,
		"name":  body.Name,
		"email": body.Email,
	})
}

func Login(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeError(w, 400, "bad json")
		return
	}
	body.Email = strings.ToLower(strings.TrimSpace(body.Email))

	var id int
	var name string
	var hash sql.NullString
	err := DB.QueryRow(`
		SELECT id, name, password_hash FROM users WHERE email = ?
	`, body.Email).Scan(&id, &name, &hash)
	if err == sql.ErrNoRows {
		writeError(w, 401, "invalid credentials")
		return
	}
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	if !hash.Valid || hash.String == "" {
		writeError(w, 401, "invalid credentials")
		return
	}
	if err := bcrypt.CompareHashAndPassword([]byte(hash.String), []byte(body.Password)); err != nil {
		writeError(w, 401, "invalid credentials")
		return
	}

	token, err := createSession(id)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	setSessionCookie(w, token)

	writeJSON(w, 200, map[string]interface{}{
		"id":    id,
		"name":  name,
		"email": body.Email,
	})
}

func Logout(w http.ResponseWriter, r *http.Request) {
	if cookie, err := r.Cookie("session"); err == nil && cookie.Value != "" {
		_, _ = DB.Exec("DELETE FROM sessions WHERE token = ?", cookie.Value)
	}
	http.SetCookie(w, &http.Cookie{
		Name:   "session",
		Value:  "",
		Path:   "/",
		MaxAge: -1,
	})
	writeJSON(w, 200, map[string]bool{"ok": true})
}

func Me(w http.ResponseWriter, r *http.Request) {
	uid := getCurrentUserID(r)
	if uid == 0 {
		writeJSON(w, 200, map[string]interface{}{"authenticated": false})
		return
	}
	var name, email, level string
	var progress int
	var avatar sql.NullString
	err := DB.QueryRow(`
		SELECT name, email, level, level_progress, COALESCE(avatar,'') FROM users WHERE id = ?
	`, uid).Scan(&name, &email, &level, &progress, &avatar)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	writeJSON(w, 200, map[string]interface{}{
		"authenticated":  true,
		"id":             uid,
		"name":           name,
		"email":          email,
		"avatar":         avatar.String,
		"level":          level,
		"level_progress": progress,
	})
}

func createSession(userID int) (string, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	token := hex.EncodeToString(b)
	_, err := DB.Exec(`
		INSERT INTO sessions (token, user_id, expires_at)
		VALUES (?, ?, datetime('now', '+30 days'))
	`, token, userID)
	return token, err
}

func setSessionCookie(w http.ResponseWriter, token string) {
	http.SetCookie(w, &http.Cookie{
		Name:     "session",
		Value:    token,
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   30 * 24 * 3600,
	})
}

// EnsureSeedPassword — если у пользователя id=1 нет пароля (старая БД),
// ставит пароль "password". Вызывается из main при старте.
func EnsureSeedPassword() {
	var hash sql.NullString
	err := DB.QueryRow("SELECT password_hash FROM users WHERE id = 1").Scan(&hash)
	if err != nil {
		return
	}
	if hash.Valid && hash.String != "" {
		return
	}
	h, err := bcrypt.GenerateFromPassword([]byte("password"), bcrypt.DefaultCost)
	if err != nil {
		log.Printf("seed password: %v", err)
		return
	}
	if _, err := DB.Exec("UPDATE users SET password_hash = ? WHERE id = 1", string(h)); err != nil {
		log.Printf("seed password: %v", err)
		return
	}
	log.Println("→ seed user: ivan@example.com / password")
}

// IsAuthenticated сообщает, есть ли валидная сессия в контексте запроса.
func IsAuthenticated(r *http.Request) bool {
	return getCurrentUserID(r) > 0
}
