package handlers

import (
	"database/sql"
	"encoding/json"
	"net/http"
)

var DB *sql.DB

// DefaultUserID больше не используется в защищённых хендлерах,
// но оставлен на случай legacy-кода.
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

// requireAuth возвращает user_id и пишет 401, если не авторизован.
func requireAuth(w http.ResponseWriter, r *http.Request) (int, bool) {
	uid := getCurrentUserID(r)
	if uid == 0 {
		writeError(w, 401, "unauthorized")
		return 0, false
	}
	return uid, true
}
