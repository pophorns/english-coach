// Parcours de l'utilisateur : niveau de départ (issu du test) et éléments écartés
// (« Je connais déjà »). Sert à ne proposer que des nouveautés utiles.
import { lire, ecrire, tout, supprimer } from './db.js';

// Résultat du dernier test de niveau, ou null s'il n'a pas été fait.
// { date, niveau, resultats: { A1: {bons, total}, … }, toutAcquis }
export function lirePositionnement() {
  return lire('kv', 'positionnement').then((v) => v || null);
}

// Enregistre le résultat du test et remet le parcours d'aplomb :
//  - les cartes des niveaux inférieurs au niveau de départ sont retirées des révisions,
//    sauf celles des thèmes que l'utilisateur a choisis lui-même sur l'accueil ;
//  - le quota de nouveautés du jour repart de zéro, pour commencer tout de suite au bon niveau.
export async function enregistrerPositionnement(p, contenu) {
  await ecrire('kv', 'positionnement', p);
  const historique = (await lire('kv', 'evaluations')) || [];
  historique.push(p);
  await ecrire('kv', 'evaluations', historique);

  const rangDepart = contenu.niveaux.indexOf(p.niveau);
  const choisis = await lireThemesChoisis();
  for (const carte of await tout('cartes')) {
    const element = contenu.parId.get(carte.element);
    if (!element || choisis.has(element.theme)) continue;
    if (contenu.niveaux.indexOf(element.niveau) < rangDepart) await supprimer('cartes', carte.id);
  }
  await supprimer('kv', 'nouveauxDuJour');
}

// Thèmes que l'utilisateur a ouverts lui-même depuis l'accueil : le test de niveau
// ne retire jamais leurs cartes.
export async function lireThemesChoisis() {
  return new Set((await lire('kv', 'themesChoisis')) || []);
}

export async function noterThemeChoisi(idTheme) {
  const s = await lireThemesChoisis();
  if (s.has(idTheme)) return;
  s.add(idTheme);
  await ecrire('kv', 'themesChoisis', [...s]);
}

export async function lireEcartes() {
  return new Set((await lire('kv', 'ecartes')) || []);
}

export async function ecarter(idElement) {
  const s = await lireEcartes();
  s.add(idElement);
  await ecrire('kv', 'ecartes', [...s]);
}

// Éléments proposables comme nouveautés : à partir du niveau de départ, hors éléments écartés.
// (Les éléments déjà découverts sont retirés ensuite par composerSeance.)
export async function elementsAApprendre(contenu) {
  const position = await lirePositionnement();
  const ecartes = await lireEcartes();
  const rangDepart = position ? Math.max(0, contenu.niveaux.indexOf(position.niveau)) : 0;
  return contenu.elements.filter((e) => contenu.niveaux.indexOf(e.niveau) >= rangDepart && !ecartes.has(e.id));
}
