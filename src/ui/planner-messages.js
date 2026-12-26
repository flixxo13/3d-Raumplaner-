import { RESERVE_CM } from '../core/height.js';
import { DOOR_PASSAGE_CM, RADIATOR_CLEAR_CM } from '../core/place.js';
import { hasLowFront, unusualSize } from '../data/item-form.js';
import { WALL_NAMES } from '../data/room-form.js';
import { down, format, up } from './messages.js';

/**
 * @typedef {import('../core/place.js').PlaceResult} PlaceResult
 * @typedef {import('../core/place.js').Erecting} Erecting
 * @typedef {import('../core/place.js').Finding} Finding
 * @typedef {import('./messages.js').Message} Message
 * @typedef {import('../data/contract.js').Item} Item
 */

/** @type {Record<string, string>} */
const MEASURES = {
  roomHeight: 'die Raumhöhe', knee: 'der Kniestock', angle: 'die Neigung der Schräge', roomSize: 'die Länge der Wände',
  frontHeight: 'die Höhe ohne Kopfteil oder Lehne', height: 'die Höhe des Möbels', depth: 'die Tiefe des Möbels', assemblyHeight: 'die Montagehöhe',
  itemSize: 'Breite und Tiefe des Möbels', otherSize: 'die Größe der Nachbarmöbel',
  corner: 'die Länge der Wände an der inneren Ecke', radiator: 'Lage und Größe des Heizkörpers',
  doorWidth: 'die Türbreite', doorFrom: 'der Abstand der Tür von der Ecke',
};

const TITLES = { fits: 'Passt hier', tight: 'Knapp', remeasure: 'Bitte nachmessen', no_fit: 'Passt nicht' };
const LOOKS = {
  fits: { tone: 'fits', symbol: '✓' }, tight: { tone: 'tight', symbol: '!' },
  remeasure: { tone: 'remeasure', symbol: '?' }, no_fit: { tone: 'no-fit', symbol: '✕' },
  none: { tone: 'none', symbol: '–' },
};
/** Passt, aber nur mit einem Zwischenschritt. */
const DETOUR = { tone: 'tight', symbol: '!' };

/** Wo der Schrank aufgerichtet werden kann. @param {Erecting} erecting */
function detour({ where, awayCm, turned }) {
  if (where === 'here') return '';
  const way = turned ? 'quer zu dieser Stellung' : `rund ${Math.max(10, Math.round(awayCm / 10) * 10)} cm weiter`;
  return where === 'elsewhere'
    ? `Richte es ${way} auf, auf der markierten Fläche, und ${turned ? 'dreh und ' : ''}schieb es dann hierher.`
    : 'Bau es auf der markierten Fläche auf, bevor die anderen Möbel dort stehen.';
}

/** Kurz, für das Schild direkt am Möbel. @param {Finding} finding */
export function describeClash(finding) {
  if (finding.code === 'overlap') return 'Steckt ineinander';
  if (finding.code === 'outside') return `Steckt in Wand ${WALL_NAMES[finding.wall]}`;
  if (finding.code === 'radiator') return 'Steckt im Heizkörper';
  return finding.code === 'stand' && finding.sloped ? 'Steckt in der Schräge' : 'Höher als die Decke';
}

