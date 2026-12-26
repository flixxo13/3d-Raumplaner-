import { FACE_AXES, NOTHING, createBounces, packAtlas, seededRandom, sideIndex } from './light-grid.js';
import { cutBox, innerWalls, lowestAt, planeAt, sideWalls, wallFrame, wallsOf } from './room.js';
import { axes } from './shape.js';

/**
 * Indirektes Licht für das eigene Zimmer: Rechteck oder L, Dachschrägen, beliebig viele Fenster und gedrehte Möbel.
 * Dasselbe Verfahren wie `light-field.js` im Musterzimmer, das genau ein Fenster und nur gerade Quader kennt.
 *
 * Koordinaten wie im Grundriss: x rechts, y unten, z oben, in cm. Werte sind Beleuchtungsstärken,
 * bezogen auf einen Tageshimmel mit der Leuchtdichte 1.
 *
 * Vereinfacht: Möbel sind Quader, alle Flächen sind matt, Glas ist nur ein Faktor, Türen sind zu.
 *
 * @typedef {import('./light-grid.js').Vec3} Vec3
 * @typedef {import('./light-grid.js').Face & { key: string, item: number }} RoomFace
 *   `key`: fester Name der Fläche, auch wenn sich das Zimmer ändert. `item`: Bei Möbeln gelten `plane`, `min` und `max`
 *   im Möbel, sonst im Zimmer (−1). Schrägen stehen wie die Decke mit ihrer Lage im Grundriss da.
 * @typedef {{ min: Vec3, max: Vec3, albedo: Vec3, solid: boolean }} Block `solid: false` empfängt Licht, wirft aber keinen Schatten
 * @typedef {{ id: string, x: number, y: number, z: number, rot: number, blocks: Block[] }} LightItem Quader um den Ursprung des Möbels
 * @typedef {{ id: string, wall: number, from: number, width: number, z0: number, z1: number }} LightWindow
 * @typedef {{
 *   size: import('./room.js').Size, planes: import('./room.js').Plane[],
 *   windows: LightWindow[], lamps: Vec3[],
 *   albedo: { floor: Vec3, ceiling: Vec3, wall: Vec3 },
 *   items: LightItem[],
 * }} RoomLightScene
 * @typedef {{ sun: Vec3, sunDirection: Vec3, sky: Vec3, lamp: Vec3, blind: number }} LightInput `blind`: 0 offen, 1 zu
 */

/** So tief sitzt das Glas in der Wand. */
export const GLASS_CM = 13;
/** So tief sitzt die Vorderseite des Fensterrahmens in der Wand. */
export const FRAME_FRONT_CM = 6;
/** Anteil, den der geschlossene Rollostoff durchlässt. */
export const ROOM_BLIND_TRANSMISSION = 0.015;

const TEXEL_CM = 9;
/** Ab hier werden die Felder größer statt mehr, damit auch große Zimmer schnell bleiben. */
const MAX_PATCHES = 14_000;
const STRIPS = 6;
const BOUNCES = 5;
/** So oft wird der Rückwurf geglättet. Große, schwach beleuchtete Wände zeigen das Rauschen der Strahlen sonst als Flecken. */
const SMOOTHING = 4;
const LAMP_POINTS = 12;
/** Dämpft die Lampe auf kurze Entfernung (cm²), damit die Decke darüber nicht überstrahlt. */
const LAMP_SOFTNESS = 4000;
/** So nah an einer Wand gilt eine Möbelseite als Rückseite. */
const BACK_CM = 45;
/** Der Boden draußen ist dunkler als der Himmel. */
const GROUND = 0.35;
const GLASS = 0.8;
/** Heller als so oft das mittlere Licht wird keine Laibung: Dicht am Glas strahlte sie sonst weiß, auch nachts. */
const REVEAL_LIMIT = 5;

