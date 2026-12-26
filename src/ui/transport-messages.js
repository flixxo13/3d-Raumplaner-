import { RESERVE_CM } from '../core/height.js';
import { DOORS } from '../data/access-form.js';
import { numberText } from '../data/room-form.js';
import { down, format, up } from './messages.js';
import { piecesOf } from './transport-check.js';

/**
 * @typedef {import('../core/transport.js').TransportResult} TransportResult
 * @typedef {import('../core/transport.js').DoorResult} DoorResult
 * @typedef {import('../core/transport.js').Piece} Piece
 * @typedef {import('./messages.js').Message} Message
 * @typedef {import('../data/contract.js').Item} Item
 * @typedef {import('../data/contract.js').Project} Project
 */

export const WAY_UNCHECKED = 'Nicht geprüft: Treppenhaus, Aufzug, Flure und der Platz zum Drehen vor und hinter jeder Tür. '
  + 'Miss dort die engste Stelle, vor allem an Kehren und auf Treppenabsätzen. Griffe, Füße und Decken zählen beim Möbel mit.';

const LOOKS = {
  fits: { tone: 'fits', symbol: '✓', title: 'Passt durch' },
  tight: { tone: 'tight', symbol: '!', title: 'Knapp' },
  remeasure: { tone: 'remeasure', symbol: '?', title: 'Bitte nachmessen' },
  no_fit: { tone: 'no-fit', symbol: '✕', title: 'Passt nicht durch' },
  none: { tone: 'none', symbol: '–', title: 'Noch kein Urteil' },
};

/** Einzelne Teile trägt jeder, wie es passt. Eine Anleitung brauchen sie nur, wenn es knifflig ist. @param {DoorResult} result @param {Piece[]} pieces @param {boolean} inParts */
function carrying({ pose, piece }, pieces, inParts) {
  if (inParts && pose.way !== 'tilted') return '';
  const size = (/** @type {import('../core/transport.js').Side} */ side) => numberText(pieces[piece][side].cm);
  const face = `${size(pose.across)} × ${size(pose.up)} cm`;
  const how = { upright: 'Aufrecht', tipped: 'Gekippt', tilted: 'Nur schräg gekantet' }[pose.way];
  return `${how}, mit der Seite ${face} voran. Geradeaus braucht es davor und dahinter etwa ${size(pose.along)} cm Platz.`;
}

/**
 * Urteil für eine Tür.
 * @param {DoorResult} result @param {Item} item @param {Project} project @returns {Message}
 */
export function describeDoor(result, item, project) {
  const { id, verdict, rest, piece } = result;
  const pieces = piecesOf(item) ?? [];
  const inParts = Boolean(item.transportParts?.length);
  const subject = inParts ? `Teil ${piece + 1}: ` : '';
  const look = LOOKS[verdict ?? 'none'];
  const how = carrying(result, pieces, inParts);
  switch (verdict) {
    case 'fits':
      return { ...look, reason: `${subject}Mindestens ${down(rest.min)} cm Luft.`, advice: how };
    case 'tight':
      return { ...look, reason: `${subject}Im ungünstigsten Fall nur ${down(rest.min)} cm Luft. Empfohlen sind ${RESERVE_CM} cm.`, advice: how };
    case 'remeasure': {
      const door = id === 'room' ? Object.values(project.rooms)[0].entry : project.access?.[id];
      const measured = door && door !== 'none' ? { doorWidth: door.w, doorHeight: door.h, ...pieces[piece] } : null;
      const name = { doorWidth: `die Breite der ${DOORS[id]}`, doorHeight: `die Höhe der ${DOORS[id]}`,
        w: inParts ? 'die Breite des Teils' : 'die Breite des Möbels', d: inParts ? 'die Dicke des Teils' : 'die Tiefe des Möbels',
        h: inParts ? 'die Länge des Teils' : 'die Höhe des Möbels' }[rest.decisive];
      const guessed = measured?.[/** @type {keyof typeof measured} */ (rest.decisive)]?.src === 'estimated';
      return {
        ...look,
        reason: `${subject}Im ungünstigsten Fall fehlen ${up(-rest.min)} cm, im günstigsten bleiben ${down(rest.max)} cm.`,
        advice: guessed ? `Am meisten zählt ${name}. Miss nach und wähle dann „gemessen“.` : 'Miss Tür und Möbel genau nach. Bleibt es so, ist es zu knapp zum Planen.',
      };
    }
    case 'no_fit':
      return { ...look, reason: `${subject}Es fehlen etwa ${format(-rest.nominal)} cm.`, advice: inParts ? 'Lässt sich das Teil weiter zerlegen?' : 'Lässt es sich zerlegen? Dann trag die Teile ein.' };
    default:
      return {
        ...look,
        reason: `${subject}Als Kiste gerechnet fehlen etwa ${format(-rest.nominal)} cm.`,
        advice: 'Die echte Form ist schmaler als eine Kiste. Mit Drehen oder ohne Füße geht es vielleicht trotzdem. Probier es an einer ähnlichen Tür oder zerleg es.',
      };
  }
}

/** @param {readonly string[]} names */
const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} und ${names.at(-1)}`);

/**
 * Gesamturteil für den Weg durch alle Türen.
 * @param {TransportResult} result @param {Item} item @param {Project} project @returns {Message}
 */
export function describeWay(result, item, project) {
  const { verdict, missing, doors } = result;
  const look = LOOKS[verdict ?? 'none'];
  if (!piecesOf(item)) {
    return { ...look, reason: item.transportParts || item.assembled === 'placed' ? 'Es fehlt die Breite des Möbels.' : 'Es fehlt, ob es am Stück oder zerlegt getragen wird.', advice: 'Trag es unter „Maße“ ein.' };
  }
  const names = missing.map((id) => DOORS[id]);
  const gap = names.length ? `Es fehlt noch: ${list(names)}.` : '';
  const narrowest = doors.find(({ id }) => id === result.door);
  if (!narrowest) return { ...look, reason: gap || 'Auf dem Weg gibt es keine Tür, also ist nichts zu prüfen.', advice: '' };
  if (verdict === null && narrowest.verdict !== null) {
    return { ...look, reason: gap, advice: narrowest.verdict === 'fits' ? 'Die eingetragenen Türen reichen nach deinen Maßen.' : `${DOORS[narrowest.id]}: Dort ist es knapp.` };
  }
  const place = `die ${DOORS[narrowest.id]}`;
  return {
    ...look,
    reason: verdict === 'fits' ? `Passt nach deinen Maßen. Am engsten ist ${place}.` : `Entscheidend ist ${place}.`,
    advice: gap,
  };
}
