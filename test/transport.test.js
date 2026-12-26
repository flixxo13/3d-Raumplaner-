import test from 'node:test';
import assert from 'node:assert/strict';
import { checkPassage, checkTransport } from '../src/core/transport.js';

const cm = (value, src = 'measured') => ({ cm: value, src });
const piece = (w, d, h, src = 'spec') => ({ w: cm(w, src), d: cm(d, src), h: cm(h, src) });
const door = (w, h, src = 'measured') => ({ w: cm(w, src), h: cm(h, src) });
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} statt ${expected}`);

// Von Hand gerechnet: Rest ist die freie Türbreite oder Türhöhe minus Möbelmaß, die kleinere Zahl zählt.
const cases = [
  ['Kommode aufrecht', piece(100, 45, 80), door(80, 198), 'fits', 35, 'upright'],
  ['Schrank höher als die Tür, gekippt', piece(150, 60, 236), door(80, 198), 'fits', 20, 'tipped'],
  ['2 cm Luft, gemessen', piece(120, 77.5, 80), door(80, 198), 'tight', 2.5, 'upright'],
  ['4 cm Luft, gemessen', piece(120, 76, 80), door(80, 198), 'tight', 4, 'upright'],
  ['4,5 cm Luft, gemessen', piece(120, 75.5, 80), door(80, 198), 'fits', 4.5, 'upright'],
  ['4,5 cm Luft, Tür geschätzt', piece(120, 75.5, 80), door(80, 198, 'estimated'), 'remeasure', 4.5, 'upright'],
  ['1 cm zu breit, gemessen', piece(120, 81, 90), door(80, 198), 'remeasure', -1, 'upright'],
  ['5 cm zu breit, gemessen', piece(120, 85, 90), door(80, 198), 'no_fit', -5, 'upright'],
  ['5 cm zu breit, alles geschätzt', piece(120, 85, 90, 'estimated'), door(80, 198, 'estimated'), 'remeasure', -5, 'upright'],
];
for (const [name, body, passage, verdict, nominal, pose] of cases) {
  test(`Tür: ${name} → ${verdict}`, () => {
    const result = checkPassage(body, passage);
    assert.equal(result.verdict, verdict);
    near(result.rest.nominal, nominal);
    assert.equal(result.pose.way, pose);
  });
}

test('Tür: entscheidend ist das unsicherste Maß', () => {
  assert.equal(checkPassage(piece(120, 75.5, 80), door(80, 198, 'estimated')).rest.decisive, 'doorWidth');
  const tall = checkPassage(piece(120, 60, 197), { w: cm(80), h: cm(198, 'estimated') });
  assert.equal(tall.verdict, 'fits'); // Gekippt spielt die Türhöhe keine Rolle.
  assert.equal(tall.pose.way, 'tipped');
});

test('Tür: lange Platte passt nur schräg gekantet', () => {
  // Quadratische Öffnung 100 × 100, Querschnitt 10 × 120: bei 45° braucht es (10 + 120) / √2 = 91,92 cm.
  const result = checkPassage(piece(130, 10, 120), door(100, 100));
  assert.equal(result.pose.way, 'tilted');
  assert.equal(result.verdict, 'fits');
  near(result.rest.nominal, 100 - 130 / Math.SQRT2);
});

test('Tür: Reihenfolge der Möbelmaße ändert das Urteil nie', () => {
  for (const passage of [door(80, 198), door(60, 90), door(100, 100)]) {
    const verdicts = [[90, 61, 200], [61, 200, 90], [200, 90, 61], [61, 90, 200]].map(([w, d, h]) => checkPassage(piece(w, d, h), passage).verdict);
    assert.equal(new Set(verdicts).size, 1);
  }
});

/** Wiederholbare Zufallszahlen. */
function random(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

test('Tür: stimmt mit einer unabhängigen Abtastung aller Kippwinkel überein', () => {
  const next = random(7);
  for (let i = 0; i < 400; i++) {
    const [w, d, h, W, H] = [10 + next() * 200, 5 + next() * 100, 20 + next() * 220, 60 + next() * 60, 80 + next() * 140];
    let best = -Infinity;
    for (const [a, b] of [[w, d], [w, h], [d, h]]) {
      for (let step = 0; step <= 1800; step++) {
        const [c, s] = [Math.cos((step * Math.PI) / 3600), Math.sin((step * Math.PI) / 3600)];
        best = Math.max(best, Math.min(W - a * c - b * s, H - a * s - b * c));
      }
    }
    const { rest, verdict } = checkPassage(piece(w, d, h), door(W, H));
    // Das gewählte Vorgehen darf bequemer sein als das beste, aber nie besser als möglich.
    assert.ok(rest.nominal <= best + 0.2, `${rest.nominal} besser als ${best}`);
    if (verdict === 'fits') assert.ok(best >= 3);
    if (verdict === 'no_fit') assert.ok(best < 0);
    if (best > 5) assert.equal(verdict, 'fits');
    if (best < -2.2) assert.equal(verdict, 'no_fit');
  }
});

test('„Passt nicht“ gilt auch, wenn man eine Kiste beim Durchgehen beliebig dreht', () => {
  // Irgendwann liegt die Mitte der Kiste genau in der Türebene. Dann muss der Schnitt durch die Mitte in die Tür passen.
  // Geprüft wird: Wo irgendein solcher Schnitt hineinpasst, passt auch das gerade Durchtragen.
  const next = random(11);
  const exact = (value) => ({ cm: value, src: 'spec' });
  for (let i = 0; i < 800; i++) {
    const size = [20 + next() * 180, 20 + next() * 100, 20 + next() * 60];
    const normal = i % 3 ? [next() - 0.5, next() - 0.5, next() - 0.5] : [next() * 0.1, next() * 0.1, 1];
    const length = Math.hypot(...normal);
    const n = normal.map((v) => v / length);
    const helper = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const raw = cross(n, helper);
    const u = raw.map((v) => v / Math.hypot(...raw));
    const v = cross(n, u);
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    // Schnittpunkte der Ebene mit den zwölf Kanten.
    const points = [];
    for (let axis = 0; axis < 3; axis++) {
      for (const p of [-1, 1]) for (const q of [-1, 1]) {
        const corner = [0, 0, 0];
        corner[(axis + 1) % 3] = (p * size[(axis + 1) % 3]) / 2;
        corner[(axis + 2) % 3] = (q * size[(axis + 2) % 3]) / 2;
        const along = -dot(corner, n) / n[axis];
        if (Math.abs(along) <= size[axis] / 2) { corner[axis] = along; points.push([dot(corner, u), dot(corner, v)]); }
      }
    }
    for (let step = 0; step < 18; step++) {
      const [c, s] = [Math.cos((step * Math.PI) / 36), Math.sin((step * Math.PI) / 36)];
      const xs = points.map(([x, y]) => x * c + y * s);
      const ys = points.map(([x, y]) => y * c - x * s);
      const wide = Math.max(...xs) - Math.min(...xs);
      const high = Math.max(...ys) - Math.min(...ys);
      const { verdict } = checkPassage({ w: exact(size[0]), d: exact(size[1]), h: exact(size[2]) }, { w: exact(wide), h: exact(high) });
      assert.notEqual(verdict, 'no_fit', `${size} durch ${wide} × ${high}`);
    }
  }
});

const all = { house: door(95, 205), flat: door(88, 200), room: door(80, 198) };
const dresser = [piece(100, 45, 80)];

test('Weg: passt durch alle Türen', () => {
  const result = checkTransport(dresser, all, true);
  assert.equal(result.verdict, 'fits');
  assert.equal(result.door, 'room'); // die engste
  assert.deepEqual(result.missing, []);
  assert.equal(result.doors.length, 3);
});

test('Weg: fehlt eine Tür, gibt es kein „passt“', () => {
  const result = checkTransport(dresser, { house: all.house, room: all.room }, true);
  assert.equal(result.verdict, null);
  assert.deepEqual(result.missing, ['flat']);
});

test('Weg: „passt nicht“ und „nachmessen“ gelten auch, wenn eine Tür fehlt', () => {
  const wide = [piece(120, 85, 90)];
  assert.equal(checkTransport(wide, { room: all.room }, true).verdict, 'no_fit');
  assert.equal(checkTransport([piece(120, 81, 90)], { room: all.room }, true).verdict, 'remeasure');
});

test('Weg: eine Tür, die es nicht gibt, zählt nicht; ganz ohne Tür gibt es kein Urteil', () => {
  assert.equal(checkTransport(dresser, { ...all, flat: 'none' }, true).verdict, 'fits');
  assert.equal(checkTransport(dresser, { house: 'none', flat: 'none', room: 'none' }, true).verdict, null);
});

test('Weg: das schlechteste Teil entscheidet', () => {
  const result = checkTransport([piece(60, 5, 200), piece(120, 85, 90)], all, true);
  assert.equal(result.verdict, 'no_fit');
  assert.equal(result.piece, 1);
  assert.equal(result.door, 'room');
});

test('Weg: unbekannte Teile ergeben kein Urteil', () => {
  assert.equal(checkTransport(null, all, true).verdict, null);
});

test('Weg: ein Sofa ist keine Kiste, deshalb nie „passt nicht“, aber auch nie „passt“', () => {
  const sofa = [piece(200, 90, 85)];
  const result = checkTransport(sofa, all, false);
  assert.equal(result.verdict, null);
  assert.equal(result.doors.find(({ id }) => id === 'room').verdict, null);
  assert.equal(checkTransport(sofa, { house: all.house, flat: door(95, 200), room: door(95, 200) }, false).verdict, 'fits');
});
