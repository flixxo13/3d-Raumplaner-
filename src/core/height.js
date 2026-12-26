import { restWithUncertainty } from './measure.js';

/**
 * @typedef {import('./measure.js').Length} Length
 * @typedef {import('./measure.js').Rest} Rest
 * @typedef {'fits' | 'tight' | 'remeasure' | 'no_fit'} Verdict
 * @typedef {'lying' | 'standing' | 'placed'} Assembled
 * @typedef {{
 *   verdict: Verdict | null,
 *   rule: 'tilt' | 'assembly' | 'standing',
 *   rest: Rest,
 *   decisive: string,
 *   standing: Verdict,
 * }} HeightResult
 */

/** Luft in cm, ab der auch im ungünstigsten Fall „passt“ gilt. Startwert aus dem Dossier. */
export const RESERVE_CM = 3;

/** Gleicht nur Rundungsrauschen der Gleitkommarechnung aus, keine fachliche Toleranz. */
export const FLOAT_NOISE_CM = 1e-6;

/** @param {{ min: number, max: number }} rest @returns {Verdict} */
export function classify({ min, max }) {
  if (min >= RESERVE_CM - FLOAT_NOISE_CM) return 'fits';
  if (min >= -FLOAT_NOISE_CM) return 'tight';
  if (max >= -FLOAT_NOISE_CM) return 'remeasure';
  return 'no_fit';
}

/**
 * Prüft nur die Höhe unter einer flachen Decke.
 * Liegend aufgebaut: Beim Aufrichten über die Tiefe zählt die Diagonale aus Höhe und Tiefe.
 * Stehend aufgebaut: Es zählt die Montagehöhe des Herstellers. Fehlt sie, gibt es kein Urteil,
 * außer der Schrank ist selbst schon sicher höher als der Raum.
 * Nur hingestellt: Es zählt die eigene Höhe.
 *
 * @param {{ roomHeight: Length, height: Length, depth: Length,
 *           assembled: Assembled, assemblyHeight?: Length }} input
 * @returns {HeightResult}
 */
export function checkHeight({ roomHeight, height, depth, assembled, assemblyHeight }) {
  const standingRest = restWithUncertainty({ roomHeight, height }, (v) => v.roomHeight - v.height);
  const standing = classify(standingRest);

  /** @param {HeightResult['rule']} rule @param {Rest} rest @param {Verdict | null} verdict */
  const result = (rule, rest, verdict) => ({ verdict, rule, rest, decisive: rest.decisive, standing });

  if (assembled === 'lying') {
    const rest = restWithUncertainty({ roomHeight, height, depth },
      (v) => v.roomHeight - Math.hypot(v.height, v.depth));
    return result('tilt', rest, classify(rest));
  }
  if (assembled === 'placed') return result('standing', standingRest, standing);
  if (standing === 'no_fit' || !assemblyHeight) {
    return result('standing', standingRest, standing === 'no_fit' ? 'no_fit' : null);
  }
  const rest = restWithUncertainty({ roomHeight, assemblyHeight }, (v) => v.roomHeight - v.assemblyHeight);
  return result('assembly', rest, classify(rest));
}