/** @param {Finding} finding @param {string} other @param {Item} item @returns {{ reason: string, advice: string }} */
function explain(finding, other, item) {
  const { code, verdict } = finding;
  if (code === 'assembly_unknown') {
    return { reason: 'Für den Aufbau im Stehen fehlt die Montagehöhe des Herstellers.', advice: 'Trag sie unter „Maße“ ein.' };
  }
  if (code === 'no_floor') {
    return {
      reason: `Zum Aufbauen braucht es etwa ${format(finding.needCm)} cm freien Boden. ${verdict ? 'Ob dafür genug Platz ist, ist nach den Maßen offen.' : 'So viel Platz habe ich hier nicht gefunden.'}`,
      advice: verdict ? 'Miss die Wände nach.' : 'Prüfe, ob es sich anders aufbauen lässt, zum Beispiel im Stehen.',
    };
  }
  const { rest } = finding;
  const missing = format(-rest.nominal);
  if (code === 'outside') return { reason: `Ragt ${missing} cm über Wand ${WALL_NAMES[finding.wall]} hinaus.`, advice: '' };
  if (code === 'radiator') return { reason: `Steckt ${missing} cm im Heizkörper.`, advice: '' };
  if (code === 'overlap') return { reason: `Steckt ${missing} cm in „${other}“.`, advice: '' };

  const place = {
    stand: finding.code === 'stand' && finding.sloped ? 'Unter der Schräge' : 'Unter der Decke',
    erect: item.assembled === 'standing' ? 'Beim Aufbauen bis zur Decke' : 'Beim Aufrichten bis zur Decke',
    door: 'Beim Öffnen der Tür',
    passage: 'Vor der Tür',
    space: 'In der Lücke',
  }[code];
  const move = finding.code === 'stand' && finding.moveCm !== null
    ? `Schieb es etwa ${Math.ceil(finding.moveCm)} cm weiter von der Schräge weg.` : '';
  const enough = code === 'passage' ? `Gerechnet mit ${DOOR_PASSAGE_CM} cm freiem Platz.` : '';

  if (code === 'erect' && verdict === 'no_fit') {
    if (item.assembled === 'standing') {
      return { reason: `Die Decke ist zu niedrig zum Aufbauen: Laut Hersteller braucht es ${format(item.assemblyHeight?.cm ?? 0)} cm, es fehlen etwa ${missing} cm.`, advice: '' };
    }
    return {
      reason: `Die Decke ist zu niedrig zum Aufrichten: Schräg gekippt braucht es ${format(Math.hypot(item.h.cm, item.d.cm))} cm Höhe, es fehlen etwa ${missing} cm.`,
      advice: 'Fertig aufgebaut könnte es hier stehen. Prüfe, ob der Hersteller einen Aufbau im Stehen erlaubt.',
    };
  }
  const low = code === 'stand' && finding.sloped && hasLowFront(item.kind) && !item.frontH
    ? 'Gerechnet ist überall mit der vollen Höhe. Trag unter „Maße“ die Höhe ohne Kopfteil oder Lehne ein.' : '';

  switch (verdict) {
    case 'fits':
      return { reason: `${place} bleiben mindestens ${down(rest.min)} cm Luft.`, advice: '' };
    case 'tight':
      return { reason: `${place} bleiben im ungünstigsten Fall nur ${down(rest.min)} cm Luft. Empfohlen sind ${RESERVE_CM} cm.`, advice: low || move || enough };
    case 'remeasure':
      return {
        reason: `${place} fehlen im ungünstigsten Fall ${up(-rest.min)} cm, im günstigsten bleiben ${down(rest.max)} cm.`,
        advice: low || `Am meisten zählt ${MEASURES[rest.decisive]}.${move ? ` Oder: ${move}` : ''}`,
      };
    default:
      return { reason: `${place} fehlen etwa ${missing} cm.`, advice: low || move || enough };
  }
}

/**
 * Kurzes Urteil für die Karte im Zimmer.
 * @param {PlaceResult} result @param {string} other @param {Item} item @param {string} front was vor Türen oder Schubladen steht @returns {Message}
 */
export function describePlace({ verdict, finding, erecting, blockedWindows, nearRadiator }, other, item, front) {
  const { reason, advice } = explain(finding, other, item);
  const unusual = unusualSize(item.kind, item.d.cm, item.h.cm);
  const byFront = front && verdict !== 'no_fit' ? `Direkt davor steht ${front}, ${item.kind === 'dresser' ? 'Schubladen' : 'Türen'} gehen vielleicht nicht ganz auf.` : '';
  // Ein Umweg beim Aufrichten hilft nur, wenn das Möbel hier auch stehen kann.
  const way = erecting && erecting.where !== 'here' && verdict !== 'no_fit' && erecting.rest.max >= 0 ? detour(erecting) : '';
  const byWindow = blockedWindows.length && verdict !== 'no_fit' ? 'Steht vor dem Fenster, es geht vielleicht nicht mehr ganz auf.' : '';
  const byRadiator = nearRadiator && verdict !== 'no_fit' ? `Steht dicht am Heizkörper. Empfohlen sind ${RADIATOR_CLEAR_CM} cm Abstand, damit die Wärme in den Raum kommt.` : '';
  const isDetour = verdict === 'fits' && way !== '';
  return {
    ...(isDetour ? DETOUR : LOOKS[verdict ?? 'none']),
    title: isDetour ? 'Passt mit Umweg' : ['overlap', 'outside', 'radiator'].includes(finding.code) ? 'Hier kein Platz' : verdict ? TITLES[verdict] : 'Noch kein Urteil',
    reason: isDetour ? 'Hier kann es stehen, lässt sich hier aber nicht sicher aufbauen.' : reason,
    advice: unusual || [way, advice, byFront, byWindow, byRadiator].filter(Boolean).join(' '),
  };
}
