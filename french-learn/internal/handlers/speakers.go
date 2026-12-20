package handlers

import "net/http"

func SpeakerRegions(w http.ResponseWriter, r *http.Request) {
	rows, err := DB.Query("SELECT id, name FROM speaker_regions ORDER BY id")
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	defer rows.Close()

	type region struct {
		ID   int    `json:"id"`
		Name string `json:"name"`
	}
	var regions []region
	for rows.Next() {
		var reg region
		if err := rows.Scan(&reg.ID, &reg.Name); err != nil {
			writeError(w, 500, err.Error())
			return
		}
		regions = append(regions, reg)
	}
	writeJSON(w, 200, map[string]interface{}{"regions": regions})
}

func ListSpeakers(w http.ResponseWriter, r *http.Request) {
	regionID := r.URL.Query().Get("region")
	if regionID == "" {
		regionID = "all"
	}

	rows, err := DB.Query(`
		SELECT name, COALESCE(city,''), COALESCE(country,''), COALESCE(age,0),
		       COALESCE(photo,''), COALESCE(audio_src,''), COALESCE(transcript,''),
		       COALESCE(samples_count,0)
		FROM speakers
		WHERE (? = 'all' OR region_id = ?)
		ORDER BY id
	`, regionID, regionID)
	if err != nil {
		writeError(w, 500, err.Error())
		return
	}
	defer rows.Close()

	type speaker struct {
		Name         string `json:"name"`
		City         string `json:"city"`
		Country      string `json:"country"`
		Age          int    `json:"age"`
		Photo        string `json:"photo"`
		AudioSrc     string `json:"audio_src"`
		Transcript   string `json:"transcript"`
		SamplesCount int    `json:"samples_count"`
	}
	var speakers []speaker
	for rows.Next() {
		var s speaker
		if err := rows.Scan(&s.Name, &s.City, &s.Country, &s.Age,
			&s.Photo, &s.AudioSrc, &s.Transcript, &s.SamplesCount); err != nil {
			writeError(w, 500, err.Error())
			return
		}
		speakers = append(speakers, s)
	}
	writeJSON(w, 200, map[string]interface{}{"speakers": speakers})
}
