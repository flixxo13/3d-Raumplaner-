import { openingProblem, outlineOf, sizeOf } from '../core/room.js';
import { parseNumber, readLength } from './form.js';

/**
 * Eingaben für ein rechteckiges Zimmer. Alle Werte sind Text, wie er im Feld steht.
 *
 * @typedef {import('./contract.js').Room} Room
 * @typedef {import('./contract.js').Length} Length
 * @typedef {import('./contract.js').Source} Source
 * @typedef {{ wall: string, knee: string, angle: string, src: string }} SlopeValues
 * @typedef {{ id: string, type: 'door' | 'window', wall: string, from: string, width: string, height: string,
 *   sill: string, hinge: string, opens: string, src: string }} OpeningValues
 * @typedef {{ width: string, length: string, sizeSrc: string, height: string, heightSrc: string,
 *   slopes: SlopeValues[], openings: OpeningValues[] }} RoomValues
 * @typedef {Record<string, string>} Errors Schlüssel wie `width`, `slopes.0.knee` oder `openings.1.from`
 */

/** Die vier Wände, im Uhrzeigersinn ab oben. */
export const WALL_NAMES = /** @type {const} */ (['A', 'B', 'C', 'D']);

const LIMITS = {
  width: { label: 'Länge von Wand A', min: 100, max: 1500 },
  length: { label: 'Länge von Wand B', min: 100, max: 1500 },
  height: { label: 'Raumhöhe', min: 150, max: 600 },
  knee: { label: 'Kniestock', min: 0, max: 400 },
  from: { label: 'Abstand von der linken Ecke', min: 0, max: 1500 },
  doorWidth: { label: 'Türbreite', min: 40, max: 300 },
  doorHeight: { label: 'Türhöhe', min: 100, max: 400 },
  windowWidth: { label: 'Fensterbreite', min: 20, max: 1000 },
  windowHeight: { label: 'Fensterhöhe', min: 20, max: 400 },
  sill: { label: 'Höhe bis zum Fenster', min: 0, max: 400 },
};
const ANGLE = { min: 5, max: 85 };
export const ASK_SOURCE = 'Bitte wähle, woher die Maße stammen.';

/** @param {number} cm */
export const numberText = (cm) => String(cm).replace('.', ',');

/**
 * @param {RoomValues} values @param {Room | null} base Felder, die das Formular nicht zeigt, bleiben daraus erhalten.
 * @returns {{ room: Room | null, errors: Errors }}
 */