/** Namen der Flächen, wie die 3D-Ansicht sie sucht. */
export const faceKeys = {
  /** @param {number} wall */
  wall: (wall) => `wall:${wall}`,
  floor: () => 'floor',
  /** @param {number} plane Nummer der Deckenebene, 0 ist die flache Decke */
  ceiling: (plane) => `ceiling:${plane}`,
  /** Laibung und Rahmen eines Fensters. @param {string} id @param {number} axis @param {number} sign */
  window: (id, axis, sign) => `window:${id}:${sideIndex(axis, sign)}`,
  /** @param {string} id @param {number} block @param {number} axis @param {number} sign */
  item: (id, block, axis, sign) => `item:${id}:${block}:${sideIndex(axis, sign)}`,
};

/**
 * Fenster in Zimmerkoordinaten: `axis` und `sign` zeigen ins Zimmer, `c0` und `c1` begrenzen es entlang der Wand.
 * @param {RoomLightScene} scene
 */
const holesOf = ({ size, windows }) => windows.map(({ id, wall, from, width, z0, z1 }) => {
  const { start, along, inward } = wallFrame(size, wall);
  const axis = /** @type {0 | 1} */ (inward[0] ? 0 : 1);
  const other = 1 - axis;
  const [p, q] = [from, from + width].map((s) => start[other] + along[other] * s);
  return { id, wall, axis, sign: /** @type {1 | -1} */ (inward[axis]), plane: start[axis], c0: Math.min(p, q), c1: Math.max(p, q), z0, z1 };
});

/** @param {RoomLightScene} scene @param {ReturnType<typeof holesOf>} holes @param {number} texel */
function buildFaces({ size, planes, albedo, items }, holes, texel) {
  /** @type {RoomFace[]} */
  const faces = [];
  let count = 0;
  /**
   * @param {string} key @param {0|1|2} axis @param {1|-1} sign @param {number} plane
   * @param {[number,number]} min @param {[number,number]} max @param {Vec3} color @param {number} [item]
   */
  const add = (key, axis, sign, plane, min, max, color, item = -1) => {
    const cols = Math.max(1, Math.round((max[0] - min[0]) / texel));
    const rows = Math.max(1, Math.round((max[1] - min[1]) / texel));
    faces.push({ key, item, axis, sign, plane, min, max, cols, rows, start: count, x: 0, y: 0, albedo: color });
    count += cols * rows;
  };

  const { w, l } = size;
  const top = planes[0].z;
  for (const wall of wallsOf(size)) {
    const { start, along, inward, length } = wallFrame(size, wall);
    const axis = /** @type {0 | 1} */ (inward[0] ? 0 : 1);
    const other = 1 - axis;
    const from = Math.min(start[other], start[other] + along[other] * length);
    add(faceKeys.wall(wall), axis, /** @type {1 | -1} */ (inward[axis]), start[axis], [from, 0], [from + length, top], albedo.wall);
  }
  add(faceKeys.floor(), 2, 1, 0, [0, 0], [w, l], albedo.floor);
  planes.forEach((plane, i) => {
    // Eine Schräge nimmt nur den Streifen ein, in dem sie unter der flachen Decke liegt.
    const reach = plane.kx || plane.ky ? (top - Math.min(...[[0, 0], [w, 0], [0, l], [w, l]].map(([x, y]) => planeAt(plane, x, y)))) / (Math.abs(plane.kx) + Math.abs(plane.ky)) : Infinity;
    const [dx, dy] = [Math.min(w, Math.max(1, plane.kx ? reach : w)), Math.min(l, Math.max(1, plane.ky ? reach : l))];
    const [x0, y0] = [plane.kx < 0 ? w - dx : 0, plane.ky < 0 ? l - dy : 0];
    add(faceKeys.ceiling(i), 2, -1, plane.z, [x0, y0], [x0 + dx, y0 + dy], albedo.ceiling);
  });

  for (const { id, axis, sign, plane, c0, c1, z0, z1 } of holes) {
    const side = /** @type {0 | 1} */ (1 - axis);
    const [near, far] = [Math.min(plane, plane - sign * GLASS_CM), Math.max(plane, plane - sign * GLASS_CM)];
    /** @type {(c: number, d: number) => [number, number]} */
    const order = (c, d) => (axis === 0 ? [d, c] : [c, d]);
    add(faceKeys.window(id, side, 1), side, 1, c0, [near, z0], [far, z1], albedo.wall);
    add(faceKeys.window(id, side, -1), side, -1, c1, [near, z0], [far, z1], albedo.wall);
    add(faceKeys.window(id, 2, 1), 2, 1, z0, order(c0, near), order(c1, far), albedo.wall);
    add(faceKeys.window(id, 2, -1), 2, -1, z1, order(c0, near), order(c1, far), albedo.wall);
    add(faceKeys.window(id, axis, sign), axis, sign, plane - sign * FRAME_FRONT_CM, [c0, z0], [c1, z1], albedo.wall);
  }

  const itemStart = faces.length;
  items.forEach(({ id, blocks }, item) => blocks.forEach(({ min, max, albedo: color }, block) => {
    for (const axis of /** @type {const} */ ([0, 1, 2])) {
      const [a, b] = FACE_AXES[axis];
      for (const sign of /** @type {const} */ ([-1, 1])) {
        add(faceKeys.item(id, block, axis, sign), axis, sign, sign > 0 ? max[axis] : min[axis], [min[a], min[b]], [max[a], max[b]], color, item);
      }
    }
  }));
  return { faces, count, itemStart };
}

