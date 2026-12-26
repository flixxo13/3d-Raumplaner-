import { createPlaceCheck } from '../core/place.js';
import { sizeOf } from '../core/room.js';
import { findStuck } from '../core/stuck.js';
import { displayNames } from '../data/item-form.js';

/**
 * @typedef {import('../data/contract.js').Project} Project
 * @typedef {import('../data/contract.js').Placement} Placement
 * @typedef {import('../core/place.js').PlaceResult} PlaceResult
 */

/** So tief sind Kopfteil und Rückenlehne höchstens gerechnet, in cm. Annahme. */
const BACK_CM = { bed: 12, sofa: 35 };

/** Maße eines Möbels für die Rechnung. Ohne Breite gibt es keine. @param {Project} project @param {Placement} placement */
function toPlaced(project, { itemId, x, y, z, rot }) {
  const { kind, w, d, h, frontH, assembled, assemblyHeight } = project.items[itemId];
  const low = frontH && (kind === 'bed' || kind === 'sofa') ? { h: frontH, backCm: BACK_CM[kind] } : undefined;
  const opensFront = kind === 'wardrobe' || kind === 'dresser';
  return w ? { body: { w, d, h, low, opensFront, assembled, assemblyHeight }, x, y, z, rot } : null;
}

/**
 * Prüft eine Aufstellung im ersten Raum. Ohne Breite gibt es kein Ergebnis.
 * @param {Project} project @param {readonly Placement[]} placements @param {number} index
 * @returns {{ result: PlaceResult, other: string, front: string } | null}
 *   `other`: Möbel, in dem es steckt. `front`: was vor Türen oder Schubladen steht, sonst leer.
 */
export function checkPlacement(project, placements, index) {
  const room = Object.values(project.rooms)[0];
  const size = sizeOf(room);
  const names = displayNames(project.items);
  const all = placements.map((placement) => {
    const placed = toPlaced(project, placement);
    return placed && { ...placed, name: names[placement.itemId] };
  });
  const item = all[index];
  if (!size || !item) return null;
  const others = all.flatMap((other, i) => (other && i !== index ? [other] : []));
  const result = createPlaceCheck(room, size).check(item, others);
  const { blockedFront } = result;
  const front = blockedFront === null ? '' : blockedFront === 'wall' ? 'die Wand' : blockedFront === 'radiator' ? 'ein Heizkörper' : `„${others[blockedFront].name}“`;
  return { result, front, other: result.finding.code === 'overlap' ? others[result.finding.other].name : '' };
}

/**
 * Alle Möbel, die in etwas stecken. Fehlt einem Möbel die Breite, zeigt die Seite keine Möbel und auch hier keine.
 * @param {Project} project @param {readonly Placement[]} placements @returns {import('../core/stuck.js').Stuck}
 */
export function checkStuck(project, placements) {
  const room = Object.values(project.rooms)[0];
  const size = sizeOf(room);
  const all = placements.flatMap((placement) => toPlaced(project, placement) ?? []);
  return size && all.length === placements.length ? findStuck(room, size, all) : { stuck: [], clashes: [] };
}
