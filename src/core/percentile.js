/**
 * Wert, den mindestens `share` der Messungen nicht überschreiten.
 * @param {readonly number[]} values @param {number} share 0 bis 1
 */
export function percentile(values, share) {
  if (values.length === 0) throw new Error('Keine Messwerte.');
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil(share * sorted.length) - 1)];
}
