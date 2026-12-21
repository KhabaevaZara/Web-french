package handlers

import (
	"database/sql"
	"encoding/json"
	"net/http"
)

func ListAudio(w http.ResponseWriter, r *http.Request) {
	rows, err := DB.Query(`
		SELECT id, title, COALESCE(level,''), COALESCE(duration,''),
		       src, COALESCE(transcript,'[]'),
		       COALESCE(description,''), COALESCE(translation,'[]'), COALESCE(vocab,'[]')
		FROM audio_tracks ORDER BY id
	`)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	defer rows.Close()

	type vocabItem struct {
		FR  string `json:"fr"`
		RU  string `json:"ru"`
		IPA string `json:"ipa"`
	}
	type track struct {
		ID          int         `json:"id"`
		Title       string      `json:"title"`
		Level       string      `json:"level"`
		Duration    string      `json:"duration"`
		Src         string      `json:"src"`
		Transcript  []string    `json:"transcript"`
		Description string      `json:"description"`
		Translation []string    `json:"translation"`
		Vocab       []vocabItem `json:"vocab"`
	}

	var tracks []track
	for rows.Next() {
		var t track
		var trRaw, translRaw, vocabRaw sql.NullString
		if err := rows.Scan(&t.ID, &t.Title, &t.Level, &t.Duration,
			&t.Src, &trRaw, &t.Description, &translRaw, &vocabRaw); err != nil {
			writeError(w, 500, err.Error())
			return
		}
		_ = json.Unmarshal([]byte(trRaw.String), &t.Transcript)
		_ = json.Unmarshal([]byte(translRaw.String), &t.Translation)
		_ = json.Unmarshal([]byte(vocabRaw.String), &t.Vocab)
		tracks = append(tracks, t)
	}
	writeJSON(w, 200, map[string]interface{}{"tracks": tracks})
}
