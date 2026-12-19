// Tests de la planification : notation d'une carte et composition de la séance.
import test from 'node:test';
import assert from 'node:assert/strict';
import { JOUR, DELAI_A_REVOIR, debutDuJour, creerCartes, noter, composerSeance, estMaitrisee } from '../js/planif.js';

const MIDI = new Date(2026, 11, 19, 12, 0, 0).getTime(); // 19/12/2026 à midi, heure locale
const element = (n) => ({ id: 'x-' + String(n).padStart(3, '0'), theme: 'x', en: 'a', fr: 'b' });

test('un élément donne une carte d\'écoute pour aujourd\'hui et une carte de production pour demain', () => {
  const [ecoute, prod] = creerCartes(element(1), MIDI);
  assert.equal(ecoute.id, 'x-001:ecoute');
  assert.equal(prod.id, 'x-001:prod');
  assert.equal(ecoute.echeance, MIDI);
  assert.equal(prod.echeance, debutDuJour(MIDI) + JOUR);
  assert.equal(ecoute.derniere, null);
});

test('« À revoir » fait revenir la carte 5 minutes plus tard', () => {
  const [carte] = creerCartes(element(1), MIDI);
  const maj = noter(carte, 1, MIDI);
  assert.equal(maj.echeance, MIDI + DELAI_A_REVOIR);
  assert.equal(maj.revues, 1);
  assert.equal(maj.oublis, 0); // rater une carte jamais vue n'est pas un oubli
});

test('« Bien » replanifie à un nombre entier de jours, calé sur le début de journée', () => {
  const [carte] = creerCartes(element(1), MIDI);
  const maj = noter(carte, 3, MIDI);
  const jours = (maj.echeance - debutDuJour(MIDI)) / JOUR;
  assert.ok(Number.isInteger(jours) && jours >= 1, 'jours = ' + jours);
  assert.equal(maj.derniere, MIDI);
});

test('noter ne modifie pas la carte d\'origine et refuse une note invalide', () => {
  const [carte] = creerCartes(element(1), MIDI);
  const copie = { ...carte };
  noter(carte, 3, MIDI);
  assert.deepEqual(carte, copie);
  assert.throws(() => noter(carte, 5, MIDI));
});

test('un oubli sur une carte déjà apprise est compté', () => {
  const [carte] = creerCartes(element(1), MIDI);
  const apprise = noter(carte, 3, MIDI);
  const oubliee = noter(apprise, 1, MIDI + 5 * JOUR);
  assert.equal(oubliee.oublis, 1);
  assert.ok(oubliee.stabilite <= apprise.stabilite);
});

test('« Facile » éloigne plus que « Bien », qui éloigne plus que « Difficile »', () => {
  const [carte] = creerCartes(element(1), MIDI);
  const apprise = noter(carte, 3, MIDI);
  const plusTard = MIDI + 3 * JOUR;
  const e = [2, 3, 4].map((n) => noter(apprise, n, plusTard).echeance);
  assert.ok(e[0] <= e[1] && e[1] < e[2]);
});

test('la séance prend les cartes dues aujourd\'hui, les plus en retard d\'abord', () => {
  const cartes = [
    { id: 'a', element: 'x-001', echeance: MIDI - JOUR },
    { id: 'b', element: 'x-002', echeance: MIDI - 3 * JOUR },
    { id: 'c', element: 'x-003', echeance: MIDI + 6 * 3600 * 1000 }, // ce soir : comptée aujourd'hui
    { id: 'd', element: 'x-004', echeance: debutDuJour(MIDI) + JOUR }, // demain : exclue
  ];
  const { revues } = composerSeance({ cartes, elements: [], maintenant: MIDI });
  assert.deepEqual(revues.map((c) => c.id), ['b', 'a', 'c']);
});

test('la séance propose les nouveautés dans l\'ordre du contenu, sans dépasser le quota du jour', () => {
  const elements = Array.from({ length: 20 }, (_, i) => element(i + 1));
  const cartes = creerCartes(elements[0], MIDI - JOUR); // le premier est déjà connu
  let s = composerSeance({ cartes, elements, maintenant: MIDI, nouveauxParJour: 8 });
  assert.equal(s.nouveaux.length, 8);
  assert.equal(s.nouveaux[0].id, 'x-002');
  s = composerSeance({ cartes, elements, maintenant: MIDI, nouveauxParJour: 8, nouveauxDejaFaits: 6 });
  assert.equal(s.nouveaux.length, 2);
  s = composerSeance({ cartes, elements, maintenant: MIDI, nouveauxParJour: 8, nouveauxDejaFaits: 9 });
  assert.equal(s.nouveaux.length, 0);
});

test('la séance plafonne le nombre de révisions', () => {
  const cartes = Array.from({ length: 100 }, (_, i) => ({ id: 'c' + i, element: 'e' + i, echeance: MIDI - i }));
  assert.equal(composerSeance({ cartes, elements: [], maintenant: MIDI, maxRevues: 60 }).revues.length, 60);
});

test('une carte est maîtrisée à partir de 21 jours de stabilité', () => {
  assert.equal(estMaitrisee({ stabilite: null }), false);
  assert.equal(estMaitrisee({ stabilite: 20.9 }), false);
  assert.equal(estMaitrisee({ stabilite: 21 }), true);
});
