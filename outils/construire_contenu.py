"""Fabrique les fichiers JSON du contenu à partir des fichiers texte de contenu_source/.

Un fichier source = un thème. Exemple : contenu_source/a2/hotel.txt

    # id: hotel
    # titre: Hôtel
    anglais | français
    anglais | français | exemple anglais | exemple français

Le niveau vient du nom du dossier (a2 → A2). Les identifiants des éléments
suivent l'ordre des lignes (hotel-001, hotel-002…) : pour ne pas décaler les
révisions déjà enregistrées sur les téléphones, on AJOUTE les nouvelles lignes
À LA FIN, on n'en insère ni n'en supprime jamais au milieu.

Après avoir ajouté un thème : l'inscrire dans content/index.json et dans la
liste FICHIERS de sw.js (les tests le vérifient).

Usage : python outils/construire_contenu.py
"""
import json
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
SOURCE = RACINE / "contenu_source"
SORTIE = RACINE / "content"


def construire(fichier: Path) -> Path:
    niveau = fichier.parent.name.upper()
    entete = {}
    elements = []
    for numero, ligne in enumerate(fichier.read_text(encoding="utf-8").splitlines(), 1):
        ligne = ligne.strip()
        if not ligne:
            continue
        if ligne.startswith("#"):
            cle, _, valeur = ligne[1:].partition(":")
            entete[cle.strip()] = valeur.strip()
            continue
        champs = [c.strip() for c in ligne.split("|")]
        if len(champs) not in (2, 4) or not all(champs):
            sys.exit(f"{fichier.name}, ligne {numero} : il faut 2 ou 4 champs non vides séparés par « | »")
        element = {"id": f"{entete['id']}-{len(elements) + 1:03d}", "en": champs[0], "fr": champs[1]}
        if len(champs) == 4:
            element["ex_en"], element["ex_fr"] = champs[2], champs[3]
        elements.append(element)
    if "id" not in entete or "titre" not in entete:
        sys.exit(f"{fichier.name} : les lignes « # id: » et « # titre: » sont obligatoires")
    donnees = {"schema": 1, "id": entete["id"], "niveau": niveau, "titre": entete["titre"], "elements": elements}
    cible = SORTIE / fichier.parent.name / (fichier.stem + ".json")
    cible.parent.mkdir(parents=True, exist_ok=True)
    cible.write_text(json.dumps(donnees, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    return cible


if __name__ == "__main__":
    for source in sorted(SOURCE.glob("*/*.txt")):
        cible = construire(source)
        print(f"{source.relative_to(RACINE)} -> {cible.relative_to(RACINE)}")
