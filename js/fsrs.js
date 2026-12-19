// Révisions espacées : algorithme FSRS-6 (21 paramètres par défaut).
// Module de calcul pur : aucune dépendance au navigateur, testé par tests/fsrs.test.js.
//
// Source : wiki « The Algorithm » du projet open-spaced-repetition (lu le 2026-12-19).
// Vérifié sur la page : paramètres par défaut, courbe d'oubli, difficulté initiale,
// mise à jour de la difficulté, révision le même jour.
// Repris de la version 4 de l'algorithme (même page) : stabilité après réussite.
// Repris de mémoire, non relu sur la page : stabilité après oubli.
//
// Vocabulaire :
//   stabilité S  = nombre de jours au bout duquel on a 90 % de chances de se souvenir
//   difficulté D = entre 1 (facile) et 10 (difficile)
//   note G       = 1 À revoir, 2 Difficile, 3 Bien, 4 Facile

export const PARAMS = [
  0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796,
  1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542,
];
const W = PARAMS;
const DECLIN = W[20];
const FACTEUR = Math.pow(0.9, -1 / DECLIN) - 1;
const S_MIN = 0.001;

const borner = (x, min, max) => Math.min(Math.max(x, min), max);

// Probabilité de se souvenir après « jours » jours, pour une stabilité S.
export function retention(jours, S) {
  return Math.pow(1 + (FACTEUR * jours) / S, -DECLIN);
}

function difficulteInitiale(G) {
  return W[4] - Math.exp(W[5] * (G - 1)) + 1;
}

// Première note donnée à une carte.
export function premiereRevue(G) {
  return {
    stabilite: Math.max(W[G - 1], S_MIN),
    difficulte: borner(difficulteInitiale(G), 1, 10),
  };
}

function difficulteSuivante(D, G) {
  const delta = -W[6] * (G - 3);
  const amortie = D + (delta * (10 - D)) / 9;
  // Retour lent vers la difficulté d'une carte notée « Facile ».
  const ramenee = W[7] * difficulteInitiale(4) + (1 - W[7]) * amortie;
  return borner(ramenee, 1, 10);
}

function stabiliteApresReussite(D, S, R, G) {
  const penaliteDifficile = G === 2 ? W[15] : 1;
  const bonusFacile = G === 4 ? W[16] : 1;
  const gain =
    Math.exp(W[8]) * (11 - D) * Math.pow(S, -W[9]) * (Math.exp(W[10] * (1 - R)) - 1) * penaliteDifficile * bonusFacile;
  return S * (1 + gain);
}

function stabiliteApresOubli(D, S, R) {
  const s = W[11] * Math.pow(D, -W[12]) * (Math.pow(S + 1, W[13]) - 1) * Math.exp(W[14] * (1 - R));
  return Math.min(s, S); // un oubli ne peut pas augmenter la stabilité
}

function stabiliteMemeJour(S, G) {
  let facteur = Math.exp(W[17] * (G - 3 + W[18])) * Math.pow(S, -W[19]);
  if (G >= 2) facteur = Math.max(facteur, 1); // une réussite ne fait jamais baisser la stabilité
  return S * facteur;
}

// Révision d'une carte déjà vue. « joursEcoules » peut être une fraction de jour.
export function revue(etat, G, joursEcoules) {
  const { stabilite: S, difficulte: D } = etat;
  let nouvelleS;
  if (joursEcoules < 1) {
    nouvelleS = stabiliteMemeJour(S, G);
  } else {
    const R = retention(joursEcoules, S);
    nouvelleS = G === 1 ? stabiliteApresOubli(D, S, R) : stabiliteApresReussite(D, S, R, G);
  }
  return {
    stabilite: Math.max(nouvelleS, S_MIN),
    difficulte: difficulteSuivante(D, G),
  };
}

// Nombre de jours avant la prochaine révision, pour la rétention visée.
export function intervalle(S, retentionVisee = 0.9, maxJours = 365) {
  const jours = (S / FACTEUR) * (Math.pow(retentionVisee, -1 / DECLIN) - 1);
  return borner(Math.round(jours), 1, maxJours);
}
