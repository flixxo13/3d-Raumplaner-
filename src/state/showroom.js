/**
 * Einziger Besitzer von Uhrzeit, Rollo, Lampe und Bildqualität, im Musterzimmer und im eigenen Zimmer.
 * Nichts davon wird gespeichert.
 *
 * @typedef {'low' | 'medium' | 'high'} Quality
 * @typedef {{ minutes: number, blind: number, blindClosed: boolean, lampOn: boolean, quality: Quality }} ShowroomState
 * `blind`: wie weit das Rollo gerade unten ist, 0 bis 1. `blindClosed`: wohin es fährt.
 */

export const FIRST_MINUTE = 5 * 60;
export const LAST_MINUTE = 23 * 60;
const BLIND_TRAVEL_MS = 900;

/** @param {(state: Readonly<ShowroomState>) => void} onChange */
export function createShowroom(onChange) {
  /** @type {ShowroomState} */
  let state = { minutes: 17 * 60 + 30, blind: 0, blindClosed: false, lampOn: false, quality: 'medium' };

  /** @param {Partial<ShowroomState>} change */
  function set(change) {
    state = { ...state, ...change };
    onChange(state);
  }

  return {
    get state() { return /** @type {Readonly<ShowroomState>} */ (state); },
    get moving() { return state.blind !== Number(state.blindClosed); },

    /** @param {number} minutes */
    setTime(minutes) {
      if (!Number.isFinite(minutes)) throw new Error(`Ungültige Uhrzeit: ${minutes}`);
      set({ minutes: Math.min(LAST_MINUTE, Math.max(FIRST_MINUTE, Math.round(minutes))) });
    },
    toggleLamp() { set({ lampOn: !state.lampOn }); },
    /** @param {{ instant?: boolean }} [options] */
    toggleBlind({ instant = false } = {}) {
      const blindClosed = !state.blindClosed;
      set({ blindClosed, blind: instant ? Number(blindClosed) : state.blind });
    },
    /** @param {Quality} quality */
    setQuality(quality) { set({ quality }); },

    /** Lässt die Projektzeit weiterlaufen. @param {number} ms */
    advance(ms) {
      if (state.blind === Number(state.blindClosed)) return;
      const step = ms / BLIND_TRAVEL_MS;
      set({ blind: state.blindClosed ? Math.min(1, state.blind + step) : Math.max(0, state.blind - step) });
    },
  };
}