/**
 * @param {RoomLightScene} scene
 * @param {{ rays: number, columns: number }} detail Strahlen je Feld und Messpunkte je Fensterstreifen
 */
export function createRoomLight(scene, { rays, columns }) {
  const { size, planes, lamps, items } = scene;
  const { w, l } = size;
  const holes = holesOf(scene);
  let built = buildFaces(scene, holes, TEXEL_CM);
  // Kleine Teile haben mindestens ein Feld je Seite, deshalb reicht ein Schritt nicht immer ganz.
  for (let texel = TEXEL_CM; built.count > MAX_PATCHES && texel < 60;) {
    texel *= Math.max(1.05, Math.sqrt(built.count / MAX_PATCHES));
    built = buildFaces(scene, holes, texel);
  }
  const { faces, count, itemStart } = built;
  if (count >= NOTHING) throw new Error(`Zu viele Lichtfelder: ${count}`);
  const atlas = packAtlas(faces);
  const wallCount = wallsOf(size).length;
  const cut = size.cut ? cutBox({ w, l, cut: size.cut }) : null;
  /** Fläche der vier Außenseiten: oben, rechts, unten, links. */
  const sides = sideWalls(size);
  /** Fläche der beiden inneren Wände je Achse. @type {[number, number]} */
  const inner = [-1, -1];
  for (const wall of innerWalls(size)) inner[faces[wall].axis === 0 ? 0 : 1] = wall;
  const floorFace = wallCount;
  const ceilingFace = wallCount + 1;
  const revealStart = ceilingFace + planes.length;

  // Möbel: Drehung, umschließender Quader und die Quader darin, alles im Möbel gerechnet.
  const turns = items.map(({ rot }) => axes(rot)[0]);
  let first = itemStart;
  const bodies = items.map(({ x, y, z, blocks }, item) => {
    const firstFace = first;
    first += blocks.length * 6;
    const solids = blocks.flatMap((block, i) => (block.solid ? [{ block, face: firstFace + i * 6 }] : []));
    const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (const { block } of solids) {
      for (let k = 0; k < 3; k++) {
        box[k] = Math.min(box[k], block.min[k]);
        box[k + 3] = Math.max(box[k + 3], block.max[k]);
      }
    }
    return {
      x, y, z, cos: turns[item][0], sin: turns[item][1],
      boxes: Float64Array.from([...box, ...solids.flatMap(({ block }) => [...block.min, ...block.max])]),
      faces: solids.map(({ face }) => face),
    };
  }).filter((body) => body.faces.length > 0);

  // Lage und Richtung jedes Feldes im Zimmer.
  const position = new Float32Array(count * 3);
  /** Von hier aus schaut ein Feld ins Zimmer. Laibungen schauen vereinfacht aus der Wandebene. */
  const eye = new Float32Array(count * 3);
  const faceOf = new Uint16Array(count);
  const normals = faces.map(({ axis, sign, item }, f) => {
    /** @type {Vec3} */
    const n = [0, 0, 0];
    n[axis] = sign;
    if (f >= ceilingFace && f < ceilingFace + planes.length) {
      const { kx, ky } = planes[f - ceilingFace];
      const length = Math.hypot(kx, ky, 1);
      return /** @type {Vec3} */ ([kx / length, ky / length, -1 / length]);
    }
    if (item < 0) return n;
    const [cos, sin] = turns[item];
    return /** @type {Vec3} */ ([n[0] * cos - n[1] * sin, n[0] * sin + n[1] * cos, n[2]]);
  });
  faces.forEach((face, f) => {
    const [a, b] = FACE_AXES[face.axis];
    const n = normals[f];
    const slope = f >= ceilingFace && f < ceilingFace + planes.length ? planes[f - ceilingFace] : null;
    const hole = f >= ceilingFace + planes.length && f < itemStart ? holes[Math.floor((f - ceilingFace - planes.length) / 5)] : null;
    const at = [0, 0, 0];
    for (let row = 0; row < face.rows; row++) {
      for (let col = 0; col < face.cols; col++) {
        const p = face.start + row * face.cols + col;
        faceOf[p] = f;
        at[face.axis] = face.plane;
        at[a] = face.min[0] + ((col + 0.5) / face.cols) * (face.max[0] - face.min[0]);
        at[b] = face.min[1] + ((row + 0.5) / face.rows) * (face.max[1] - face.min[1]);
        if (slope) at[2] = planeAt(slope, at[0], at[1]);
        let [x, y, z] = at;
        if (face.item >= 0) {
          const item = items[face.item];
          const [cos, sin] = turns[face.item];
          [x, y, z] = [item.x + at[0] * cos - at[1] * sin, item.y + at[0] * sin + at[1] * cos, item.z + at[2]];
        }
        position.set([x + n[0] * 0.05, y + n[1] * 0.05, z + n[2] * 0.05], p * 3);
        eye.set(position.subarray(p * 3, p * 3 + 3), p * 3);
        if (hole) eye[p * 3 + hole.axis] = hole.plane + hole.sign * 0.05;
      }
    }
  });

  /** Felder, die niemand sieht: im Fensterloch, in Möbeln, über der Schräge oder außerhalb des Zimmers. @param {number} p */
  function isHidden(p) {
    const [x, y, z] = [eye[p * 3], eye[p * 3 + 1], eye[p * 3 + 2]];
    const f = faceOf[p];
    if (x <= 0 || x >= w || y <= 0 || y >= l || z <= 0 || z > lowestAt(planes, x, y)) return true;
    if (cut && x > cut.x0 && x < cut.x1 && y > cut.y0 && y < cut.y1) return true;
    if (f < wallCount && holes.some(({ wall, axis, c0, c1, z0, z1 }) => wall === f && inside(axis === 0 ? y : x, z, c0, c1, z0, z1))) return true;
    return bodies.some((body) => {
      const [dx, dy, dz] = [x - body.x, y - body.y, z - body.z];
      const [u, v] = [dx * body.cos + dy * body.sin, dy * body.cos - dx * body.sin];
      const { boxes } = body;
      for (let i = 6; i < boxes.length; i += 6) {
        if (u > boxes[i] && v > boxes[i + 1] && dz > boxes[i + 2] && u < boxes[i + 3] && v < boxes[i + 4] && dz < boxes[i + 5]) return true;
      }
      return false;
    });
  }
  const hidden = Uint8Array.from({ length: count }, (_, p) => (isHidden(p) ? 1 : 0));

  let hitFace = -1;
  /** Achse, über die ein Strahl einen Quader betritt. */
  let entered = 0;
  /**
   * Wo betritt ein Strahl den Quader ab `i`? Infinity, wenn gar nicht oder wenn er schon darin beginnt.
   * @param {Float64Array} boxes @param {number} i @param {number} ox @param {number} oy @param {number} oz
   * @param {number} ix Kehrwert der Richtung @param {number} iy @param {number} iz
   */
  function enter(boxes, i, ox, oy, oz, ix, iy, iz) {
    const x1 = (boxes[i] - ox) * ix;
    const x2 = (boxes[i + 3] - ox) * ix;
    const y1 = (boxes[i + 1] - oy) * iy;
    const y2 = (boxes[i + 4] - oy) * iy;
    const z1 = (boxes[i + 2] - oz) * iz;
    const z2 = (boxes[i + 5] - oz) * iz;
    const nx = x1 < x2 ? x1 : x2;
    const ny = y1 < y2 ? y1 : y2;
    const nz = z1 < z2 ? z1 : z2;
    const near = nx > ny ? (nx > nz ? nx : nz) : (ny > nz ? ny : nz);
    if (near > (x1 < x2 ? x2 : x1) || near > (y1 < y2 ? y2 : y1) || near > (z1 < z2 ? z2 : z1)) return Infinity;
    entered = near === nx ? 0 : near === ny ? 1 : 2;
    return near;
  }

  const cutBoxes = cut ? Float64Array.from([cut.x0, cut.y0, -1e6, cut.x1, cut.y1, 1e6]) : null;
  /**
   * Entfernung bis zum nächsten Möbel oder zur fehlenden Ecke, `limit` ohne Treffer. Setzt `hitFace`.
   * @param {number} ox @param {number} oy @param {number} oz
   * @param {number} dx @param {number} dy @param {number} dz @param {number} limit
   */
  function hit(ox, oy, oz, dx, dy, dz, limit) {
    let nearest = limit;
    hitFace = -1;
    const iz = 1 / dz;
    if (cutBoxes) {
      const near = enter(cutBoxes, 0, ox, oy, oz, 1 / dx, 1 / dy, iz);
      if (near > 0 && near < nearest) {
        nearest = near;
        hitFace = inner[entered];
      }
    }
    for (let b = 0; b < bodies.length; b++) {
      const { x, y, z, cos, sin, boxes, faces: own } = bodies[b];
      const u = (ox - x) * cos + (oy - y) * sin;
      const v = (oy - y) * cos - (ox - x) * sin;
      const du = dx * cos + dy * sin;
      const dv = dy * cos - dx * sin;
      const iu = 1 / du;
      const iv = 1 / dv;
      const outer = enter(boxes, 0, u, v, oz - z, iu, iv, iz);
      if (outer >= nearest) continue;
      for (let s = 0, i = 6; s < own.length; s++, i += 6) {
        const near = enter(boxes, i, u, v, oz - z, iu, iv, iz);
        if (near <= 0 || near >= nearest) continue;
        nearest = near;
        const direction = entered === 0 ? du : entered === 1 ? dv : dz;
        hitFace = own[s] + entered * 2 + (direction < 0 ? 1 : 0);
      }
    }
    return nearest;
  }

  /** Feld, das ein Strahl trifft, oder NOTHING am Fenster. @param {number} p @param {number} dx @param {number} dy @param {number} dz */
  function trace(p, dx, dy, dz) {
    const ox = eye[p * 3];
    const oy = eye[p * 3 + 1];
    const oz = eye[p * 3 + 2];
    const tx = dx > 0 ? (w - ox) / dx : dx < 0 ? -ox / dx : Infinity;
    const ty = dy > 0 ? (l - oy) / dy : dy < 0 ? -oy / dy : Infinity;
    let t = tx < ty ? tx : ty;
    let f = tx < ty ? sides[dx > 0 ? 1 : 3] : sides[dy > 0 ? 2 : 0];
    if (dz < 0 && -oz / dz < t) {
      t = -oz / dz;
      f = floorFace;
    }
    for (let i = 0; i < planes.length; i++) {
      const { z, kx, ky } = planes[i];
      const rise = dz - kx * dx - ky * dy;
      if (rise <= 0) continue;
      const up = (z + kx * ox + ky * oy - oz) / rise;
      if (up < t) {
        t = up < 0 ? 0 : up;
        f = ceilingFace + i;
      }
    }
    t = hit(ox, oy, oz, dx, dy, dz, t);
    if (hitFace >= 0) f = hitFace;
    let x = ox + t * dx;
    let y = oy + t * dy;
    let z = oz + t * dz;
    if (f < wallCount) {
      for (let i = 0; i < holes.length; i++) {
        const { wall, axis, c0, c1, z0, z1 } = holes[i];
        if (wall === f && inside(axis === 0 ? y : x, z, c0, c1, z0, z1)) return NOTHING;
      }
    }
    const { axis, item, min, max, cols, rows, start } = faces[f];
    if (item >= 0) {
      const { x: ix, y: iy, z: iz } = items[item];
      const [cos, sin] = turns[item];
      [x, y, z] = [(x - ix) * cos + (y - iy) * sin, (y - iy) * cos - (x - ix) * sin, z - iz];
    }
    const a = axis === 0 ? y : x;
    const b = axis === 2 ? y : z;
    const col = Math.floor(((a - min[0]) / (max[0] - min[0])) * cols);
    const row = Math.floor(((b - min[1]) / (max[1] - min[1])) * rows);
    return start + Math.min(rows - 1, Math.max(0, row)) * cols + Math.min(cols - 1, Math.max(0, col));
  }

  // Was sieht jedes Feld? Kosinusgewichtete Richtungen, je Feld anders gedreht. Der Zufall hängt nur an der Nummer
  // des Feldes: Sonst flackert das Licht, während ein Möbel gezogen wird.
  const spin = seededRandom(1);
  const chance = Float32Array.from({ length: count * 2 }, spin);
  const seen = new Uint16Array(count * rays).fill(NOTHING);
  for (let p = 0; p < count; p++) {
    if (hidden[p]) continue;
    const [nx, ny, nz] = normals[faceOf[p]];
    // Zwei Richtungen quer zur Normale
    const flat = Math.hypot(nx, ny);
    const [ax, ay] = flat > 1e-6 ? [-ny / flat, nx / flat] : [1, 0];
    const [bx, by, bz] = [-nz * ay, nz * ax, nx * ay - ny * ax];
    const turn = chance[p * 2] * 2 * Math.PI;
    for (let r = 0; r < rays; r++) {
      const square = (r + chance[p * 2 + 1]) / rays;
      const radius = Math.sqrt(square);
      const angle = turn + r * 2.399963;
      const u = radius * Math.cos(angle);
      const v = radius * Math.sin(angle);
      const n = Math.sqrt(Math.max(1e-6, 1 - square));
      seen[p * rays + r] = trace(p, nx * n + ax * u + bx * v, ny * n + ay * u + by * v, nz * n + bz * v);
    }
  }

  // Direktes Himmelslicht je waagerechtem Fensterstreifen, für ein beliebig weit geschlossenes Rollo.
  const stripLight = Array.from({ length: STRIPS }, () => new Float32Array(count));
  const jitter = Float32Array.from({ length: 1021 }, spin);
  for (const { axis, sign, plane, c0, c1, z0, z1 } of holes) {
    const stripHeight = (z1 - z0) / STRIPS;
    const columnWidth = (c1 - c0) / columns;
    const sampleArea = stripHeight * columnWidth;
    const glass = plane - sign * GLASS_CM;
    for (let p = 0; p < count; p++) {
      const ox = position[p * 3];
      const oy = position[p * 3 + 1];
      const oz = position[p * 3 + 2];
      const ahead = sign * ((axis === 0 ? ox : oy) - plane);
      const along = axis === 0 ? oy : ox;
      // Laibungen sehen nur ihr eigenes Fenster.
      if (hidden[p] || ahead < -GLASS_CM || (ahead < 0 && !inside(along, oz, c0 - 1, c1 + 1, z0 - 1, z1 + 1))) continue;
      const [nx, ny, nz] = normals[faceOf[p]];
      let next = (p * 37) % 1021;
      const crossing = ahead > 0 ? ahead / (ahead + GLASS_CM) : 0;
      for (let s = 0; s < STRIPS; s++) {
        let sum = 0;
        for (let c = 0; c < columns; c++) {
          const dc = c0 + (c + jitter[next]) * columnWidth - along;
          next = (next + 1) % 1021;
          const dz = z0 + (s + jitter[next]) * stripHeight - oz;
          next = (next + 1) % 1021;
          const dn = glass - (axis === 0 ? ox : oy);
          const dx = axis === 0 ? dn : dc;
          const dy = axis === 0 ? dc : dn;
          const facing = nx * dx + ny * dy + nz * dz;
          if (facing <= 0) continue;
          if (crossing > 0 && (!inside(along + dc * crossing, oz + dz * crossing, c0, c1, z0, z1)
            || hit(ox, oy, oz, dx, dy, dz, crossing * 0.999) < crossing * 0.999)) continue;
          const square = dx * dx + dy * dy + dz * dz;
          const slope = Math.min(1, Math.max(0, 0.5 + (4 * dz) / Math.sqrt(square)));
          sum += ((GROUND + (1 - GROUND) * slope) * facing * Math.abs(dn)) / (square * Math.max(square, sampleArea));
        }
        stripLight[s][p] += sum * sampleArea * GLASS;
      }
    }
  }

  // Deckenlampen: Der ganze Schirm leuchtet. Viele Punkte ergeben weiche Ränder.
  const lampLight = new Float32Array(count);
  for (let p = 0; p < count; p++) {
    if (hidden[p]) continue;
    const [nx, ny, nz] = normals[faceOf[p]];
    const [ox, oy, oz] = [eye[p * 3], eye[p * 3 + 1], eye[p * 3 + 2]];
    for (let i = 0; i < LAMP_POINTS * lamps.length; i++) {
      const lamp = lamps[Math.floor(i / LAMP_POINTS)];
      const angle = (i / LAMP_POINTS) * 2 * Math.PI;
      const dx = lamp[0] + 15 * Math.cos(angle) - ox;
      const dy = lamp[1] + 15 * Math.sin(angle) - oy;
      const dz = lamp[2] + ((i % 3) - 1) * 6 - oz;
      const facing = nx * dx + ny * dy + nz * dz;
      if (facing <= 0 || hit(ox, oy, oz, dx, dy, dz, 1) < 1) continue;
      const square = dx * dx + dy * dy + dz * dz;
      lampLight[p] += (facing * 10_000) / (Math.sqrt(square) * (square + LAMP_SOFTNESS) * LAMP_POINTS);
    }
  }

  /**
   * Mindestlicht je Feld, als Anteil am mittleren Licht. Durch ausgeblendete Wände sieht man Rückseiten dicht an der
   * Wand, die in Wirklichkeit niemand sieht. Rechnerisch richtig wären sie schwarz, zum Planen braucht man sie.
   */
  const least = new Float32Array(count);
  for (let p = faces[itemStart]?.start ?? count; p < count; p++) {
    const [nx, ny] = normals[faceOf[p]];
    const [x, y] = [position[p * 3], position[p * 3 + 1]];
    let gap = Math.min(nx > 0.01 ? (w - x) / nx : nx < -0.01 ? -x / nx : Infinity, ny > 0.01 ? (l - y) / ny : ny < -0.01 ? -y / ny : Infinity);
    if (cutBoxes) {
      const near = enter(cutBoxes, 0, x, y, 0, 1 / nx, 1 / ny, Infinity);
      if (near > -1) gap = Math.min(gap, near);
    }
    least[p] = Math.max(hidden[p] ? 0.3 : 0, 0.6 * Math.min(1, Math.max(0, (BACK_CM - gap) / (BACK_CM - 15))));
  }

  const { lend, reflect } = createBounces({ faces, faceOf, hidden, seen, rays, passes: SMOOTHING });
  const visibleCount = Math.max(1, hidden.reduce((sum, value) => sum + 1 - value, 0));

  /** Direkte Sonne je Feld kommt zu `direct` dazu. @param {Float32Array} direct @param {Vec3} direction @param {Vec3} color @param {number} blind */
  function addSun(direct, direction, color, blind) {
    const [dx, dy, dz] = direction;
    if (dz <= 0 || color[0] <= 0) return;
    const at = [0, 0, 0];
    for (const { axis, sign, plane, c0, c1, z0, z1 } of holes) {
      const out = -sign * direction[axis];
      if (out <= 0) continue;
      const open = z1 - blind * (z1 - z0);
      const side = direction[1 - axis];
      for (let p = 0; p < count; p++) {
        const f = faceOf[p];
        const cos = normals[f][0] * dx + normals[f][1] * dy + normals[f][2] * dz;
        if (hidden[p] || cos <= 0) continue;
        const face = faces[f];
        const [a, b] = FACE_AXES[face.axis];
        const stepA = (face.max[0] - face.min[0]) / face.cols / 4;
        const stepB = (face.max[1] - face.min[1]) / face.rows / 4;
        let lit = 0;
        for (let i = 0; i < 4; i++) {
          at[0] = position[p * 3];
          at[1] = position[p * 3 + 1];
          at[2] = position[p * 3 + 2];
          // Bei gedrehten Möbeln und Schrägen genügt die Mitte in dieser Richtung.
          if (face.item < 0) at[a] += i & 1 ? stepA : -stepA;
          if (face.item < 0 || b === 2) at[b] += i & 2 ? stepB : -stepB;
          const ahead = sign * (at[axis] - plane);
          if (ahead < -GLASS_CM) continue;
          const near = ahead / out;
          const far = (ahead + GLASS_CM) / out;
          const c = at[1 - axis];
          if (ahead > 0 && !inside(c + side * near, at[2] + dz * near, c0, c1, z0, z1)) continue;
          if (!inside(c + side * far, at[2] + dz * far, c0, c1, z0, open)) continue;
          if (ahead > 0 && hit(at[0], at[1], at[2], dx, dy, dz, near * 0.999) < near * 0.999) continue;
          lit++;
        }
        const amount = (lit / 4) * cos * GLASS;
        for (let k = 0; k < 3; k++) direct[p * 3 + k] += amount * color[k];
      }
    }
  }

  return {
    faces,
    atlas,
    count,

    /**
     * Licht je Feld als r, g, b. Ohne direktes Sonnenlicht, das zeichnet die Grafikkarte mit scharfem Schatten.
     * @param {LightInput} input @returns {{ light: Float32Array, mean: number }} `mean`: mittlere Beleuchtung im Zimmer, mit Sonne
     */
    solve({ sun, sunDirection, sky, lamp: lampColor, blind }) {
      const base = new Float32Array(count * 3);
      const open = 1 - blind;
      const onBlind = holes.length === 0 || sunDirection[2] <= 0 ? 0
        : holes.reduce((sum, { axis, sign }) => sum + Math.max(0, -sign * sunDirection[axis]), 0) / holes.length / Math.PI;
      for (let k = 0; k < 3; k++) {
        const glow = ROOM_BLIND_TRANSMISSION * (sky[k] + sun[k] * onBlind);
        const strips = stripLight.map((_, s) => {
          const share = Math.min(1, Math.max(0, open * STRIPS - s));
          return share * sky[k] + (1 - share) * glow;
        });
        for (let p = 0; p < count; p++) {
          let value = lampLight[p] * lampColor[k];
          for (let s = 0; s < STRIPS; s++) value += stripLight[s][p] * strips[s];
          base[p * 3 + k] = value;
        }
      }
      const direct = Float32Array.from(base);
      addSun(direct, sunDirection, sun, blind);
      lend(base);
      lend(direct);
      const light = reflect(direct, BOUNCES);
      const average = [0, 0, 0];
      for (let p = 0; p < count; p++) {
        const i = p * 3;
        for (let k = 0; k < 3; k++) {
          if (!hidden[p]) average[k] += (light[i + k] + direct[i + k]) / visibleCount;
          light[i + k] += base[i + k];
        }
      }
      for (let i = 0; i < light.length; i++) light[i] = Math.max(light[i], least[Math.floor(i / 3)] * average[i % 3]);
      const mean = 0.2126 * average[0] + 0.7152 * average[1] + 0.0722 * average[2];
      for (let p = faces[revealStart]?.start ?? count, end = faces[itemStart]?.start ?? count; p < end; p++) {
        const own = 0.2126 * light[p * 3] + 0.7152 * light[p * 3 + 1] + 0.0722 * light[p * 3 + 2];
        const share = Math.min(1, (REVEAL_LIMIT * mean) / Math.max(own, 1e-9));
        for (let k = 0; k < 3; k++) light[p * 3 + k] *= share;
      }
      return { light, mean };
    },
  };
}

/** @param {number} c @param {number} z @param {number} c0 @param {number} c1 @param {number} z0 @param {number} z1 */
function inside(c, z, c0, c1, z0, z1) {
  return c > c0 && c < c1 && z > z0 && z < z1;
}
