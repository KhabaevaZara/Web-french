import asyncio
from pathlib import Path
import edge_tts


DIALOGS: dict[str, str] = {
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

VOICE = "fr-FR-DeniseNeural"


OUTPUT_DIR = Path("audio")


async def generate_audio(filename: str, text: str) -> None:
    output_path = OUTPUT_DIR / filename
    communicate = edge_tts.Communicate(text, VOICE)
    await communicate.save(str(output_path))
    print(f"✓ {output_path}")


async def generate_all() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    tasks = [
        generate_audio(filename, text)
        for filename, text in DIALOGS.items()
    ]
    await asyncio.gather(*tasks)


def main() -> None:
    asyncio.run(generate_all())

if __name__ == "__main__":
    main()