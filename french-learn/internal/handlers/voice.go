package handlers

import (
	"database/sql"
	"io"
	"net/http"
	"strconv"
	"strings"
	"unicode"
)

type voiceBreakdownItem struct {
	Word string `json:"word"`
	Ok   bool   `json:"ok"`
}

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

func VoiceCompare(w http.ResponseWriter, r *http.Request) {
	if err := r.ParseMultipartForm(32 << 20); err != nil {
		writeError(w, 400, "form parse error")
		return
	}

	phrase := strings.TrimSpace(r.FormValue("phrase"))
	if phrase == "" {
		writeError(w, 400, "phrase is required")
		return
	}

	recognized := strings.TrimSpace(r.FormValue("recognized"))
	duration, _ := strconv.ParseFloat(strings.TrimSpace(r.FormValue("duration")), 64)

	file, _, err := r.FormFile("audio")
	if err != nil {
		writeError(w, 400, "audio file is required")
		return
	}
	defer file.Close()

	audioBytes, err := io.ReadAll(io.LimitReader(file, 32<<20))
	if err != nil {
		writeError(w, 500, "failed to read audio")
		return
	}

	words := splitVoiceWords(phrase)
	if len(words) == 0 {
		writeError(w, 400, "empty phrase")
		return
	}

	// 1. Базовая проверка файла записи
	if len(audioBytes) < 512 {
		writeJSON(w, 200, map[string]interface{}{
			"score":      0,
			"breakdown":  emptyVoiceBreakdown(words),
			"recognized": recognized,
			"advice":     "Запись пустая или слишком короткая. Проверьте микрофон и попробуйте снова.",
		})
		return
	}
	if duration > 0 && duration < 0.45 {
		writeJSON(w, 200, map[string]interface{}{
			"score":      0,
			"breakdown":  emptyVoiceBreakdown(words),
			"recognized": recognized,
			"advice":     "Слишком короткая запись (менее 0,5 сек). Произнесите фразу целиком.",
		})
		return
	}

	// 2. Если браузер не передал распознанный текст
	if recognized == "" {
		advice := "Не удалось распознать речь. Откройте сайт в Chrome или Edge (там работает распознавание fr-FR) и произнесите фразу чётче."
		if duration > 0 && float64(len(audioBytes))/duration < 600 {
			advice = "Похоже, в записи тишина. Проверьте, что микрофон включён и не заглушён."
		}
		writeJSON(w, 200, map[string]interface{}{
			"score":      0,
			"breakdown":  emptyVoiceBreakdown(words),
			"recognized": "",
			"advice":     advice,
		})
		return
	}

	// 3. Реальное сравнение эталона с распознанной речью
	breakdown, correct := compareVoiceWords(words, recognized)
	score := correct * 100 / len(words)

	writeJSON(w, 200, map[string]interface{}{
		"score":      score,
		"breakdown":  breakdown,
		"recognized": recognized,
		"advice":     buildVoiceAdvice(score, breakdown),
	})
}

func splitVoiceWords(phrase string) []string {
	return strings.Fields(phrase)
}

func emptyVoiceBreakdown(words []string) []voiceBreakdownItem {
	items := make([]voiceBreakdownItem, 0, len(words))
	for _, w := range words {
		items = append(items, voiceBreakdownItem{Word: w, Ok: false})
	}
	return items
}

var frenchReplacer = strings.NewReplacer(
	"’", "'", "‘", "'", "`", "'", "´", "'",
	"œ", "oe", "æ", "ae",
	"à", "a", "á", "a", "â", "a", "ä", "a", "ã", "a", "å", "a",
	"ç", "c",
	"è", "e", "é", "e", "ê", "e", "ë", "e",
	"ì", "i", "í", "i", "î", "i", "ï", "i",
	"ñ", "n",
	"ò", "o", "ó", "o", "ô", "o", "ö", "o", "õ", "o",
	"ù", "u", "ú", "u", "û", "u", "ü", "u",
	"ý", "y", "ÿ", "y",
)

func normalizeVoiceToken(s string) string {
	s = strings.ToLower(strings.TrimSpace(s))
	s = frenchReplacer.Replace(s)
	var b strings.Builder
	for _, r := range s {
		if unicode.IsLetter(r) || unicode.IsDigit(r) {
			b.WriteRune(r)
		}
	}
	return b.String()
}

