import { openingProblem } from '../core/room.js';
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
  const second = version === 1 ? fromVersion1(/** @type {Record<string, unknown>} */ (data)) : data;
  // Seit Version 3 kamen nur freiwillige Felder und Heizkörper dazu.
  const current = [1, 2, 3, 4].includes(version) ? { .../** @type {object} */ (second), schemaVersion: SCHEMA_VERSION } : data;
  if (!validateSchema(current)) {
    const place = validateSchema.errors?.[0]?.instancePath || '/';
    return fail('schema', `Die Datei enthält fehlende, unbekannte oder ungültige Angaben. Stelle: ${place}`);
  }
  const project = /** @type {Project} */ (current);
  const broken = brokenRule(project);
  return broken ? fail('rules', broken) : { project, error: null };
}

/**
 * Version 1 kannte keine Türen und Fenster, `openings` war eine leere Liste. Alles andere gilt unverändert.
 * Verändert die Eingabe nicht. Was nicht zu Version 1 passt, bleibt stehen und fällt in der Schema-Prüfung auf.
 * @param {Record<string, unknown>} data
 */
function fromVersion1(data) {
  const { rooms } = data;
  if (rooms === null || typeof rooms !== 'object' || Array.isArray(rooms)) return { ...data, schemaVersion: 2 };
  const moved = Object.entries(rooms).map(([id, room]) => [id,
    Array.isArray(room?.openings) && room.openings.length === 0 ? { ...room, openings: {} } : room]);
  return { ...data, schemaVersion: 2, rooms: Object.fromEntries(moved) };
}

/** Regeln, die das Schema nicht ausdrücken kann. @param {Project} project @returns {string | null} */
function brokenRule({ rooms, items, layouts }) {
  for (const [id, room] of Object.entries(rooms)) {
    const { outline, slopes } = room;
    if (room.cornerSrc && outline?.length !== 6) return `Eine Angabe zur fehlenden Ecke gehört zu einem Raum ohne L-Form. Raum: ${id}`;
    if (outline && slopes.some(({ wall }) => wall >= outline.length)) {
      return `Eine Dachschräge gehört zu einer Wand, die es nicht gibt. Raum: ${id}`;
    }
    const openings = Object.values(room.openings);
    if (openings.length > 0 && !outline) return `Türen, Fenster und Heizkörper brauchen die Maße der Wände. Raum: ${id}`;
    if (outline && openings.some(({ wall }) => wall >= outline.length)) {
      return `Eine Tür, ein Fenster oder ein Heizkörper gehört zu einer Wand, die es nicht gibt. Raum: ${id}`;
    }
    const misfit = openingProblem(room);
    if (misfit) return `Eine Tür, ein Fenster oder ein Heizkörper passt nicht an die Wand. Raum: ${id}, Stelle: ${misfit.id}`;
  }
  for (const [id, item] of Object.entries(items)) {
    if (item.name.trim() === '') return `Ein Möbelstück hat keinen Namen. Möbel: ${id}`;
    if (item.frontH && item.frontH.cm > item.h.cm) return `Die Höhe ohne Kopfteil ist größer als das Möbelstück. Möbel: ${id}`;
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
