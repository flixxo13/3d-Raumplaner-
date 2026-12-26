/**
 * Einzige Stelle, die zwischen Grundriss (cm, y nach unten, z hoch) und Three.js (m, Y hoch) umrechnet.
 * @param {readonly [number, number, number]} plan
 * @returns {[number, number, number]}
 */
export const toScene = ([x, y, z]) => [x / 100, z / 100, y / 100];

/** @param {number} x @param {number} y @param {number} z @returns {[number, number, number]} */
export const toPlan = (x, y, z) => [x * 100, z * 100, y * 100];
