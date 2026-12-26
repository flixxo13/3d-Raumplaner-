import { FLOAT_NOISE_CM, RESERVE_CM } from '../core/height.js';
import { LENGTH_UNCERTAINTY_CM } from '../core/measure.js';

/**
 * @typedef {import('../core/height.js').HeightResult} HeightResult
 * @typedef {{ tone: string, symbol: string, title: string, reason: string, advice: string }} Message
 */

/** @type {Record<string, string>} */
const MEASURE_NAMES = {
  roomHeight: 'die Raumhöhe',
  height: 'die Höhe des Schranks',
  depth: 'die Tiefe des Schranks',
  assemblyHeight: 'die Montagehöhe',
};

/**
 * Rundet auf 0,1 cm ab, damit der angezeigte Rest nie besser aussieht als der gerechnete.
 * @param {number} cm
 */
export const down = (cm) => format(Math.floor((cm + FLOAT_NOISE_CM) * 10) / 10);

/** Rundet auf 0,1 cm auf, damit ein Fehlbetrag nie zu klein aussieht. @param {number} cm */
export const up = (cm) => format(Math.ceil((cm - FLOAT_NOISE_CM) * 10) / 10);

/** @param {number} cm */
export const format = (cm) => cm.toFixed(1).replace('.', ',').replace(/^-0,0$/, '0,0');

/**
 * @param {HeightResult} result
 * @param {import('../data/contract.js').Room} room
 * @param {import('../data/contract.js').Item} item
 * @returns {Message}
 */
export function describe({ verdict, rule, rest, decisive, standing }, room, item) {
  const action = { tilt: 'Beim Aufrichten', assembly: 'Beim Aufbau im Stehen', standing: 'Im Stehen' }[rule];
  const measure = MEASURE_NAMES[decisive];

  switch (verdict) {
    case 'fits': {
      const used = rule === 'tilt' ? [room.height, item.h, item.d] : [room.height, item.assemblyHeight];
      const tolerance = used.some((m) => m?.src === 'estimated')
        ? `Eingerechnet ist, dass geschätzte Maße um ${LENGTH_UNCERTAINTY_CM.estimated} cm abweichen können.`
        : 'Kleine Abweichungen beim Messen sind eingerechnet.';
      return {
        tone: 'fits', symbol: '✓', title: 'Höhe passt',
        reason: `${action} bleiben nach deinen Maßen mindestens ${down(rest.min)} cm Luft. ${tolerance}`,
        advice: '',
      };
    }
    case 'tight':
      return {
        tone: 'tight', symbol: '!', title: 'Höhe knapp',
        reason: `${action} bleiben im ungünstigsten Fall nur ${down(rest.min)} cm Luft. Empfohlen sind ${RESERVE_CM} cm.`,
        advice: 'Miss vor dem Aufbau an der niedrigsten Stelle der Decke nach, auch unter Lampen und Balken.',
      };
    case 'remeasure': {
      const measures = { roomHeight: room.height, height: item.h, depth: item.d, assemblyHeight: item.assemblyHeight };
      const known = measures[/** @type {keyof typeof measures} */ (decisive)]?.src !== 'estimated';
      return {
        tone: 'remeasure', symbol: '?', title: 'Bitte nachmessen',
        reason: `${action} fehlen im ungünstigsten Fall ${up(-rest.min)} cm, im günstigsten bleiben ${down(rest.max)} cm Luft.`,
        advice: known
          ? `Am meisten zählt ${measure}. Miss genau nach. Bleibt das Ergebnis so, ist es zu knapp zum Planen.`
          : `Am meisten zählt ${measure}. Miss nach und wähle dann „gemessen“.`,
      };
    }
    case 'no_fit':
      return {
        tone: 'no-fit', symbol: '✕', title: 'Höhe passt nicht',
        reason: `${action} fehlen nach deinen Maßen etwa ${format(-rest.nominal)} cm.`,
        advice: rule !== 'standing' && standing !== 'no_fit'
          ? standing === 'remeasure'
            ? 'Ob er fertig aufgebaut unter die Decke passt, ist nach den Maßen offen.'
            : 'Stehen könnte er hier, er lässt sich nur so nicht aufbauen. Prüfe, ob der Hersteller einen Aufbau im Stehen erlaubt.'
          : '',
      };
    default:
      return {
        tone: 'none', symbol: '–', title: 'Noch kein Urteil',
        reason: 'Für den Aufbau im Stehen braucht man Platz über dem Schrank. Wie viel, weiß nur der Hersteller.',
        advice: 'Such in der Aufbauanleitung die nötige Raumhöhe und trag sie als Montagehöhe ein.',
      };
  }
}

/** Die Höhenprüfung gilt nur für flache Decken. @type {Message} */
export const SLOPED_ROOM = {
  tone: 'none', symbol: '–', title: 'Noch kein Urteil',
  reason: 'Dieser Raum hat eine Dachschräge. Diese Seite prüft nur flache Decken.',
  advice: 'Öffne oben „Eigenes Zimmer in 3D planen“, dort wird die Schräge mitgeprüft.',
};

const SOURCE_NAMES = { measured: 'gemessen', spec: 'Hersteller', estimated: 'geschätzt' };

/**
 * Vorschau vor dem Laden einer Datei.
 * @param {import('../data/contract.js').Project} project
 * @param {{ roomId: string, itemId?: string }} shown
 * @returns {string[]}
 */
export function describeProject({ rooms, items }, { roomId, itemId }) {
  const length = (/** @type {import('../core/measure.js').Length} */ { cm, src }) =>
    `${String(cm).replace('.', ',')} cm (${SOURCE_NAMES[src]})`;
  const lines = [`Raumhöhe: ${length(rooms[roomId].height)}`];
  if (itemId !== undefined) {
    const item = items[itemId];
    lines.push(`${item.name}: Höhe ${length(item.h)}, Tiefe ${length(item.d)}`);
  }
  const roomCount = Object.keys(rooms).length;
  const itemCount = Object.keys(items).length;
  if (roomCount > 1 || itemCount > 1) {
    lines.push(`Insgesamt ${roomCount} ${roomCount === 1 ? 'Raum' : 'Räume'} und ${itemCount} ${itemCount === 1 ? 'Möbelstück' : 'Möbelstücke'}. `
      + 'Diese Seite zeigt davon einen Raum und ein Möbelstück, der Rest bleibt erhalten.');
  }
  return lines;
}
