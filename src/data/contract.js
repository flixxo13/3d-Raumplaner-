/**
 * Datenvertrag v5. Beschreibung: docs/DATENVERTRAG_V5.md
 * Fehlende freiwillige Felder heißen „noch nicht erfasst“ und werden nie erfunden.
 *
 * @typedef {import('../core/measure.js').Length} Length
 * @typedef {import('../core/measure.js').Angle} Angle
 * @typedef {import('../core/measure.js').Source} Source
 * @typedef {import('../core/room.js').Slope} Slope
 * @typedef {import('../core/room.js').Opening} Opening
 * @typedef {import('../core/room.js').Room & { northDeg?: number, entry?: Passage | 'none' }} Room
 * @typedef {import('../core/transport.js').Passage} Passage
 * @typedef {import('../core/transport.js').Piece} Piece
 * @typedef {'wardrobe' | 'shelf' | 'dresser' | 'bed' | 'sofa' | 'table' | 'chair' | 'box'} Kind nur fürs Aussehen
 * @typedef {'lying' | 'standing' | 'placed'} Assembled `placed`: wird nur hingestellt
 * `frontH`: Höhe ohne Kopfteil oder Rückenlehne, nur bei Bett und Sofa
 * `transportParts`: Teile, in die es zum Tragen zerlegt wird. Leere Liste: wird am Stück getragen
 * @typedef {{
 *   name: string, kind?: Kind,
 *   w?: Length, d: Length, h: Length,
 *   frontH?: Length,
 *   assembled: Assembled,
 *   assemblyHeight?: Length,
 *   transportParts?: Piece[],
 * }} Item
 * @typedef {{ itemId: string, x: number, y: number, z: number, rot: number }} Placement
 * @typedef {{
 *   schemaVersion: 5,
 *   rooms: Record<string, Room>,
 *   items: Record<string, Item>,
 *   access?: { house?: Passage | 'none', flat?: Passage | 'none' },
 *   layouts: Record<string, { roomId: string, placements: Placement[] }>,
 * }} Project
 */

export const SCHEMA_VERSION = /** @type {const} */ (5);
