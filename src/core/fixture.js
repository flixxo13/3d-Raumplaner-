import { bottomOf, innerWalls, nominalPlanes, openingProblem, planeAt, sizeOf, wallFrame } from './room.js';

/**
 * Türen, Fenster, Heizkörper und Schrägen direkt an der Wand einbauen und verschieben.
 *
 * @typedef {import('./room.js').Room} Room
 * @typedef {import('./room.js').Opening} Opening
 * @typedef {import('./room.js').Slope} Slope
 */

/** Startgrößen in cm: Passt die erste nicht an die Wand, kommt die nächste dran. Alle gelten als geschätzt. */
const DOORS = [{ width: 86, height: 200 }, { width: 74, height: 195 }];
const WINDOWS = [
  { width: 120, height: 120, sill: 90 }, { width: 80, height: 80, sill: 90 },
  { width: 60, height: 60, sill: 60 }, { width: 50, height: 40, sill: 40 },
];
/** `depth` samt dem üblichen Spalt zur Wand. */
const RADIATORS = [
  { width: 100, height: 60, sill: 10, depth: 15 }, { width: 60, height: 60, sill: 10, depth: 15 }, { width: 40, height: 40, sill: 10, depth: 15 },
];
/** Startwerte einer Schräge. Der Kniestock steigt in Schritten, bis vorhandene Türen und Fenster darunter passen. */
const SLOPE = { knee: 100, step: 10, deg: 45 };

/** @param {number} cm @returns {import('./measure.js').Length} */
const about = (cm) => ({ cm, src: 'estimated' });

/**
 * Nächste Stelle an einer Wand, an der die Öffnung passt: innerhalb der Wand, unter der Decke, neben den anderen.
 * Rastet auf ganze Zentimeter. Ohne passende Stelle null.
 * @param {Room} room @param {Opening} opening @param {number} wall @param {number} wanted Abstand vom Anfang der Wand
 * @param {string} [ownId] die Öffnung selbst steht sich nicht im Weg
 * @returns {number | null}
 */
export function nearestFrom(room, opening, wall, wanted, ownId = '') {
  const size = sizeOf(room);
  if (!size) return null;
  const { start, along, length } = wallFrame(size, wall);
  const wide = opening.width.cm;
  const low = bottomOf(opening);
  const high = low + opening.height.cm;
  // Jede Ebene der Decke lässt an der Wand nur ein Stück übrig, das hoch genug ist.
  let first = 0;
  let last = length;
  for (const plane of nominalPlanes(room, size)) {
    const z = planeAt(plane, ...start);
    const rise = plane.kx * along[0] + plane.ky * along[1];
    if (Math.abs(rise) < 1e-9) {
      if (z < high) return null;
    } else if (rise > 0) first = Math.max(first, Math.ceil((high - z) / rise));
    else last = Math.min(last, Math.floor((high - z) / rise));
  }
  const limit = last - wide;
  if (limit < first) return null;
  const others = Object.entries(room.openings).flatMap(([id, other]) =>
    (id !== ownId && other.wall === wall && bottomOf(other) < high && low < bottomOf(other) + other.height.cm
      ? [{ from: other.from.cm, to: other.from.cm + other.width.cm }] : []));
  const inside = Math.min(limit, Math.max(first, Math.round(wanted)));
  const spots = [inside, ...others.flatMap(({ from, to }) => [from - wide, to])]
    .filter((from) => from >= first && from <= limit && others.every((other) => other.to <= from || from + wide <= other.from))
    .sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted));
  return spots[0] ?? null;
}

/**
 * Neue Tür, neues Fenster oder neuer Heizkörper mit üblicher Größe, mittig zur gewünschten Stelle. Null, wenn an der Wand kein Platz ist.
 * @param {Room} room @param {Opening['type']} type @param {number} wall @param {number} middle @returns {Opening | null}
 */
export function newOpening(room, type, wall, middle) {
  /** @type {Opening[]} */
  const tries = type === 'door'
    ? DOORS.map(({ width, height }) => ({ type: 'door', wall, from: about(0), width: about(width), height: about(height), hinge: 'start', opens: 'in' }))
    : type === 'window'
      ? WINDOWS.map(({ width, height, sill }) => ({ type: 'window', wall, from: about(0), width: about(width), height: about(height), sill: about(sill) }))
      : RADIATORS.map(({ width, height, sill, depth }) => ({
        type: 'radiator', wall, from: about(0), width: about(width), height: about(height), sill: about(sill), depth: about(depth),
      }));
  for (const opening of tries) {
    const from = nearestFrom(room, opening, wall, middle - opening.width.cm / 2);
    if (from !== null) return { ...opening, from: about(from) };
  }
  return null;
}

/** Neue Schräge, unter die alles an den Wänden passt. An den inneren Wänden eines L gibt es keine. Sonst null. @param {Room} room @param {number} wall @returns {Slope | null} */
export function newSlope(room, wall) {
  const size = sizeOf(room);
  if (size && innerWalls(size).includes(wall)) return null;
  const knees = [];
  for (let knee = SLOPE.knee; knee < room.height.cm; knee += SLOPE.step) knees.push(knee);
  for (const knee of knees) {
    /** @type {Slope} */
    const slope = { wall, knee: about(knee), angle: { deg: SLOPE.deg, src: 'estimated' } };
    if (!openingProblem({ ...room, slopes: [...room.slopes, slope] })) return slope;
  }
  return null;
}
