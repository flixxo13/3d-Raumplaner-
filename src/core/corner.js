import { cornerSides, innerPoint, innerWalls, openingProblem, outlineOf, sideWalls, sizeOf, wallFrame } from './room.js';

/**
 * Macht aus einem Rechteck ein L und zurück. Türen, Fenster und Heizkörper bleiben dabei stehen, wo sie sind.
 *
 * @typedef {import('./room.js').Room} Room
 * @typedef {import('./room.js').Size} Size
 * @typedef {import('./room.js').Cut} Cut
 */

/** Kleinste fehlende Ecke und schmalster Arm, in cm. Annahme. */
export const MIN_CUT_CM = 10;
export const MIN_ARM_CM = 50;
/** So groß ist eine neue fehlende Ecke, als Anteil an Breite und Länge. Passt es nicht, wird sie kleiner. */
const SHARES = [0.35, 0.25, 0.15];

/** @param {Size} size @param {Cut} cut */
export const isPossibleCut = ({ w, l }, cut) => cut.w >= MIN_CUT_CM && cut.l >= MIN_CUT_CM && w - cut.w >= MIN_ARM_CM && l - cut.l >= MIN_ARM_CM;

/**
 * Dasselbe Zimmer mit anderer fehlender Ecke oder ohne. Alles an den äußeren Wänden bleibt an seiner Stelle.
 * Beginnt seine Wand jetzt woanders, ändert sich sein Abstand und gilt als geschätzt. Was an einer inneren Wand
 * sitzt, behält seinen Abstand, solange dieselbe Ecke fehlt.
 * @param {Room} room @param {Cut | null} cut @param {import('./measure.js').Source} src Herkunft der fehlenden Ecke
 * @returns {{ room: Room, blocked: string | null }} `blocked`: was auf der neuen Wand keinen Platz mehr hat
 */
export function reshape(room, cut, src) {
  const size = sizeOf(room);
  if (!size) return { room, blocked: null };
  const next = { w: size.w, l: size.l, ...(cut ? { cut } : {}) };
  const [before, after] = [sideWalls(size), sideWalls(next)];
  const [innerBefore, innerAfter] = [innerWalls(size), innerWalls(next)];
  /** @type {string | null} */
  let blocked = null;
  const openings = Object.fromEntries(Object.entries(room.openings).map(([id, opening]) => {
    const side = before.indexOf(opening.wall);
    if (side < 0) {
      if (size.cut?.corner === cut?.corner) return [id, { ...opening, wall: innerAfter[innerBefore.indexOf(opening.wall)] }];
      blocked ??= id;
      return [id, opening];
    }
    const [old, now] = [wallFrame(size, opening.wall), wallFrame(next, after[side])];
    const shift = (now.start[0] - old.start[0]) * now.along[0] + (now.start[1] - old.start[1]) * now.along[1];
    if (opening.from.cm < shift) blocked ??= id;
    /** @type {import('./measure.js').Length} */
    const from = shift === 0 ? opening.from : { cm: Math.max(0, Number((opening.from.cm - shift).toFixed(6))), src: 'estimated' };
    return [id, { ...opening, wall: after[side], from }];
  }));
  const { cornerSrc: _, ...rest } = room;
  const changed = {
    ...rest, outline: outlineOf(next), ...(cut ? { cornerSrc: src } : {}), openings,
    slopes: room.slopes.map((slope) => ({ ...slope, wall: after[before.indexOf(slope.wall)] })),
  };
  return { room: changed, blocked: blocked ?? openingProblem(changed)?.id ?? null };
}

/**
 * Neue fehlende Ecke, möglichst an der gewünschten. Null, wenn überall eine Tür oder ein Fenster im Weg ist.
 * @param {Room} room @param {number} wanted @returns {Room | null}
 */
export function newCorner(room, wanted) {
  const size = sizeOf(room);
  if (!size || size.cut) return null;
  for (const turn of [0, 1, 3, 2]) {
    for (const share of SHARES) {
      const cut = { corner: (wanted + turn) % 4, w: Math.round((size.w * share) / 10) * 10, l: Math.round((size.l * share) / 10) * 10 };
      if (!isPossibleCut(size, cut)) continue;
      const next = reshape(room, cut, 'estimated');
      if (!next.blocked) return next.room;
    }
  }
  return null;
}

/** Dieselbe Größe an der nächsten möglichen Ecke, im Uhrzeigersinn. @param {Room} room @returns {Room | null} */
export function nextCorner(room) {
  const cut = sizeOf(room)?.cut;
  if (!cut) return null;
  for (const turn of [1, 2, 3]) {
    const next = reshape(room, { ...cut, corner: (cut.corner + turn) % 4 }, sourceOfCorner(room));
    if (!next.blocked) return next.room;
  }
  return null;
}

/** @param {Room} room */
export const sourceOfCorner = (room) => room.cornerSrc ?? room.outlineSrc ?? 'estimated';

/**
 * Zieht die innere Ecke zu einer Stelle, so weit Türen, Fenster und die kleinsten Maße es zulassen.
 * @param {Room} room Stand vor dem Ziehen @param {number} x @param {number} y @returns {Room}
 */
export function dragCorner(room, x, y) {
  const size = sizeOf(room);
  if (!size?.cut) return room;
  const { w, l, cut } = size;
  const { right, bottom } = cornerSides(cut.corner);
  /** @param {number} wanted @param {number} whole */
  const within = (wanted, whole) => Math.min(whole - MIN_ARM_CM, Math.max(MIN_CUT_CM, Math.round(wanted)));
  const wide = within(right ? w - x : x, w);
  const long = within(bottom ? l - y : y, l);
  // Versperrt etwas eine Richtung, geht wenigstens die andere.
  for (const next of [{ ...cut, w: wide, l: long }, { ...cut, w: wide }, { ...cut, l: long }]) {
    if (next.w === cut.w && next.l === cut.l) continue;
    const moved = reshape(room, next, 'estimated');
    if (!moved.blocked) return moved.room;
  }
  return room;
}

/** Trifft ein Finger die fehlende Ecke? @param {Size} size @param {number} x @param {number} y @param {number} margin */
export function isOnCorner(size, x, y, margin) {
  if (!size.cut) return false;
  const [cx, cy] = innerPoint({ ...size, cut: size.cut });
  const { right, bottom } = cornerSides(size.cut.corner);
  const outside = (right ? x >= cx && x <= size.w : x <= cx && x >= 0) && (bottom ? y >= cy && y <= size.l : y <= cy && y >= 0);
  return outside || Math.hypot(x - cx, y - cy) <= margin;
}
