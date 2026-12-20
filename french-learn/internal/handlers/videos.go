package handlers

import (
	"database/sql"
	"encoding/json"
	"net/http"
)

func VideoTopics(w http.ResponseWriter, r *http.Request) {
	rows, err := DB.Query("SELECT id, name, COALESCE(icon,'🎬') FROM video_topics ORDER BY id")
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	defer rows.Close()

	type topic struct {
		ID   int    `json:"id"`
		Name string `json:"name"`
		Icon string `json:"icon"`
	}
	var topics []topic
	for rows.Next() {
		var t topic
		if err := rows.Scan(&t.ID, &t.Name, &t.Icon); err != nil {
			writeError(w, 500, err.Error())
			return
		}
		topics = append(topics, t)
	}
	writeJSON(w, 200, map[string]interface{}{"topics": topics})
}

func ListVideos(w http.ResponseWriter, r *http.Request) {
	topicID := r.URL.Query().Get("topic")
	rows, err := DB.Query(`
		SELECT id, title, COALESCE(level,''), COALESCE(duration,''), COALESCE(description,'')
		FROM videos WHERE topic_id = ? ORDER BY id
	`, topicID)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	defer rows.Close()

	type video struct {
		ID          int    `json:"id"`
		Title       string `json:"title"`
		Level       string `json:"level"`
		Duration    string `json:"duration"`
		Description string `json:"description"`
	}
	var videos []video
	for rows.Next() {
		var v video
		if err := rows.Scan(&v.ID, &v.Title, &v.Level, &v.Duration, &v.Description); err != nil {
			writeError(w, 500, err.Error())
			return
		}
		videos = append(videos, v)
	}
	writeJSON(w, 200, map[string]interface{}{"videos": videos})
}

func GetVideo(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var title, level, description, src, trRaw string
	err := DB.QueryRow(`
		SELECT title, COALESCE(level,''), COALESCE(description,''), src, COALESCE(transcript,'[]')
		FROM videos WHERE id = ?
	`, id).Scan(&title, &level, &description, &src, &trRaw)
	if err == sql.ErrNoRows {
		writeError(w, 404, "video not found")
		return
	}
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	var transcript []string
	_ = json.Unmarshal([]byte(trRaw), &transcript)

	writeJSON(w, 200, map[string]interface{}{
		"title":       title,
		"level":       level,
		"description": description,
		"src":         src,
		"transcript":  transcript,
	})
}
