# CLAUDE.md — English Coach

Application personnelle d'apprentissage de l'anglais pour Richard (francophone, niveau basique), puis sa femme. Jamais vendue. Ce fichier résume le projet, les décisions et les conventions. À tenir à jour à chaque étape.

## But

- Communiquer tous les jours et approcher un anglais courant, dans tous les contextes : quotidien, voyage et professionnel (précisé par Richard le 2026-12-19). Priorité : compréhension orale, les autres compétences avancent en parallèle.
- Richard n'est PAS un débutant complet : ne jamais lui servir du contenu de base (« hello », « goodbye ») sans passer par le test de niveau. Il attend du volume, de la diversité et du contenu d'adulte, pas un échantillon.
- Un coach sérieux, pas un jeu. Séances de 10 à 15 minutes, lancées quand l'utilisateur le décide (pas de rappel).
- Interface et explications en français. Contenu en anglais, accent américain de référence, accents variés pour l'écoute.

## Contraintes non négociables

1. PWA installée sur iPhone par Safari « Sur l'écran d'accueil ». Pas d'App Store, aucun coût fixe.
2. Hors-ligne d'abord : tout le cœur marche sans réseau. Aucune ressource chargée depuis un CDN.
3. Données sur le téléphone (IndexedDB), avec export et import en un fichier.
4. Hébergement statique gratuit en HTTPS. Mise à jour propre du cache.
5. Clé API jamais dans le code ni dans le dépôt.

## Décisions techniques

- Pas de framework, pas d'étape de compilation : HTML, CSS, JavaScript en modules natifs.
- Service worker écrit à la main (`sw.js`) : cache nommé `coach-<version>`, servi en priorité. Réponses 206 fabriquées pour l'audio (exigé par Safari).
- Mise à jour : on augmente `APP_VERSION` dans `version.js`, l'application affiche un bandeau « Mettre à jour ».
- IndexedDB par la petite couche `js/db.js`.
- Graphiques en SVG faits main (à venir). Révisions espacées FSRS (à venir, étape 1.1).
- Audio du contenu : fichiers préenregistrés produits sur le PC. Voix du téléphone en secours.
- La reconnaissance vocale du navigateur n'est pas utilisée (peu fiable en application installée).
- IA en ligne (phase 4) : relais Cloudflare Worker avec plafond mensuel par personne ; Haiku pour le dialogue, Sonnet pour les bilans. Plafond atteint → retour au mode hors-ligne.
- Outils de fabrication en Python (bibliothèque standard), dans `outils/`.

## Conventions

