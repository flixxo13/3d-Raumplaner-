import test from 'node:test';
import assert from 'node:assert/strict';
import { ceilingAt, slopeRest } from '../src/core/slope.js';
import { classify } from '../src/core/height.js';

// Dossier 5.2: Kniestock 100 cm, 45°, Schrank 200 × 60 cm, Seite zur Schräge,
// aufgerichtet parallel zum First. Raumhöhe 250 cm, hier nie begrenzend.
const input = {
  roomHeight: { cm: 250, src: 'measured' },
  knee: { cm: 100, src: 'measured' },
  angle: { deg: 45, src: 'measured' },
  height: { cm: 200, src: 'spec' },
  depth: { cm: 60, src: 'spec' },
};
const at = (distanceCm, movement) => slopeRest({ ...input, distanceCm, movement });
const near = (actual, expected, tolerance = 0.006) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} statt ${expected}`);

test('Deckenhöhe folgt der Schräge und endet an der Raumhöhe', () => {
  near(ceilingAt(250, 100, 45, 0), 100, 1e-9);
  near(ceilingAt(250, 100, 45, 110), 210, 1e-9);
  near(ceilingAt(250, 100, 45, 400), 250, 1e-9);
});

// AC-11: reine Geometrie ohne Toleranz.
test('AC-11: steht bei 105 cm', () => assert.ok(at(105, 'stand').nominal >= 0));
test('AC-11: nicht aufrichtbar bei 105 cm', () => assert.ok(at(105, 'tilt').nominal < 0));
test('AC-11: aufrichtbar bei 110 cm', () => assert.ok(at(110, 'tilt').nominal >= 0));
test('AC-11: Grenzen liegen bei 100 cm und knapp 109 cm', () => {
  near(at(100, 'stand').nominal, 0, 1e-9);
  assert.ok(at(108.8, 'tilt').nominal < 0);
  assert.ok(at(108.81, 'tilt').nominal > 0);
});

// Zusatz zu AC-11: dasselbe Beispiel mit Messunsicherheit.
test('Urteil mit Unsicherheit: Aufrichten bei 110 cm → nachmessen', () => {
  const rest = at(110, 'tilt');
  near(rest.nominal, 1.19);
  near(rest.min, -4.2);
  near(rest.max, 6.72);
  assert.equal(classify(rest), 'remeasure');
  assert.equal(rest.decisive, 'angle');
});
test('Urteil mit Unsicherheit: Stehen bei 105 cm → nachmessen', () => {
  const rest = at(105, 'stand');
  near(rest.min, -0.1);
  near(rest.max, 10.23);
  assert.equal(classify(rest), 'remeasure');
});
