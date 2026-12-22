import asyncio
import edge_tts

# Тексты диалогов (можно взять из описаний тестов в БД)
DIALOGS = {
    "cafe.mp3": (
        "Bonjour, je voudrais un café, s'il vous plaît. "
        "Très bien, monsieur. Avec du sucre ? "
        "Non merci, sans sucre."
    ),
    "aeroport.mp3": (
        "Bonjour, où est la porte d'embarquement 12 ? "
        "Elle est à droite, après le contrôle de sécurité."
    ),
    "intro.mp3": (
        "Comment tu t'appelles ? "
        "Je m'appelle Marie. Et toi ? "
        "Moi, c'est Pierre."
    ),
    "hotel.mp3": (
        "Bonjour, j'ai réservé une chambre pour deux nuits. "
        "À quel nom ? "
        "Au nom de Martin."
    ),
}

VOICE = "fr-FR-DeniseNeural"  # женский голос; можно заменить на fr-FR-HenriNeural

async def generate():
    for filename, text in DIALOGS.items():
        communicate = edge_tts.Communicate(text, VOICE)
        await communicate.save(filename)
        print(f"✓ {filename}")

asyncio.run(generate())