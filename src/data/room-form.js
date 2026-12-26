import { openingProblem, outlineOf, sizeOf } from '../core/room.js';
import { parseNumber, readLength } from './form.js';

/**
 * Eingaben für ein rechteckiges Zimmer und für alles, was an seinen Wänden sitzt. Alle Werte sind Text, wie er im Feld steht.
 *
 * @typedef {import('./contract.js').Room} Room
 * @typedef {import('./contract.js').Length} Length
 * @typedef {import('./contract.js').Source} Source
 * @typedef {import('./contract.js').Opening} Opening
 * @typedef {import('./contract.js').Slope} Slope
 * @typedef {{ width: string, length: string, sizeSrc: string, height: string, heightSrc: string }} RoomValues
 * @typedef {{ from: string, width: string, height: string, sill: string, src: string }} OpeningValues
 * @typedef {{ knee: string, angle: string, src: string }} SlopeValues
 * @typedef {Record<string, string>} Errors Feld und Meldung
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

const SOURCE_NAMES = /** @type {const} */ (['measured', 'spec', 'estimated']);

/** Verschiedene Herkunft in einem Block: leer, damit keine davon behauptet wird. @param {Source[]} sources */
const sharedSource = (sources) => (sources.every((src) => src === sources[0]) ? sources[0] : '');

/** @param {Errors} errors @param {string} key @param {{ label: string, min: number, max: number }} limit @param {string} text */
function readNumber(errors, key, limit, text) {
  const result = readLength(limit, text);
  if ('cm' in result) return result.cm;
  errors[key] = result.error;
  return NaN;
}

/** @param {string} value */
const sourceOf = (value) => SOURCE_NAMES.find((src) => src === value);

/** Alle Längen einer Öffnung. @param {Opening} opening */
const lengthsOf = (opening) => [opening.from, opening.width, opening.height, ...(opening.type === 'window' ? [opening.sill] : [])];

/**
 * Erste Tür oder erstes Fenster, das nicht mehr in seine Wand passt, als Meldung. Sonst null.
 * @param {Room} room @returns {{ id: string, problem: 'too_long' | 'too_high' | 'overlap', message: string } | null}
 */
export function misfitIn(room) {
  const misfit = openingProblem(room);
  if (!misfit) return null;
  const { type, wall } = room.openings[misfit.id];
  const what = type === 'door' ? 'Die Tür' : 'Das Fenster';
  const name = WALL_NAMES[wall];
  return { ...misfit, message: {
    too_long: `${what} ragt über das Ende von Wand ${name} hinaus.`,
    too_high: `${what} ist hier höher als Wand ${name}.`,
    overlap: `${what} überschneidet sich mit einer anderen Öffnung an Wand ${name}.`,
  }[misfit.problem] };
}

/**
 * Wandmaße und Raumhöhe. Türen, Fenster, Schrägen und alles andere bleiben aus `base` erhalten.
 * @param {RoomValues} values @param {Room | null} base @returns {{ room: Room | null, errors: Errors }}
 */
export function readRoom(values, base) {
  /** @type {Errors} */
  const errors = {};
  /** @param {string} key @param {string} value @returns {Source} */
  const source = (key, value) => {
    const src = sourceOf(value);
    if (!src) errors[key] = ASK_SOURCE;
    return src ?? 'estimated';
  };
  const size = { w: readNumber(errors, 'width', LIMITS.width, values.width), l: readNumber(errors, 'length', LIMITS.length, values.length) };
  const outlineSrc = source('sizeSrc', values.sizeSrc);
  const height = { cm: readNumber(errors, 'height', LIMITS.height, values.height), src: source('heightSrc', values.heightSrc) };
  if (base?.slopes.some(({ knee }) => knee.cm >= height.cm)) errors.height = 'Die Raumhöhe muss höher sein als der Kniestock der Dachschräge.';
  if (Object.keys(errors).length > 0) return { room: null, errors };

  /** @type {Room} */
  const room = { slopes: [], openings: {}, ...base, outline: outlineOf(size), outlineSrc, height };
  const misfit = misfitIn(room);
  if (!misfit) return { room, errors };
  const key = misfit.problem === 'too_high' ? 'height' : room.openings[misfit.id].wall % 2 ? 'length' : 'width';
  return { room: null, errors: { [key]: `${misfit.message} Ändere zuerst ${room.openings[misfit.id].type === 'door' ? 'die Tür' : 'das Fenster'}.` } };
}

