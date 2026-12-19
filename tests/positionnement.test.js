// Tests du test de niveau : tirage des questions et calcul du niveau de départ.
import test from 'node:test';
import assert from 'node:assert/strict';
import { melanger, tirerQuestions, niveauAcquis, niveauDeDepart, QUESTIONS_PAR_NIVEAU } from '../js/positionnement.js';
import { ordonner } from '../js/contenu.js';

// Générateur de hasard reproductible, pour des tests stables.
function aleaFixe(graine = 1) {
  let x = graine;
  return () => {
    x = (x * 1103515245 + 12345) % 2147483648;
    return x / 2147483648;
  };
}

const elements = Array.from({ length: 30 }, (_, i) => ({ id: 'e' + i, en: 'en ' + i, fr: 'fr ' + i }));

test('mélanger garde les mêmes éléments et ne modifie pas le tableau d\'origine', () => {
  const original = [1, 2, 3, 4, 5, 6];
  const copie = original.slice();
  const m = melanger(original, aleaFixe());
  assert.deepEqual(original, copie);
  assert.deepEqual(m.slice().sort(), copie);
});

test('chaque question a 4 choix distincts dont la bonne réponse, au bon indice', () => {
  const questions = tirerQuestions(elements, QUESTIONS_PAR_NIVEAU, aleaFixe(7));
  assert.equal(questions.length, QUESTIONS_PAR_NIVEAU);
  for (const q of questions) {
    assert.equal(q.choix.length, 4);
    assert.equal(new Set(q.choix).size, 4);
    assert.equal(q.choix[q.bonne], q.element.fr);
  }
  assert.equal(new Set(questions.map((q) => q.element.id)).size, QUESTIONS_PAR_NIVEAU, 'pas deux fois la même question');
});

test('les questions alternent écoute et lecture', () => {
  const modes = tirerQuestions(elements, 8, aleaFixe(3)).map((q) => q.mode);
  assert.equal(modes.filter((m) => m === 'ecoute').length, 4);
  assert.equal(modes.filter((m) => m === 'lecture').length, 4);
});

test('deux éléments de même traduction ne servent jamais de piège l\'un pour l\'autre', () => {
  const doublons = [...elements, { id: 'x', en: 'autre', fr: 'fr 0' }];
  for (let g = 1; g < 30; g++) for (const q of tirerQuestions(doublons, 8, aleaFixe(g))) assert.equal(new Set(q.choix).size, 4);
});

test('un niveau est acquis à partir de 80 % de bonnes réponses', () => {
  assert.equal(niveauAcquis(7, 8), true);
  assert.equal(niveauAcquis(6, 8), false);
  assert.equal(niveauAcquis(8, 8), true);
  assert.equal(niveauAcquis(0, 0), false);
});

test('le niveau de départ est le premier niveau non acquis', () => {
  const niveaux = ['A1', 'A2', 'B1', 'B2'];
  assert.equal(niveauDeDepart(niveaux, { A1: { bons: 3, total: 8 } }), 'A1');
  assert.equal(niveauDeDepart(niveaux, { A1: { bons: 8, total: 8 }, A2: { bons: 5, total: 8 } }), 'A2');
  assert.equal(niveauDeDepart(niveaux, { A1: { bons: 8, total: 8 }, A2: { bons: 7, total: 8 }, B1: { bons: 2, total: 8 } }), 'B1');
  const tout = Object.fromEntries(niveaux.map((n) => [n, { bons: 8, total: 8 }]));
  assert.equal(niveauDeDepart(niveaux, tout), 'B2');
});

test('l\'ordre d\'apprentissage suit les niveaux et alterne les thèmes', () => {
  const themes = [
    { niveau: 'A2', elements: [{ id: 'c1' }, { id: 'c2' }] },
    { niveau: 'A1', elements: [{ id: 'a1' }, { id: 'a2' }, { id: 'a3' }] },
    { niveau: 'A1', elements: [{ id: 'b1' }] },
  ];
  assert.deepEqual(ordonner(themes, ['A1', 'A2']).map((e) => e.id), ['a1', 'b1', 'a2', 'a3', 'c1', 'c2']);
});