export function readRoom(values, base) {
  /** @type {Errors} */
  const errors = {};
  /** @param {string} key @param {{ label: string, min: number, max: number }} limit @param {string} text */
  const number = (key, limit, text) => {
    const result = readLength(limit, text);
    if ('cm' in result) return result.cm;
    errors[key] = result.error;
    return NaN;
  };
  /** @template {string} T @param {string} key @param {readonly T[]} options @param {string} value @param {string} message @returns {T} */
  const choice = (key, options, value, message) => {
    const option = options.find((o) => o === value);
    if (option === undefined) errors[key] = message;
    return /** @type {T} */ (option);
  };
  const sources = /** @type {const} */ (['measured', 'spec', 'estimated']);
  /** @param {string} key @param {string} value */
  const source = (key, value) => choice(key, sources, value, ASK_SOURCE);
  /** @param {string} key @param {string} value */
  const wallOf = (key, value) => Number(choice(key, /** @type {const} */ (['0', '1', '2', '3']), value, 'Bitte wähle eine Wand.'));

  const size = { w: number('width', LIMITS.width, values.width), l: number('length', LIMITS.length, values.length) };
  const outlineSrc = source('sizeSrc', values.sizeSrc);
  const height = { cm: number('height', LIMITS.height, values.height), src: source('heightSrc', values.heightSrc) };

  const slopes = values.slopes.map((slope, i) => {
    const at = `slopes.${i}`;
    const src = source(`${at}.src`, slope.src);
    const wall = wallOf(`${at}.wall`, slope.wall);
    if (values.slopes.slice(0, i).some((other) => other.wall === slope.wall)) {
      errors[`${at}.wall`] = 'An dieser Wand gibt es schon eine Schräge.';
    }
    const knee = number(`${at}.knee`, LIMITS.knee, slope.knee);
    if (knee >= height.cm) errors[`${at}.knee`] = 'Der Kniestock muss niedriger sein als die Raumhöhe.';
    const deg = parseNumber(slope.angle.replace('°', ''));
    if (deg === null || deg < ANGLE.min || deg > ANGLE.max) {
      errors[`${at}.angle`] = `Neigung: Bitte eine Zahl von ${ANGLE.min} bis ${ANGLE.max} Grad eintragen.`;
    }
    return { wall, knee: { cm: knee, src }, angle: { deg: deg ?? NaN, src } };
  });

  /** @type {Room['openings']} */
  const openings = {};
  values.openings.forEach((opening, i) => {
    const at = `openings.${i}`;
    const src = source(`${at}.src`, opening.src);
    /** @param {'from' | 'width' | 'height' | 'sill'} field @param {{ label: string, min: number, max: number }} limit */
    const length = (field, limit) => ({ cm: number(`${at}.${field}`, limit, opening[field]), src });
    const shared = { wall: wallOf(`${at}.wall`, opening.wall), from: length('from', LIMITS.from) };
    openings[opening.id] = opening.type === 'door' ? {
      type: 'door', ...shared,
      width: length('width', LIMITS.doorWidth), height: length('height', LIMITS.doorHeight),
      hinge: choice(`${at}.hinge`, /** @type {const} */ (['start', 'end']), opening.hinge, 'Bitte wähle, wo das Türband sitzt.'),
      opens: choice(`${at}.opens`, /** @type {const} */ (['in', 'out']), opening.opens, 'Bitte wähle, wohin die Tür aufgeht.'),
    } : {
      type: 'window', ...shared,
      width: length('width', LIMITS.windowWidth), height: length('height', LIMITS.windowHeight),
      sill: length('sill', LIMITS.sill),
    };
  });

  if (Object.keys(errors).length > 0) return { room: null, errors };
  /** @type {Room} */
  const room = { ...base, outline: outlineOf(size), outlineSrc, height, slopes, openings };
  const misfit = openingProblem(room);
  if (misfit) {
    const i = values.openings.findIndex(({ id }) => id === misfit.id);
    const { type, wall } = values.openings[i];
    const what = type === 'door' ? 'Die Tür' : 'Das Fenster';
    const name = WALL_NAMES[Number(wall)];
    const [field, message] = {
      too_long: ['from', `${what} ragt über das Ende von Wand ${name} hinaus.`],
      too_high: ['height', `${what} ist hier höher als Wand ${name}.`],
      overlap: ['from', `${what} überschneidet sich mit einer anderen Öffnung an Wand ${name}.`],
    }[misfit.problem];
    return { room: null, errors: { [`openings.${i}.${field}`]: message } };
  }
  return { room, errors };
}

/** Gegenstück zu readRoom. Fehlende Maße bleiben leer. @param {Room | null} room @returns {RoomValues} */
export function toRoomValues(room) {
  const size = room && sizeOf(room);
  /** Verschiedene Herkunft in einem Block: Der Nutzer muss neu wählen. @param {Source[]} sources */
  const shared = (sources) => (sources.every((src) => src === sources[0]) ? sources[0] : '');
  return {
    width: size ? numberText(size.w) : '',
    length: size ? numberText(size.l) : '',
    sizeSrc: size ? room.outlineSrc ?? '' : '',
    height: room ? numberText(room.height.cm) : '',
    heightSrc: room?.height.src ?? '',
    slopes: (room?.slopes ?? []).map(({ wall, knee, angle }) => ({
      wall: String(wall), knee: numberText(knee.cm), angle: numberText(angle.deg), src: shared([knee.src, angle.src]),
    })),
    openings: Object.entries(room?.openings ?? {}).map(([id, opening]) => ({
      id, type: opening.type, wall: String(opening.wall),
      from: numberText(opening.from.cm), width: numberText(opening.width.cm), height: numberText(opening.height.cm),
      sill: opening.type === 'window' ? numberText(opening.sill.cm) : '',
      hinge: opening.type === 'door' ? opening.hinge : '',
      opens: opening.type === 'door' ? opening.opens : '',
      src: shared([opening.from.src, opening.width.src, opening.height.src, ...(opening.type === 'window' ? [opening.sill.src] : [])]),
    })),
  };
}
