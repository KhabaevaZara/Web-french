package handlers

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
)

func normalizeVideoIcon(s string) string {
	s = strings.TrimSpace(s)
	if s == "" || (!strings.HasPrefix(s, "/") && !strings.HasPrefix(s, "http")) {
		return "/media/tools/videos.png"
	}
	return s
}

func publicFileExists(urlPath string) bool {
	if urlPath == "" || !strings.HasPrefix(urlPath, "/") {
		return false
	}
	full := filepath.Join("public", filepath.FromSlash(strings.TrimPrefix(urlPath, "/")))
	info, err := os.Stat(full)
	return err == nil && !info.IsDir() && info.Size() > 0
}

func resolveVideoThumb(src string) string {
	if src == "" {
		return ""
	}
	base := strings.TrimSuffix(filepath.Base(src), filepath.Ext(src))
	for _, ext := range []string{".jpg", ".jpeg", ".png", ".webp"} {
		candidate := "/media/videos/thumbs/" + base + ext
		if publicFileExists(candidate) {
			return candidate
		}
	}
	return ""
}

func VideoTopics(w http.ResponseWriter, r *http.Request) {
	rows, err := DB.Query("SELECT id, name, COALESCE(icon,'') FROM video_topics ORDER BY id")
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	defer rows.Close()

	type topic struct {
		ID         int    `json:"id"`
		Name       string `json:"name"`
		Icon       string `json:"icon"`
		VideoCount int    `json:"video_count"`
	}
	var topics []topic
	for rows.Next() {
		var t topic
		var icon string
		if err := rows.Scan(&t.ID, &t.Name, &icon); err != nil {
			writeError(w, 500, err.Error())
			return
		}
		t.Icon = normalizeVideoIcon(icon)
		_ = DB.QueryRow("SELECT COUNT(*) FROM videos WHERE topic_id = ?", t.ID).Scan(&t.VideoCount)
		topics = append(topics, t)
	}
	writeJSON(w, 200, map[string]interface{}{"topics": topics})
}

type videoCard struct {
	ID          int    `json:"id"`
	Title       string `json:"title"`
	Level       string `json:"level"`
	Duration    string `json:"duration"`
	Description string `json:"description"`
	Src         string `json:"src"`
	Thumb       string `json:"thumb"`
	Exists      bool   `json:"exists"`
}

func ListVideos(w http.ResponseWriter, r *http.Request) {
	topicID := strings.TrimSpace(r.URL.Query().Get("topic"))

	var rows *sql.Rows
	var err error
	if topicID == "" || topicID == "all" {
		rows, err = DB.Query(`
			SELECT id, title, COALESCE(level,''), COALESCE(duration,''), COALESCE(description,''), COALESCE(src,'')
			FROM videos ORDER BY id
		`)
	} else {
		rows, err = DB.Query(`
			SELECT id, title, COALESCE(level,''), COALESCE(duration,''), COALESCE(description,''), COALESCE(src,'')
			FROM videos WHERE topic_id = ? ORDER BY id
		`, topicID)
	}
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	defer rows.Close()

	var videos []videoCard
	for rows.Next() {
		var v videoCard
		if err := rows.Scan(&v.ID, &v.Title, &v.Level, &v.Duration, &v.Description, &v.Src); err != nil {
			writeError(w, 500, err.Error())
			return
		}
		v.Exists = publicFileExists(v.Src)
		v.Thumb = resolveVideoThumb(v.Src)
		videos = append(videos, v)
	}
	writeJSON(w, 200, map[string]interface{}{"videos": videos})
}

func GetVideo(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var topicID int
	var title, level, duration, description, src, trRaw string
	err := DB.QueryRow(`
		SELECT topic_id, title, COALESCE(level,''), COALESCE(duration,''),
		       COALESCE(description,''), COALESCE(src,''), COALESCE(transcript,'[]')
		FROM videos WHERE id = ?
	`, id).Scan(&topicID, &title, &level, &duration, &description, &src, &trRaw)
	if err == sql.ErrNoRows {
		writeError(w, 404, "video not found")
		return
	}
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}

	var transcript []string
	if err := json.Unmarshal([]byte(trRaw), &transcript); err != nil {
		if strings.TrimSpace(trRaw) != "" && trRaw != "[]" {
			transcript = []string{trRaw}
		}
	}

	writeJSON(w, 200, map[string]interface{}{
		"id":          id,
		"topic_id":    topicID,
		"title":       title,
		"level":       level,
		"duration":    duration,
		"description": description,
		"src":         src,
		"exists":      publicFileExists(src),
		"thumb":       resolveVideoThumb(src),
		"transcript":  transcript,
	})
}

func UploadVideo(w http.ResponseWriter, r *http.Request) {
	uid, ok := requireAuth(w, r)
	if !ok {
		return
	}
	_ = uid

	idStr := r.PathValue("id")
	vid, err := strconv.Atoi(idStr)
	if err != nil || vid <= 0 {
		writeError(w, 400, "invalid video id")
		return
	}

	var count int
	if err := DB.QueryRow("SELECT COUNT(*) FROM videos WHERE id = ?", vid).Scan(&count); err != nil || count == 0 {
		writeError(w, 404, "video not found")
		return
	}

	mr, err := r.MultipartReader()
	if err != nil {
		writeError(w, 400, "multipart/form-data required")
		return
	}

	allowed := map[string]bool{
		".mp4": true, ".webm": true, ".mov": true, ".m4v": true, ".ogv": true,
	}

	var savedURL string
	for {
		part, err := mr.NextPart()
		if err == io.EOF {
			break
		}
		if err != nil {
			writeError(w, 400, "failed to read multipart: "+err.Error())
			return
		}
		if part.FormName() != "video" && part.FormName() != "file" {
			_, _ = io.Copy(io.Discard, part)
			_ = part.Close()
			continue
		}

		origName := part.FileName()
		ext := strings.ToLower(filepath.Ext(origName))
		if !allowed[ext] {
			_ = part.Close()
			writeError(w, 400, "unsupported video format (allowed: mp4, webm, mov, m4v, ogv)")
			return
		}

		dir := filepath.Join("public", "media", "videos")
		if err := os.MkdirAll(dir, 0755); err != nil {
			_ = part.Close()
			writeError(w, 500, err.Error())
			return
		}

		filename := fmt.Sprintf("video_%d%s", vid, ext)
		fullPath := filepath.Join(dir, filename)
		tmpPath := fullPath + ".part"

		dst, err := os.Create(tmpPath)
		if err != nil {
			_ = part.Close()
			writeError(w, 500, err.Error())
			return
		}

		_, copyErr := io.Copy(dst, io.LimitReader(part, 2<<30)) // до 2 ГБ
		closeErr := dst.Close()
		_ = part.Close()

		if copyErr != nil || closeErr != nil {
			_ = os.Remove(tmpPath)
			writeError(w, 500, "failed to save video")
			return
		}
		if err := os.Rename(tmpPath, fullPath); err != nil {
			_ = os.Remove(tmpPath)
			writeError(w, 500, err.Error())
			return
		}

		savedURL = "/media/videos/" + filename
		break
	}

	if savedURL == "" {
		writeError(w, 400, "field 'video' with file is required")
		return
	}

	if _, err := DB.Exec("UPDATE videos SET src = ? WHERE id = ?", savedURL, vid); err != nil {
		writeError(w, 500, err.Error())
		return
	}

	writeJSON(w, 200, map[string]interface{}{
		"ok":     true,
		"src":    savedURL,
		"exists": true,
		"thumb":  resolveVideoThumb(savedURL),
	})
}
