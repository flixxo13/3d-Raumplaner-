/**
 * @typedef {'measured' | 'spec' | 'estimated'} Source
 * @typedef {{ cm: number, src: Source }} Length
 * @typedef {{ deg: number, src: Source }} Angle
 * @typedef {{ nominal: number, min: number, max: number, decisive: string }} Rest
 */

/** Unsicherheit einer Länge in ± cm. Startwerte aus dem Dossier, Abschnitt 5.1. */
export const LENGTH_UNCERTAINTY_CM = { measured: 1, spec: 0.5, estimated: 10 };

/** Unsicherheit eines Winkels in ± Grad. „measured“ ist vereinbart, die anderen Werte sind Annahmen. */
export const ANGLE_UNCERTAINTY_DEG = { measured: 1, spec: 1, estimated: 5 };

/** Nennwert und Grenzen eines Maßes. @param {Length | Angle} measure @returns {{ value: number, low: number, high: number }} */
export function bounds(measure) {
  const isLength = 'cm' in measure;
  const value = isLength ? measure.cm : measure.deg;
  const uncertainty = (isLength ? LENGTH_UNCERTAINTY_CM : ANGLE_UNCERTAINTY_DEG)[measure.src];
  if (uncertainty === undefined) throw new Error(`Unbekannte Herkunft: ${measure.src}`);
  if (!Number.isFinite(value) || value < 0) throw new Error(`Ungültiges Maß: ${value}`);
  const limit = isLength ? Infinity : 89;
  return { value, low: Math.max(0, value - uncertainty), high: Math.min(limit, value + uncertainty) };
}

/**
 * Rechnet einen Rest mit dem Nennwert und mit allen Kombinationen der Grenzwerte.
 * Gilt nur, wenn der Rest mit jedem Maß durchgehend steigt oder durchgehend fällt.
 * `decisive` ist das Maß, dessen Unsicherheit den Rest am stärksten verschiebt.
 *
 * @template {Record<string, Length | Angle>} M
 * @param {M} measures
 * @param {(values: Record<keyof M, number>) => number} restOf
 * @returns {Rest}
 */
export function restWithUncertainty(measures, restOf) {
  const limits = Object.entries(measures).map(([name, measure]) => ({ name, ...bounds(measure) }));
  const values = /** @type {Record<keyof M, number>} */ (
    Object.fromEntries(limits.map(({ name, value }) => [name, value])));

  let combinations = [{}];
  let decisive = '';
  let largestShift = -1;
  for (const { name, low, high } of limits) {
    combinations = combinations.flatMap((c) => [{ ...c, [name]: low }, { ...c, [name]: high }]);
    const shift = Math.abs(restOf({ ...values, [name]: high }) - restOf({ ...values, [name]: low }));
    if (shift > largestShift) [largestShift, decisive] = [shift, name];
  }
  const rests = combinations.map((c) => restOf(/** @type {Record<keyof M, number>} */ (c)));
  return { nominal: restOf(values), min: Math.min(...rests), max: Math.max(...rests), decisive };
}
