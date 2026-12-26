import { MIN_ARM_CM, MIN_CUT_CM, reshape, sourceOfCorner } from '../core/corner.js';
import { cornerSides, innerWalls, openingProblem, outlineOf, sideWalls, sizeOf, wallFrame } from '../core/room.js';
import { parseNumber, readLength } from './form.js';

/**
 * Eingaben für ein rechteckiges oder L-förmiges Zimmer und für alles, was an seinen Wänden sitzt. Alle Werte sind Text, wie er im Feld steht.
 *
 * @typedef {import('./contract.js').Room} Room
 * @typedef {import('./contract.js').Length} Length
 * @typedef {import('./contract.js').Source} Source
 * @typedef {import('./contract.js').Opening} Opening
 * @typedef {import('./contract.js').Slope} Slope
 * @typedef {{ width: string, length: string, corner?: string, cutWidth: string, cutLength: string, sizeSrc: string, height: string, heightSrc: string }} RoomValues
 * @typedef {{ cutWidth: string, cutLength: string, src: string }} CornerValues
 * @typedef {{ from: string, width: string, height: string, sill: string, depth: string, src: string }} OpeningValues
 * @typedef {{ knee: string, angle: string, src: string }} SlopeValues
 * @typedef {Record<string, string>} Errors Feld und Meldung
 */

/** Die Wände im Uhrzeigersinn ab oben, im L bis F. */
export const WALL_NAMES = /** @type {const} */ (['A', 'B', 'C', 'D', 'E', 'F']);

/** `is` steht am Satzanfang, `as` nach einem Verb. */
export const OPENING_NAMES = {
  door: { name: 'Tür', is: 'Die Tür', as: 'die Tür' },
  window: { name: 'Fenster', is: 'Das Fenster', as: 'das Fenster' },
  radiator: { name: 'Heizkörper', is: 'Der Heizkörper', as: 'den Heizkörper' },
};

