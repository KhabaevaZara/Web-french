package handlers

import (
	"database/sql"
	"encoding/json"
	"io"
	"math"
	"net/http"
	"strconv"
	"strings"
	"unicode"
)

type voiceBreakdownItem struct {
	Word string `json:"word"`
	Ok   bool   `json:"ok"`
}

type voiceSpeechMetrics struct {
	VoicedRatio      float64 `json:"voicedRatio"`
	SpeechDuration   float64 `json:"speechDuration"`
	SyllablePeaks    int     `json:"syllablePeaks"`
	SpectralScore    float64 `json:"spectralScore"`
	RmsAvg           float64 `json:"rmsAvg"`
	RmsPeak          float64 `json:"rmsPeak"`
	VoiceDetected    bool    `json:"voiceDetected"`
	Silent           bool    `json:"silent"`
	StressCV         float64 `json:"stressCV"`
	HfRatio          float64 `json:"hfRatio"`
	ZcrAvg           float64 `json:"zcrAvg"`
	RefCompared      bool    `json:"refCompared"`
	AcousticMatch    float64 `json:"acousticMatch"`
	RefDuration      float64 `json:"refDuration"`
	DurationRatio    float64 `json:"durationRatio"`
	LanguageMismatch bool    `json:"languageMismatch"`
	MismatchReason   string  `json:"mismatchReason"`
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

	speechRaw := strings.TrimSpace(r.FormValue("speech"))
	var speech voiceSpeechMetrics
	if speechRaw != "" {
		_ = json.Unmarshal([]byte(speechRaw), &speech)
	}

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

	// 1. В распознанном тексте кириллица → точно русская речь
	if hasCyrillic(recognized) {
		writeJSON(w, 200, map[string]interface{}{
			"score":      0,
			"breakdown":  emptyVoiceBreakdown(words),
			"recognized": recognized,
			"mode":       "wrong_language",
			"advice":     "Распознана русская речь. Произнесите эталонную фразу по-французски: «" + phrase + "».",
		})
		return
	}

	// 2. Совсем пустая/короткая запись или тишина
	if len(audioBytes) < 512 || (duration > 0 && duration < 0.45) || isSilentSpeech(speech) {
		advice := "Речь не обнаружена или запись слишком тихая. Нажмите «Записать», произнесите фразу громче и остановите запись."
		if speech.RmsPeak > 0 && speech.RmsPeak < 0.02 {
			advice = "Слишком тихо (почти тишина). Говорите громче и ближе к микрофону."
		}
		writeJSON(w, 200, map[string]interface{}{
			"score":      0,
			"breakdown":  emptyVoiceBreakdown(words),
			"recognized": recognized,
			"mode":       "silence",
			"advice":     advice,
		})
		return
	}

	// 3. Если браузер распознал текст — сравниваем слова
	if recognized != "" {
		breakdown, correct := compareVoiceWords(words, recognized)
		score := correct * 100 / len(words)
		if correct == 0 {
			writeJSON(w, 200, map[string]interface{}{
				"score":      0,
				"breakdown":  breakdown,
				"recognized": recognized,
				"mode":       "wrong_language",
				"advice":     "Распознанная речь не совпадает с эталонной фразой: «" + phrase + "». Проверьте произношение и язык.",
			})
			return
		}
		writeJSON(w, 200, map[string]interface{}{
			"score":      score,
			"breakdown":  breakdown,
			"recognized": recognized,
			"mode":       "speech",
			"advice":     buildVoiceAdvice(score, breakdown),
		})
		return
	}

	// 4. STT недоступен → акустическое сравнение с эталоном
	if speechRaw != "" {
		if isWrongLanguageAcoustic(speech) {
			writeJSON(w, 200, map[string]interface{}{
				"score":      0,
				"breakdown":  emptyVoiceBreakdown(words),
				"recognized": "",
				"mode":       "wrong_language",
				"advice":     "Речь не соответствует французской эталонной фразе — возможно, вы говорите на русском или произносите другую фразу. Попробуйте сказать: «" + phrase + "».",
			})
			return
		}
		score, breakdown, advice, mode := acousticVoiceCompare(phrase, words, speech)
		writeJSON(w, 200, map[string]interface{}{
			"score":      score,
			"breakdown":  breakdown,
			"recognized": "",
			"mode":       mode,
			"advice":     advice,
		})
		return
	}

	writeJSON(w, 200, map[string]interface{}{
		"score":      0,
		"breakdown":  emptyVoiceBreakdown(words),
		"recognized": "",
		"mode":       "none",
		"advice":     "Не удалось получить данные о речи. Обновите страницу с очисткой кэша (Ctrl+F5 / Cmd+Shift+R).",
	})
}

