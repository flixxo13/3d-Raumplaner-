import { percentile } from '../core/percentile.js';

const TAPS = 20;
const RUNS = 3;
const RUN_MS = 60_000;
const DEGREES_PER_SECOND = 12;

/** @param {number} ms */
const inMs = (ms) => `${Math.round(ms)} ms`;

/** Zeit vom Antippen bis zum fertigen Bild, die letzten 20 Mal (AC-21). */
export function createTapMeter() {
  /** @type {number[]} */
  const times = [];
  /** @type {number | null} */
  let waiting = null;
  return {
    /** @param {Event} event */
    tapped(event) { waiting ??= event.timeStamp; },
    /** Nach dem Zeichnen aufrufen. */
    drawn() {
      if (waiting === null) return;
      const since = waiting;
      waiting = null;
      requestAnimationFrame(() => {
        times.push(performance.now() - since);
        if (times.length > TAPS) times.shift();
      });
    },
    get text() {
      if (times.length < TAPS) return `Antippen: ${times.length} von ${TAPS}. Tippe dafür auf „Rollo“ und „Lampe“.`;
      const p95 = percentile(times, 0.95);
      const most = Math.max(...times);
      return `Antippen, ${TAPS} Mal: 95 % bis ${inMs(p95)}, längste ${inMs(most)}. `
        + `Ziel 100 und 200 ms: ${p95 < 100 && most <= 200 ? 'erreicht' : 'nicht erreicht'}.`;
    },
  };
}

/** Abstand der Bilder während einer Kamerafahrt, 3 × 60 Sekunden (AC-22). */
export function createFrameMeter() {
  /** @type {{ frames: number[], elapsed: number, lines: string[] } | null} */
  let run = null;
  return {
    get running() { return run !== null; },
    start() { run = { frames: [], elapsed: 0, lines: [] }; },
    stop() { run = null; },

    /**
     * @param {number} ms seit dem letzten Bild
     * @returns {{ degrees: number, text: string, done: boolean }}
     */
    advance(ms) {
      if (!run) throw new Error('Es läuft keine Messung.');
      run.frames.push(ms);
      run.elapsed += ms;
      if (run.elapsed >= RUN_MS) {
        const p95 = percentile(run.frames, 0.95);
        run.lines.push(`Fahrt ${run.lines.length + 1}: 95 % bis ${inMs(p95)}, typisch ${inMs(percentile(run.frames, 0.5))}, `
          + `längstes ${inMs(Math.max(...run.frames))}. Ziel 33 ms: ${p95 < 33 ? 'erreicht' : 'nicht erreicht'}.`);
        run.frames = [];
        run.elapsed = 0;
      }
      const done = run.lines.length === RUNS;
      const progress = done ? [] : [`Fahrt ${run.lines.length + 1} von ${RUNS}: ${Math.floor(run.elapsed / 1000)} von ${RUN_MS / 1000} s`];
      const text = [...run.lines, ...progress].join('\n');
      if (done) run = null;
      return { degrees: (ms / 1000) * DEGREES_PER_SECOND, text, done };
    },
  };
}
