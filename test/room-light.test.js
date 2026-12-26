import test from 'node:test';
import assert from 'node:assert/strict';
import { FACE_AXES } from '../src/core/light-grid.js';
import { facingOf, northOf, northWhen, windowWall } from '../src/core/facing.js';
import { ceilingPlanes, cutBox, outlineOf, planeAt, sizeOf } from '../src/core/room.js';
import { createRoomLight, faceKeys } from '../src/core/room-light.js';
import { createLightField } from '../src/core/light-field.js';
import { sunDirection } from '../src/core/sun.js';
import { exampleProject } from '../src/data/example.js';
import { validateProject } from '../src/data/file.js';
import { createPlanner } from '../src/state/planner.js';
import { lampSpots, lightSceneOf } from '../src/view3d/planner-light-scene.js';

/** @typedef {import('../src/core/room-light.js').RoomLightScene} RoomLightScene */
/** @typedef {import('../src/core/room-light.js').Vec3} Vec3 */

/** @type {Vec3} */ const DARK = [0, 0, 0];
/** @type {Vec3} */ const WHITE = [1, 1, 1];
const off = { sun: DARK, sunDirection: /** @type {Vec3} */ ([0, -0.8, 0.6]), sky: DARK, lamp: DARK, blind: 0 };
const detail = { rays: 64, columns: 6 };
/** @param {number} value @returns {Vec3} */
const grey = (value) => [value, value, value];

/** @param {Partial<RoomLightScene>} [change] @param {number} [albedo] @returns {RoomLightScene} */
function scene(change = {}, albedo = 0) {
  const size = change.size ?? { w: 400, l: 350 };
  return {
    size, planes: ceilingPlanes(size, 250, []),
    windows: [{ id: 'a', wall: 0, from: 120, width: 160, z0: 90, z1: 220 }],
    lamps: [[200, 175, 200]],
    albedo: { floor: grey(albedo), ceiling: grey(albedo), wall: grey(albedo) },
    items: [], ...change,
  };
}

/** Licht einer Fläche an einer Stelle. @param {ReturnType<typeof createRoomLight>} field @param {Float32Array} light @param {string} key @param {number} a @param {number} b */
function at(field, light, key, a, b) {
  const face = field.faces.find((other) => other.key === key);
  assert.ok(face, key);
  const col = Math.floor(((a - face.min[0]) / (face.max[0] - face.min[0])) * face.cols);
  const row = Math.floor(((b - face.min[1]) / (face.max[1] - face.min[1])) * face.rows);
  return light[(face.start + row * face.cols + col) * 3];
}

test('Ein Rechteck mit einem Fenster ergibt dasselbe Himmelslicht wie im Musterzimmer', () => {
  const own = createRoomLight(scene({}, 0.7), detail);
  const old = createLightField({
    size: [400, 350, 250], window: { x0: 120, x1: 280, z0: 90, z1: 220, depth: 13 }, lamp: [200, 175, 200],
    albedo: { floor: grey(0.7), ceiling: grey(0.7), walls: [grey(0.7), grey(0.7), grey(0.7), grey(0.7)] }, blocks: [],
  });
  old.update({ ...off, sky: WHITE });
  const { light } = own.solve({ ...off, sky: WHITE });
  const floor = old.faces[4];
  for (const [x, y] of [[200, 60], [200, 180], [60, 180], [340, 320]]) {
    const before = old.light[(floor.start + Math.floor((y / 350) * floor.rows) * floor.cols + Math.floor((x / 400) * floor.cols)) * 3];
    const now = at(own, light, 'floor', x, y);
    assert.ok(Math.abs(now / before - 1) < 0.12, `${x}, ${y}: ${now} statt ${before}`);
  }
});

test('Jede Wand mit Fenster gibt gleich viel Licht, das Zimmer nur gedreht', () => {
  const size = { w: 350, l: 350 };
  const means = [0, 1, 2, 3].map((wall) =>
    createRoomLight(scene({ size, windows: [{ id: 'a', wall, from: 100, width: 150, z0: 90, z1: 220 }] }, 0.7), detail).solve({ ...off, sky: WHITE }).mean);
  for (const mean of means) assert.ok(Math.abs(mean / means[0] - 1) < 0.02, String(means));
});

test('Zwei Fenster geben mehr Licht als eines, ohne Fenster und Lampe ist es dunkel', () => {
  const one = createRoomLight(scene(), detail).solve({ ...off, sky: WHITE }).mean;
  const second = { id: 'b', wall: 2, from: 120, width: 160, z0: 90, z1: 220 };
  const two = createRoomLight(scene({ windows: [...scene().windows, second] }), detail).solve({ ...off, sky: WHITE }).mean;
  assert.ok(Math.abs(two / one - 2) < 0.05, `${one} ${two}`);
  assert.equal(createRoomLight(scene({ windows: [] }), detail).solve({ ...off, sky: WHITE, sun: WHITE }).mean, 0);
});