- Tout en français : interface, commentaires, noms de fonctions et de variables.
- Tout fichier ajouté à l'application doit être ajouté à la liste `FICHIERS` de `sw.js`, sinon il manque hors-ligne.
- Chaque déploiement augmente `APP_VERSION`.
- Contenu pédagogique séparé du code, original, jamais copié. Pour en ajouter : ajouter des lignes À LA FIN d'un fichier de `contenu_source/` (jamais au milieu : les identifiants suivent l'ordre des lignes), lancer `python outils/construire_contenu.py`, inscrire tout nouveau thème dans `content/index.json` et `sw.js`.
- Ne pas nommer un fichier de `js/` `test-…` ou `….test.js` : Node le prendrait pour un test.
- Tests automatiques sur la logique (révisions, notes) avec `node --test` (à partir de l'étape 1.1).
- Une étape à la fois, testée sur l'iPhone avant la suivante.

## Structure

```
index.html            page unique
version.js            numéro de version (lu par la page et par sw.js)
sw.js                 service worker (cache hors-ligne)
manifest.webmanifest  description de l'application installable
css/app.css           styles
js/app.js             navigation, réseau, mise à jour
js/db.js              accès à IndexedDB (magasins kv, cartes, journal)
js/fsrs.js            calcul des révisions espacées FSRS-6 (pur, testé)
js/planif.js          notation d'une carte et composition de la séance (pur, testé)
js/contenu.js         chargement du contenu JSON
js/voix.js            audio : fichier préenregistré sinon voix du téléphone
js/accueil.js         écran d'accueil
js/seance.js          écran de séance
js/banc.js            banc d'essai iPhone (étape 1.0)
js/positionnement.js  test de niveau : tirage des questions, niveau de départ (pur, testé)
js/niveau.js          écran du test de niveau
js/parcours.js        niveau de départ et éléments écartés
contenu_source/       contenu écrit à la main, une ligne par élément (anglais | français)
content/              contenu servi à l'application (index.json + un JSON par thème),
                      fabriqué par outils/construire_contenu.py (thèmes A1 écrits directement en JSON)
tests/                tests automatiques (lancer : node --test)
icons/, audio/        ressources (générées par outils/generer_ressources.py)
outils/               scripts Python de fabrication
```

## État

- Étape 1.0 (coquille + banc d'essai) : validée sur l'iPhone le 2026-12-19.
- Version 1.1.0 (2026-12-19) : révisions FSRS-6 et séance du jour. Rejetée telle quelle par Richard : contenu trop élémentaire (80 expressions A1) et pas de test de niveau.
- Version 1.2.0 (2026-12-19) : test de niveau adaptatif, bouton « Je connais déjà », 12 thèmes et 380 éléments de A1 à B2 (quotidien, voyage, professionnel). 32 tests automatiques. Vérifiée en local sur PC. À tester sur l'iPhone.
- Version 1.3.0 (2026-12-23) : séance par thème depuis l'accueil (`#/theme/<id>`), tous niveaux, hors quota de nouveautés du jour ; bouton « Continuer ce thème ». Vérifiée en local sur PC. Version 1.3.1 : le test de niveau garde les cartes des thèmes ouverts depuis l'accueil (liste `themesChoisis`, notée à l'ouverture d'un thème à partir de la 1.3.1).
- Version 1.4.0 (2026-12-23) : 30 phrases de plus par thème, 740 éléments au total (70 par thème A1, 60 pour les autres). Les ajouts A1 sont faits directement dans les JSON, à la fin.
- Version 1.5.0 (2026-12-23) : écran « Voix » (`#/voix`, `js/reglage-voix.js`) pour écouter et choisir une voix anglaise du téléphone ; choix gardé dans `kv` sous `voix`, retour possible au choix automatique. Vérifié sur PC seulement ; inconnu : quelles voix l'application installée voit sur l'iPhone. Version 1.5.1 : la liste ne garde que les voix humaines connues (liste `VOIX_HUMAINES` dans `js/voix.js`), car Richard y voyait des voix de robot inutilisables. Version 1.5.2 : doublons retirés (une voix par prénom et par accent, meilleure qualité gardée).
- Site : https://pophorns.github.io/english-coach/ (dépôt public `pophorns/english-coach`, GitHub Pages, branche `main`). Aucune donnée personnelle ni clé dans les fichiers ; commits avec l'adresse `noreply` de GitHub.
- Suite : grossir le contenu au niveau trouvé par le test (plusieurs centaines d'éléments par niveau, dialogues à écouter), audio préenregistré (outil à choisir avec Richard), grammaire, conjugaison, compréhension orale, tableau de bord + sauvegarde.

## Règles pédagogiques en place (1.1)

- Chaque élément donne deux cartes : `ecoute` (on entend l'anglais, on doit comprendre) et `prod` (on lit le français, on dit l'anglais). La carte `prod` n'arrive que le lendemain de la découverte.
- Test de niveau (`js/niveau.js`, calcul dans `js/positionnement.js`) : 8 questions à choix multiple par niveau, moitié écoute, moitié lecture ; niveau acquis à 80 % ; arrêt au premier niveau non acquis, qui devient le niveau de départ. Il retire des révisions les cartes des niveaux inférieurs. Il mesure la compréhension de phrases, pas la grammaire ni l'oral.
- Nouveautés proposées seulement à partir du niveau de départ, niveau par niveau, en alternant les thèmes. « Je connais déjà » écarte un élément pour de bon (`js/parcours.js`).
- 8 nouveautés par jour au plus (bouton « 5 de plus » quand la séance est finie), 60 révisions au plus par séance.
- Auto-évaluation à quatre notes : À revoir (revient 5 min plus tard, dans la séance), Difficile, Bien, Facile.
- Rétention visée 90 %, intervalle maximal 365 jours. « Maîtrisé » = stabilité de 21 jours ou plus.
- FSRS-6 : paramètres par défaut et formules relus sur le wiki officiel le 2026-12-19, sauf la stabilité après oubli, reprise de mémoire (voir l'en-tête de `js/fsrs.js`).
- Audio : pour l'instant la voix du téléphone (Samantha). Un élément pourra porter `audio` et `audio_ex` (chemins de fichiers) : `js/voix.js` les joue en priorité.
- Contenu écrit par Claude, sans relecture par un natif.

## Résultats du banc d'essai (iPhone 14, iOS 27.2.1, application installée, 2026-12-19)

- Marche : cache hors-ligne (12 fichiers), IndexedDB (stockage séparé de celui de Safari), son préenregistré, voix du système, micro (format `audio/mp4`, AAC), sauvegarde d'un enregistrement dans la base, enchaînement modèle → micro → réécoute automatique → modèle sans nouvel appui et sans grésillement, export par partage puis import par « Choisir un fichier ».
- Ne marche pas : reconnaissance vocale du navigateur (erreur `aborted` en application installée ; irrégulière dans Safari) → non utilisée. Stockage protégé contre la purge : non accordé → l'export régulier est indispensable.
- Voix anglaises utiles : Samantha (en-US), Daniel (en-GB), Karen (en-AU), Moira (en-IE), Rishi (en-IN), Tessa (en-ZA). Les autres sont des voix gadgets à filtrer.
- Pas encore vérifié : mode avion dans l'application installée (vérifié seulement dans Safari).
- Défaut connu du banc : le cadre du rapport ne se sélectionne pas à la main sur iPhone → prévoir un envoi par partage.
- Installation sur iOS 27 : dans Safari, l'icône à traits horizontaux à gauche de l'adresse → Partager → « Sur l'écran d'accueil ». Il n'y a plus de bouton carré avec flèche dans la barre.
- Richard veut des consignes très concrètes, étape par étape, sans vocabulaire technique.

## Points à surveiller (relevés le 2026-12-19, rapports de bugs, non testés sur l'appareil)

- Micro en application installée : échecs signalés selon la version d'iOS.
- iOS 27 : grésillement signalé si un son est joué pendant que le micro est ouvert → ne jamais jouer et enregistrer en même temps, fermer le micro après chaque prise.
- Le son s'arrête quand l'application passe en arrière-plan.
- Supprimer l'icône de l'écran d'accueil efface toutes les données.