/** Gegenstück zu readRoom. Fehlende Maße bleiben leer. @param {Room | null} room @returns {RoomValues} */
export function toRoomValues(room) {
  const size = room && sizeOf(room);
  return {
    width: size ? numberText(size.w) : '',
    length: size ? numberText(size.l) : '',
    sizeSrc: size ? room.outlineSrc ?? '' : '',
    height: room ? numberText(room.height.cm) : '',
    heightSrc: room?.height.src ?? '',
  };
}

/**
 * Zahlen einer Tür oder eines Fensters. Unveränderte Maße behalten ihre Herkunft, solange niemand eine wählt.
 * @param {OpeningValues} values @param {Room} room @param {string} id @returns {{ opening: Opening | null, errors: Errors }}
 */
export function readOpening(values, room, id) {
  const base = room.openings[id];
  /** @type {Errors} */
  const errors = {};
  const src = sourceOf(values.src);
  /** @param {'from' | 'width' | 'height' | 'sill'} key @param {{ label: string, min: number, max: number }} limit @param {Length} old @returns {Length} */
  const length = (key, limit, old) => {
    // Aus einer Datei können Maße außerhalb der üblichen Grenzen kommen. Unberührt bleiben sie gültig.
    const cm = values[key] === numberText(old.cm) ? old.cm : readNumber(errors, key, limit, values[key]);
    return { cm, src: src ?? old.src };
  };
  const isDoor = base.type === 'door';
  const shared = {
    from: length('from', LIMITS.from, base.from),
    width: length('width', isDoor ? LIMITS.doorWidth : LIMITS.windowWidth, base.width),
    height: length('height', isDoor ? LIMITS.doorHeight : LIMITS.windowHeight, base.height),
  };
  /** @type {Opening} */
  const opening = base.type === 'door' ? { ...base, ...shared } : { ...base, ...shared, sill: length('sill', LIMITS.sill, base.sill) };
  if (Object.keys(errors).length > 0) return { opening: null, errors };
  const misfit = misfitIn({ ...room, openings: { ...room.openings, [id]: opening } });
  if (misfit) return { opening: null, errors: { [misfit.problem === 'too_high' ? 'height' : 'from']: misfit.message } };
  return { opening, errors };
}

/** @param {Opening} opening @returns {OpeningValues} */
export const toOpeningValues = (opening) => ({
  from: numberText(opening.from.cm), width: numberText(opening.width.cm), height: numberText(opening.height.cm),
  sill: opening.type === 'window' ? numberText(opening.sill.cm) : '',
  src: sharedSource(lengthsOf(opening).map(({ src }) => src)),
});

/** Zahlen einer Dachschräge. @param {SlopeValues} values @param {Room} room @param {number} index @returns {{ slope: Slope | null, errors: Errors }} */
export function readSlope(values, room, index) {
  const base = room.slopes[index];
  /** @type {Errors} */
  const errors = {};
  const src = sourceOf(values.src);
  const cm = values.knee === numberText(base.knee.cm) ? base.knee.cm : readNumber(errors, 'knee', LIMITS.knee, values.knee);
  if (cm >= room.height.cm) errors.knee = 'Der Kniestock muss niedriger sein als die Raumhöhe.';
  const deg = parseNumber(values.angle.replace('°', ''));
  if (deg === null || (deg !== base.angle.deg && (deg < ANGLE.min || deg > ANGLE.max))) {
    errors.angle = `Neigung: Bitte eine Zahl von ${ANGLE.min} bis ${ANGLE.max} Grad eintragen.`;
  }
  if (deg === null || Object.keys(errors).length > 0) return { slope: null, errors };
  const slope = { ...base, knee: { cm, src: src ?? base.knee.src }, angle: { deg, src: src ?? base.angle.src } };
  const misfit = misfitIn({ ...room, slopes: room.slopes.map((old, i) => (i === index ? slope : old)) });
  if (misfit) return { slope: null, errors: { knee: misfit.message } };
  return { slope, errors };
}

/** @param {Slope} slope @returns {SlopeValues} */
export const toSlopeValues = ({ knee, angle }) => ({
  knee: numberText(knee.cm), angle: numberText(angle.deg), src: sharedSource([knee.src, angle.src]),
});
