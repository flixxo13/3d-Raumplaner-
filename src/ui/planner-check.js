import { createPlaceCheck } from '../core/place.js';
import { sizeOf } from '../core/room.js';

/**
 * @typedef {import('../data/contract.js').Project} Project
 * @typedef {import('../data/contract.js').Placement} Placement
 * @typedef {import('../core/place.js').PlaceResult} PlaceResult
 */

/**
 * Prüft eine Aufstellung im ersten Raum. Ohne Breite gibt es kein Ergebnis.
 * @param {Project} project @param {readonly Placement[]} placements @param {number} index
 * @returns {{ result: PlaceResult, other: string } | null} `other` ist der Name des Möbels, das im Weg steht
 */
export function checkPlacement(project, placements, index) {
  const room = Object.values(project.rooms)[0];
  const size = sizeOf(room);
  const all = placements.map(({ itemId, x, y, z, rot }) => {
    const { w, d, h, assembled, assemblyHeight } = project.items[itemId];
    return w ? { name: project.items[itemId].name, body: { w, d, h, assembled, assemblyHeight }, x, y, z, rot } : null;
  });
  const item = all[index];
  if (!size || !item) return null;
  const others = all.flatMap((other, i) => (other && i !== index ? [other] : []));
  const result = createPlaceCheck(room, size).check(item, others);
  return { result, other: result.finding.code === 'overlap' ? others[result.finding.other].name : '' };
}
