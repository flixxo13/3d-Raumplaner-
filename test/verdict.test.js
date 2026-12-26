import test from 'node:test';
import assert from 'node:assert/strict';
import { checkHeight, classify } from '../src/core/height.js';

const cm = (value, src) => ({ cm: value, src });
const near = (actual, expected, tolerance = 0.006) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} statt ${expected}`);

// AC-10: Die fünf Fälle aus dem Dossier, Abschnitt 5.1.
const cases = [
  // Höhe, Tiefe, Decke, Herkunft, Urteil, Rest nominal, min, max
  [220, 60, 240, 'measured', 'fits', 11.96, 10.35, 13.58],
  [236, 60, 250, 'measured', 'fits', 6.49, 4.88, 8.1],
  [236, 60, 250, 'estimated', 'remeasure', 6.49, -4.12, 17.1],
  [240, 60, 250, 'measured', 'tight', 2.61, 1.01, 4.22],
  [236, 60, 240, 'measured', 'no_fit', -3.51, -5.12, -1.9],
];
for (const [h, d, room, src, verdict, nominal, min, max] of cases) {
  test(`AC-10: Schrank ${h} × ${d}, Decke ${room} ${src} → ${verdict}`, () => {
    const result = checkHeight({
      roomHeight: cm(room, src), height: cm(h, 'spec'), depth: cm(d, 'spec'), assembled: 'lying',
    });
    assert.equal(result.verdict, verdict);
    near(result.rest.nominal, nominal);
    near(result.rest.min, min);
    near(result.rest.max, max);
  });
}

test('Grenzen: genau 3 cm passt, genau 0 ist knapp, Rest max genau 0 ist nachmessen', () => {
  assert.equal(classify({ min: 3, max: 5 }), 'fits');
  assert.equal(classify({ min: 2.99, max: 5 }), 'tight');
  assert.equal(classify({ min: 0, max: 5 }), 'tight');
  assert.equal(classify({ min: -0.01, max: 5 }), 'remeasure');
  assert.equal(classify({ min: -2, max: 0 }), 'remeasure');
  assert.equal(classify({ min: -2, max: -0.01 }), 'no_fit');
});

test('Rechenrauschen kippt kein Urteil', () => {
  assert.equal(classify({ min: 3 - 1e-12, max: 5 }), 'fits');
  assert.equal(classify({ min: -1e-12, max: 5 }), 'tight');
});

test('Nachmessen nennt das unsicherste Maß', () => {
  const room = checkHeight({
    roomHeight: cm(250, 'estimated'), height: cm(236, 'spec'), depth: cm(60, 'spec'), assembled: 'lying',
  });
  assert.equal(room.decisive, 'roomHeight');
  const height = checkHeight({
    roomHeight: cm(250, 'measured'), height: cm(236, 'estimated'), depth: cm(60, 'spec'), assembled: 'lying',
  });
  assert.equal(height.verdict, 'remeasure');
  assert.equal(height.decisive, 'height');
});

test('Steht, lässt sich aber nicht aufrichten', () => {
  const result = checkHeight({
    roomHeight: cm(240, 'measured'), height: cm(236, 'spec'), depth: cm(60, 'spec'), assembled: 'lying',
  });
  assert.equal(result.verdict, 'no_fit');
  assert.equal(result.standing, 'tight');
});

test('Stehender Aufbau ohne Herstellermaß ergibt kein Urteil', () => {
  const result = checkHeight({
    roomHeight: cm(260, 'measured'), height: cm(236, 'spec'), depth: cm(60, 'spec'), assembled: 'standing',
  });
  assert.equal(result.verdict, null);
});

test('Stehend und sicher höher als die Decke: passt nicht, auch ohne Herstellermaß', () => {
  const result = checkHeight({
    roomHeight: cm(240, 'measured'), height: cm(250, 'spec'), depth: cm(60, 'spec'), assembled: 'standing',
  });
  assert.equal(result.verdict, 'no_fit');
});

test('Stehender Aufbau rechnet mit der Montagehöhe des Herstellers', () => {
  const check = (required) => checkHeight({
    roomHeight: cm(250, 'measured'), height: cm(236, 'spec'), depth: cm(60, 'spec'),
    assembled: 'standing', assemblyHeight: cm(required, 'spec'),
  });
  assert.equal(check(240).verdict, 'fits');
  assert.equal(check(247).verdict, 'tight');
  assert.equal(check(250).verdict, 'remeasure');
  assert.equal(check(255).verdict, 'no_fit');
});

test('Unbekannte Herkunft ist ein Fehler, kein stilles Ergebnis', () => {
  assert.throws(() => checkHeight({
    roomHeight: cm(250, 'geraten'), height: cm(236, 'spec'), depth: cm(60, 'spec'), assembled: 'lying',
  }), /Herkunft/);
});
