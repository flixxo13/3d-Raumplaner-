import { checkTransport } from '../core/transport.js';
import { doorsOf } from '../data/access-form.js';

/**
 * @typedef {import('../data/contract.js').Project} Project
 * @typedef {import('../data/contract.js').Item} Item
 * @typedef {import('../core/transport.js').Piece} Piece
 */

/** Diese Möbel sehen wirklich wie eine Kiste aus. Ohne Art kommt ein Schrank aus dem Umzugs-Check. */
const BOXES = new Set(['wardrobe', 'shelf', 'dresser', undefined]);

/**
 * Was getragen wird. `null`: noch nicht bekannt. Was nur hingestellt wird, kommt ohne andere Angabe am Stück.
 * @param {Item} item @returns {Piece[] | null}
 */
export function piecesOf({ w, d, h, assembled, transportParts }) {
  if (transportParts?.length) return transportParts;
  if (!w || (!transportParts && assembled !== 'placed')) return null;
  return [{ w, d, h }];
}

/** @param {Project} project @param {string} itemId */
export function checkWay(project, itemId) {
  const item = project.items[itemId];
  return checkTransport(piecesOf(item), doorsOf(project), BOXES.has(item.kind));
}
