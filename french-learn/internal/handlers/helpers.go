package handlers

import (
	"database/sql"
	"encoding/json"
	"log"
	"net/http"
	"strings"
)

var DB *sql.DB

const DefaultUserID = 1

type userIDKey struct{}

func writeJSON(w http.ResponseWriter, status int, v interface{}) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

func getCurrentUserID(r *http.Request) int {
	if v := r.Context().Value(userIDKey{}); v != nil {
		if id, ok := v.(int); ok {
			return id
		}
	}
	return 0
}

func requireAuth(w http.ResponseWriter, r *http.Request) (int, bool) {
	uid := getCurrentUserID(r)
	if uid == 0 {
		writeError(w, 401, "unauthorized")
		return 0, false
	}
	return uid, true
}

func logActivity(uid int, kind, title, detail string, score int) {
	if uid == 0 {
		return
	}
	_, _ = DB.Exec(`
		INSERT INTO activity_log (user_id, kind, title, detail, score)
		VALUES (?, ?, ?, ?, ?)
	`, uid, kind, title, detail, score)
}

func upsertVocab(uid int, word, translation string, correct bool) {
	word = strings.TrimSpace(word)
	if uid == 0 || word == "" {
		log.Printf("[upsertVocab] skip: uid=%d word=%q", uid, word)
		return
	}

	var id, c, w int
	err := DB.QueryRow(`SELECT id, correct_count, wrong_count FROM user_vocab WHERE user_id=? AND word=?`, uid, word).
		Scan(&id, &c, &w)

	var transArg interface{} = translation
	if strings.TrimSpace(translation) == "" {
		transArg = nil
	}

	if err != nil {
		// Первое появление слова: «Знаю» сразу -> known, «Не знаю» -> error
		status := "known"
		cc, ww := 1, 0
		if !correct {
			status = "error"
			cc, ww = 0, 1
		}
		_, execErr := DB.Exec(`
			INSERT INTO user_vocab (user_id, word, translation, status, correct_count, wrong_count)
			VALUES (?, ?, ?, ?, ?, ?)
		`, uid, word, transArg, status, cc, ww)
		if execErr != nil {
			log.Printf("[upsertVocab] INSERT error: uid=%d word=%q err=%v", uid, word, execErr)
		} else {
			log.Printf("[upsertVocab] INSERT ok: uid=%d word=%q status=%s", uid, word, status)
		}
		return
	}

	if correct {
		c++
	} else {
		w++
	}

	status := "learning"
	switch {
	case c >= 1 && w == 0:
		status = "known"
	case c >= 2 && c > w*2:
		status = "known"
	case w >= 1 && w >= c:
		status = "error"
	}

	_, execErr := DB.Exec(`
		UPDATE user_vocab
		SET translation=COALESCE(?, translation), status=?, correct_count=?, wrong_count=?, updated_at=CURRENT_TIMESTAMP
		WHERE id=?
	`, transArg, status, c, w, id)
	if execErr != nil {
		log.Printf("[upsertVocab] UPDATE error: id=%d err=%v", id, execErr)
	} else {
		log.Printf("[upsertVocab] UPDATE ok: uid=%d word=%q status=%s c=%d w=%d", uid, word, status, c, w)
	}
}
