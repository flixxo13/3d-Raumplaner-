import test from 'node:test';
import assert from 'node:assert/strict';
import { dragCorner, newCorner, nextCorner, reshape } from '../src/core/corner.js';
import { newOpening, newSlope } from '../src/core/fixture.js';
import { freeSpot, snapInto } from '../src/core/move.js';
import { createPlaceCheck } from '../src/core/place.js';
import { ceilingFaces, cutBox, faceEdges, innerPoint, innerWalls, nominalPlanes, openingProblem, outlineOf, sideWalls, sizeOf, wallFrame, wallsOf } from '../src/core/room.js';
import { rectangle } from '../src/core/shape.js';
import { dragAlong, nearestPart, pickPart } from '../src/core/wall-pick.js';
import { exampleProject } from '../src/data/example.js';
import { validateProject } from '../src/data/file.js';
import { readCorner, readOpening, readRoom, toCornerValues, toOpeningValues, toRoomValues, wallLabels } from '../src/data/room-form.js';
import { createPlanner } from '../src/state/planner.js';
import { checkPlacement } from '../src/ui/planner-check.js';
import { describePlace } from '../src/ui/planner-messages.js';

const cm = (value, src = 'measured') => ({ cm: value, src });
const near = (actual, expected, tolerance = 1e-6) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} statt ${expected}`);
/** 500 × 400, eine Ecke von 200 × 150 fehlt. */
const sizeAt = (corner) => ({ w: 500, l: 400, cut: { corner, w: 200, l: 150 } });
const roomAt = (corner, changes = {}) => ({
  outline: outlineOf(sizeAt(corner)), outlineSrc: 'measured', height: cm(250), slopes: [], openings: {}, ...changes,
});
const body = (w, d, h, assembled = 'placed', src = 'spec') => ({ w: cm(w, src), d: cm(d, src), h: cm(h, src), assembled });
const at = (shape, x, y, rot = 0, z = 0) => ({ body: shape, x, y, z, rot });
const check = (space, item, others = []) => createPlaceCheck(space, sizeOf(space)).check(item, others);
const door = (wall, from) => ({ type: 'door', wall, from: cm(from), width: cm(90), height: cm(200), hinge: 'start', opens: 'in' });
const radiator = (changes = {}) => ({ type: 'radiator', wall: 0, from: cm(100), width: cm(100), height: cm(60), sill: cm(10), depth: cm(15), ...changes });
const area = (polygon) => Math.abs(polygon.reduce((sum, p, i) => sum + p[0] * polygon[(i + 1) % polygon.length][1] - p[1] * polygon[(i + 1) % polygon.length][0], 0)) / 2;
const random = (seed) => { let state = seed; return () => { state = (state * 16807) % 2147483647; return state / 2147483647; }; };

for (const corner of [0, 1, 2, 3]) {
  test(`L, Ecke ${corner}: Umriss, Wände und Fläche stimmen`, () => {
    const size = sizeAt(corner);
    const outline = outlineOf(size);
    assert.deepEqual(sizeOf(roomAt(corner)), size);
    near(area(outline), 500 * 400 - 200 * 150);
    // Jede Wand schließt an die nächste an, und direkt davor ist man im Zimmer.
    const { x0, y0, x1, y1 } = cutBox(size);
    for (const wall of wallsOf(size)) {
      const { start, along, inward, length } = wallFrame(size, wall);
      const end = [start[0] + along[0] * length, start[1] + along[1] * length];
      assert.deepEqual(end, outline[(wall + 1) % 6]);
      const [x, y] = [0, 1].map((k) => start[k] + along[k] * length / 2 + inward[k]);
      assert.ok(x > 0 && x < 500 && y > 0 && y < 400 && !(x > x0 && x < x1 && y > y0 && y < y1), `Wand ${wall}`);
    }
    // Die obere Seite beginnt immer mit Wand A.
    assert.deepEqual(sideWalls(size).map((wall) => wallFrame(size, wall).inward), [[0, 1], [-1, 0], [0, -1], [1, 0]]);
    assert.deepEqual(innerWalls(size).map((wall) => wallFrame(size, wall).length).sort(), [150, 200]);
  });

  test(`L, Ecke ${corner}: Decke deckt genau das Zimmer ab, ohne Kante auf der Naht`, () => {
    for (const side of [0, 1, 2, 3]) {
      const size = sizeAt(corner);
      const space = roomAt(corner, { slopes: [{ wall: sideWalls(size)[side], knee: cm(100), angle: { deg: 40, src: 'measured' } }] });
      const faces = ceilingFaces(size, nominalPlanes(space, size));
      near(faces.reduce((sum, { polygon }) => sum + area(polygon), 0), 170000, 1e-3);
    }
    const edges = faceEdges(sizeAt(corner), ceilingFaces(sizeAt(corner), nominalPlanes(roomAt(corner), sizeAt(corner))).map(({ polygon }) => polygon));
    near(edges.reduce((sum, [p, q]) => sum + Math.hypot(p[0] - q[0], p[1] - q[1]), 0), 1800);
  });

  test(`L, Ecke ${corner}: Möbel in der fehlenden Ecke ragt über eine innere Wand`, () => {
    const size = sizeAt(corner);
    const { x0, y0, x1, y1 } = cutBox(size);
    const deep = check(roomAt(corner), at(body(40, 40, 80), (x0 + x1) / 2, (y0 + y1) / 2));
    assert.deepEqual([deep.verdict, deep.finding.code], ['no_fit', 'outside']);
    for (const wall of innerWalls(size)) {
      const { start, along, inward, length } = wallFrame(size, wall);
      const place = (t) => at(body(40, 40, 80), ...[0, 1].map((k) => start[k] + along[k] * length / 2 + inward[k] * t));
      const beyond = check(roomAt(corner), place(15)).finding;
      assert.deepEqual([beyond.code, beyond.wall], ['outside', wall]);
      near(beyond.rest.nominal, -5);
      assert.equal(check(roomAt(corner), place(20)).verdict, 'fits');
    }
  });

  test(`L, Ecke ${corner}: Ziehen bleibt im Zimmer und bündig an der inneren Wand`, () => {
    const next = random(corner + 3);
    const space = roomAt(corner);
    for (let n = 0; n < 500; n++) {
      const item = { x: next() * 600 - 50, y: next() * 500 - 50, w: 30 + next() * 100, d: 30 + next() * 60, rot: Math.floor(next() * 4) * 90 };
      const spot = snapInto(sizeAt(corner), item, []);
      const { finding } = check(space, at(body(item.w, item.d, 80), spot.x, spot.y, item.rot));
      assert.notEqual(finding.code, 'outside', JSON.stringify({ item, spot }));
    }
  });
}

test('L: fremde Formen und Schrägen an inneren Wänden lassen sich nicht zeigen', () => {
  assert.equal(sizeOf({ ...roomAt(1), outline: [[0, 0], [300, 0], [250, 150], [500, 150], [500, 400], [0, 400]] }), null);
  assert.equal(sizeOf(roomAt(1, { slopes: [{ wall: 2, knee: cm(100), angle: { deg: 45, src: 'measured' } }] })), null);
  assert.equal(newSlope(roomAt(1), 2), null);
  assert.ok(newSlope(roomAt(1), 3));
});

test('L: krumme Maße kommen unverändert zurück', () => {
  const size = { w: 420.3, l: 380.7, cut: { corner: 2, w: 100.1, l: 90.9 } };
  assert.deepEqual(sizeOf({ outline: outlineOf(size), slopes: [] }), size);
});

test('L: schmaler Arm rechnet mit den Unsicherheiten von Wand und Ecke', () => {
  // Der linke Arm ist 500 − 200 = 300 breit, ± 1 cm Wand ± 1 cm Ecke, dazu ± 0,5 cm Möbel.
  const verdict = (w, src = 'measured') => check(roomAt(1, { cornerSrc: src }), at(body(w, 40, 80), w / 2, 60));
  assert.equal(verdict(294).verdict, 'fits');
  assert.equal(verdict(296).verdict, 'tight');
  assert.equal(verdict(299).verdict, 'remeasure');
  assert.equal(verdict(294, 'estimated').verdict, 'remeasure');
  assert.equal(verdict(294, 'estimated').finding.rest.decisive, 'corner');
  near(verdict(296).finding.rest.min, 4 - 2.5);
});

test('L: Aufrichten nie durch die fehlende Ecke, gegen Abtastung der freien Fläche', () => {
  const next = random(11);
  let elsewhere = 0;
  for (let n = 0; n < 60; n++) {
    const corner = n % 4;
    const size = { w: 330 + Math.floor(next() * 200), l: 300 + Math.floor(next() * 150), cut: { corner, w: 60 + Math.floor(next() * 180), l: 60 + Math.floor(next() * 150) } };
    const space = { ...roomAt(corner), outline: outlineOf(size) };
    const spot = freeSpot(size, { w: 100, d: 60 }, []);
    const { erecting } = check(space, at(body(100, 60, 200, 'lying'), spot.x, spot.y, spot.rot));
    if (!erecting) continue;
    if (erecting.where !== 'here') elsewhere++;
    const box = cutBox(size);
    const [p, q, , s] = erecting.area;
    for (let i = 1; i < 20; i++) for (let j = 1; j < 20; j++) {
      const [x, y] = [0, 1].map((k) => p[k] + ((q[k] - p[k]) * i) / 20 + ((s[k] - p[k]) * j) / 20);
      assert.ok(!(x > box.x0 && x < box.x1 && y > box.y0 && y < box.y1), `Fall ${n}`);
      assert.ok(x > -1 && y > -1 && x < size.w + 1 && y < size.l + 1, `Fall ${n}`);
    }
  }
  assert.ok(elsewhere > 5, String(elsewhere));
});

test('L: reicht der Boden nur im vollen Rechteck, gibt es kein „passt“', () => {
  // 260 cm Länge braucht der liegende Schrank. Beide Arme sind schmaler als er, das Rechteck wäre groß genug.
  const space = { ...roomAt(0), outline: outlineOf({ w: 280, l: 280, cut: { corner: 0, w: 200, l: 200 } }) };
  const item = at(body(100, 60, 200, 'lying'), 230, 240);
  assert.equal(check(space, item).verdict, null);
  assert.equal(check({ ...space, outline: outlineOf({ w: 280, l: 280 }) }, item).finding.code, 'erect');
});

test('Rechteck zu L und zurück: Tür, Fenster und Schräge bleiben an ihrer Stelle', () => {
  const start = { ...roomAt(0), outline: outlineOf({ w: 500, l: 400 }), slopes: [{ wall: 3, knee: cm(120), angle: { deg: 45, src: 'measured' } }], openings: { d: door(1, 220), w: door(2, 30) } };
  const place = (room, id) => { const { start: p, along } = wallFrame(sizeOf(room), room.openings[id].wall); return p.map((v, k) => v + along[k] * room.openings[id].from.cm); };
  for (const corner of [0, 1, 2, 3]) {
    const { room, blocked } = reshape(start, { corner, w: 100, l: 80 }, 'measured');
    if (corner === 2) { assert.ok(blocked); continue; }
    assert.equal(blocked, null);
    for (const id of ['d', 'w']) assert.deepEqual(place(room, id), place(start, id));
    assert.deepEqual(wallFrame(sizeOf(room), room.slopes[0].wall).inward, [1, 0]);
    // Nur wo die Wand jetzt später beginnt, ist der Abstand neu und damit geschätzt.
    assert.equal(room.openings.d.from.src, corner === 1 ? 'estimated' : 'measured');
    const back = reshape(room, null, 'measured').room;
    assert.deepEqual(back.outline, start.outline);
    assert.equal(back.cornerSrc, undefined);
    assert.equal(back.openings.d.from.cm, 220);
  }
});

test('Neue Ecke weicht Türen aus, die nächste auch', () => {
  const base = { ...roomAt(0), outline: outlineOf({ w: 500, l: 400 }), openings: { d: door(0, 10) } };
  const made = newCorner(base, 0);
  assert.notEqual(sizeOf(made).cut.corner, 0);
  assert.equal(openingProblem(made), null);
  assert.equal(made.cornerSrc, 'estimated');
  const seen = new Set();
  let now = made;
  for (let i = 0; i < 3; i++) { now = nextCorner(now); seen.add(sizeOf(now).cut.corner); }
  assert.equal(seen.has(0), false);
  assert.equal(seen.size, 3);
});

test('Innere Ecke ziehen: hält Mindestmaße ein, stoppt an der Tür, weicht in die andere Richtung aus', () => {
  const free = roomAt(1);
  assert.deepEqual(sizeOf(dragCorner(free, 260, 170)).cut, { corner: 1, w: 240, l: 170 });
  assert.deepEqual(sizeOf(dragCorner(free, -90, 900)).cut, { corner: 1, w: 450, l: 350 });
  assert.deepEqual(sizeOf(dragCorner(free, 900, -90)).cut, { corner: 1, w: 10, l: 10 });
  // Die Tür an A reicht bis 290, weiter nach links geht es nicht.
  const blocked = roomAt(1, { openings: { d: door(0, 200) } });
  assert.deepEqual(sizeOf(dragCorner(blocked, 250, 180)).cut, { corner: 1, w: 200, l: 180 });
  assert.equal(dragCorner(free, ...innerPoint(sizeAt(1))), free);
});

test('L: Eingabe, Beschriftung und Datei', () => {
  assert.deepEqual(wallLabels(1), { width: 'Wand E', length: 'Wand F', cutWidth: 'Wand C', cutLength: 'Wand B' });
  for (const corner of [0, 1, 2, 3]) {
    const size = sizeAt(corner);
    const labels = wallLabels(corner);
    for (const [key, length] of [['width', 500], ['length', 400], ['cutWidth', 200], ['cutLength', 150]]) {
      assert.equal(wallFrame(size, 'ABCDEF'.indexOf(labels[key].at(-1))).length, length, `${corner} ${key}`);
    }
    const values = { width: '500', length: '400', corner: String(corner), cutWidth: '200', cutLength: '150', sizeSrc: 'measured', height: '250', heightSrc: 'measured' };
    const { room, errors } = readRoom(values, null);
    assert.deepEqual(errors, {});
    assert.deepEqual(sizeOf(room), size);
    assert.equal(validateProject({ schemaVersion: 5, rooms: { r1: room }, items: {}, layouts: {} }).error, null);
    assert.deepEqual(readRoom(toRoomValues(room), room).room, room);
    assert.deepEqual(readCorner(toCornerValues(room), room).room, room);
    assert.deepEqual(Object.keys(readRoom({ ...values, cutWidth: '' }, null).errors), ['cutWidth']);
    assert.match(readRoom({ ...values, cutLength: '380' }, null).errors.cutLength, /Höchstens 350 cm/);
    const smaller = readRoom({ ...values, corner: 'none' }, room).room;
    assert.equal(smaller.outline.length, 4);
    assert.equal(smaller.cornerSrc, undefined);
  }
});

test('L: andere Form mit Fenster an innerer Wand oder Tür in der Ecke → Meldung an der Form', () => {
  const base = roomAt(1, { openings: { h: radiator({ wall: 2, from: cm(20) }) } });
  const change = (corner, from = base) => readRoom({ ...toRoomValues(from), corner }, from);
  assert.match(change('none').errors.corner, /Lösch zuerst den Heizkörper an Wand C/);
  assert.equal(change('1').room.openings.h.wall, 2);
  const straight = { ...roomAt(0), outline: outlineOf({ w: 500, l: 400 }), openings: { d: door(0, 10) } };
  const bent = readRoom({ ...toRoomValues(straight), corner: '0', cutWidth: '200', cutLength: '150' }, straight);
  assert.match(bent.errors.corner, /die Tür im Weg/);
});

test('L: Zahl für die Ecke behält den gemessenen Abstand der Tür', () => {
  const base = roomAt(1, { openings: { d: door(3, 20) } });
  const { room } = readCorner({ ...toCornerValues(base), cutLength: '140', src: '' }, base);
  assert.equal(sizeOf(room).cut.l, 140);
  assert.deepEqual(room.openings.d.from, cm(20));
});

const ray = (eye, target) => {
  const d = target.map((value, k) => value - eye[k]);
  return { origin: eye, direction: d.map((value) => value / Math.hypot(...d)) };
};

test('L: Antippen trifft die vordere von zwei Wänden, Heizkörper auch an ausgeblendeter Wand', () => {
  const space = roomAt(1, { openings: { h: radiator({ wall: 4, from: cm(100) }) } });
  const size = sizeAt(1);
  const view = { hidden: [false, false, false, false, true, true], fromAbove: false, wallCm: 14, selectedId: null };
  const pick = (target, eye = [-200, 700, 400]) => pickPart(space, size, ray(eye, target), view)?.part;
  assert.equal(pick([300, 60, 120]).wall, 1);
  assert.equal(pick([400, 150, 120]).wall, 2);
  assert.equal(pick([500, 300, 120]).wall, 3);
  // Durch die innere Wand hindurch läge auch Wand D auf dem Strahl.
  assert.equal(pick([300, 60, 120], [50, 100, 160]).wall, 1);
  assert.deepEqual(pick([350, 385, 40]), { kind: 'opening', id: 'h' });
  assert.equal(nearestPart(space, size, 400, 120).wall, 2);
  assert.equal(nearestPart(space, size, 290, 60).wall, 1);
  const top = { ...view, hidden: view.hidden.map(() => false), fromAbove: true };
  assert.deepEqual(pickPart(space, size, ray([250, 200, 900], [350, 392, 70]), top).part, { kind: 'opening', id: 'h' });
  assert.equal(dragAlong(size, 0, 40, ray([250, 200, 900], [400, 150, 40]), top.hidden).wall, 2);
});

test('Fenster an ausgeblendeter Wand: sein Streifen am Boden lässt sich antippen, daneben nicht', () => {
  const window = { type: 'window', wall: 1, from: cm(50), width: cm(120), height: cm(120), sill: cm(90) };
  const space = { ...roomAt(0), outline: outlineOf({ w: 400, l: 400 }), openings: { w: window } };
  const view = { hidden: [false, true, true, false], fromAbove: false, wallCm: 14, selectedId: null };
  const pick = (target) => pickPart(space, sizeOf(space), ray([900, 800, 600], target), view)?.part;
  assert.deepEqual(pick([407, 110, 0]), { kind: 'opening', id: 'w' });
  assert.notEqual(pick([407, 250, 0])?.kind, 'opening');
  assert.notEqual(pick([370, 110, 0])?.kind, 'opening');
});

test('Heizkörper: Möbel darin passt nicht, bündig davor passt, dicht davor gibt einen Hinweis', () => {
  const space = { ...roomAt(0), outline: outlineOf({ w: 500, l: 400 }), openings: { h: radiator() } };
  const box = body(80, 40, 90);
  const inside = check(space, at(box, 150, 20));
  assert.deepEqual([inside.verdict, inside.finding.code, inside.finding.opening], ['no_fit', 'radiator', 'h']);
  near(inside.finding.rest.nominal, -15);
  const front = check(space, at(box, 150, 35));
  assert.deepEqual([front.verdict, front.nearRadiator], ['fits', true]);
  assert.equal(check(space, at(box, 150, 15 + 29 + 20)).nearRadiator, true);
  assert.equal(check(space, at(box, 150, 15 + 30 + 20)).nearRadiator, false);
  assert.equal(check(space, at(box, 60, 20)).verdict, 'fits');
  // Ein flacher Teppich unter ihm und ein Hängeschrank über ihm stören nicht.
  assert.equal(check(space, at(body(80, 40, 8), 150, 20)).verdict, 'fits');
  assert.equal(check(space, at(box, 150, 20, 0, 80)).verdict, 'fits');
});

test('Heizkörper an jeder Wand sperrt genau seine Fläche', () => {
  for (const wall of [0, 1, 2, 3]) {
    const size = { w: 500, l: 400 };
    const space = { ...roomAt(0), outline: outlineOf(size), openings: { h: radiator({ wall }) } };
    const { start, along, inward } = wallFrame(size, wall);
    const place = (s, t) => at(body(20, 20, 90), ...[0, 1].map((k) => start[k] + along[k] * s + inward[k] * t));
    assert.equal(check(space, place(110, 10)).finding.code, 'radiator');
    assert.equal(check(space, place(190, 24)).finding.code, 'radiator');
    assert.equal(check(space, place(90, 10)).verdict, 'fits');
    assert.equal(check(space, place(190, 25)).verdict, 'fits');
    assert.equal(check(space, place(210, 10)).verdict, 'fits');
  }
});

test('Heizkörper: Nische daneben rechnet mit Abstand und Breite, Boden zum Aufrichten bleibt frei', () => {
  const space = { ...roomAt(0), outline: outlineOf({ w: 500, l: 400 }), openings: { h: radiator() } };
  // 100 cm von der Ecke bis zum Heizkörper: ± 1 Abstand ± 1 Breite ± 0,5 Möbel.
  assert.equal(check(space, at(body(94, 40, 90), 47, 20)).verdict, 'fits');
  assert.equal(check(space, at(body(96, 40, 90), 48, 20)).verdict, 'tight');
  assert.equal(check(space, at(body(99, 40, 90), 49.5, 20)).verdict, 'remeasure');
  assert.equal(check(space, at(body(99, 40, 90), 49.5, 20)).finding.rest.decisive, 'radiator');
  // Der Schrank braucht 260 cm. Ohne Heizkörper sind 270 frei, mit nur 255.
  const narrow = { ...space, outline: outlineOf({ w: 270, l: 170 }), openings: { h: radiator({ wall: 1, from: cm(20), width: cm(130) }) } };
  const lying = at(body(100, 60, 200, 'lying'), 30, 85, 270);
  assert.equal(check(narrow, lying).verdict, null);
  assert.equal(check({ ...narrow, openings: {} }, lying).finding.code, 'erect');
});

test('Heizkörper: einbauen unter dem Fenster, nicht vor der Tür; Zahlen und Datei', () => {
  const room = exampleProject().rooms.r1;
  const made = newOpening(room, 'radiator', 0, 255);
  assert.deepEqual([made.from.cm, made.depth, made.sill.src], [205, cm(15, 'estimated'), 'estimated']);
  assert.ok(newOpening(room, 'radiator', 2, 63).from.cm >= 106);
  const full = { ...room, openings: { ...room.openings, radiator1: made } };
  const project = { ...exampleProject(), rooms: { r1: full } };
  assert.equal(validateProject(project).error, null);
  const shown = toOpeningValues(made);
  assert.deepEqual(readOpening(shown, full, 'radiator1').opening, made);
  assert.equal(readOpening({ ...shown, depth: '12,5' }, full, 'radiator1').opening.depth.cm, 12.5);
  assert.deepEqual(Object.keys(readOpening({ ...shown, depth: '300' }, full, 'radiator1').errors), ['depth']);
  assert.match(readOpening({ ...shown, height: '100' }, full, 'radiator1').errors.from, /Der Heizkörper überschneidet sich/);
  for (const change of [(r) => { delete r.depth; }, (r) => { r.hinge = 'start'; }]) {
    const broken = structuredClone(project);
    change(broken.rooms.r1.openings.radiator1);
    assert.equal(validateProject(broken).error.code, 'schema');
  }
  const stray = structuredClone(project);
  stray.rooms.r1.cornerSrc = 'measured';
  assert.equal(validateProject(stray).error.code, 'rules');
  assert.deepEqual(validateProject({ ...exampleProject(), schemaVersion: 4 }).project, exampleProject());
});

test('Zimmerseite: L einbauen, ziehen, zurücknehmen, löschen', () => {
  const written = [];
  const planner = createPlanner((next) => written.push(next), () => {});
  planner.restore(exampleProject());
  assert.equal(planner.addCorner(1, 20), true);
  assert.deepEqual(planner.part, { kind: 'corner' });
  assert.equal(sizeOf(planner.room).cut.corner, 1);
  assert.equal(validateProject(planner.project).error, null);
  const before = planner.project;
  const writes = written.length;
  for (let x = 330; x <= 390; x += 5) planner.dragCorner(x, 100);
  assert.equal(written.length, writes);
  planner.endDrag();
  assert.equal(written.length, writes + 1);
  assert.equal(sizeOf(planner.room).cut.w, 30);
  planner.undo();
  assert.deepEqual(planner.project, before);
  planner.selectPart({ kind: 'corner' });
  const [inner] = innerWalls(sizeOf(planner.room));
  planner.addOpening('radiator', inner, null);
  planner.selectPart({ kind: 'corner' });
  assert.equal(planner.removePart(), false);
  planner.undo();
  planner.selectPart({ kind: 'corner' });
  assert.equal(planner.removePart(), true);
  assert.equal(planner.room.outline.length, 4);
  planner.undo();
  planner.undo();
  assert.deepEqual(planner.project, exampleProject());
});

test('Texte zu Heizkörper und innerer Wand', () => {
  const say = (room, placement) => {
    const project = exampleProject();
    project.rooms.r1 = room;
    project.items.dresser.assembled = 'placed';
    project.layouts.l1.placements = [{ itemId: 'dresser', z: 0, rot: 0, ...placement }];
    const { result, other, front } = checkPlacement(project, project.layouts.l1.placements, 0);
    return describePlace(result, other, project.items.dresser, front);
  };
  const warm = { ...roomAt(0), outline: outlineOf({ w: 500, l: 400 }), openings: { h: radiator() } };
  assert.deepEqual(Object.values(say(warm, { x: 150, y: 23 })).slice(2, 4), ['Hier kein Platz', 'Steckt 14,5 cm im Heizkörper.']);
  assert.match(say(warm, { x: 150, y: 40 }).advice, /30 cm Abstand/);
  assert.match(say(warm, { x: 150, y: 80, rot: 180 }).advice, /Direkt davor steht ein Heizkörper/);
  assert.match(say(roomAt(1), { x: 400, y: 160 }).reason, /Ragt 12,5 cm über Wand C hinaus/);
});

test('Freie Stelle liegt nie in der fehlenden Ecke, auch wenn mehr als die Hälfte fehlt', () => {
  for (const corner of [0, 1, 2, 3]) {
    const size = { w: 500, l: 400, cut: { corner, w: 430, l: 320 } };
    const space = { ...roomAt(corner), outline: outlineOf(size) };
    for (const [w, d] of [[60, 40], [200, 100]]) {
      const spot = freeSpot(size, { w, d }, []);
      const { finding } = check(space, at(body(w, d, 80), spot.x, spot.y, spot.rot));
      if (w === 60) assert.equal(finding.verdict, 'fits');
      assert.ok(rectangle(spot.x, spot.y, w, d, spot.rot).every(([x, y]) => Number.isFinite(x + y)));
    }
  }
});
