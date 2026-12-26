import { clip } from './shape.js';

/**
 * Geometrie eines rechteckigen oder L-förmigen Zimmers mit Dachschrägen, Türen, Fenstern und Heizkörpern.
 * Ein L ist ein Rechteck, dem eine Ecke fehlt. Wände im Uhrzeigersinn ab oben (y = 0). Wer im Zimmer vor
 * einer Wand steht, hat ihren Anfang links. Seiten und Ecken zählen immer am ganzen Rechteck: Seite 0 oben,
 * 1 rechts, 2 unten, 3 links. Ecke 0 oben links, 1 oben rechts, 2 unten rechts, 3 unten links.
 *
 * @typedef {import('./measure.js').Length} Length
 * @typedef {import('./measure.js').Angle} Angle
 * @typedef {import('./shape.js').Point} Point
 * @typedef {import('./shape.js').Polygon} Polygon
 * @typedef {{ corner: number, w: number, l: number }} Cut fehlende Ecke: ihre Breite in x und ihre Länge in y
 * @typedef {{ w: number, l: number, cut?: Cut }} Size Breite und Länge des ganzen Rechtecks
 * @typedef {{ x0: number, y0: number, x1: number, y1: number }} Box
 * @typedef {{ wall: number, knee: Length, angle: Angle }} Slope
 * @typedef {{
 *   type: 'door', wall: number, from: Length, width: Length, height: Length,
 *   hinge: 'start' | 'end', opens: 'in' | 'out',
 * }} Door
 * @typedef {{ type: 'window', wall: number, from: Length, width: Length, height: Length, sill: Length }} Window
 * @typedef {{ type: 'radiator', wall: number, from: Length, width: Length, height: Length, sill: Length, depth: Length }} Radiator
 *   `depth`: so weit ragt er ab der Wand ins Zimmer
 * @typedef {Door | Window | Radiator} Opening alles, was an einer Wand sitzt
 * @typedef {{
 *   height: Length, outline?: [number, number][], outlineSrc?: import('./measure.js').Source,
 *   cornerSrc?: import('./measure.js').Source,
 *   slopes: Slope[], openings: Record<string, Opening>,
 * }} Room
 * @typedef {{ z: number, kx: number, ky: number }} Plane Höhe an der Stelle (x, y): z + kx·x + ky·y
 */

/** Nummer des Eckpunkts, an dem ein L nach innen springt. Davor und danach liegt je eine innere Wand. */
const INNER_POINT = [5, 2, 3, 4];

/**
 * Maße, wenn das Zimmer ein Rechteck oder ein L mit der Ecke bei 0, 0 ist. Sonst null, auch bei einer Schräge an
 * einer inneren Wand: Sie hätte im anderen Arm des Zimmers keine sinnvolle Höhe.
 * @param {Room} room @returns {Size | null}
 */
export function sizeOf({ outline, slopes }) {
  if (!outline) return null;
  const w = Math.max(...outline.map(([x]) => x));
  const l = Math.max(...outline.map(([, y]) => y));
  /** @param {Size} size */
  const matches = (size) => {
    const expected = outlineOf(size);
    return expected.length === outline.length
      && expected.every(([x, y], i) => Math.abs(outline[i][0] - x) < 1e-6 && Math.abs(outline[i][1] - y) < 1e-6);
  };
  if (!(w > 0 && l > 0)) return null;
  if (outline.length === 4) return matches({ w, l }) ? { w, l } : null;
  if (outline.length !== 6) return null;
  for (const corner of [0, 1, 2, 3]) {
    const [x, y] = outline[INNER_POINT[corner]];
    const { right, bottom } = cornerSides(corner);
    // Ohne Runden würde aus 420 − 319,7 ein Maß wie 100,30000000000001.
    const tidy = (/** @type {number} */ cm) => Number(cm.toFixed(6));
    const size = { w, l, cut: { corner, w: tidy(right ? w - x : x), l: tidy(bottom ? l - y : y) } };
    if (size.cut.w > 0 && size.cut.l > 0 && size.cut.w < w && size.cut.l < l && matches(size)) {
      return slopes.some(({ wall }) => innerWalls(size).includes(wall)) ? null : size;
    }
  }
  return null;
}

/** @param {number} corner */
export const cornerSides = (corner) => ({ right: corner === 1 || corner === 2, bottom: corner >= 2 });

/** @param {Size} size @returns {[number, number][]} */
export function outlineOf({ w, l, cut }) {
  /** @type {[number, number][]} */
  const corners = [[0, 0], [w, 0], [w, l], [0, l]];
  if (!cut) return corners;
  const { x0, y0, x1, y1 } = cutBox({ w, l, cut });
  /** @type {[number, number][]} */
  const step = [[[0, y1], [x1, y1], [x1, 0]], [[x0, 0], [x0, y1], [w, y1]], [[w, y0], [x0, y0], [x0, l]], [[x1, l], [x1, y0], [0, y0]]][cut.corner]
    .map(([x, y]) => [x, y]);
  // Der Umriss beginnt immer mit der oberen Wand.
  return cut.corner === 0 ? [step[2], ...corners.slice(1), step[0], step[1]]
    : [...corners.slice(0, cut.corner), ...step, ...corners.slice(cut.corner + 1)];
}