func hasCyrillic(s string) bool {
	for _, r := range s {
		if unicode.Is(unicode.Cyrillic, r) {
			return true
		}
	}
	return false
}

func isSilentSpeech(m voiceSpeechMetrics) bool {
	if m.Silent {
		return true
	}
	if m.RmsPeak == 0 && m.VoicedRatio == 0 {
		// поля не переданы (старый клиент) — не считаем тишиной
		return false
	}
	if !m.VoiceDetected {
		return true
	}
	if m.RmsPeak > 0 && m.RmsPeak < 0.02 {
		return true
	}
	if m.VoicedRatio > 0 && m.VoicedRatio < 0.10 {
		return true
	}
	if m.SpeechDuration > 0 && m.SpeechDuration < 0.30 {
		return true
	}
	return false
}

func isWrongLanguageAcoustic(m voiceSpeechMetrics) bool {
	if m.LanguageMismatch {
		return true
	}
	// Сравнение с эталоном MFCC/DTW показало сильное несовпадение
	if m.RefCompared && m.AcousticMatch < 45 {
		return true
	}
	// Сильные ударения (типично для русского) + явное несовпадение длительности
	if m.StressCV > 0.58 && (m.DurationRatio > 1.35 || m.DurationRatio < 0.65) && (!m.RefCompared || m.AcousticMatch < 65) {
		return true
	}
	// Много высокочастотных шумов/фрикативов при плохом совпадении
	if m.HfRatio > 0.22 && m.RefCompared && m.AcousticMatch < 58 {
		return true
	}
	return false
}

