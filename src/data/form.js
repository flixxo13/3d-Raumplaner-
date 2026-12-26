import { SCHEMA_VERSION } from './contract.js';

/**
 * @typedef {'roomHeight' | 'height' | 'depth' | 'assemblyHeight'} NumberField
 * @typedef {NumberField | 'roomHeightSrc' | 'heightSrc' | 'depthSrc' | 'assembled'} Field
 * @typedef {Partial<Record<Field, string>>} FormValues
 */

/**
 * Sinnvolle Bereiche in cm. Bewusst enger als der Datenvertrag (1 bis 5000), damit
 * Tippfehler und falsche Einheiten auffallen.
 * @type {Record<NumberField, { label: string, min: number, max: number }>}
 */
export const LIMITS = {
  roomHeight: { label: 'Raumhöhe', min: 150, max: 600 },
  height: { label: 'Höhe des Schranks', min: 30, max: 400 },
  depth: { label: 'Tiefe des Schranks', min: 10, max: 300 },
  assemblyHeight: { label: 'Montagehöhe', min: 30, max: 500 },
};

/** @param {string} text @returns {number | null} Zahl in cm oder null, wenn es keine einfache Zahl ist. */
export function parseNumber(text) {
  const match = text.trim().match(/^(-?\d+(?:[.,]\d+)?)\s*(?:cm)?$/i);
  return match ? Number(match[1].replace(',', '.')) : null;
}

/**
 * Liest eine Länge und erklärt verständlich, was daran nicht stimmt.
 * @param {{ label: string, min: number, max: number }} limit @param {string} text
 * @returns {{ cm: number } | { error: string }}
 */
export function readLength({ label, min, max }, text) {
  if (text.trim() === '') return { error: `${label} fehlt. Bitte in cm eintragen.` };
  const cm = parseNumber(text);
  if (cm === null) return { error: `${label}: Bitte nur eine Zahl in cm eintragen, zum Beispiel 236,5.` };
  if (cm < 0 || (cm === 0 && min > 0)) return { error: `${label} muss ${min > 0 ? 'größer als 0' : 'mindestens 0'} sein.` };
  if (cm >= min && cm <= max) return { cm };

  const inRange = (/** @type {number} */ value) => value >= min && value <= max;
  const guess = [cm * 100, cm / 10].find(inRange);
  const hint = guess === undefined ? '' : ` Meinst du ${String(Number(guess.toFixed(1))).replace('.', ',')} cm?`;
  return { error: `${label}: Möglich sind ${min} bis ${max} cm.${hint}` };
}

/**
 * Prüft die Eingaben und baut daraus ein Projekt nach Datenvertrag v4.
 * Bei mindestens einem Fehler gibt es kein Projekt.
 * Mit `base` ändert es nur Raum und Möbel, die die Seite zeigt. Alles andere bleibt erhalten.
 *
 * @param {FormValues} values
 * @param {import('./contract.js').Project | null} [base]
 * @returns {{ project: import('./contract.js').Project | null, errors: Partial<Record<Field, string>> }}
 */
export function readForm(values, base = null) {
  /** @type {Partial<Record<Field, string>>} */
  const errors = {};

  const number = (/** @type {NumberField} */ field) => {
    const result = readLength(LIMITS[field], values[field] ?? '');
    if ('cm' in result) return result.cm;
    errors[field] = result.error;
    return NaN;
  };
  /**
   * @template {string} T
   * @param {Field} field @param {readonly T[]} options @param {string} message @returns {T}
   */
  const choice = (field, options, message) => {
    const option = options.find((o) => o === values[field]);
    if (option === undefined) errors[field] = message;
    return /** @type {T} */ (option);
  };
  const askSource = 'Bitte wähle, woher das Maß stammt.';
  const itemSources = /** @type {const} */ (['spec', 'measured', 'estimated']);

  const roomHeight = {
    cm: number('roomHeight'),
    src: choice('roomHeightSrc', /** @type {const} */ (['measured', 'estimated']), askSource),
  };
  const h = { cm: number('height'), src: choice('heightSrc', itemSources, askSource) };
  const d = { cm: number('depth'), src: choice('depthSrc', itemSources, askSource) };
  const assembled = choice('assembled', /** @type {const} */ (['lying', 'standing', 'placed']),
    'Bitte wähle, wie der Schrank aufgebaut wird.');

  const { roomId, itemId = 'i1' } = base ? shownIds(base) : { roomId: 'r1' };
  /** @type {import('./contract.js').Item} */
  const item = { ...(base?.items[itemId] ?? { name: 'Schrank', kind: 'wardrobe' }), d, h, assembled };
  // Passt die unsichtbare niedrigere Höhe nicht mehr zum Möbel, ist sie veraltet.
  if (item.frontH && item.frontH.cm > h.cm) delete item.frontH;
  if (assembled === 'standing') {
    if ((values.assemblyHeight ?? '').trim() === '') {
      delete item.assemblyHeight;
    } else {
      const cm = number('assemblyHeight');
      if (cm < h.cm) errors.assemblyHeight = 'Die Montagehöhe kann nicht kleiner sein als der Schrank.';
      if (item.assemblyHeight?.cm !== cm) item.assemblyHeight = { cm, src: 'spec' };
    }
  } else if (item.assemblyHeight && item.assemblyHeight.cm < h.cm) {
    // Liegend ist die Montagehöhe unsichtbar. Passt sie nicht mehr zum Schrank, ist sie veraltet.
    delete item.assemblyHeight;
  }

  if (Object.keys(errors).length > 0) return { project: null, errors };
  return {
    errors,
    project: {
      ...base,
      schemaVersion: SCHEMA_VERSION,
      rooms: { ...base?.rooms, [roomId]: { ...(base?.rooms[roomId] ?? { slopes: [], openings: {} }), height: roomHeight } },
      items: { ...base?.items, [itemId]: item },
      layouts: base?.layouts ?? { l1: { roomId, placements: [] } },
    },
  };
}

/**
 * Raum und Möbel, die die Eingabeseite zeigt: der erste Raum und das erste Möbel, das aufgebaut werden muss.
 * Gibt es keins, das erste überhaupt.
 * @param {import('./contract.js').Project} project
 * @returns {{ roomId: string, itemId?: string }}
 */
export function shownIds({ rooms, items }) {
  const ids = Object.keys(items);
  return { roomId: Object.keys(rooms)[0], itemId: ids.find((id) => items[id].assembled !== 'placed') ?? ids[0] };
}

/**
 * Gegenstück zu readForm.
 * @param {import('./contract.js').Project} project
 * @returns {Record<Field, string>}
 */
export function toFormValues(project) {
  const { roomId, itemId } = shownIds(project);
  const { height } = project.rooms[roomId];
  const text = (/** @type {number} */ cm) => String(cm).replace('.', ',');
  if (itemId === undefined) {
    return {
      roomHeight: text(height.cm), roomHeightSrc: height.src,
      height: '', heightSrc: '', depth: '', depthSrc: '', assembled: '', assemblyHeight: '',
    };
  }
  const { h, d, assembled, assemblyHeight } = project.items[itemId];
  return {
    roomHeight: text(height.cm), roomHeightSrc: height.src,
    height: text(h.cm), heightSrc: h.src,
    depth: text(d.cm), depthSrc: d.src,
    assembled,
    assemblyHeight: assemblyHeight ? text(assemblyHeight.cm) : '',
  };
}
