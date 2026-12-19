"""Génère les icônes PNG et le son de test de l'étape 1.0.

Aucune dépendance : uniquement la bibliothèque standard de Python.
Usage : python outils/generer_ressources.py  (depuis la racine du projet)
"""
import math
import struct
import wave
import zlib
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent

FOND = (37, 99, 235)      # bleu
TRAIT = (255, 255, 255)   # blanc


def ecrire_png(chemin: Path, taille: int) -> None:
    """Icône carrée : fond bleu, lettre « E » blanche dessinée en rectangles."""
    # Rectangles du « E », en fractions de la taille (x0, y0, x1, y1).
    rectangles = [
        (0.30, 0.24, 0.42, 0.76),  # barre verticale
        (0.30, 0.24, 0.72, 0.35),  # barre du haut
        (0.30, 0.445, 0.64, 0.555),  # barre du milieu
        (0.30, 0.65, 0.72, 0.76),  # barre du bas
    ]
    boites = [tuple(round(v * taille) for v in r) for r in rectangles]
    lignes = bytearray()
    for y in range(taille):
        lignes.append(0)  # filtre PNG « aucun » pour cette ligne
        for x in range(taille):
            dans = any(x0 <= x < x1 and y0 <= y < y1 for x0, y0, x1, y1 in boites)
            lignes.extend(TRAIT if dans else FOND)

    def bloc(nom: bytes, donnees: bytes) -> bytes:
        corps = nom + donnees
        return struct.pack(">I", len(donnees)) + corps + struct.pack(">I", zlib.crc32(corps))

    entete = struct.pack(">IIBBBBB", taille, taille, 8, 2, 0, 0, 0)  # 8 bits, RVB
    png = b"\x89PNG\r\n\x1a\n" + bloc(b"IHDR", entete) + bloc(b"IDAT", zlib.compress(bytes(lignes), 9)) + bloc(b"IEND", b"")
    chemin.parent.mkdir(parents=True, exist_ok=True)
    chemin.write_bytes(png)


def ecrire_son(chemin: Path) -> None:
    """Deux notes de 0,5 s (la 440 Hz puis mi 660 Hz), mono 22 050 Hz."""
    frequence_echantillonnage = 22050
    echantillons = []
    for hz in (440.0, 660.0):
        n = int(0.5 * frequence_echantillonnage)
        for i in range(n):
            # Fondu d'entrée et de sortie de 20 ms pour éviter les « clics ».
            fondu = min(1.0, i / 441, (n - i) / 441)
            echantillons.append(int(0.5 * 32767 * fondu * math.sin(2 * math.pi * hz * i / frequence_echantillonnage)))
        echantillons.extend([0] * int(0.1 * frequence_echantillonnage))
    chemin.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(chemin), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(frequence_echantillonnage)
        w.writeframes(struct.pack(f"<{len(echantillons)}h", *echantillons))


if __name__ == "__main__":
    for t in (180, 192, 512):
        ecrire_png(RACINE / "icons" / f"icon-{t}.png", t)
    ecrire_son(RACINE / "audio" / "test.wav")
    print("Ressources générées dans", RACINE)