func splitVoiceWords(phrase string) []string {
	fields := strings.Fields(phrase)
	out := make([]string, 0, len(fields))
	for _, f := range fields {
		if normalizeVoiceToken(f) != "" {
			out = append(out, f)
		}
	}
	return out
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
			for _, rw := range recCombined {
				if rw == tw {
					ok = true
					break
				}
			}
			if !ok && len([]rune(tw)) >= 3 && strings.Contains(recJoined, tw) {
				ok = true
			}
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

func acousticVoiceCompare(phrase string, words []string, speech voiceSpeechMetrics) (int, []voiceBreakdownItem, string, string) {
	if isSilentSpeech(speech) {
		return 0, emptyVoiceBreakdown(words),
			"Речь не обнаружена в записи. Нажмите «Записать», произнесите фразу и остановите запись.", "silence"
	}

	expSyll := estimateFrenchSyllables(phrase)
	if expSyll < 1 {
		expSyll = 1
	}
	expDur := float64(expSyll) * 0.33
	minDur := expDur * 0.55
	maxDur := expDur * 1.75
	if minDur < 0.4 {
		minDur = 0.4
	}
	if maxDur < minDur+0.4 {
		maxDur = minDur + 0.4
	}

	actualDur := speech.SpeechDuration
	if actualDur <= 0 {
		actualDur = expDur
	}

	durScore := 1.0
	if actualDur < minDur {
		durScore = actualDur / minDur
	} else if actualDur > maxDur {
		durScore = maxDur / actualDur
	}
	if durScore < 0 {
		durScore = 0
	}
	if durScore > 1 {
		durScore = 1
	}

	peaks := speech.SyllablePeaks
	if peaks < 1 && speech.SpeechDuration >= 0.3 {
		peaks = int(math.Round(speech.SpeechDuration / 0.32))
		if peaks < 1 {
			peaks = 1
		}
	}

	maxS := expSyll
	if peaks > maxS {
		maxS = peaks
	}
	if maxS < 1 {
		maxS = 1
	}
	syllScore := 1 - math.Abs(float64(peaks-expSyll))/float64(maxS)
	if syllScore < 0 {
		syllScore = 0
	}

	rate := float64(peaks) / math.Max(actualDur, 0.2)
	rhythmScore := 1.0
	if rate < 1.4 {
		rhythmScore = rate / 1.4
	} else if rate > 5.8 {
		rhythmScore = 5.8 / rate
	}
	if rhythmScore < 0 {
		rhythmScore = 0
	}

	voiceScore := 1.0
	if speech.VoicedRatio < 0.25 {
		voiceScore = speech.VoicedRatio / 0.25
	} else if speech.VoicedRatio > 0.92 {
		voiceScore = (1.0 - speech.VoicedRatio) / 0.08
		if voiceScore < 0.2 {
			voiceScore = 0.2
		}
	}
	spectral := speech.SpectralScore
	if spectral <= 0 {
		spectral = 0.7
	}
	if spectral > 1 {
		spectral = 1
	}
	voiceScore *= math.Max(0.25, spectral)
	if speech.RmsPeak < 0.05 {
		voiceScore *= math.Max(0.3, speech.RmsPeak/0.05)
	}
	if voiceScore > 1 {
		voiceScore = 1
	}
	if voiceScore < 0 {
		voiceScore = 0
	}

	total := 0.35*syllScore + 0.30*durScore + 0.15*rhythmScore + 0.20*voiceScore
	score := int(math.Round(total * 100))

	if speech.RefCompared {
		match := speech.AcousticMatch
		if match < 0 {
			match = 0
		}
		if match > 100 {
			match = 100
		}
		combined := 0.55*match + 0.45*float64(score)
		score = int(math.Round(combined))
		if score > 85 && match < 55 {
			score = 50
		}
	}

	if score < 0 {
		score = 0
	}
	if score > 100 {
		score = 100
	}

	breakdown := acousticBreakdown(words, score)

	advice := "Выполнена акустическая оценка. "
	if speech.RefCompared {
		advice += "Сравнение с эталонной записью: " + strconv.Itoa(int(math.Round(speech.AcousticMatch))) + "/100. "
	}
	switch {
	case score >= 85:
		advice += "Отличный ритм и длительность фразы!"
	case score >= 65:
		advice += "Хороший темп, но есть отклонения. Попробуйте произнести чуть ровнее."
	case score >= 40:
		advice += "Речь слышна, но темп/длительность/звучание заметно отличаются от эталона. Говорите спокойнее и чётче."
	default:
		advice += "Речь плохо совпадает с эталоном. Произнесите фразу целиком и чётче."
	}
	return score, breakdown, advice, "acoustic"
}

func acousticBreakdown(words []string, score int) []voiceBreakdownItem {
	items := make([]voiceBreakdownItem, 0, len(words))
	totalSyll := 0
	sylls := make([]int, len(words))
	for i, w := range words {
		s := countWordSyllables(w)
		if s < 1 {
			s = 1
		}
		sylls[i] = s
		totalSyll += s
	}
	target := float64(totalSyll) * float64(score) / 100.0
	remaining := target
	for i, w := range words {
		ok := remaining >= float64(sylls[i])*0.55
		if ok {
			remaining -= float64(sylls[i])
		}
		items = append(items, voiceBreakdownItem{Word: w, Ok: ok})
	}
	return items
}

func estimateFrenchSyllables(phrase string) int {
	words := splitVoiceWords(phrase)
	total := 0
	for _, w := range words {
		total += countWordSyllables(w)
	}
	return total
}

func countWordSyllables(word string) int {
	word = strings.ReplaceAll(word, "’", "'")
	parts := strings.FieldsFunc(word, func(r rune) bool {
		return r == '-' || r == '\''
	})
	total := 0
	for _, p := range parts {
		p = strings.ToLower(strings.TrimSpace(p))
		if p == "" {
			continue
		}
		if p == "qu" || p == "q" {
			continue
		}
		vowels := 0
		prevVowel := false
		for _, r := range p {
			isV := unicode.IsLetter(r) && isFrenchVowel(r)
			if isV && !prevVowel {
				vowels++
			}
			prevVowel = isV
		}
		if vowels == 0 {
			continue
		}
		if vowels > 1 && p != "le" && p != "de" && p != "je" && p != "me" &&
			p != "te" && p != "se" && p != "ce" && p != "ne" && p != "que" &&
			(strings.HasSuffix(p, "e") || strings.HasSuffix(p, "es") || strings.HasSuffix(p, "ent")) {
			if !strings.HasSuffix(p, "é") && !strings.HasSuffix(p, "è") &&
				!strings.HasSuffix(p, "ê") && !strings.HasSuffix(p, "ë") {
				vowels--
			}
		}
		if vowels < 1 {
			vowels = 1
		}
		total += vowels
	}
	return total
}

func isFrenchVowel(r rune) bool {
	switch r {
	case 'a', 'e', 'i', 'o', 'u', 'y',
		'à', 'â', 'ä', 'á', 'ã', 'å',
		'é', 'è', 'ê', 'ë',
		'î', 'ï', 'í', 'ì',
		'ô', 'ö', 'ó', 'ò', 'õ',
		'ù', 'û', 'ü', 'ú',
		'œ', 'æ':
		return true
	}
	return false
}
