import { wallFrame } from './room.js';

/**
 * @typedef {import('./room.js').Room} Room
 * @typedef {import('./room.js').Size} Size
 * @typedef {import('./room.js').Radiator} Radiator
 * @typedef {{ id: string, radiator: Radiator, x: number, y: number, w: number, d: number, rot: number }} RadiatorSpot
 *   Grundfläche wie bei einem Möbel: Mitte, Breite, Tiefe. Die Rückseite zeigt zur Wand.
 */

/** Alle Heizkörper mit ihrer Fläche am Boden, von der Wand bis zur Vorderkante. @param {Room} room @param {Size} size @returns {RadiatorSpot[]} */
export function radiatorSpots(room, size) {
  return Object.entries(room.openings).flatMap(([id, radiator]) => {
    if (radiator.type !== 'radiator') return [];
    const { start, along, inward } = wallFrame(size, radiator.wall);
    const s = radiator.from.cm + radiator.width.cm / 2;
    const t = radiator.depth.cm / 2;
    return [{
      id, radiator, w: radiator.width.cm, d: radiator.depth.cm,
      x: start[0] + along[0] * s + inward[0] * t, y: start[1] + along[1] * s + inward[1] * t,
      // „Vorn“ zeigt ins Zimmer.
      rot: along[0] ? (along[0] > 0 ? 0 : 180) : along[1] > 0 ? 90 : 270,
    }];
  });
}
