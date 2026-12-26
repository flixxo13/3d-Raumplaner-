import { SCHEMA_VERSION } from './contract.js';
import validate from './validate.generated.js';

/**
 * @typedef {import('./contract.js').Project} Project
 * @typedef {'too_large' | 'unreadable' | 'not_a_project' | 'newer_version' | 'schema' | 'rules'} ImportErrorCode
 * @typedef {{ project: Project, error: null }
 *   | { project: null, error: { code: ImportErrorCode, message: string } }} ImportResult
 */

const validateSchema = /** @type {{ (data: unknown): boolean, errors?: { instancePath: string }[] | null }} */ (validate);

/** Obergrenze für Projektdateien. Startwert aus dem Leitfaden: 1 MB. */
export const MAX_FILE_BYTES = 1_000_000;

/** @param {Project} project */
export const serialize = (project) => `${JSON.stringify(project, null, 2)}\n`;

/** @param {Project | null} a @param {Project | null} b */
export const sameContent = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** @param {ImportErrorCode} code @param {string} message @returns {ImportResult} */
const fail = (code, message) => ({ project: null, error: { code, message } });

/** Zu groß? Lässt sich vor dem Einlesen fragen. @param {number} bytes @returns {ImportResult | null} */
export function checkSize(bytes) {
  return bytes > MAX_FILE_BYTES
    ? fail('too_large', 'Die Datei ist größer als 1 MB. Das ist kein Projekt aus dem Umzugs-Check.')
    : null;
}

/**
 * Liest eine Projektdatei. Ändert nichts, sondern liefert ein geprüftes Projekt oder einen Fehler.
 * @param {Uint8Array} bytes @returns {ImportResult}
 */
export function parseProject(bytes) {
  const tooLarge = checkSize(bytes.byteLength);
  if (tooLarge) return tooLarge;
  let data;
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    data = JSON.parse(text, (key, value) => (key === '__proto__' ? undefined : value));
  } catch {
    return fail('unreadable', 'Die Datei ist beschädigt, unvollständig oder keine Projektdatei.');
  }
  return validateProject(data);
}

/**
 * Prüft Daten aus einer Datei oder dem Browserspeicher gegen den Datenvertrag.
 * @param {unknown} data @returns {ImportResult}
 */
export function validateProject(data) {
  const version = data !== null && typeof data === 'object' && 'schemaVersion' in data
    ? data.schemaVersion : undefined;
  if (typeof version !== 'number') {
    return fail('not_a_project', 'Das ist keine Projektdatei aus dem Umzugs-Check.');
  }
  if (version > SCHEMA_VERSION) {
    return fail('newer_version', 'Die Datei stammt aus einer neueren Version. Lade die Seite neu und versuch es noch einmal.');
  }
  // Ab Version 2 werden ältere Projekte hier Schritt für Schritt auf den neuen Stand gebracht.
  if (!validateSchema(data)) {
    const place = validateSchema.errors?.[0]?.instancePath || '/';
    return fail('schema', `Die Datei enthält fehlende, unbekannte oder ungültige Angaben. Stelle: ${place}`);
  }
  const project = /** @type {Project} */ (data);
  const broken = brokenRule(project);
  return broken ? fail('rules', broken) : { project, error: null };
}

/** Regeln, die das Schema nicht ausdrücken kann. @param {Project} project @returns {string | null} */
function brokenRule({ rooms, items, layouts }) {
  for (const [id, room] of Object.entries(rooms)) {
    const { outline, slopes } = room;
    if (outline && slopes.some(({ wall }) => wall >= outline.length)) {
      return `Eine Dachschräge gehört zu einer Wand, die es nicht gibt. Raum: ${id}`;
    }
  }
  for (const [id, item] of Object.entries(items)) {
    if (item.name.trim() === '') return `Ein Möbelstück hat keinen Namen. Möbel: ${id}`;
    if (item.assemblyHeight && item.assemblyHeight.cm < item.h.cm) {
      return `Die Montagehöhe ist kleiner als das Möbelstück. Möbel: ${id}`;
    }
  }
  for (const [id, { roomId, placements }] of Object.entries(layouts)) {
    if (!Object.hasOwn(rooms, roomId)) return `Eine Aufstellung nennt einen Raum, den es nicht gibt. Aufstellung: ${id}`;
    if (placements.some(({ itemId }) => !Object.hasOwn(items, itemId))) {
      return `Eine Aufstellung nennt ein Möbelstück, das es nicht gibt. Aufstellung: ${id}`;
    }
  }
  return null;
}