const LIMITS = {
  height: { label: 'Raumhöhe', min: 150, max: 600 },
  knee: { label: 'Kniestock', min: 0, max: 400 },
  from: { label: 'Abstand von der linken Ecke', min: 0, max: 1500 },
  doorWidth: { label: 'Türbreite', min: 40, max: 300 },
  doorHeight: { label: 'Türhöhe', min: 100, max: 400 },
  windowWidth: { label: 'Fensterbreite', min: 20, max: 1000 },
  windowHeight: { label: 'Fensterhöhe', min: 20, max: 400 },
  sill: { label: 'Höhe bis zum Fenster', min: 0, max: 400 },
  radiatorWidth: { label: 'Breite des Heizkörpers', min: 20, max: 400 },
  radiatorHeight: { label: 'Höhe des Heizkörpers', min: 10, max: 300 },
  radiatorSill: { label: 'Abstand vom Boden', min: 0, max: 200 },
  depth: { label: 'Tiefe ab der Wand', min: 2, max: 60 },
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
const lengthsOf = (opening) => [opening.from, opening.width, opening.height, ...(opening.type === 'door' ? [] : [opening.sill]), ...(opening.type === 'radiator' ? [opening.depth] : [])];

/**
 * Was als Erstes nicht mehr an seine Wand passt, als Meldung. Sonst null.
 * @param {Room} room @returns {{ id: string, problem: 'too_long' | 'too_high' | 'overlap', message: string } | null}
 */
export function misfitIn(room) {
  const misfit = openingProblem(room);
  if (!misfit) return null;
  const { type, wall } = room.openings[misfit.id];
  const what = OPENING_NAMES[type].is;
  const name = WALL_NAMES[wall];
  return { ...misfit, message: {
    too_long: `${what} ragt über das Ende von Wand ${name} hinaus.`,
    too_high: `${what} ist hier höher als Wand ${name}.`,
    overlap: `${what} überschneidet sich mit etwas anderem an Wand ${name}.`,
  }[misfit.problem] };
}

/**
 * Welche Wände messen das Zimmer? Beim L sind es die beiden ganzen Wände und die beiden an der inneren Ecke.
 * @param {number | null} corner fehlende Ecke, null im Rechteck
 */
export function wallLabels(corner) {
  if (corner === null) return { width: 'Wand A und C', length: 'Wand B und D', cutWidth: '', cutLength: '' };
  const size = { w: 4, l: 4, cut: { corner, w: 1, l: 1 } };
  const [top, right, bottom, left] = sideWalls(size);
  const missing = cornerSides(corner);
  const inner = innerWalls(size);
  const across = inner.filter((wall) => wallFrame(size, wall).along[0] !== 0);
  const name = (/** @type {number} */ wall) => `Wand ${WALL_NAMES[wall]}`;
  return {
    width: name(missing.bottom ? top : bottom), length: name(missing.right ? left : right),
    cutWidth: name(across[0]), cutLength: name(inner.find((wall) => wall !== across[0]) ?? 0),
  };
}

/**
 * Liest die beiden Wände an der inneren Ecke. Zahlen, die niemand geändert hat, gelten auch außerhalb der üblichen Grenzen.
 * @param {Errors} errors @param {{ cutWidth: string, cutLength: string }} values @param {import('../core/room.js').Size} size @param {number} corner
 * @returns {import('../core/room.js').Cut}
 */
function readCut(errors, values, size, corner) {
  const labels = wallLabels(corner);
  /** @param {'cutWidth' | 'cutLength'} key @param {number} whole @param {number | undefined} old */
  const read = (key, whole, old) => {
    if (old !== undefined && values[key] === numberText(old) && old < whole) return old;
    const cm = readNumber(errors, key, { label: `Länge von ${labels[key]}`, min: MIN_CUT_CM, max: 1500 }, values[key]);
    if (cm > whole - MIN_ARM_CM) errors[key] = `Höchstens ${numberText(Math.max(0, whole - MIN_ARM_CM))} cm, daneben müssen ${MIN_ARM_CM} cm bleiben.`;
    return cm;
  };
  const same = size.cut?.corner === corner ? size.cut : undefined;
  return { corner, w: read('cutWidth', size.w, same?.w), l: read('cutLength', size.l, same?.l) };
}

/**
 * Form, Wandmaße und Raumhöhe. Türen, Fenster, Schrägen und alles andere bleiben aus `base` erhalten.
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
  const corner = ['0', '1', '2', '3'].includes(values.corner ?? '') ? Number(values.corner) : null;
  const labels = wallLabels(corner);
  const limit = { min: 100, max: 1500 };
  const w = readNumber(errors, 'width', { ...limit, label: corner === null ? 'Länge von Wand A' : `Länge von ${labels.width}` }, values.width);
  const l = readNumber(errors, 'length', { ...limit, label: corner === null ? 'Länge von Wand B' : `Länge von ${labels.length}` }, values.length);
  const old = base && sizeOf(base);
  const cut = corner === null ? null : readCut(errors, values, { w, l, cut: old?.cut }, corner);
  const outlineSrc = source('sizeSrc', values.sizeSrc);
  const height = { cm: readNumber(errors, 'height', LIMITS.height, values.height), src: source('heightSrc', values.heightSrc) };
  if (base?.slopes.some(({ knee }) => knee.cm >= height.cm)) errors.height = 'Die Raumhöhe muss höher sein als der Kniestock der Dachschräge.';
  if (Object.keys(errors).length > 0) return { room: null, errors };

  /** @type {Room} */
  let room = { slopes: [], openings: {}, ...base, outlineSrc, height };
  if (old && old.cut?.corner !== cut?.corner && old.cut) {
    const straight = reshape(room, null, outlineSrc);
    if (straight.blocked) return { room: null, errors: { corner: innerBlocked(room, straight.blocked) } };
    room = straight.room;
  }
  const turned = !old || old.cut?.corner !== cut?.corner;
  const unchanged = old && !turned && old.w === w && old.l === l && old.cut?.w === cut?.w && old.cut?.l === cut?.l;
  if (cut && !turned) {
    room = { ...room, outline: unchanged ? room.outline : outlineOf({ w, l, cut }) };
    if (old?.cut?.w !== cut.w || old?.cut?.l !== cut.l) room.cornerSrc = outlineSrc;
  } else {
    room = { ...room, outline: outlineOf({ w, l }) };
    if (cut) {
      const bent = reshape(room, cut, outlineSrc);
      if (bent.blocked) return { room: null, errors: { corner: `Hier ist ${OPENING_NAMES[room.openings[bent.blocked].type].as} im Weg.` } };
      room = bent.room;
    }
  }
  const misfit = misfitIn(room);
  if (!misfit) return { room, errors };
  const { wall, type } = room.openings[misfit.id];
  const size = sizeOf(room);
  const upright = size && wallFrame(size, wall).along[0] === 0;
  const key = misfit.problem === 'too_high' ? 'height' : upright ? 'length' : 'width';
  return { room: null, errors: { [key]: `${misfit.message} Ändere zuerst ${OPENING_NAMES[type].as}.` } };
}

