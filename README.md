# English Coach

Application web installable (PWA) d'apprentissage de l'anglais, qui fonctionne sans réseau.

Adresse : https://pophorns.github.io/english-coach/ (dépôt public `pophorns/english-coach`, GitHub Pages sur la branche `main`).

## Essayer sur le PC

```powershell
python -m http.server 8490 --bind 127.0.0.1 --directory C:\Users\richa\english-coach
```

Puis ouvrir `http://localhost:8490`.

## Publier une mise à jour

1. Augmenter le numéro dans `version.js`.
2. Si un fichier a été ajouté, l'ajouter à la liste `FICHIERS` de `sw.js`.
3. Envoyer les fichiers : `git add -A`, `git commit -m "…"`, `git push`. GitHub Pages republie le site en une minute environ.
4. Sur le téléphone : ouvrir l'application avec du réseau, puis appuyer sur « Mettre à jour » quand le bandeau apparaît.

## Installer sur iPhone

1. Ouvrir l'adresse du site dans **Safari**.
2. En bas, dans la barre d'adresse, toucher la petite icône à traits horizontaux à gauche de l'adresse, puis **Partager**, puis **Sur l'écran d'accueil**, puis **Ajouter** (chemin constaté sur iOS 27).
3. Ouvrir l'application depuis son icône, une première fois avec du réseau.
4. Elle fonctionne ensuite sans connexion.

Attention : supprimer l'icône efface toutes les données de l'application. Faire un export avant.

## Régénérer les icônes et le son de test

```powershell
python outils\generer_ressources.py
```
