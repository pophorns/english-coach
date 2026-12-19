# CLAUDE.md — English Coach

Application personnelle d'apprentissage de l'anglais pour Richard (francophone, niveau basique), puis sa femme. Jamais vendue. Ce fichier résume le projet, les décisions et les conventions. À tenir à jour à chaque étape.

## But

- Parler couramment et comprendre une conversation à l'étranger. Priorité : compréhension orale, les autres compétences avancent en parallèle.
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
- Contenu pédagogique dans des fichiers JSON séparés du code (`content/`, à venir), original, jamais copié.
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
js/db.js              accès à IndexedDB
js/banc.js            banc d'essai iPhone (étape 1.0)
icons/, audio/        ressources (générées par outils/generer_ressources.py)
outils/               scripts Python de fabrication
```

## État

- Étape 1.0 (coquille + banc d'essai) : écrite et vérifiée en local sur PC le 2026-12-19. Déployée le 2026-12-19 sur https://pophorns.github.io/english-coach/ (dépôt public `pophorns/english-coach`, GitHub Pages, branche `main`). Pas encore testée sur l'iPhone (iPhone 14, iOS 27.2.1) : attendre le rapport du banc d'essai.
- Dépôt public : aucune donnée personnelle ni clé dans les fichiers ; commits signés avec l'adresse `noreply` de GitHub.
- Suite : 1.1 vocabulaire A1 + FSRS, 1.2 test de positionnement, 1.3 tableau de bord + sauvegarde.

## Points à surveiller (relevés le 2026-12-19, rapports de bugs, non testés sur l'appareil)

- Micro en application installée : échecs signalés selon la version d'iOS.
- iOS 27 : grésillement signalé si un son est joué pendant que le micro est ouvert → ne jamais jouer et enregistrer en même temps, fermer le micro après chaque prise.
- Le son s'arrête quand l'application passe en arrière-plan.
- Supprimer l'icône de l'écran d'accueil efface toutes les données.
