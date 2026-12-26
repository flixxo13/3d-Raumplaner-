import { readLength } from './form.js';
import { ASK_SOURCE, numberText } from './room-form.js';

/**
 * Eingaben für die Türen auf dem Weg ins Zimmer. Eine leere Tür ist noch nicht erfasst und kein Fehler.
 *
 * @typedef {import('../core/transport.js').DoorId} DoorId
 * @typedef {import('../core/transport.js').Doors} Doors
 * @typedef {import('./contract.js').Length} Length
 * @typedef {{ exists: string, w: string, h: string, src: string }} DoorValues `exists`: `yes` oder `none`
 * @typedef {Record<DoorId, DoorValues>} AccessValues
 */

export const DOORS = /** @type {const} */ ({ house: 'Haustür', flat: 'Wohnungstür', room: 'Zimmertür' });
const IDS = /** @type {DoorId[]} */ (Object.keys(DOORS));

const LIMITS = {
  w: { label: 'Freie Breite', min: 40, max: 300 },
  h: { label: 'Freie Höhe', min: 100, max: 400 },
};

/** @param {import('./contract.js').Project} project @returns {Doors} Türen zum ersten Raum */
export function doorsOf({ rooms, access }) {
  const { entry } = Object.values(rooms)[0];
  return { ...access, ...(entry ? { room: entry } : {}) };
}

/**
 * @param {AccessValues} values @param {Doors} before Unveränderte Maße behalten ohne neue Auswahl ihre Herkunft
 * @returns {{ doors: Doors | null, errors: Record<string, string> }} Fehlerschlüssel wie `house.w`
 */
export function readAccess(values, before) {
  /** @type {Record<string, string>} */
  const errors = {};
  /** @type {Doors} */
  const doors = {};
  for (const id of IDS) {
    const { exists, w, h, src } = values[id];
    if (exists === 'none') {
      doors[id] = 'none';
      continue;
    }
    if (w.trim() === '' && h.trim() === '') continue;
    const chosen = (/** @type {const} */ (['measured', 'spec', 'estimated'])).find((option) => option === src);
    const old = before[id];
    /** @param {'w' | 'h'} side @param {string} text @returns {Length} */
    const length = (side, text) => {
      const result = readLength(LIMITS[side], text);
      if ('error' in result) {
        errors[`${id}.${side}`] = result.error;
        return { cm: NaN, src: 'estimated' };
      }
      const same = old && old !== 'none' && old[side].cm === result.cm ? old[side].src : undefined;
      const from = chosen ?? same;
      if (!from) errors[`${id}.src`] = ASK_SOURCE;
      return { cm: result.cm, src: from ?? 'estimated' };
    };
    doors[id] = { w: length('w', w), h: length('h', h) };
  }
  return Object.keys(errors).length ? { doors: null, errors } : { doors, errors };
}

/** Gegenstück zu readAccess. @param {Doors} doors @returns {AccessValues} */
export function toAccessValues(doors) {
  return /** @type {AccessValues} */ (Object.fromEntries(IDS.map((id) => {
    const door = doors[id];
    if (!door || door === 'none') return [id, { exists: door ?? 'yes', w: '', h: '', src: '' }];
    return [id, { exists: 'yes', w: numberText(door.w.cm), h: numberText(door.h.cm), src: door.w.src === door.h.src ? door.w.src : '' }];
  })));
}

/** Kurzer Stand für die Möbelliste. @param {Doors} doors */
export function describeDoors(doors) {
  const missing = IDS.filter((id) => doors[id] === undefined);
  if (missing.length === IDS.length) return 'Noch nicht eingetragen';
  if (missing.length) return `Fehlt noch: ${missing.map((id) => DOORS[id]).join(', ')}`;
  return IDS.map((id) => {
    const door = doors[id];
    return door && door !== 'none' ? `${DOORS[id]} ${numberText(door.w.cm)} cm` : '';
  }).filter(Boolean).join(' · ') || 'Keine Tür auf dem Weg';
}
