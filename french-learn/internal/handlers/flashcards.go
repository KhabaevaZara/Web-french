package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
)

func ListDecks(w http.ResponseWriter, r *http.Request) {
	rows, err := DB.Query(`
		SELECT d.id, d.name, COUNT(f.id)
		FROM decks d
		LEFT JOIN flashcards f ON f.deck_id = d.id
		GROUP BY d.id ORDER BY d.id
	`)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	defer rows.Close()

	type deck struct {
		ID        int    `json:"id"`
		Name      string `json:"name"`
		WordCount int    `json:"word_count"`
	}
	var decks []deck
	for rows.Next() {
		var d deck
		if err := rows.Scan(&d.ID, &d.Name, &d.WordCount); err != nil {
			writeError(w, 500, err.Error())
			return
		}
		decks = append(decks, d)
	}
	writeJSON(w, 200, map[string]interface{}{"decks": decks})
}

func DeckWords(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	rows, err := DB.Query(`
		SELECT word, translation,
		       COALESCE(transcription,''), COALESCE(example,''), COALESCE(audio_src,'')
		FROM flashcards WHERE deck_id = ? ORDER BY id
	`, id)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	defer rows.Close()

	type word struct {
		Word          string `json:"word"`
		Translation   string `json:"translation"`
		Transcription string `json:"transcription"`
		Example       string `json:"example"`
		AudioSrc      string `json:"audio_src"`
	}
	var words []word
	for rows.Next() {
		var item word
		if err := rows.Scan(&item.Word, &item.Translation, &item.Transcription, &item.Example, &item.AudioSrc); err != nil {
			writeError(w, 500, err.Error())
			return
		}
		words = append(words, item)
	}
	writeJSON(w, 200, map[string]interface{}{"words": words})
}

func SaveFlashcardProgress(w http.ResponseWriter, r *http.Request) {
	uid, ok := requireAuth(w, r)
	if !ok {
		return
	}

	var body struct {
		DeckID       int                `json:"deck_id"`
		Known        int                `json:"known"`
		Unknown      int                `json:"unknown"`
		Words        []vocabWordPayload `json:"words"`
		KnownWords   []vocabWordPayload `json:"known_words"`
		UnknownWords []vocabWordPayload `json:"unknown_words"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeError(w, 400, "bad json")
		return
	}

	// Сохраняем агрегированный прогресс по колоде
	if _, err := DB.Exec(`
		INSERT INTO flashcard_progress (user_id, deck_id, known, unknown)
		VALUES (?, ?, ?, ?)
	`, uid, body.DeckID, body.Known, body.Unknown); err != nil {
		writeError(w, 500, err.Error())
		return
	}

	// 1. Массив words с полями known / correct / isKnown
	for _, wd := range body.Words {
		if wd.Word != "" {
			upsertVocab(uid, wd.Word, wd.Translation, wd.isKnown())
		}
	}

	// 2. Альтернативные массивы known_words / unknown_words
	for _, wd := range body.KnownWords {
		if wd.Word != "" {
			upsertVocab(uid, wd.Word, wd.Translation, true)
		}
	}
	for _, wd := range body.UnknownWords {
		if wd.Word != "" {
			upsertVocab(uid, wd.Word, wd.Translation, false)
		}
	}

	logActivity(uid, "flashcards", "Карточки",
		fmt.Sprintf("Знаю: %d, Не знаю: %d", body.Known, body.Unknown), body.Known)

	writeJSON(w, 200, map[string]bool{"ok": true})
}