/** Fläche der fehlenden Ecke. @param {{ w: number, l: number, cut: Cut }} size @returns {Box} */
export function cutBox({ w, l, cut }) {
  const { right, bottom } = cornerSides(cut.corner);
  const [x0, y0] = [right ? w - cut.w : 0, bottom ? l - cut.l : 0];
  return { x0, y0, x1: x0 + cut.w, y1: y0 + cut.l };
}

/** Die Ecke, die ins Zimmer zeigt. @param {{ w: number, l: number, cut: Cut }} size @returns {[number, number]} */
export function innerPoint(size) {
  const { right, bottom } = cornerSides(size.cut.corner);
  const { x0, y0, x1, y1 } = cutBox(size);
  return [right ? x0 : x1, bottom ? y0 : y1];
}

/** Nummern aller Wände. @param {Size} size */
export const wallsOf = ({ cut }) => (cut ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 3]);

/** Die beiden Wände an der inneren Ecke, im Rechteck keine. @param {Size} size */
export const innerWalls = ({ cut }) => (cut ? [INNER_POINT[cut.corner] - 1, INNER_POINT[cut.corner]] : []);

/** Wände an den vier Seiten des ganzen Rechtecks: oben, rechts, unten, links. @param {Size} size */
export const sideWalls = (size) => wallsOf(size).filter((wall) => !innerWalls(size).includes(wall));

/** Anfang, Laufrichtung, Richtung ins Zimmer und Länge einer Wand. @param {Size} size @param {number} wall */
export function wallFrame(size, wall) {
  const outline = outlineOf(size);
  const start = /** @type {Point} */ (outline[wall]);
  const end = outline[(wall + 1) % outline.length];
  const along = /** @type {Point} */ ([Math.sign(end[0] - start[0]), Math.sign(end[1] - start[1])]);
  return { start, along, inward: /** @type {Point} */ ([0 - along[1], along[0]]), length: Math.abs(end[0] - start[0]) + Math.abs(end[1] - start[1]) };
}

/** Grundriss als ein oder zwei Rechtecke. @param {Size} size @returns {Polygon[]} */
function convexParts(size) {
  if (!size.cut) return [outlineOf(size)];
  const { w, l, cut } = size;
  const { x0, y0, x1, y1 } = cutBox({ w, l, cut });
  const { right, bottom } = cornerSides(cut.corner);
  /** @param {number} left @param {number} top @param {number} r @param {number} b @returns {Polygon} */
  const box = (left, top, r, b) => [[left, top], [r, top], [r, b], [left, b]];
  const [from, to] = right ? [0, x0] : [x1, w];
  return bottom ? [box(0, 0, w, y0), box(from, y0, to, l)] : [box(from, 0, to, y1), box(0, y1, w, l)];
}

/**
 * Decke als Ebenen. Es gilt überall die niedrigste. Eine Schräge gilt im L als eine Dachfläche über dem ganzen Zimmer.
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

/** Konvexe Teilflächen der Decke im Grundriss, je Ebene und Arm des Zimmers höchstens eine. @param {Size} size @param {Plane[]} planes */
export function ceilingFaces(size, planes) {
  return planes.flatMap((plane, i) => convexParts(size).flatMap((part) => {
    let polygon = part;
    planes.forEach((other, j) => {
      // Gleiche Ebenen nur einmal zeichnen.
      const same = plane.z === other.z && plane.kx === other.kx && plane.ky === other.ky;
      if (same && j < i) polygon = [];
      else if (!same) polygon = clip(polygon, other.kx - plane.kx, other.ky - plane.ky, other.z - plane.z);
    });
    return polygon.length > 2 ? [{ plane, polygon }] : [];
  }));
}

/**
 * Sichtbare Kanten aneinanderliegender Teilflächen. Wo sich zwei auf der Naht berühren, ist keine Kante.
 * @param {Size} size @param {Polygon[]} polygons @returns {[Point, Point][]}
 */
export function faceEdges(size, polygons) {
  const edges = polygons.flatMap((polygon) => polygon.map((p, i) => /** @type {[Point, Point]} */ ([p, polygon[(i + 1) % polygon.length]])));
  if (!size.cut) return edges;
  const seam = innerPoint({ ...size, cut: size.cut })[1];
  const onSeam = (/** @type {[Point, Point]} */ [p, q]) => Math.abs(p[1] - seam) < 1e-6 && Math.abs(q[1] - seam) < 1e-6;
  const marks = edges.filter(onSeam).flatMap((edge) => edge.map(([x]) => x)).sort((a, b) => a - b);
  // Sortiert liegt zwischen dem ersten und zweiten sowie dem dritten und vierten Wert je nur eine der beiden Flächen.
  const single = [];
  for (let i = 0; i + 1 < marks.length; i += 2) {
    if (marks[i + 1] - marks[i] > 1e-6) single.push(/** @type {[Point, Point]} */ ([[marks[i], seam], [marks[i + 1], seam]]));
  }
  return [...edges.filter((edge) => !onSeam(edge)), ...single];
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
export const bottomOf = (opening) => (opening.type === 'door' ? 0 : opening.sill.cm);