test('Geschlossenes Rollo nimmt mehr als 95 % des Tageslichts', () => {
  const field = createRoomLight(scene({}, 0.7), detail);
  const [open, half, closed] = [0, 0.5, 1].map((blind) => field.solve({ ...off, sky: WHITE, sun: WHITE, blind }).mean);
  assert.ok(open > half && half > closed && closed > 0 && closed < 0.05 * open, `${open} ${half} ${closed}`);
});

for (const corner of [0, 1, 2, 3]) {
  test(`L-Form, Ecke ${corner} fehlt: Das Licht geht nicht durch die innere Ecke`, () => {
    const size = { w: 500, l: 500, cut: { corner, w: 250, l: 250 } };
    // Lampe tief in einem Arm, gemessen wird am Ende des anderen.
    const mirror = (/** @type {number} */ x, /** @type {number} */ y) => /** @type {[number, number]} */ ([corner === 1 || corner === 2 ? 500 - x : x, corner >= 2 ? 500 - y : y]);
    const [lx, ly] = mirror(450, 60);
    const field = createRoomLight(scene({ size, windows: [], lamps: [[lx, ly, 200]] }), detail);
    const { light } = field.solve({ ...off, lamp: WHITE });
    assert.equal(at(field, light, 'floor', ...mirror(60, 300)), 0);
    assert.ok(at(field, light, 'floor', ...mirror(450, 450)) > 0);
  });
}

test('Fenster in der inneren Wand beleuchtet nur den Arm davor', () => {
  const size = { w: 500, l: 500, cut: { corner: 1, w: 250, l: 250 } };
  // Wand C liegt bei y = 250 und schaut nach unten ins Zimmer.
  const field = createRoomLight(scene({ size, windows: [{ id: 'a', wall: 2, from: 60, width: 120, z0: 90, z1: 220 }] }), detail);
  const { light } = field.solve({ ...off, sky: WHITE });
  assert.ok(at(field, light, 'floor', 370, 350) > 0);
  assert.equal(at(field, light, 'floor', 100, 100), 0);
});

test('Unter der Schräge bekommt die Schräge Licht, die Wand darüber keins', () => {
  const size = { w: 400, l: 350 };
  const planes = ceilingPlanes(size, 250, [{ wall: 3, knee: 100, angle: 45 }]);
  const field = createRoomLight(scene({ size, planes }), detail);
  const slope = field.faces.find(({ key }) => key === faceKeys.ceiling(1));
  assert.ok(slope && Math.abs(slope.max[0] - 150) < 1e-6 && slope.min[0] === 0 && slope.max[1] === 350);
  assert.ok(Math.abs(planeAt(planes[1], 150, 0) - 250) < 1e-9);
  const { light } = field.solve({ ...off, lamp: WHITE });
  assert.ok(at(field, light, faceKeys.ceiling(1), 75, 175) > 0);
  assert.equal(at(field, light, faceKeys.wall(3), 175, 200), 0);
  assert.ok(at(field, light, faceKeys.wall(3), 175, 60) > 0);
});

/** @param {number} rot */
const board = (rot) => ({ id: 'b', x: 200, y: 175, z: 0, rot, blocks: [{ min: /** @type {Vec3} */ ([-100, -20, 60]), max: /** @type {Vec3} */ ([100, 20, 70]), albedo: DARK, solid: true }] });

test('Ein gedrehtes Möbel wirft seinen Schatten gedreht', () => {
  for (const [rot, dark, bright] of /** @type {[number, [number, number], [number, number]][]} */ ([
    [0, [270, 175], [200, 245]], [90, [200, 245], [270, 175]], [45, [245, 220], [245, 130]],
  ])) {
    const field = createRoomLight(scene({ windows: [], items: [board(rot)] }), detail);
    const { light } = field.solve({ ...off, lamp: WHITE });
    assert.equal(at(field, light, 'floor', ...dark), 0, `${rot}° im Schatten`);
    assert.ok(at(field, light, 'floor', ...bright) > 0, `${rot}° daneben`);
  }
});

test('Verschieben ändert keine Anordnung der Lichtfelder, nur ihr Licht', () => {
  const one = createRoomLight(scene({ items: [board(0)] }), detail);
  const two = createRoomLight(scene({ items: [{ ...board(0), x: 120 }] }), detail);
  assert.deepEqual(one.faces, two.faces);
  // Weit weg ändert sich ohne Rückwürfe gar nichts, es flackert also nicht.
  const [a, b] = [one, two].map((field) => at(field, field.solve({ ...off, sky: WHITE }).light, 'ceiling:0', 380, 20));
  assert.equal(a, b);
});

test('Rückseiten an der Wand sind nie ganz schwarz', () => {
  const back = { id: 'b', x: 200, y: 330, z: 0, rot: 180, blocks: [{ min: /** @type {Vec3} */ ([-50, -20, 0]), max: /** @type {Vec3} */ ([50, 20, 200]), albedo: DARK, solid: true }] };
  const field = createRoomLight(scene({ items: [back] }), detail);
  const { light, mean } = field.solve({ ...off, sky: WHITE });
  assert.ok(at(field, light, faceKeys.item('b', 0, 1, -1), 0, 100) >= 0.5 * mean);
});

