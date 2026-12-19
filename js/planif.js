// Planification : applique une note à une carte et compose la séance du jour.
// Module de calcul pur (pas de navigateur), testé par tests/planif.test.js.
import { premiereRevue, revue, intervalle } from './fsrs.js';

export const JOUR = 24 * 3600 * 1000;
export const DELAI_A_REVOIR = 5 * 60 * 1000; // une carte ratée revient 5 minutes plus tard

// Chaque élément de contenu donne deux cartes :
//   « ecoute » : on entend l'anglais, on doit comprendre ;
//   « prod »   : on lit le français, on doit dire l'anglais.
export const TYPES = ['ecoute', 'prod'];

export function debutDuJour(ms) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

// Crée les deux cartes d'un élément découvert maintenant.
// La carte « prod » attend le lendemain : on ne demande pas de produire
// une expression le jour où on la découvre.
export function creerCartes(element, maintenant) {
  const base = { element: element.id, theme: element.theme, stabilite: null, difficulte: null, derniere: null, revues: 0, oublis: 0, creee: maintenant };
  return [
    { ...base, id: element.id + ':ecoute', type: 'ecoute', echeance: maintenant },
    { ...base, id: element.id + ':prod', type: 'prod', echeance: debutDuJour(maintenant) + JOUR },
  ];
}

// Applique une note (1 à 4) et renvoie la carte mise à jour (la carte d'origine n'est pas modifiée).
export function noter(carte, note, maintenant) {
  if (![1, 2, 3, 4].includes(note)) throw new Error('note invalide : ' + note);
  const etat =
    carte.derniere === null
      ? premiereRevue(note)
      : revue({ stabilite: carte.stabilite, difficulte: carte.difficulte }, note, Math.max(0, (maintenant - carte.derniere) / JOUR));
  const echeance = note === 1 ? maintenant + DELAI_A_REVOIR : debutDuJour(maintenant) + intervalle(etat.stabilite) * JOUR;
  return {
    ...carte,
    stabilite: etat.stabilite,
    difficulte: etat.difficulte,
    derniere: maintenant,
    echeance,
    revues: carte.revues + 1,
    oublis: carte.oublis + (note === 1 && carte.derniere !== null ? 1 : 0),
  };
}

// Compose la séance : d'abord les cartes à réviser (les plus en retard en premier),
// puis les nouveaux éléments, dans l'ordre du contenu.
//   cartes            : toutes les cartes existantes
//   elements          : tous les éléments du contenu, dans l'ordre d'apprentissage
//   nouveauxDejaFaits : nombre d'éléments déjà découverts aujourd'hui
export function composerSeance({ cartes, elements, maintenant, maxRevues = 60, nouveauxParJour = 8, nouveauxDejaFaits = 0 }) {
  const finDuJour = debutDuJour(maintenant) + JOUR;
  const revues = cartes
    .filter((c) => c.echeance < finDuJour)
    .sort((a, b) => a.echeance - b.echeance || a.id.localeCompare(b.id))
    .slice(0, maxRevues);
  const connus = new Set(cartes.map((c) => c.element));
  const place = Math.max(0, nouveauxParJour - nouveauxDejaFaits);
  const nouveaux = elements.filter((e) => !connus.has(e.id)).slice(0, place);
  return { revues, nouveaux };
}

// Une carte est « maîtrisée » quand sa prochaine révision est à 21 jours ou plus.
export function estMaitrisee(carte) {
  return carte.stabilite !== null && carte.stabilite >= 21;
}
