// Tests de cohérence du projet : contenu pédagogique valide et liste du cache complète.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const lireJson = (chemin) => JSON.parse(readFileSync(join(RACINE, chemin), 'utf8'));

function fichiersDe(dossier) {
  const sortie = [];
  for (const nom of readdirSync(join(RACINE, dossier))) {
    const relatif = dossier + '/' + nom;
    if (statSync(join(RACINE, relatif)).isDirectory()) sortie.push(...fichiersDe(relatif));
    else sortie.push(relatif);
  }
  return sortie;
}

test('contenu : chaque thème existe, les identifiants sont uniques, aucun champ vide', () => {
  const index = lireJson('content/index.json');
  const vus = new Set();
  assert.ok(index.themes.length > 0);
  for (const t of index.themes) {
    const theme = lireJson(t.fichier);
    assert.equal(theme.id, t.id, t.fichier);
    assert.equal(theme.niveau, t.niveau, t.fichier);
    assert.ok(index.niveaux.includes(t.niveau), `${t.fichier} : niveau inconnu ${t.niveau}`);
    assert.ok(theme.elements.length > 0, t.fichier);
    for (const e of theme.elements) {
      assert.ok(e.id.startsWith(t.id + '-'), `${e.id} doit commencer par ${t.id}-`);
      assert.ok(!vus.has(e.id), 'identifiant en double : ' + e.id);
      vus.add(e.id);
      // « en » et « fr » obligatoires ; l'exemple est facultatif mais va toujours par deux.
      assert.equal('ex_en' in e, 'ex_fr' in e, `${e.id} : exemple incomplet`);
      for (const champ of ['en', 'fr', ...('ex_en' in e ? ['ex_en', 'ex_fr'] : [])]) {
        assert.ok(typeof e[champ] === 'string' && e[champ].trim().length > 0, `${e.id} : champ ${champ} vide`);
        assert.equal(e[champ], e[champ].trim(), `${e.id} : espaces en trop dans ${champ}`);
      }
    }
  }
});

test('cache hors-ligne : tous les fichiers de l\'application sont listés dans sw.js', () => {
  const sw = readFileSync(join(RACINE, 'sw.js'), 'utf8');
  const bloc = sw.slice(sw.indexOf('const FICHIERS = ['), sw.indexOf('];', sw.indexOf('const FICHIERS = [')));
  const listes = new Set([...bloc.matchAll(/'([^']+)'/g)].map((m) => m[1]));
  const attendus = ['index.html', 'version.js', 'manifest.webmanifest', ...['css', 'js', 'content', 'icons', 'audio'].flatMap(fichiersDe)];
  for (const f of attendus) assert.ok(listes.has(f), 'absent de la liste FICHIERS de sw.js : ' + f);
  for (const f of listes) if (f !== './') assert.ok(attendus.includes(f), 'listé dans sw.js mais introuvable : ' + f);
});
