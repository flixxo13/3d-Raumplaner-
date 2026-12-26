import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlaceCheck } from '../src/core/place.js';
import { outlineOf, sizeOf } from '../src/core/room.js';
import { findStuck } from '../src/core/stuck.js';
import { exampleProject } from '../src/data/example.js';
import { checkPlacement, checkStuck } from '../src/ui/planner-check.js';
import { describeClash } from '../src/ui/planner-messages.js';

const cm = (value, src = 'measured') => ({ cm: value, src });
const room = (size, changes = {}) => ({
  outline: outlineOf(size), outlineSrc: 'measured', height: cm(250), slopes: [], openings: {}, ...changes,
});
const box = (w, d, h, x, y, rot = 0, src = 'measured') => ({
  body: { w: cm(w, src), d: cm(d, src), h: cm(h, src), assembled: 'placed' }, x, y, z: 0, rot,
});
const find = (space, items) => findStuck(space, sizeOf(space), items);
const texts = ({ clashes }) => clashes.map(({ finding }) => describeClash(finding));
const slope = { wall: 3, knee: cm(100), angle: { deg: 45, src: 'measured' } };
const radiator = { type: 'radiator', wall: 0, from: cm(100), width: cm(100), height: cm(60), sill: cm(10), depth: cm(15) };

test('Zwei Möbel ineinander: beide markiert, ein Schild in der gemeinsamen Fläche', () => {
  const found = find(room({ w: 400, l: 300 }), [box(100, 60, 200, 50, 30), box(100, 60, 80, 130, 50), box(50, 50, 50, 350, 250)]);
  assert.deepEqual(found.stuck, [0, 1]);
  assert.deepEqual(texts(found), ['Steckt ineinander']);
  assert.deepEqual(found.clashes[0].at, [90, 40, 80]);
});

test('Drei in einer Reihe: alle markiert, zwei Schilder', () => {
  const found = find(room({ w: 400, l: 300 }), [box(100, 60, 80, 50, 30), box(100, 60, 80, 145, 30), box(100, 60, 80, 235, 30)]);
  assert.deepEqual(found.stuck, [0, 1, 2]);
  assert.deepEqual(found.clashes.map(({ at }) => at[0]).sort((a, b) => a - b), [97.5, 190]);
});

test('Bündig daneben oder an der Wand steckt nichts', () => {
  assert.deepEqual(find(room({ w: 400, l: 300 }), [box(100, 60, 200, 50, 30), box(100, 60, 80, 150, 30)]), { stuck: [], clashes: [] });
});

test('Wand, innere Wand, Heizkörper, Schräge und Decke, jeweils mit ihrer Stelle', () => {
  const plain = { w: 400, l: 300 };
  for (const [space, item, text, at] of [
    [room(plain), box(100, 60, 80, 370, 150), 'Steckt in Wand B', [410, 150, 80]],
    [room({ ...plain, cut: { corner: 0, w: 150, l: 100 } }), box(100, 60, 80, 190, 60), 'Steckt in Wand F', [145, 60, 80]],
    [room(plain, { openings: { r: radiator } }), box(100, 60, 80, 150, 40), 'Steckt im Heizkörper', [150, 12.5, 70]],
    [room(plain, { slopes: [slope] }), box(100, 60, 200, 60, 150), 'Steckt in der Schräge', [10, 150, 200]],
    [room(plain), box(100, 60, 260, 200, 150), 'Höher als die Decke', [200, 150, 260]],
  ]) {
    const found = find(space, [item]);
    assert.deepEqual([found.stuck, texts(found)], [[0], [text]]);
    found.clashes[0].at.forEach((value, k) => assert.ok(Math.abs(value - at[k]) < 1e-6, `${text}: ${found.clashes[0].at}`));
  }
});

test('Ist es nach den Maßen offen, bleibt es beim Nachmessen und wird nicht rot', () => {
  const space = room({ w: 400, l: 300 }, { height: cm(250, 'estimated') });
  const item = box(100, 60, 251, 200, 150);
  assert.equal(createPlaceCheck(space, sizeOf(space)).check(item, []).verdict, 'remeasure');
  assert.deepEqual(find(space, [item]).stuck, []);
});

test('Rot heißt immer auch „Passt nicht“, mit demselben Grund wie in der Karte (500 zufällige Zimmer)', () => {
  let seed = 7;
  const random = (/** @type {number} */ from, /** @type {number} */ to) => {
    seed = (seed * 16807) % 2147483647;
    return Math.round(from + (seed / 2147483647) * (to - from));
  };
  const counts = { stuck: 0, free: 0 };
  for (let run = 0; run < 500; run++) {
    const size = { w: 420, l: 380, ...(run % 2 ? { cut: { corner: run % 4, w: 140, l: 120 } } : {}) };
    const space = room(size, { slopes: run % 3 ? [] : [{ ...slope, wall: sizeOf(room(size)) && run % 2 ? 1 : 3 }], openings: run % 5 ? {} : { r: { ...radiator, wall: 0, from: cm(20) } } });
    if (!sizeOf(space)) continue;
    const items = Array.from({ length: 4 }, () => box(random(40, 160), random(30, 90), random(40, 255), random(20, 400), random(20, 360), random(0, 3) * 90 + (run % 7 ? 0 : 20), run % 2 ? 'measured' : 'estimated'));
    const { stuck, clashes } = find(space, items);
    const check = createPlaceCheck(space, sizeOf(space));
    items.forEach((item, i) => {
      const { verdict, finding } = check.check(item, items.filter((_, k) => k !== i));
      const solid = verdict === 'no_fit' && ['outside', 'overlap', 'radiator', 'stand'].includes(finding.code);
      assert.equal(stuck.includes(i), solid, `Lauf ${run}, Möbel ${i}: ${finding.code}`);
      counts[solid ? 'stuck' : 'free']++;
    });
    assert.ok(clashes.length <= stuck.length && clashes.length * 2 >= stuck.length);
    for (const { at } of clashes) assert.ok(at.every(Number.isFinite));
  }
  assert.ok(counts.stuck > 200 && counts.free > 200, JSON.stringify(counts));
});

test('Beispielzimmer: nichts rot, nach dem Verschieben beide Möbel', () => {
  const project = exampleProject();
  const { placements } = project.layouts.l1;
  assert.deepEqual(checkStuck(project, placements).stuck, []);
  const pushed = placements.map((placement) => (placement.itemId === 'dresser' ? { ...placement, x: 220, y: 330 } : placement));
  assert.deepEqual(checkStuck(project, pushed).stuck, [1, 2]);
  for (const i of [1, 2]) assert.equal(checkPlacement(project, pushed, i)?.result.verdict, 'no_fit');
});
