import { restWithUncertainty } from './measure.js';

/**
 * @typedef {import('./measure.js').Length} Length
 * @typedef {import('./measure.js').Angle} Angle
 */

/**
 * Deckenhöhe in cm im Abstand `distanceCm` von der Wand mit der Schräge.
 * @param {number} roomHeightCm @param {number} kneeCm @param {number} angleDeg @param {number} distanceCm
 */
export function ceilingAt(roomHeightCm, kneeCm, angleDeg, distanceCm) {
  return Math.min(roomHeightCm, kneeCm + distanceCm * Math.tan((angleDeg * Math.PI) / 180));
}

/**
 * Luft über einem Schrank, dessen Seite zur Schräge zeigt.
 * `stand`: Er steht. `tilt`: Er wird parallel zum First über seine Tiefe aufgerichtet.
 *
 * In beiden Fällen ist die Oberkante quer zum First überall gleich hoch, und die Decke steigt
 * mit dem Abstand. Entscheidend ist deshalb die Kante, die der Schräge am nächsten ist
 * (`distanceCm`, geplante Position ohne eigene Unsicherheit). Andere Richtungen deckt das nicht ab.
 *
 * @param {{ roomHeight: Length, knee: Length, angle: Angle, height: Length, depth: Length,
 *           distanceCm: number, movement: 'stand' | 'tilt' }} input
 */
export function slopeRest({ distanceCm, movement, ...measures }) {
  return restWithUncertainty(measures, (v) =>
    ceilingAt(v.roomHeight, v.knee, v.angle, distanceCm)
    - (movement === 'tilt' ? Math.hypot(v.height, v.depth) : v.height));
}
