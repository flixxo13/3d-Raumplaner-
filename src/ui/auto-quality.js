import { percentile } from '../core/percentile.js';

/** @typedef {import('../state/showroom.js').Quality} Quality */

const SAMPLE = 90;
const TOO_SLOW_MS = 36;
const FAST_MS = 20;
const LEVELS = /** @type {const} */ (['low', 'medium', 'high']);

/** Wählt die Bildqualität nach gemessener Bildzeit. Nach einem Schritt nach unten geht es nie wieder hoch. */
export function createAutoQuality() {
  /** @type {number[]} */
  let frames = [];
  let lowered = false;
  return {
    /** Nur aufeinanderfolgende Bilder zählen. @param {number} ms @param {Quality} current @returns {Quality} */
    next(ms, current) {
      frames.push(ms);
      if (frames.length < SAMPLE) return current;
      const slow = percentile(frames, 0.75) > TOO_SLOW_MS;
      const fast = percentile(frames, 0.95) < FAST_MS;
      frames = [];
      const level = LEVELS.indexOf(current);
      if (slow && level > 0) {
        lowered = true;
        return LEVELS[level - 1];
      }
      return fast && !lowered && level < LEVELS.length - 1 ? LEVELS[level + 1] : current;
    },
    restart() { frames = []; },
  };
}
