import { cornerSides, innerPoint, lowestAt, nominalPlanes, wallFrame } from '../core/room.js';
import { ALBEDO } from '../data/showroom.js';
import { partsOf } from './planner-furniture.js';

/**
 * Übersetzt Zimmer und Möbel in die Daten der Lichtrechnung.
 *
 * @typedef {import('../data/contract.js').Room} Room
 * @typedef {import('../data/contract.js').Project} Project
 * @typedef {import('../core/room.js').Size} Size
 * @typedef {import('../core/room-light.js').RoomLightScene} RoomLightScene
 */

/** So weit hängt die Mitte der Deckenlampe unter der Decke. */
const LAMP_DROP_CM = 38;

/** Name eines Heizkörpers in der Lichtrechnung. @param {string} id */
export const radiatorKey = (id) => `radiator:${id}`;
/** Namen der Möbel in der Lichtrechnung. Steht eines zweimal da, mit Nummer. @param {readonly import('../data/contract.js').Placement[]} placements */
export const furnitureKeys = (placements) => placements.map(({ itemId }, index) =>
  `furniture:${itemId}:${placements.slice(0, index).filter((other) => other.itemId === itemId).length}`);

/** Mitten der Deckenlampen: eine in der Mitte des Zimmers, im L in jedem Arm eine. @param {Room} room @param {Size} size @returns {[number, number, number][]} */
export function lampSpots(room, size) {
  const { w, l } = size;
  let spots = [[w / 2, l / 2]];
  if (size.cut) {
    const [cx, cy] = innerPoint({ ...size, cut: size.cut });
    const { right, bottom } = cornerSides(size.cut.corner);
    // Der Arm, der von oben bis unten reicht, und was daneben übrig bleibt.
    spots = [[right ? cx / 2 : (cx + w) / 2, l / 2], [right ? (cx + w) / 2 : cx / 2, bottom ? cy / 2 : (cy + l) / 2]];
  }
  const planes = nominalPlanes(room, size);
  return spots.map(([x, y]) => [x, y, Math.max(20, lowestAt(planes, x, y) - LAMP_DROP_CM)]);
}

/** @param {Room} room @param {Size} size @param {Project['items']} items @param {readonly import('../data/contract.js').Placement[]} placements @returns {RoomLightScene} */
export function lightSceneOf(room, size, items, placements) {
  const keys = furnitureKeys(placements);
  return {
    size,
    planes: nominalPlanes(room, size),
    windows: Object.entries(room.openings).flatMap(([id, opening]) => (opening.type === 'window' ? [{
      id, wall: opening.wall, from: opening.from.cm, width: opening.width.cm, z0: opening.sill.cm, z1: opening.sill.cm + opening.height.cm,
    }] : [])),
    lamps: lampSpots(room, size),
    albedo: { floor: ALBEDO.floor, ceiling: ALBEDO.ceiling, wall: ALBEDO.wall },
    items: [
      ...Object.entries(room.openings).flatMap(([id, opening]) => {
        if (opening.type !== 'radiator') return [];
        // Steht immer gerade zur Wand, deshalb reichen Koordinaten im Zimmer.
        const { start, along, inward } = wallFrame(size, opening.wall);
        const corners = [[opening.from.cm, 1], [opening.from.cm + opening.width.cm, opening.depth.cm]]
          .map(([s, t]) => [0, 1].map((k) => start[k] + along[k] * s + inward[k] * t));
        /** @param {(...values: number[]) => number} pick @param {number} z @returns {[number, number, number]} */
        const edge = (pick, z) => [pick(corners[0][0], corners[1][0]), pick(corners[0][1], corners[1][1]), z];
        return [{ id: radiatorKey(id), x: 0, y: 0, z: 0, rot: 0, blocks: [{
          min: edge(Math.min, opening.sill.cm), max: edge(Math.max, opening.sill.cm + opening.height.cm), albedo: ALBEDO.white, solid: true,
        }] }];
      }),
      ...placements.map(({ itemId, x, y, z, rot }, index) => {
        const item = items[itemId];
        return {
          id: keys[index], x, y, z, rot,
          blocks: partsOf(item, item.w?.cm ?? 0, item.d.cm, item.h.cm).map(({ at, size: extent, look }) => ({
            min: at,
            max: /** @type {[number, number, number]} */ (at.map((value, k) => value + extent[k])),
            albedo: ALBEDO[look],
            // Beine und Griffe halten zu wenig Licht auf, um dafür zu rechnen.
            solid: [...extent].sort((a, b) => a - b)[1] > 8,
          })),
        };
      }),
    ],
  };
}
