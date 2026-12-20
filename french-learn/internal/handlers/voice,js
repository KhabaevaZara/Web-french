package handlers

import (
	"database/sql"
	"io"
	"net/http"
	"strings"
)

func VoicePhrase(w http.ResponseWriter, r *http.Request) {
	var phrase, translation, audioSrc sql.NullString
	err := DB.QueryRow(`
		SELECT phrase, translation, audio_src
		FROM voice_phrases ORDER BY RANDOM() LIMIT 1
	`).Scan(&phrase, &translation, &audioSrc)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	writeJSON(w, 200, map[string]string{
		"phrase":      phrase.String,
		"translation": translation.String,
		"audio_src":   audioSrc.String,
	})
}

// VoiceCompare — принимает аудио и возвращает «оценку сходства».
// Настоящий STT не реализован — возвращается детерминированная заглушка.
// TODO: подключить Whisper API / Vosk / локальный STT.
func VoiceCompare(w http.ResponseWriter, r *http.Request) {
	if err := r.ParseMultipartForm(32 << 20); err != nil {
		writeError(w, 400, "form parse error")
		return
	}
	phrase := r.FormValue("phrase")
	file, _, err := r.FormFile("audio")
	if err != nil {
		writeError(w, 400, "audio file is required")
		return
	}
	defer file.Close()
	_, _ = io.Copy(io.Discard, file)

	words := strings.Fields(phrase)
	type bkItem struct {
		Word string `json:"word"`
		Ok   bool   `json:"ok"`
	}
	breakdown := make([]bkItem, 0, len(words))
	correct := 0
	for i, w := range words {
		ok := i == 0 || i%5 != 0 // ~80% «совпало»
		breakdown = append(breakdown, bkItem{Word: w, Ok: ok})
		if ok {
			correct++
		}
	}
	score := 0
	if len(words) > 0 {
		score = correct * 100 / len(words)
	}

	writeJSON(w, 200, map[string]interface{}{
		"score":     score,
		"breakdown": breakdown,
		"advice":    "Обратите внимание на носовые гласные (on, an, in) и связки между словами.",
	})
}
