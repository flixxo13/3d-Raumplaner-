import { clip } from './shape.js';

/**
 * Geometrie eines rechteckigen Zimmers mit Dachschrägen, Türen und Fenstern.
 * Wände im Uhrzeigersinn: 0 oben (y = 0), 1 rechts, 2 unten, 3 links. Wer im Zimmer vor einer
 * Wand steht, hat ihren Anfang links.
 *
 * @typedef {import('./measure.js').Length} Length
 * @typedef {import('./measure.js').Angle} Angle
 * @typedef {import('./shape.js').Point} Point
 * @typedef {import('./shape.js').Polygon} Polygon
 * @typedef {{ w: number, l: number }} Size Länge von Wand 0 und Wand 1
 * @typedef {{ wall: number, knee: Length, angle: Angle }} Slope
 * @typedef {{
 *   type: 'door', wall: number, from: Length, width: Length, height: Length,
 *   hinge: 'start' | 'end', opens: 'in' | 'out',
 * }} Door
 * @typedef {{ type: 'window', wall: number, from: Length, width: Length, height: Length, sill: Length }} Window
 * @typedef {Door | Window} Opening
 * @typedef {{
 *   height: Length, outline?: [number, number][], outlineSrc?: import('./measure.js').Source,
 *   slopes: Slope[], openings: Record<string, Opening>,
 * }} Room
 * @typedef {{ z: number, kx: number, ky: number }} Plane Höhe an der Stelle (x, y): z + kx·x + ky·y
 */

/** Maße, wenn das Zimmer ein Rechteck mit der Ecke bei 0, 0 ist, sonst null. @param {Room} room @returns {Size | null} */
export function sizeOf({ outline }) {
  if (outline?.length !== 4) return null;
  const [w, l] = outline[2];
  const expected = outlineOf({ w, l });
  return w > 0 && l > 0 && outline.every((p, i) => p[0] === expected[i][0] && p[1] === expected[i][1]) ? { w, l } : null;
}

/** @param {Size} size @returns {[number, number][]} */
export const outlineOf = ({ w, l }) => [[0, 0], [w, 0], [w, l], [0, l]];

/** Anfang, Laufrichtung, Richtung ins Zimmer und Länge einer Wand. @param {Size} size @param {number} wall */
export function wallFrame({ w, l }, wall) {
  return /** @type {{ start: Point, along: Point, inward: Point, length: number }[]} */ ([
    { start: [0, 0], along: [1, 0], inward: [0, 1], length: w },
    { start: [w, 0], along: [0, 1], inward: [-1, 0], length: l },
    { start: [w, l], along: [-1, 0], inward: [0, -1], length: w },
    { start: [0, l], along: [0, -1], inward: [1, 0], length: l },
  ])[wall];
}

/**
 * Decke als Ebenen. Es gilt überall die niedrigste.
 * @param {Size} size @param {number} height @param {{ wall: number, knee: number, angle: number }[]} slopes
 * @returns {Plane[]}
 */
export function ceilingPlanes(size, height, slopes) {
  return [{ z: height, kx: 0, ky: 0 }, ...slopes.map(({ wall, knee, angle }) => {
    const { start, inward } = wallFrame(size, wall);
    const rise = Math.tan((angle * Math.PI) / 180);
    const [kx, ky] = [inward[0] * rise, inward[1] * rise];
    return { z: knee - kx * start[0] - ky * start[1], kx, ky };
  })];
}

/** @param {Plane} plane @param {number} x @param {number} y */
export const planeAt = ({ z, kx, ky }, x, y) => z + kx * x + ky * y;

/** @param {Plane[]} planes @param {number} x @param {number} y */
export const lowestAt = (planes, x, y) => Math.min(...planes.map((plane) => planeAt(plane, x, y)));

/** Decke mit den Nennmaßen. @param {Room} room @param {Size} size */
export const nominalPlanes = (room, size) => ceilingPlanes(size, room.height.cm,
  room.slopes.map(({ wall, knee, angle }) => ({ wall, knee: knee.cm, angle: angle.deg })));

/** Teilflächen der Decke im Grundriss, je Ebene höchstens eine. @param {Size} size @param {Plane[]} planes */
export function ceilingFaces(size, planes) {
  return planes.flatMap((plane, i) => {
    let polygon = outlineOf(size);
    planes.forEach((other, j) => {
      // Gleiche Ebenen nur einmal zeichnen.
      const same = plane.z === other.z && plane.kx === other.kx && plane.ky === other.ky;
      if (same && j < i) polygon = [];
      else if (!same) polygon = clip(polygon, other.kx - plane.kx, other.ky - plane.ky, other.z - plane.z);
    });
    return polygon.length > 2 ? [{ plane, polygon }] : [];
  });
}

/** Oberkante einer Wand als Punkte aus Abstand vom Anfang und Höhe. @param {Size} size @param {Plane[]} planes @param {number} wall @returns {Point[]} */
export function wallTop(size, planes, wall) {
  const { start, along, length } = wallFrame(size, wall);
  const lines = planes.map((plane) => ({ z: planeAt(plane, ...start), k: plane.kx * along[0] + plane.ky * along[1] }));
  const breaks = new Set([0, length]);
  for (const a of lines) {
    for (const b of lines) {
      const at = (b.z - a.z) / (a.k - b.k);
      // Nur Schnittpunkte, die auf der Oberkante liegen, nicht die darüber.
      if (at > 0 && at < length && lines.every(({ z, k }) => z + k * at >= a.z + a.k * at - 1e-6)) breaks.add(at);
    }
  }
  return [...breaks].sort((a, b) => a - b).map((s) => [s, Math.min(...lines.map(({ z, k }) => z + k * s))]);
}

/**
 * Passt jede Öffnung in ihre Wand? Liefert die erste, die nicht passt.
 * @param {Room} room @returns {{ id: string, problem: 'too_long' | 'too_high' | 'overlap' } | null}
 */
export function openingProblem(room) {
  const { outline, openings } = room;
  if (!outline) return null;
  const size = sizeOf(room);
  const planes = size && nominalPlanes(room, size);
  const entries = Object.entries(openings);
  for (const [i, [id, opening]] of entries.entries()) {
    const from = opening.from.cm;
    const to = from + opening.width.cm;
    const [p, q] = [outline[opening.wall], outline[(opening.wall + 1) % outline.length]];
    if (to > Math.hypot(q[0] - p[0], q[1] - p[1])) return { id, problem: 'too_long' };
    const low = bottomOf(opening);
    const high = low + opening.height.cm;
    if (size && planes) {
      const { start, along } = wallFrame(size, opening.wall);
      // Die Decke ist nach oben gewölbt, die niedrigste Stelle liegt deshalb an einem Ende.
      if ([from, to].some((s) => lowestAt(planes, start[0] + along[0] * s, start[1] + along[1] * s) < high)) {
        return { id, problem: 'too_high' };
      }
    }
    const clash = entries.slice(0, i).some(([, other]) => other.wall === opening.wall
      && other.from.cm < to && from < other.from.cm + other.width.cm
      && bottomOf(other) < high && low < bottomOf(other) + other.height.cm);
    if (clash) return { id, problem: 'overlap' };
  }
  return null;
}

/** Unterkante ab Boden. @param {Opening} opening */
export const bottomOf = (opening) => (opening.type === 'window' ? opening.sill.cm : 0);