test('Die Laibung dicht am Glas überstrahlt nicht, auch wenn das Zimmer sonst dunkel ist', () => {
  const field = createRoomLight(scene({}, 0.7), detail);
  const { light, mean } = field.solve({ ...off, sky: WHITE, blind: 1 });
  for (const face of field.faces.filter(({ key }) => key.startsWith('window:'))) {
    const own = Math.max(...light.subarray(face.start * 3, (face.start + face.cols * face.rows) * 3));
    assert.ok(own <= mean * 5.001, `${face.key}: ${own / mean} mal so hell wie das Zimmer`);
  }
});

test('Große Zimmer bekommen gröbere Felder statt mehr', () => {
  const size = { w: 1500, l: 1500 };
  const field = createRoomLight(scene({ size, planes: ceilingPlanes(size, 300, []) }), { rays: 8, columns: 1 });
  assert.ok(field.count < 15_000, String(field.count));
});

test('Direkte Lichtstellen liegen in ihrer Fläche', () => {
  const { faces, atlas } = createRoomLight(scene({ items: [board(30)] }), { rays: 8, columns: 1 });
  const taken = new Set();
  for (const { x, y, cols, rows, axis, min, max } of faces) {
    assert.equal(FACE_AXES[axis].length, 2);
    assert.ok(max[0] > min[0] && max[1] > min[1]);
    assert.ok(x >= 1 && y >= 1 && x + cols < atlas.width && y + rows < atlas.height + 1);
    for (let i = -1; i <= cols; i++) for (let j = -1; j <= rows; j++) {
      const spot = (y + j) * atlas.width + x + i;
      assert.ok(!taken.has(spot));
      taken.add(spot);
    }
  }
});

test('Himmelsrichtung: Ohne Angabe zeigt das erste Fenster nach Südwesten, sonst gilt die Angabe', () => {
  const room = exampleProject().rooms.r1;
  assert.equal(windowWall(room), 0);
  assert.equal(facingOf(room, 0), 225);
  assert.equal(facingOf(room, 1), 315, 'Wand rechts davon, von oben gesehen im Uhrzeigersinn');
  for (const wall of [0, 1, 2, 3]) {
    for (const facing of [0, 90, 135, 315]) {
      const northDeg = northWhen(room, wall, facing);
      assert.equal(facingOf({ ...room, northDeg }, wall), facing);
      // Steht die Sonne in dieser Richtung, scheint sie gerade auf diese Wand.
      const [x, y] = sunDirection({ elevation: 0, azimuth: facing }, northDeg);
      const outward = [[0, -1], [1, 0], [0, 1], [-1, 0]][wall];
      assert.ok(Math.abs(x - outward[0]) < 1e-9 && Math.abs(y - outward[1]) < 1e-9);
    }
  }
});

test('Die Himmelsrichtung wird im Projekt gespeichert, bleibt gültig und lässt sich zurücknehmen', () => {
  const planner = createPlanner(() => {}, () => {});
  planner.restore(exampleProject());
  planner.setNorth(90);
  assert.equal(planner.room?.northDeg, 90);
  assert.equal(northOf(/** @type {NonNullable<typeof planner.room>} */ (planner.room)), 90);
  assert.equal(validateProject(JSON.parse(JSON.stringify(planner.project))).error, null);
  planner.undo();
  assert.equal(planner.room?.northDeg, undefined);
});

test('Im Rechteck hängt eine Lampe in der Mitte, im L in jedem Arm eine', () => {
  const room = { ...exampleProject().rooms.r1, slopes: [], openings: {} };
  assert.deepEqual(lampSpots(room, { w: 420, l: 380 }).map(([x, y]) => [x, y]), [[210, 190]]);
  for (const corner of [0, 1, 2, 3]) {
    const size = { w: 420, l: 380, cut: { corner, w: 250, l: 200 } };
    const cut = cutBox(size);
    const spots = lampSpots({ ...room, outline: outlineOf(size) }, size);
    assert.equal(spots.length, 2);
    for (const [x, y, z] of spots) {
      assert.ok(x > 20 && x < 400 && y > 20 && y < 360 && z > 180 && z < 250);
      assert.ok(x < cut.x0 - 20 || x > cut.x1 + 20 || y < cut.y0 - 20 || y > cut.y1 + 20, `Ecke ${corner}: ${x}, ${y}`);
    }
  }
});

test('Alle Möbel, Fenster und Heizkörper des Zimmers kommen in der Lichtrechnung an', () => {
  const { rooms: { r1 }, items, layouts: { l1 } } = exampleProject();
  const size = /** @type {NonNullable<ReturnType<typeof sizeOf>>} */ (sizeOf(r1));
  const data = lightSceneOf(r1, size, items, l1.placements);
  assert.deepEqual(data.windows.map(({ id }) => id), ['window1']);
  assert.deepEqual(data.items.map(({ id }) => id), ['furniture:bed:0', 'furniture:wardrobe:0', 'furniture:dresser:0']);
  assert.ok(createRoomLight(data, detail).solve({ ...off, sky: WHITE }).mean > 0);
});
