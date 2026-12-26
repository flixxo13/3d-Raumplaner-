import test from 'node:test';
import assert from 'node:assert/strict';
import { nearestFrom, newOpening, newSlope } from '../src/core/fixture.js';
import { openingProblem, outlineOf, wallFrame } from '../src/core/room.js';
import { alongWall, dragAlong, nearestPart, pickPart } from '../src/core/wall-pick.js';
import { exampleProject } from '../src/data/example.js';

const cm = (value) => ({ cm: value, src: 'measured' });
const room = () => exampleProject().rooms.r1;
const size = { w: 420, l: 380 };
const none = [false, false, false, false];

/** Fester Zufall, damit ein Fehler wiederholbar ist. */
function random(seed) {
  let state = seed;
  return () => { state = (state * 16807) % 2147483647; return state / 2147483647; };
}

test('Nächste passende Stelle: gültig und keine nähere übersehen, gegen Abtastung', () => {
  const next = random(7);
  let found = 0;
  let without = 0;
  for (let n = 0; n < 400; n++) {
    const base = {
      outline: outlineOf(size), height: cm(250), openings: {},
      slopes: next() < 0.6 ? [{ wall: Math.floor(next() * 4), knee: cm(60 + Math.floor(next() * 120)), angle: { deg: 25 + Math.floor(next() * 40), src: 'measured' } }] : [],
    };
    const make = () => {
      const window = next() < 0.6;
      const sizes = { wall: 0, from: cm(0), width: cm(40 + Math.floor(next() * 90)), height: cm(window ? 40 + Math.floor(next() * 80) : 200) };
      return window ? { type: 'window', ...sizes, sill: cm(Math.floor(next() * 100)) } : { type: 'door', ...sizes, hinge: 'start', opens: 'in' };
    };
    for (const id of ['a', 'b']) {
      const other = make();
      const from = nearestFrom(base, other, 0, Math.floor(next() * 420));
      if (from !== null) base.openings[id] = { ...other, from: cm(from) };
    }
    const own = make();
    const wanted = Math.floor(next() * 500) - 40;
    const from = nearestFrom(base, own, 0, wanted);
    const fits = (at) => at >= 0 && openingProblem({ ...base, openings: { ...base.openings, own: { ...own, from: cm(at) } } }) === null;
    let nearest = null;
    for (let at = 0; at <= 420; at++) if (fits(at) && (nearest === null || Math.abs(at - wanted) < Math.abs(nearest - wanted))) nearest = at;
    if (from === null) without++;
    else {
      found++;
      assert.ok(fits(from), `Fall ${n}`);
    }
    assert.equal(from === null, nearest === null, `Fall ${n}`);
    if (from !== null) assert.ok(Math.abs(from - wanted) <= Math.abs(nearest - wanted) + 1e-9, `Fall ${n}`);
  }
  assert.ok(found > 200 && without > 10, `${found} ${without}`);
});

test('Neue Tür: an der getippten Stelle, geschätzt; an der Kniestockwand gibt es keine', () => {
  const door = newOpening(room(), 'door', 1, 200);
  assert.deepEqual([door.from.cm, door.width.cm, door.from.src, door.height.src], [157, 86, 'estimated', 'estimated']);
  assert.equal(newOpening(room(), 'door', 3, 200), null);
  // Unter 100 cm Kniestock passt nur das kleinste Fenster.
  assert.equal(newOpening(room(), 'window', 3, 200).height.cm, 40);
});

test('Neue Schräge weicht vorhandenen Türen und Fenstern aus', () => {
  const at = (wall) => newSlope(room(), wall);
  assert.equal(at(1).knee.cm, 180); // Die Tür an C beginnt 20 cm vor Wand B und ist 200 cm hoch.
  assert.equal(at(2).knee.cm, 200); // Die Tür steht in dieser Wand.
  assert.equal(newSlope({ ...room(), height: cm(200) }, 2), null);
});

/** Strahl von einem Auge zu einem Punkt. */
const look = (eye, target) => {
  const d = target.map((value, k) => value - eye[k]);
  const length = Math.hypot(...d);
  return { origin: eye, direction: d.map((value) => value / length) };
};
const above = [210, 190, 900];
const side = [500, 900, 500];
const inside = { hidden: [false, true, true, false], fromAbove: false, wallCm: 14, selectedId: null };
const top = { hidden: none, fromAbove: true, wallCm: 14, selectedId: null };

test('Antippen in 3D: Fenster, Wand daneben, Schräge, Boden', () => {
  const pick = (target, view = inside) => pickPart(room(), size, look(side, target), view)?.part ?? null;
  assert.deepEqual(pick([250, 0, 150]), { kind: 'opening', id: 'window1' });
  const wall = pick([100, 0, 150]);
  assert.deepEqual([wall.kind, wall.wall, Math.round(wall.at)], ['wall', 0, 100]);
  assert.deepEqual(pick([75, 190, 175]), { kind: 'slope', index: 0 });
  assert.equal(pick([300, 200, 0]), null);
});

test('Antippen: ausgeblendete Wand ist durchlässig, nur die ausgewählte Tür darin bleibt greifbar', () => {
  // Tür an C, vom Anfang rechts 20 bis 106 cm, also x von 314 bis 400.
  const pick = (selectedId) => pickPart(room(), size, look(side, [357, 380, 100]), { ...inside, selectedId })?.part ?? null;
  assert.equal(pick(null)?.kind === 'opening', false);
  assert.deepEqual(pick('door1'), { kind: 'opening', id: 'door1' });
});

test('Antippen von oben: Wand, Oberkante und der Boden direkt davor treffen', () => {
  const pick = (target) => pickPart(room(), size, look(above, target), top)?.part ?? null;
  assert.deepEqual(pick([357, 390, 250]), { kind: 'opening', id: 'door1' });
  assert.deepEqual(pick([357, 380, 60]), { kind: 'opening', id: 'door1' });
  assert.deepEqual(pick([357, 362, 0]), { kind: 'opening', id: 'door1' });
  assert.equal(pick([200, 390, 250]).wall, 2);
  assert.equal(pick([300, 300, 0]), null);
});

test('Ziehen: Stelle an der Wand stimmt aus jeder Richtung, die Ecke wechselt die Wand mit Abstand', () => {
  for (const eye of [above, side, [210, 370, 160]]) {
    for (const wall of [0, 1, 2, 3]) {
      const { start, along } = wallFrame(size, wall);
      const { s, gap } = alongWall(size, wall, 100, look(eye, [start[0] + along[0] * 130, start[1] + along[1] * 130, 100]));
      assert.ok(Math.abs(s - 130) < 1e-6 && gap < 1e-6);
    }
  }
  const drag = (x, y, wall) => dragAlong(size, wall, 100, look(above, [x, y, 100]), none).wall;
  assert.equal(drag(410, 15, 0), 0);
  assert.equal(drag(410, 15, 1), 1);
  assert.equal(drag(415, 120, 0), 1);
  assert.equal(dragAlong(size, 0, 100, look(above, [415, 120, 100]), [false, true, false, false]).wall, 0);
});

test('Grundriss antippen: nächste Wand oder Öffnung', () => {
  assert.deepEqual(nearestPart(room(), size, 250, 20), { kind: 'opening', id: 'window1' });
  assert.deepEqual(nearestPart(room(), size, 430, 100), { kind: 'wall', wall: 1, at: 100 });
});