func normalizeVoiceText(s string) string {
	s = strings.ToLower(strings.TrimSpace(s))
	s = frenchReplacer.Replace(s)
	var b strings.Builder
	for _, r := range s {
		if unicode.IsLetter(r) || unicode.IsDigit(r) {
			b.WriteRune(r)
		} else if unicode.IsSpace(r) {
			b.WriteRune(' ')
		}
	}
	return strings.Join(strings.Fields(b.String()), " ")
}

func compareVoiceWords(targetWords []string, recognized string) ([]voiceBreakdownItem, int) {
	recNormText := normalizeVoiceText(recognized)
	recTokens := strings.Fields(recNormText)
	recJoined := strings.ReplaceAll(recNormText, " ", "")

	// Токены + склейки соседних слов (на случай разбиения элизий: "m" + "appelle")
	var recCombined []string
	for i := 0; i < len(recTokens); i++ {
		recCombined = append(recCombined, recTokens[i])
		if i+1 < len(recTokens) {
			recCombined = append(recCombined, recTokens[i]+recTokens[i+1])
		}
	}

	breakdown := make([]voiceBreakdownItem, 0, len(targetWords))
	correct := 0

	for _, w := range targetWords {
		tw := normalizeVoiceToken(w)
		ok := false
		if tw != "" {
			// 1. Точное совпадение с токеном/склейкой
			for _, rw := range recCombined {
				if rw == tw {
					ok = true
					break
				}
			}
			// 2. Вхождение в слитную строку (элизии/дефисы)
			if !ok && len([]rune(tw)) >= 3 && strings.Contains(recJoined, tw) {
				ok = true
			}
			// 3. Нечёткое сравнение по Левенштейну
			if !ok {
				bestDist := 1 << 30
				twRunes := []rune(tw)
				for _, rw := range recCombined {
					d := levenshteinRunes(twRunes, []rune(rw))
					if d < bestDist {
						bestDist = d
					}
				}
				if bestDist <= allowedVoiceDistance(len(twRunes)) {
					ok = true
				}
			}
		}
		if ok {
			correct++
		}
		breakdown = append(breakdown, voiceBreakdownItem{Word: w, Ok: ok})
	}
	return breakdown, correct
}

func allowedVoiceDistance(wordLen int) int {
	switch {
	case wordLen <= 2:
		return 0
	case wordLen <= 4:
		return 1
	case wordLen <= 7:
		return 2
	default:
		return wordLen / 3
	}
}

func levenshteinRunes(a, b []rune) int {
	la, lb := len(a), len(b)
	if la == 0 {
		return lb
	}
	if lb == 0 {
		return la
	}
	prev := make([]int, lb+1)
	curr := make([]int, lb+1)
	for j := 0; j <= lb; j++ {
		prev[j] = j
	}
	for i := 1; i <= la; i++ {
		curr[0] = i
		for j := 1; j <= lb; j++ {
			cost := 1
			if a[i-1] == b[j-1] {
				cost = 0
			}
			del := prev[j] + 1
			ins := curr[j-1] + 1
			sub := prev[j-1] + cost
			m := del
			if ins < m {
				m = ins
			}
			if sub < m {
				m = sub
			}
			curr[j] = m
		}
		prev, curr = curr, prev
	}
	return prev[lb]
}

func buildVoiceAdvice(score int, breakdown []voiceBreakdownItem) string {
	var missed []string
	for _, it := range breakdown {
		if !it.Ok {
			missed = append(missed, strings.Trim(it.Word, ".,!?;:"))
		}
	}
	if score == 100 {
		return "Отличное произношение! Все слова распознаны верно."
	}
	if score == 0 {
		return "Речь не совпала с фразой. Произнесите её медленнее и чётче, без лишнего шума."
	}
	if len(missed) > 0 {
		return "Не распознаны или искажены слова: " + strings.Join(missed, ", ") +
			". Обратите внимание на носовые гласные (on, an, in) и связки между словами."
	}
	return "Обратите внимание на носовые гласные (on, an, in) и связки между словами."
}
