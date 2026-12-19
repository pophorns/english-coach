// Tests du calcul des révisions espacées (FSRS-6).
import test from 'node:test';
import assert from 'node:assert/strict';
import { PARAMS, retention, premiereRevue, revue, intervalle } from '../js/fsrs.js';

const proche = (a, b, tolerance = 1e-9) => Math.abs(a - b) <= tolerance;

test('21 paramètres par défaut', () => {
  assert.equal(PARAMS.length, 21);
});

test('la rétention vaut 100 % à 0 jour et 90 % quand le délai égale la stabilité', () => {
  assert.ok(proche(retention(0, 5), 1));
  for (const S of [0.5, 1, 10, 100]) assert.ok(proche(retention(S, S), 0.9), `S=${S}`);
});

test('la rétention baisse avec le temps', () => {
  assert.ok(retention(1, 10) > retention(5, 10));
  assert.ok(retention(5, 10) > retention(50, 10));
});

test('première note : stabilité croissante de « À revoir » à « Facile »', () => {
  const s = [1, 2, 3, 4].map((g) => premiereRevue(g).stabilite);
  assert.deepEqual(s, [PARAMS[0], PARAMS[1], PARAMS[2], PARAMS[3]]);
  assert.ok(s[0] < s[1] && s[1] < s[2] && s[2] < s[3]);
});

test('première note : difficulté décroissante et toujours entre 1 et 10', () => {
  const d = [1, 2, 3, 4].map((g) => premiereRevue(g).difficulte);
  assert.ok(d[0] > d[1] && d[1] > d[2] && d[2] > d[3]);
  d.forEach((x) => assert.ok(x >= 1 && x <= 10));
  assert.ok(proche(d[0], PARAMS[4])); // D0(1) = w4
});

test('une réussite à l\'échéance augmente la stabilité, un oubli la diminue', () => {
  const etat = premiereRevue(3);
  const S = etat.stabilite;
  assert.ok(revue(etat, 3, S).stabilite > S);
  assert.ok(revue(etat, 1, S).stabilite < S);
});

test('à délai égal : Facile > Bien > Difficile > À revoir', () => {
  const etat = { stabilite: 10, difficulte: 5 };
  const s = [1, 2, 3, 4].map((g) => revue(etat, g, 10).stabilite);
  assert.ok(s[0] < s[1] && s[1] < s[2] && s[2] < s[3]);
});

test('plus on attend avant de réussir, plus la stabilité monte', () => {
  const etat = { stabilite: 10, difficulte: 5 };
  assert.ok(revue(etat, 3, 20).stabilite > revue(etat, 3, 5).stabilite);
});

test('la difficulté monte après un oubli, descend après « Facile », reste bornée', () => {
  const etat = { stabilite: 10, difficulte: 5 };
  assert.ok(revue(etat, 1, 10).difficulte > 5);
  assert.ok(revue(etat, 4, 10).difficulte < 5);
  let e = { stabilite: 10, difficulte: 9.9 };
  for (let i = 0; i < 50; i++) e = revue(e, 1, 10);
  assert.ok(e.difficulte <= 10 && e.difficulte >= 1);
  assert.ok(e.stabilite > 0);
});

test('révision le même jour : une réussite ne fait jamais baisser la stabilité', () => {
  for (const S of [0.2, 1, 10, 200]) {
    const etat = { stabilite: S, difficulte: 5 };
    for (const g of [2, 3, 4]) assert.ok(revue(etat, g, 0.01).stabilite >= S, `S=${S} G=${g}`);
    assert.ok(revue(etat, 1, 0.01).stabilite <= S);
  }
});

test('intervalle : égal à la stabilité arrondie pour 90 %, borné entre 1 et le maximum', () => {
  assert.equal(intervalle(10), 10);
  assert.equal(intervalle(0.2), 1);
  assert.equal(intervalle(5000), 365);
  assert.equal(intervalle(5000, 0.9, 100), 100);
});

test('intervalle : plus court si on vise une meilleure rétention', () => {
  assert.ok(intervalle(30, 0.95) < intervalle(30, 0.9));
  assert.ok(intervalle(30, 0.8) > intervalle(30, 0.9));
});

test('scénario : dix « Bien » à l\'échéance donnent des intervalles strictement croissants', () => {
  let etat = premiereRevue(3);
  let precedent = 0;
  for (let i = 0; i < 10; i++) {
    const jours = intervalle(etat.stabilite, 0.9, 100000);
    assert.ok(jours > precedent, `révision ${i} : ${jours} > ${precedent}`);
    precedent = jours;
    etat = revue(etat, 3, jours);
  }
});