/** @param {Room} room @param {string} id was an einer inneren Wand sitzt */
const innerBlocked = (room, id) => `Lösch zuerst ${OPENING_NAMES[room.openings[id].type].as} an Wand ${WALL_NAMES[room.openings[id].wall]}. Diese Wand gibt es danach nicht mehr.`;

/** Gegenstück zu readRoom. Fehlende Maße bleiben leer. @param {Room | null} room @returns {RoomValues} */
export function toRoomValues(room) {
  const size = room && sizeOf(room);
  return {
    width: size ? numberText(size.w) : '',
    length: size ? numberText(size.l) : '',
    corner: size?.cut ? String(size.cut.corner) : 'none',
    cutWidth: size?.cut ? numberText(size.cut.w) : '',
    cutLength: size?.cut ? numberText(size.cut.l) : '',
    sizeSrc: size ? room.outlineSrc ?? '' : '',
    height: room ? numberText(room.height.cm) : '',
    heightSrc: room?.height.src ?? '',
  };
}

/** Zahlen der fehlenden Ecke. Türen behalten dabei ihren gemessenen Abstand von der Ecke. @param {CornerValues} values @param {Room} room @returns {{ room: Room | null, errors: Errors }} */
export function readCorner(values, room) {
  const size = sizeOf(room);
  /** @type {Errors} */
  const errors = {};
  if (!size?.cut) return { room: null, errors };
  const cut = readCut(errors, values, size, size.cut.corner);
  if (Object.keys(errors).length > 0) return { room: null, errors };
  const same = cut.w === size.cut.w && cut.l === size.cut.l;
  const src = sourceOf(values.src);
  /** @type {Room} */
  const next = { ...room, ...(same ? {} : { outline: outlineOf({ ...size, cut }) }), ...(src ? { cornerSrc: src } : {}) };
  const misfit = misfitIn(next);
  return misfit ? { room: null, errors: { cutWidth: misfit.message } } : { room: next, errors };
}

/** @param {Room} room @returns {CornerValues} */
export function toCornerValues(room) {
  const { cutWidth, cutLength } = toRoomValues(room);
  return { cutWidth, cutLength, src: sourceOfCorner(room) };
}

/**
 * Zahlen einer Tür, eines Fensters oder eines Heizkörpers. Unveränderte Maße behalten ihre Herkunft, solange niemand eine wählt.
 * @param {OpeningValues} values @param {Room} room @param {string} id @returns {{ opening: Opening | null, errors: Errors }}
 */
export function readOpening(values, room, id) {
  const base = room.openings[id];
  /** @type {Errors} */
  const errors = {};
  const src = sourceOf(values.src);
  /** @param {'from' | 'width' | 'height' | 'sill' | 'depth'} key @param {{ label: string, min: number, max: number }} limit @param {Length} old @returns {Length} */
  const length = (key, limit, old) => {
    // Aus einer Datei können Maße außerhalb der üblichen Grenzen kommen. Unberührt bleiben sie gültig.
    const cm = values[key] === numberText(old.cm) ? old.cm : readNumber(errors, key, limit, values[key]);
    return { cm, src: src ?? old.src };
  };
  const shared = {
    from: length('from', LIMITS.from, base.from),
    width: length('width', LIMITS[`${base.type}Width`], base.width),
    height: length('height', LIMITS[`${base.type}Height`], base.height),
  };
  /** @type {Opening} */
  const opening = base.type === 'door' ? { ...base, ...shared }
    : base.type === 'window' ? { ...base, ...shared, sill: length('sill', LIMITS.sill, base.sill) }
      : { ...base, ...shared, sill: length('sill', LIMITS.radiatorSill, base.sill), depth: length('depth', LIMITS.depth, base.depth) };
  if (Object.keys(errors).length > 0) return { opening: null, errors };
  const misfit = misfitIn({ ...room, openings: { ...room.openings, [id]: opening } });
  if (misfit) return { opening: null, errors: { [misfit.problem === 'too_high' ? 'height' : 'from']: misfit.message } };
  return { opening, errors };
}

/** @param {Opening} opening @returns {OpeningValues} */
export const toOpeningValues = (opening) => ({
  from: numberText(opening.from.cm), width: numberText(opening.width.cm), height: numberText(opening.height.cm),
  sill: opening.type === 'door' ? '' : numberText(opening.sill.cm),
  depth: opening.type === 'radiator' ? numberText(opening.depth.cm) : '',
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
