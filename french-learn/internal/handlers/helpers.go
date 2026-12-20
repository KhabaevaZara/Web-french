package handlers

import (
	"database/sql"
	"encoding/json"
	"net/http"
)

// DB — общий пул, устанавливается в main.go
var DB *sql.DB

// DefaultUserID — пока без аутентификации
const DefaultUserID = 1

func writeJSON(w http.ResponseWriter, status int, v interface{}) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}
