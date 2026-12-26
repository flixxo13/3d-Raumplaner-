/**
 * Datenvertrag v1. Beschreibung: docs/DATENVERTRAG_V1.md
 * Fehlende freiwillige Felder heißen „noch nicht erfasst“ und werden nie erfunden.
 *
 * @typedef {import('../core/measure.js').Length} Length
 * @typedef {import('../core/measure.js').Angle} Angle
 * @typedef {{ wall: number, knee: Length, angle: Angle }} Slope
 * @typedef {{
 *   height: Length,
 *   outline?: [number, number][],
 *   northDeg?: number,
 *   slopes: Slope[],
 *   openings: never[],
 * }} Room
 * @typedef {{
 *   name: string,
 *   w?: Length, d: Length, h: Length,
 *   assembled: 'lying' | 'standing',
 *   assemblyHeight?: Length,
 * }} Item
 * @typedef {{ itemId: string, x: number, y: number, z: number, rot: number }} Placement
 * @typedef {{
 *   schemaVersion: 1,
 *   rooms: Record<string, Room>,
 *   items: Record<string, Item>,
 *   layouts: Record<string, { roomId: string, placements: Placement[] }>,
 * }} Project
 */

export const SCHEMA_VERSION = /** @type {const} */ (1);
