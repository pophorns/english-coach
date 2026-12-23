// Tests du tri des voix : seules les voix humaines connues sont proposées.
import test from 'node:test';
import assert from 'node:assert/strict';

// voix.js lit la base du navigateur au chargement : on fournit un faux minimal.
globalThis.window = globalThis.window || {};
globalThis.indexedDB = globalThis.indexedDB || { open: () => ({}) };
const { estHumaine } = await import('../js/voix.js');

test('les voix humaines sont gardées, avec ou sans qualité entre parenthèses', () => {
  for (const nom of ['Samantha', 'Ava (Premium)', 'Evan (Améliorée)', 'Daniel', 'Karen', 'Microsoft Zira - English (United States)', 'Google US English']) {
    assert.equal(estHumaine(nom), true, nom);
  }
});

test('les voix de robot et les voix gadgets sont écartées, même traduites', () => {
  for (const nom of ['Zarvox', 'Cloches', 'Murmure', 'Bells', 'Whisper', 'Trinoids', 'Fred', 'Albert', 'Eddy (anglais (États-Unis))', 'Grandma', 'Rocko', 'Bad News', 'Superstar']) {
    assert.equal(estHumaine(nom), false, nom);
  }
});
