#!/usr/bin/env python3
import os, sqlite3, subprocess, shutil, urllib.request, urllib.parse

OUT_DIR = os.path.join("public", "media", "audio")
os.makedirs(OUT_DIR, exist_ok=True)

PHRASES = [

    ("voice-bonjour", "Bonjour, comment allez-vous ?", "Bonjour%"),
    ("voice-ivan",    "Je m'appelle Ivan.",            "Je m''appelle%"),
    ("voice-cafe",    "Je voudrais un café, s'il vous plaît.", "Je voudrais%"),
]

def find_french_voice():
    try:
        out = subprocess.check_output(["say", "-v", "?"], text=True, stderr=subprocess.DEVNULL)
    except Exception:
        return None
    preferred = ["Thomas", "Amelie", "Audrey", "Aurelie", "Nicolas"]
    available = []
    for line in out.splitlines():
        if "fr_" in line:
            name = line.split()[0]
            available.append(name)
    for p in preferred:
        if p in available:
            return p
    return available[0] if available else None

def gen_with_say(voice, text, path_wav):
    cmd = [
        "say", "-v", voice,
        "--file-format=WAVE",
        "--data-format=LEI16@22050",
        "-o", path_wav,
        text,
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

def gen_with_google(text, path_mp3):
    q = urllib.parse.quote(text)
    url = f"https://translate.google.com/translate_tts?ie=UTF-8&q={q}&tl=fr&client=tw-ob"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=15) as resp:
        data = resp.read()
    if len(data) < 1000:
        raise RuntimeError("empty TTS response")
    with open(path_mp3, "wb") as f:
        f.write(data)

french_voice = find_french_voice()
print("Французский голос say:", french_voice or "не найден")

generated = {}
for slug, text, _ in PHRASES:
    wav_path = os.path.join(OUT_DIR, slug + ".wav")
    mp3_path = os.path.join(OUT_DIR, slug + ".mp3")
    url_path = None

    if french_voice:
        try:
            gen_with_say(french_voice, text, wav_path)
            url_path = f"/media/audio/{slug}.wav"
            print(f"✓ {slug}.wav (say: {french_voice})")
        except Exception as e:
            print(f"! say не сработал для {slug}: {e}")

    if not url_path:
        try:
            gen_with_google(text, mp3_path)
            url_path = f"/media/audio/{slug}.mp3"
            print(f"✓ {slug}.mp3 (Google TTS)")
        except Exception as e:
            print(f"! Google TTS не сработал для {slug}: {e}")

    generated[slug] = url_path

if os.path.exists("app.db"):
    conn = sqlite3.connect("app.db")
    cur = conn.cursor()
    for slug, _, like_pattern in PHRASES:
        
        src = generated.get(slug)
        if not src:
            continue
        cur.execute(
            "UPDATE voice_phrases SET audio_src=? WHERE phrase LIKE ?",
            (src, like_pattern),
        )
        print(f"DB: {like_pattern} → {src}")
    conn.commit()
    conn.close()

print("\nГотово.")