package handlers

import (
	"encoding/json"
	"net/http"
)

func ListAudio(w http.ResponseWriter, r *http.Request) {
	rows, err := DB.Query(`
		SELECT id, title, COALESCE(level,''), COALESCE(duration,''),
		       src, COALESCE(transcript,'[]')
		FROM audio_tracks ORDER BY id
	`)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	defer rows.Close()

	type track struct {
		ID         int      `json:"id"`
		Title      string   `json:"title"`
		Level      string   `json:"level"`
		Duration   string   `json:"duration"`
		Src        string   `json:"src"`
		Transcript []string `json:"transcript"`
	}
	var tracks []track
	for rows.Next() {
		var t track
		var trRaw string
		if err := rows.Scan(&t.ID, &t.Title, &t.Level, &t.Duration, &t.Src, &trRaw); err != nil {
			writeError(w, 500, err.Error())
			return
		}
		_ = json.Unmarshal([]byte(trRaw), &t.Transcript)
		tracks = append(tracks, t)
	}
	writeJSON(w, 200, map[string]interface{}{"tracks": tracks})
}
