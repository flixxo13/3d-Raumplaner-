import { sizeOf, wallFrame } from './room.js';

/**
 * Himmelsrichtungen der Wände.
 * @typedef {import('./room.js').Room & { northDeg?: number }} Room
 */

/** Annahme, solange niemand die Richtung angegeben hat: Das erste Fenster zeigt nach Südwesten. */
const ASSUMED_DEG = 225;

/** @param {number} deg */
const full = (deg) => ((deg % 360) + 360) % 360;

/** Wohin eine Wand nach draußen zeigt, gemessen im Grundriss ab „oben“ im Uhrzeigersinn. @param {Room} room @param {number} wall */
function outwardOf(room, wall) {
  const size = sizeOf(room);
  if (!size) return 0;
  const { inward } = wallFrame(size, wall);
  return full((Math.atan2(-inward[0], inward[1]) * 180) / Math.PI);
}

/** Die Wand, nach deren Himmelsrichtung gefragt wird: die mit dem ersten Fenster. @param {Room} room @returns {number | null} */
export const windowWall = ({ openings }) => Object.values(openings).find(({ type }) => type === 'window')?.wall ?? null;

/** Himmelsrichtung von „oben“ im Grundriss, notfalls angenommen. @param {Room} room */
export const northOf = (room) => room.northDeg ?? northWhen(room, windowWall(room) ?? 0, ASSUMED_DEG);

/** Himmelsrichtung von „oben“, wenn diese Wand nach `facingDeg` zeigt. @param {Room} room @param {number} wall @param {number} facingDeg */
export const northWhen = (room, wall, facingDeg) => full(facingDeg - outwardOf(room, wall));

/** Wohin eine Wand nach draußen zeigt, ab Norden im Uhrzeigersinn. @param {Room} room @param {number} wall */
export const facingOf = (room, wall) => full(northOf(room) + outwardOf(room, wall));
