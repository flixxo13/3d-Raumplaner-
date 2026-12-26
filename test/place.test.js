import test from 'node:test';
import assert from 'node:assert/strict';
import { checkHeight } from '../src/core/height.js';
import { slopeRest } from '../src/core/slope.js';
import { createPlaceCheck } from '../src/core/place.js';
import { ceilingFaces, lowestAt, nominalPlanes, openingProblem, outlineOf, sizeOf, wallTop } from '../src/core/room.js';
import { snapInto } from '../src/core/move.js';

const cm = (value, src = 'measured') => ({ cm: value, src });
const near = (actual, expected, tolerance = 1e-6) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} statt ${expected}`);

const room = (w, l, height, changes = {}) => ({
  outline: outlineOf({ w, l }), outlineSrc: 'measured', height: cm(height), slopes: [], openings: {}, ...changes,
});
const body = (w, d, h, assembled = 'lying', src = 'spec') => ({ w: cm(w, src), d: cm(d, src), h: cm(h, src), assembled });
const at = (shape, x, y, rot = 0, z = 0) => ({ body: shape, x, y, z, rot });
const check = (space, item, others = []) => createPlaceCheck(space, sizeOf(space)).check(item, others);
const door = (changes = {}) => ({
  type: 'door', wall: 0, from: cm(100), width: cm(90), height: cm(200), hinge: 'start', opens: 'in', ...changes,
});

// AC-10: Im freien Zimmer ohne Schräge muss dasselbe herauskommen wie im Umzugs-Check.
for (const [h, ceiling, src, verdict] of [
  [220, 240, 'measured', 'fits'], [236, 250, 'measured', 'fits'], [236, 250, 'estimated', 'remeasure'],
  [240, 250, 'measured', 'tight'], [236, 240, 'measured', 'no_fit'],
]) {
  test(`AC-10 im Zimmer: Schrank ${h} × 60, Decke ${ceiling} ${src} → ${verdict}`, () => {
    const space = room(500, 500, ceiling, { height: cm(ceiling, src) });
    const result = check(space, at(body(100, 60, h), 250, 30));
    assert.equal(result.verdict, verdict);
    assert.equal(result.finding.code, 'erect');
    const { rest } = checkHeight({ roomHeight: space.height, height: cm(h, 'spec'), depth: cm(60, 'spec'), assembled: 'lying' });
    for (const key of ['nominal', 'min', 'max']) near(result.finding.rest[key], rest[key]);
    assert.equal(result.finding.rest.decisive, rest.decisive);
  });
}

// AC-11: Kniestock 100, 45°, Schrank 200 × 60, Seite zur Schräge. Wand 3 (links) trägt die Schräge.
const attic = (w = 600) => room(w, 500, 250, { slopes: [{ wall: 3, knee: cm(100), angle: { deg: 45, src: 'measured' } }] });
const alone = (distance, others = []) => check(attic(), at(body(100, 60, 200), distance + 50, 250), others);

test('AC-11 im Zimmer: gleiche Zahlen wie die geprüfte Formel', () => {
  for (const [distance, movement] of [[120, 'tilt'], [130, 'tilt'], [105, 'stand'], [80, 'stand']]) {
    const expected = slopeRest({
      roomHeight: cm(250), knee: cm(100), angle: { deg: 45, src: 'measured' }, height: cm(200, 'spec'), depth: cm(60, 'spec'), distanceCm: distance, movement,
    });
    const shape = body(100, 60, 200, movement === 'tilt' ? 'lying' : 'placed');
    const { finding } = check(attic(), at(shape, distance + 50, 250));
    for (const key of ['nominal', 'min', 'max']) near(finding.rest[key], expected[key]);
  }
});

test('Dossier 5.2: steht dort, lässt sich dort nicht aufrichten, ein Stück weiter schon', () => {
  const result = alone(105 + 5);
  assert.equal(result.erecting.where, 'elsewhere');
  assert.ok(result.erecting.rest.min >= 3);
  assert.ok(result.erecting.awayCm > 0 && result.erecting.awayCm < 30, String(result.erecting.awayCm));
});

test('Unter der Schräge zu hoch: nennt, wie weit es weg muss, und das stimmt', () => {
  const low = check(attic(), at(body(100, 60, 200, 'placed'), 100, 250));
  assert.equal(low.verdict, 'no_fit');
  assert.equal(low.finding.code, 'stand');
  const moved = check(attic(), at(body(100, 60, 200, 'placed'), 100 + low.finding.moveCm, 250));
  assert.equal(moved.verdict, 'fits');
  const almost = check(attic(), at(body(100, 60, 200, 'placed'), 100 + low.finding.moveCm - 0.1, 250));
  assert.notEqual(almost.verdict, 'fits');
});

test('Aufrichten: Bahn stimmt mit einer unabhängigen Abtastung überein, auch schräg zum First', () => {
  // Alle Körperpunkte beim Drehen um die Bodenkante, in kleinen Schritten.
  const sampled = (space, item, side) => {
    const size = sizeOf(space);
    const planes = nominalPlanes(space, size);
    const turn = (item.rot * Math.PI) / 180;
    const right = [Math.cos(turn), Math.sin(turn)];
    const u = [-Math.sin(turn) * side, Math.cos(turn) * side];
    const { w, d, h } = item.body;
    let least = Infinity;
    for (let step = 0; step <= 9000; step++) {
      const a = (step / 9000) * (Math.PI / 2);
      for (const across of [-0.5, 0.5]) for (const up of [0, 0.5, 1]) for (const back of [0, 1]) {
        const s = up * h.cm * Math.cos(a) - back * d.cm * Math.sin(a);
        const z = up * h.cm * Math.sin(a) + back * d.cm * Math.cos(a);
        const x = item.x + u[0] * (d.cm / 2 + s) + right[0] * across * w.cm;
        const y = item.y + u[1] * (d.cm / 2 + s) + right[1] * across * w.cm;
        least = Math.min(least, lowestAt(planes, x, y) - z);
      }
    }
    return least;
  };
  let compared = 0;
  for (const [x, y, rot] of [[320, 300, 0], [350, 300, 90], [330, 320, 270], [360, 300, 30], [370, 330, 200]]) {
    const space = room(700, 700, 260, { slopes: [{ wall: 3, knee: cm(110), angle: { deg: 38, src: 'measured' } }, { wall: 0, knee: cm(140), angle: { deg: 30, src: 'measured' } }] });
    const item = at(body(120, 60, 200), x, y, rot);
    const { erecting } = check(space, item);
    if (erecting.where !== 'here') continue;
    const best = Math.max(sampled(space, item, 1), sampled(space, item, -1));
    assert.ok(erecting.rest.nominal <= best + 1e-3);
    assert.ok([1, -1].some((side) => Math.abs(sampled(space, item, side) - erecting.rest.nominal) < 1e-3), `${rot}°`);
    compared++;
  }
  assert.ok(compared >= 3, `nur ${compared} verglichen`);
});

test('Aufrichten: andere Möbel im Weg → zuerst aufbauen', () => {
  const full = [at(body(400, 250, 50, 'placed'), 200, 225)];
  const result = check(room(400, 350, 250), at(body(120, 60, 236), 60, 30), full);
  assert.equal(result.verdict, 'fits');
  assert.equal(result.erecting.where, 'first');
});

test('Aufrichten: zu wenig Boden ergibt kein „passt“ und kein „passt nicht“', () => {
  const small = check(room(250, 250, 260), at(body(100, 60, 236), 60, 30));
  assert.equal(small.finding.code, 'no_floor');
  assert.equal(small.verdict, null);
  const unsure = check(room(290, 200, 260, { outlineSrc: 'estimated' }), at(body(100, 60, 236), 60, 30));
  assert.equal(unsure.finding.code, 'no_floor');
  assert.equal(unsure.verdict, 'remeasure');
});

test('Stehend aufgebaut ohne Montagehöhe: kein Urteil, unter der Schräge trotzdem „passt nicht“', () => {
  assert.equal(check(room(400, 350, 260), at(body(100, 60, 236, 'standing'), 60, 30)).verdict, null);
  assert.equal(check(attic(), at(body(100, 60, 236, 'standing'), 50, 250)).verdict, 'no_fit');
  const known = { ...body(100, 60, 236, 'standing'), assemblyHeight: cm(245, 'spec') };
  assert.equal(check(room(400, 350, 260), at(known, 60, 30)).verdict, 'fits');
});

test('Fertige Möbel müssen nur stehen können', () => {
  assert.equal(check(room(400, 350, 240), at(body(100, 60, 236, 'placed'), 60, 30)).verdict, 'tight');
  assert.equal(check(room(400, 350, 240), at(body(160, 200, 50, 'placed'), 80, 100)).verdict, 'fits');
});

test('Tür nach innen: der Viertelkreis zählt, nicht das Quadrat', () => {
  const space = room(400, 350, 250, { openings: { door1: door() } });
  const box = body(40, 40, 80, 'placed');
  // Ecke liegt im Türquadrat, aber außerhalb des Viertelkreises: √(75² + 75²) = 106 > 90.
  const corner = check(space, at(box, 100 + 75 + 20, 75 + 20));
  assert.equal(corner.verdict, 'fits');
  const inside = check(space, at(box, 100 + 50 + 20, 50 + 20));
  assert.equal(inside.finding.code, 'door');
  assert.equal(inside.verdict, 'no_fit');
  near(inside.finding.rest.nominal, Math.hypot(50, 50) - 90);
  // Auf der anderen Seite des Bandes stört nichts.
  assert.equal(check(space, at(box, 80, 20)).verdict, 'fits');
  // Mit dem Band rechts liegt der Viertelkreis gespiegelt.
  const mirrored = room(400, 350, 250, { openings: { door1: door({ hinge: 'end' }) } });
  assert.equal(check(mirrored, at(box, 190 - 75 - 20, 75 + 20)).verdict, 'fits');
  assert.equal(check(mirrored, at(box, 210, 20)).verdict, 'fits');
  assert.equal(check(mirrored, at(box, 80, 20)).finding.code, 'door');
});

test('Türen an allen vier Wänden sperren genau ihre Ecke', () => {
  const box = body(30, 30, 80, 'placed');
  const places = [[115, 40], [360, 115], [285, 310], [40, 235]];
  for (const wall of [0, 1, 2, 3]) {
    const space = room(400, 350, 250, { openings: { door1: door({ wall }) } });
    places.forEach(([x, y], i) => {
      assert.equal(check(space, at(box, x, y)).verdict === 'no_fit', i === wall, `Wand ${wall}, Stelle ${i}`);
    });
  }
});

test('Tür nach außen: Platz davor bleibt frei', () => {
  const space = room(400, 350, 250, { openings: { door1: door({ opens: 'out' }) } });
  const box = body(40, 40, 80, 'placed');
  assert.equal(check(space, at(box, 145, 50)).finding.code, 'passage');
  assert.equal(check(space, at(box, 145, 50)).verdict, 'no_fit');
  assert.equal(check(space, at(box, 145, 90)).verdict, 'fits');
  assert.equal(check(space, at(box, 80, 20)).verdict, 'fits');
});

test('Hohes Möbel vor dem Fenster gibt einen Hinweis, niedriges nicht', () => {
  const space = room(400, 350, 250, { openings: { w1: { type: 'window', wall: 0, from: cm(100), width: cm(120), height: cm(120), sill: cm(90) } } });
  assert.deepEqual(check(space, at(body(60, 40, 180, 'placed'), 150, 20)).blockedWindows, ['w1']);
  assert.deepEqual(check(space, at(body(60, 40, 80, 'placed'), 150, 20)).blockedWindows, []);
  assert.deepEqual(check(space, at(body(60, 40, 180, 'placed'), 300, 20)).blockedWindows, []);
});

test('Andere Möbel und Wände: überschneiden, berühren, außerhalb', () => {
  const space = room(400, 350, 250);
  const bed = at(body(160, 200, 50, 'placed', 'measured'), 80, 100);
  const box = body(40, 40, 50, 'placed', 'measured');
  const overlap = check(space, at(box, 175, 100), [bed]);
  assert.equal(overlap.finding.code, 'overlap');
  near(overlap.finding.rest.nominal, -5);
  assert.equal(check(space, at(box, 180, 100), [bed]).verdict, 'fits');
  const outside = check(space, at(box, 390, 100));
  assert.equal(outside.finding.code, 'outside');
  assert.equal(outside.finding.wall, 1);
  // Übereinander ist erlaubt, wenn sich die Höhen nicht treffen.
  assert.equal(check(space, at(box, 80, 100, 0, 60), [bed]).verdict, 'fits');
});

test('Nische: Lücke zwischen Bett und Wand rechnet mit allen Unsicherheiten', () => {
  const space = room(400, 350, 250);
  const bed = at(body(160, 200, 50, 'placed', 'measured'), 125, 100);
  const stand = (w) => check(space, at(body(w, 40, 50, 'placed', 'measured'), w / 2, 100), [bed]);
  assert.equal(stand(40).verdict, 'fits'); // Rest 5 ± 2
  assert.equal(stand(42).verdict, 'tight'); // Rest 3 ± 2
  assert.equal(stand(44).verdict, 'remeasure'); // Rest 1 ± 2
});

test('Geschätzte Zimmerlänge macht nur unsicher, was davon abhängt', () => {
  const guess = { outlineSrc: 'estimated' };
  const wide = body(390, 60, 80, 'placed');
  assert.equal(check(room(400, 350, 250), at(wide, 195, 30)).verdict, 'fits');
  assert.equal(check(room(400, 350, 250, guess), at(wide, 195, 30)).verdict, 'remeasure');
  // Direkt unter der Schräge an Wand 3 zählt der Abstand von Wand 3, nicht die Zimmerlänge.
  const slope = attic();
  const item = at(body(100, 60, 130, 'placed'), 100, 250);
  near(check({ ...slope, ...guess }, item).finding.rest.min, check(slope, item).finding.rest.min);
});

test('Decke: Teilflächen decken das Zimmer ab, Wände folgen der Schräge', () => {
  const space = room(400, 300, 250, { slopes: [
    { wall: 3, knee: cm(100), angle: { deg: 45, src: 'measured' } }, { wall: 1, knee: cm(100), angle: { deg: 45, src: 'measured' } },
  ] });
  const size = sizeOf(space);
  const planes = nominalPlanes(space, size);
  const area = ceilingFaces(size, planes).reduce((sum, { polygon }) => sum + Math.abs(polygon.reduce((s, p, i) => {
    const q = polygon[(i + 1) % polygon.length];
    return s + p[0] * q[1] - p[1] * q[0];
  }, 0)) / 2, 0);
  near(area, 400 * 300, 1e-3);
  const top = wallTop(size, planes, 0);
  assert.equal(top.length, 4);
  [[0, 100], [150, 250], [250, 250], [400, 100]].forEach(([s, z], i) => { near(top[i][0], s, 1e-6); near(top[i][1], z, 1e-6); });
});

test('Öffnungen, die nicht in die Wand passen, fallen auf', () => {
  assert.equal(openingProblem(room(400, 350, 250, { openings: { a: door() } })), null);
  assert.equal(openingProblem(room(400, 350, 250, { openings: { a: door({ from: cm(320) }) } })).problem, 'too_long');
  assert.equal(openingProblem(room(400, 350, 190, { openings: { a: door() } })).problem, 'too_high');
  assert.equal(openingProblem({ ...attic(), openings: { a: door({ wall: 3 }) } }).problem, 'too_high');
  assert.equal(openingProblem({ ...attic(), openings: { a: door({ from: cm(10) }) } }).problem, 'too_high');
  assert.equal(openingProblem({ ...attic(), openings: { a: door({ from: cm(110) }) } }), null);
  assert.equal(openingProblem(room(400, 350, 250, { openings: { a: door(), b: door({ from: cm(150) }) } })).problem, 'overlap');
});

test('Ziehen: rastet an Wand und Nachbar ein, bleibt im Zimmer, sonst ganze Zentimeter', () => {
  const size = { w: 400, l: 350 };
  const item = { w: 61, d: 41, rot: 0 };
  assert.deepEqual(snapInto(size, { ...item, x: 35, y: 200.3 }, []), { x: 30.5, y: 200.5 });
  assert.deepEqual(snapInto(size, { ...item, x: 900, y: -50 }, []), { x: 369.5, y: 20.5 });
  const bed = { x: 80, y: 100, w: 160, d: 200, rot: 0 };
  assert.equal(snapInto(size, { ...item, x: 194, y: 100 }, [bed]).x, 190.5);
  assert.equal(snapInto(size, { ...item, x: 194, y: 300 }, [bed]).x, 194.5);
  assert.equal(snapInto(size, { ...item, rot: 90, x: 22, y: 100 }, []).x, 20.5);
});

test('Bett unter der Schräge: hinten zählt das Kopfteil, davor nur die Matratze', () => {
  // Schräge an Wand 3 (links), Kniestock 100, 45°. Das Fußende steht 0 cm vor der Wand, das Kopfteil zeigt ins Zimmer.
  const low = { h: cm(50, 'spec'), backCm: 12 };
  const bed = body(140, 200, 130, 'placed');
  const foot = at({ ...bed, low }, 100, 250, 90);
  assert.equal(check(attic(), { ...foot, body: bed }).verdict, 'no_fit');
  const split = check(attic(), foot);
  assert.equal(split.verdict, 'fits');
  // Umgekehrt steht das Kopfteil an der niedrigen Wand: 100 cm Decke für 130 cm Kopfteil.
  const head = check(attic(), at({ ...bed, low }, 100, 250, 270));
  assert.equal(head.verdict, 'no_fit');
  near(head.finding.rest.nominal, check(attic(), at(bed, 100, 250, 270)).finding.rest.nominal);
  // Auch der niedrige Teil kann zu hoch sein.
  assert.equal(check(attic(), at({ ...bed, low: { h: cm(110, 'spec'), backCm: 12 } }, 100, 250, 90)).verdict, 'no_fit');
});

test('Vor den Schranktüren: Möbel, Wand oder frei', () => {
  const space = room(500, 500, 250);
  const closet = at({ ...body(100, 60, 200, 'placed'), opensFront: true }, 250, 30);
  const front = (gap) => check(space, closet, [at(body(140, 200, 90, 'placed'), 250, 60 + gap + 100)]).blockedFront;
  assert.equal(front(49), 0);
  assert.equal(front(50), null);
  assert.equal(check(space, { ...closet, rot: 180 }).blockedFront, 'wall');
  assert.equal(check(space, { ...closet, body: body(100, 60, 200, 'placed') }).blockedFront, null);
  for (const rot of [0, 90, 180, 270]) assert.equal(check(space, { ...closet, x: 250, y: 250, rot }).blockedFront, null);
});
