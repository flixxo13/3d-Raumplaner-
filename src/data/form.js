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
  depth: { label: 'Tiefe des Schranks', min: 10, max: 150 },
  assemblyHeight: { label: 'Montagehöhe', min: 30, max: 500 },
};

/** @param {string} text @returns {number | null} Zahl in cm oder null, wenn es keine einfache Zahl ist. */
export function parseNumber(text) {
  const match = text.trim().match(/^(-?\d+(?:[.,]\d+)?)\s*(?:cm)?$/i);
  return match ? Number(match[1].replace(',', '.')) : null;
}

/** @param {NumberField} field @param {string} text @returns {{ cm: number } | { error: string }} */
function readNumber(field, text) {
  const { label, min, max } = LIMITS[field];
  if (text.trim() === '') return { error: `${label} fehlt. Bitte in cm eintragen.` };
  const cm = parseNumber(text);
  if (cm === null) return { error: `${label}: Bitte nur eine Zahl in cm eintragen, zum Beispiel 236,5.` };
  if (cm <= 0) return { error: `${label} muss größer als 0 sein.` };
  if (cm >= min && cm <= max) return { cm };

  const inRange = (/** @type {number} */ value) => value >= min && value <= max;
  const guess = [cm * 100, cm / 10].find(inRange);
  const hint = guess === undefined ? '' : ` Meinst du ${String(Number(guess.toFixed(1))).replace('.', ',')} cm?`;
  return { error: `${label}: Möglich sind ${min} bis ${max} cm.${hint}` };
}

/**
 * Prüft die Eingaben und baut daraus ein Projekt nach Datenvertrag v1.
 * Bei mindestens einem Fehler gibt es kein Projekt.
 *
 * @param {FormValues} values
 * @returns {{ project: import('./contract.js').Project | null, errors: Partial<Record<Field, string>> }}
 */
export function readForm(values) {
  /** @type {Partial<Record<Field, string>>} */
  const errors = {};

  const number = (/** @type {NumberField} */ field) => {
    const result = readNumber(field, values[field] ?? '');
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
  const assembled = choice('assembled', /** @type {const} */ (['lying', 'standing']),
    'Bitte wähle, wie der Schrank aufgebaut wird.');

  /** @type {import('./contract.js').Item} */
  const item = { name: 'Schrank', d, h, assembled };
  if (assembled === 'standing' && (values.assemblyHeight ?? '').trim() !== '') {
    const cm = number('assemblyHeight');
    if (cm < h.cm) errors.assemblyHeight = 'Die Montagehöhe kann nicht kleiner sein als der Schrank.';
    item.assemblyHeight = { cm, src: 'spec' };
  }

  if (Object.keys(errors).length > 0) return { project: null, errors };
  return {
    errors,
    project: {
      schemaVersion: SCHEMA_VERSION,
      rooms: { r1: { height: roomHeight, slopes: [], openings: [] } },
      items: { i1: item },
      layouts: { l1: { roomId: 'r1', placements: [] } },
    },
  };
}
