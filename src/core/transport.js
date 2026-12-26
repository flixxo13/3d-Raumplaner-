import { classify } from './height.js';
import { restWithUncertainty } from './measure.js';

/**
 * Kommt ein Möbelstück durch die Türen auf dem Weg ins Zimmer?
 *
 * Jedes Stück wird als Kiste aus seinen größten Maßen gerechnet, die gerade durch die Öffnung getragen wird.
 * Ist das Möbel kleiner als die Kiste, stimmt „passt“ trotzdem. Drehen in der Tür hilft einer Kiste nicht,
 * siehe test/transport.test.js. Nicht geprüft: Platz vor und hinter der Tür, Treppenhaus, Flure.
 *
 * @typedef {import('./measure.js').Length} Length
 * @typedef {import('./measure.js').Rest} Rest
 * @typedef {import('./height.js').Verdict} Verdict
 * @typedef {{ w: Length, d: Length, h: Length }} Piece
 * @typedef {{ w: Length, h: Length }} Passage freie Breite und Höhe an der engsten Stelle, Tür offen
 * @typedef {'house' | 'flat' | 'room'} DoorId
 * @typedef {Partial<Record<DoorId, Passage | 'none'>>} Doors `none`: gibt es nicht. Fehlt eine, ist sie noch nicht erfasst.
 * @typedef {'w' | 'd' | 'h'} Side
 * @typedef {{ way: 'upright' | 'tipped' | 'tilted', across: Side, up: Side, along: Side }} Pose
 *   `across` und `up` zeigen in die Öffnung, `along` zeigt nach vorn. `tilted`: zusätzlich schräg gekantet
 * @typedef {{ verdict: Verdict, rest: Rest, pose: Pose }} PassageResult
 * @typedef {{ id: DoorId, verdict: Verdict | null, piece: number, rest: Rest, pose: Pose }} DoorResult
 * @typedef {{ verdict: Verdict | null, door: DoorId | null, piece: number, missing: DoorId[], doors: DoorResult[] }} TransportResult
 *   `door` und `piece` nennen die engste Stelle, `doors` je Tür das Stück, das dort am schlechtesten passt.
 */

export const DOOR_IDS = /** @type {const} */ (['house', 'flat', 'room']);

/** Vom bequemsten Tragen zum mühsamsten. @type {Pose[]} */
const POSES = [
  { way: 'upright', across: 'd', up: 'h', along: 'w' },
  { way: 'upright', across: 'w', up: 'h', along: 'd' },
  { way: 'tipped', across: 'd', up: 'w', along: 'h' },
  { way: 'tipped', across: 'w', up: 'd', along: 'h' },
  { way: 'tipped', across: 'h', up: 'w', along: 'd' },
  { way: 'tipped', across: 'h', up: 'd', along: 'w' },
  { way: 'tilted', across: 'd', up: 'h', along: 'w' },
  { way: 'tilted', across: 'd', up: 'w', along: 'h' },
  { way: 'tilted', across: 'w', up: 'h', along: 'd' },
];

/**
 * Luft, wenn der Querschnitt `a` × `b` im besten Winkel schräg durch die Öffnung geht. Die Luft in der Breite und die in
 * der Höhe sind über den Winkel je eine nach unten gewölbte Kurve. Die kleinere von beiden ist deshalb am größten,
 * wenn beide gleich sind, oder gerade stehend oder liegend.
 * @param {number} a @param {number} b @param {number} width @param {number} height
 */
function tiltedAir(a, b, width, height) {
  const air = (/** @type {number} */ angle) => {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    return Math.min(width - a * cos - b * sin, height - a * sin - b * cos);
  };
  const equal = Math.PI / 4 + Math.asin((width - height) / (Math.SQRT2 * (b - a)));
  const straight = Math.max(air(0), air(Math.PI / 2));
  return equal > 0 && equal < Math.PI / 2 ? Math.max(straight, air(equal)) : straight;
}

/** @param {Piece} piece @param {Passage} passage @returns {PassageResult} */
export function checkPassage({ w, d, h }, passage) {
  const measures = { w, d, h, doorWidth: passage.w, doorHeight: passage.h };
  const results = POSES.map((pose) => {
    const rest = restWithUncertainty(measures, (v) => (pose.way === 'tilted'
      ? tiltedAir(v[pose.across], v[pose.up], v.doorWidth, v.doorHeight)
      : Math.min(v.doorWidth - v[pose.across], v.doorHeight - v[pose.up])));
    return { pose, rest, verdict: classify(rest) };
  });
  // Die bequemste Art, die das beste Urteil erreicht. Passt keine, die mit dem kleinsten Fehlbetrag.
  const best = Math.min(...results.map(({ verdict }) => ORDER.indexOf(verdict)));
  const reached = results.filter(({ verdict }) => ORDER.indexOf(verdict) === best);
  if (ORDER[best] === 'fits') return reached[0];
  return reached.reduce((most, next) => (next.rest.min > most.rest.min + 1e-6 ? next : most));
}

const ORDER = /** @type {Verdict[]} */ (['fits', 'tight', 'remeasure', 'no_fit']);
/** Wie bei der Prüfung am Platz: Kein Urteil wiegt schwerer als „knapp“. */
const SEVERITY = /** @type {(Verdict | null)[]} */ (['no_fit', 'remeasure', null, 'tight', 'fits']);

/** @template {{ verdict: Verdict | null, rest: Rest }} T @param {T[]} results @returns {T} */
const worst = (results) => results.reduce((low, next) => {
  const difference = SEVERITY.indexOf(next.verdict) - SEVERITY.indexOf(low.verdict);
  return difference < 0 || (difference === 0 && next.rest.min < low.rest.min) ? next : low;
});

/**
 * @param {Piece[] | null} pieces alle Stücke, die getragen werden. `null`: noch nicht bekannt
 * @param {Doors} doors
 * @param {boolean} isBox Sieht das Möbel wirklich wie eine Kiste aus? Ein Sofa oder Stuhl kann sich durch eine Tür winden,
 *   durch die seine Kiste nicht passt. Dann gibt es statt „passt nicht“ kein Urteil.
 * @returns {TransportResult}
 */
export function checkTransport(pieces, doors, isBox) {
  const missing = DOOR_IDS.filter((id) => doors[id] === undefined);
  if (!pieces || pieces.length === 0) return { verdict: null, door: null, piece: 0, missing, doors: [] };
  const checked = DOOR_IDS.flatMap((id) => {
    const passage = doors[id];
    if (!passage || passage === 'none') return [];
    return [worst(pieces.map((piece, index) => {
      const result = checkPassage(piece, passage);
      const verdict = result.verdict === 'no_fit' && !isBox ? null : result.verdict;
      return { ...result, id, verdict, piece: index };
    }))];
  });
  if (checked.length === 0) return { verdict: null, door: null, piece: 0, missing, doors: [] };
  const narrowest = worst(checked);
  const isOpen = missing.length > 0 && (narrowest.verdict === 'fits' || narrowest.verdict === 'tight');
  return { verdict: isOpen ? null : narrowest.verdict, door: narrowest.id, piece: narrowest.piece, missing, doors: checked };
}
