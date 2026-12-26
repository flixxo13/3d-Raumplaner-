import { readLength } from './form.js';
import { ASK_SOURCE, numberText } from './room-form.js';

/**
 * @typedef {import('./contract.js').Item} Item
 * @typedef {import('./contract.js').Kind} Kind
 * @typedef {'name' | 'w' | 'd' | 'h' | 'frontH' | 'src' | 'assembled' | 'assemblyHeight'} ItemField
 * @typedef {{ h: string, w: string, d: string }} PartValues Länge, Breite, Dicke
 * @typedef {Record<ItemField, string> & { carried: string, parts: PartValues[], partsSrc: string }} ItemValues
 *   `carried`: `whole`, `parts` oder leer, solange es niemand gesagt hat
 * @typedef {Record<string, string>} Errors Schlüssel wie `w` oder `parts.0.h`
 */

/**
 * Möbelarten mit typischen Maßen. Sie sind nur ein Startwert und gelten deshalb als geschätzt.
 * @type {Record<Kind, { name: string, w: number, d: number, h: number, assembled: Item['assembled'],
 *   frontH?: number, most: { d: number, h: number } }>}
 * `frontH`: Höhe ohne Kopfteil oder Lehne. `most`: Darüber ist ein Maß so ungewöhnlich, dass ein Hinweis kommt (Annahme).
 */
export const KINDS = {
  wardrobe: { name: 'Schrank', w: 150, d: 60, h: 200, assembled: 'lying', most: { d: 100, h: 300 } },
  shelf: { name: 'Regal', w: 80, d: 30, h: 200, assembled: 'lying', most: { d: 80, h: 300 } },
  dresser: { name: 'Kommode', w: 100, d: 45, h: 80, assembled: 'placed', most: { d: 80, h: 160 } },
  bed: { name: 'Bett', w: 160, d: 210, h: 90, assembled: 'placed', frontH: 50, most: { d: 240, h: 150 } },
  sofa: { name: 'Sofa', w: 200, d: 90, h: 85, assembled: 'placed', frontH: 60, most: { d: 250, h: 130 } },
  table: { name: 'Tisch', w: 140, d: 80, h: 75, assembled: 'placed', most: { d: 200, h: 120 } },
  chair: { name: 'Stuhl', w: 45, d: 50, h: 90, assembled: 'placed', most: { d: 100, h: 140 } },
  box: { name: 'Anderes', w: 60, d: 60, h: 60, assembled: 'placed', most: { d: 400, h: 400 } },
};

const LIMITS = {
  w: { label: 'Breite', min: 5, max: 600 },
  d: { label: 'Tiefe', min: 5, max: 400 },
  h: { label: 'Höhe', min: 2, max: 400 },
  frontH: { label: 'Höhe ohne Kopfteil oder Lehne', min: 2, max: 400 },
  assemblyHeight: { label: 'Montagehöhe', min: 30, max: 500 },
};
const PART_LIMITS = {
  h: { label: 'Länge', min: 1, max: 600 },
  w: { label: 'Breite', min: 1, max: 600 },
  d: { label: 'Dicke', min: 1, max: 400 },
};
export const MAX_PARTS = 20;
const sources = /** @type {const} */ (['measured', 'spec', 'estimated']);

/** Bett und Sofa sind nur hinten hoch. @param {Kind | undefined} kind */
export const hasLowFront = (kind) => kind === 'bed' || kind === 'sofa';

/**
 * Hinweis auf ein Maß, das für diese Möbelart kaum stimmen kann. Leer, wenn nichts auffällt. Verbietet nichts.
 * Ohne Art kommt das Möbel aus dem Umzugs-Check, dort sind es Schränke. @param {Kind | undefined} kind @param {number} d @param {number} h
 */
export function unusualSize(kind, d, h) {
  const { most } = KINDS[kind ?? 'wardrobe'];
  if (d > most.d) return `Tiefe ${numberText(d)} cm ist ungewöhnlich viel. Sind Breite und Tiefe vertauscht?`;
  if (h > most.h) return `Höhe ${numberText(h)} cm ist ungewöhnlich viel. Stimmt das Maß?`;
  return '';
}

/** @param {Kind} kind @returns {ItemValues} */
export function startValues(kind) {
  const { name, w, d, h, frontH, assembled } = KINDS[kind];
  return { name, w: String(w), d: String(d), h: String(h), frontH: frontH ? String(frontH) : '', src: 'estimated', assembled, assemblyHeight: '',
    carried: assembled === 'placed' ? 'whole' : '', parts: [], partsSrc: '' };
}

/** @param {ItemValues} values @param {Kind | undefined} kind @param {Item | null} base @returns {{ item: Item | null, errors: Errors }} */
export function readItem(values, kind, base) {
  /** @type {Errors} */
  const errors = {};
  const name = values.name.trim();
  if (name === '') errors.name = 'Bitte gib dem Möbelstück einen Namen.';
  else if ([...name].length > 100) errors.name = 'Der Name darf höchstens 100 Zeichen haben.';

  const chosen = sources.find((src) => src === values.src);
  /** @param {'w' | 'd' | 'h' | 'frontH'} field @returns {import('./contract.js').Length} */
  const length = (field) => {
    const result = readLength(LIMITS[field], values[field]);
    if ('error' in result) {
      errors[field] = result.error;
      return { cm: NaN, src: 'estimated' };
    }
    // Ohne neue Auswahl behält ein unverändertes Maß seine eigene Herkunft.
    const before = base?.[field];
    const src = chosen ?? (before?.cm === result.cm ? before.src : undefined);
    if (!src) errors.src = ASK_SOURCE;
    return { cm: result.cm, src: src ?? 'estimated' };
  };
  const [w, d, h] = [length('w'), length('d'), length('h')];

  const frontH = hasLowFront(kind) && values.frontH.trim() !== '' ? length('frontH') : undefined;
  if (frontH && frontH.cm > h.cm) errors.frontH = 'Kann nicht höher sein als das ganze Möbelstück.';

  const assembled = (/** @type {const} */ (['lying', 'standing', 'placed'])).find((option) => option === values.assembled);
  if (!assembled) errors.assembled = 'Bitte wähle, wie das Möbelstück aufgebaut wird.';

  let assemblyHeight = base?.assemblyHeight;
  if (assembled === 'standing') {
    if (values.assemblyHeight.trim() === '') assemblyHeight = undefined;
    else {
      const result = readLength(LIMITS.assemblyHeight, values.assemblyHeight);
      if ('error' in result) errors.assemblyHeight = result.error;
      else if (result.cm < h.cm) errors.assemblyHeight = 'Die Montagehöhe kann nicht kleiner sein als das Möbelstück.';
      else if (assemblyHeight?.cm !== result.cm) assemblyHeight = { cm: result.cm, src: 'spec' };
    }
  } else if (assemblyHeight && assemblyHeight.cm < h.cm) {
    assemblyHeight = undefined; // Unsichtbar und veraltet, wie im Umzugs-Check.
  }

  let transportParts = base?.transportParts;
  if (values.carried === 'whole') transportParts = [];
  else if (values.carried === 'parts') transportParts = readParts(values, base?.transportParts ?? [], errors);

  if (Object.keys(errors).length > 0 || !assembled) return { item: null, errors };
  return {
    errors,
    item: { name, ...(kind ? { kind } : {}), w, d, h, ...(frontH ? { frontH } : {}), assembled, ...(assemblyHeight ? { assemblyHeight } : {}),
      ...(transportParts ? { transportParts } : {}) },
  };
}

/** @param {ItemValues} values @param {import('./contract.js').Piece[]} before @param {Errors} errors @returns {import('./contract.js').Piece[]} */
function readParts({ parts, partsSrc }, before, errors) {
  const chosen = sources.find((src) => src === partsSrc);
  if (parts.length === 0) errors.carried = 'Trag mindestens das größte Teil ein.';
  return parts.map((part, i) => {
    /** @param {'w' | 'd' | 'h'} side @returns {import('./contract.js').Length} */
    const length = (side) => {
      const result = readLength(PART_LIMITS[side], part[side]);
      if ('error' in result) {
        errors[`parts.${i}.${side}`] = result.error;
        return { cm: NaN, src: 'estimated' };
      }
      const old = before[i]?.[side];
      const src = chosen ?? (old?.cm === result.cm ? old.src : undefined);
      if (!src) errors.partsSrc = ASK_SOURCE;
      return { cm: result.cm, src: src ?? 'estimated' };
    };
    return { w: length('w'), d: length('d'), h: length('h') };
  });
}

/** Gegenstück zu readItem. @param {Item} item @returns {ItemValues} */
export function toItemValues({ name, w, d, h, frontH, assembled, assemblyHeight, transportParts }) {
  const same = d.src === h.src && (!w || w.src === d.src) && (!frontH || frontH.src === d.src);
  const partSources = new Set((transportParts ?? []).flatMap((part) => [part.w.src, part.d.src, part.h.src]));
  return {
    name, w: w ? numberText(w.cm) : '', d: numberText(d.cm), h: numberText(h.cm), frontH: frontH ? numberText(frontH.cm) : '',
    src: same ? d.src : '', assembled, assemblyHeight: assemblyHeight ? numberText(assemblyHeight.cm) : '',
    carried: transportParts ? (transportParts.length ? 'parts' : 'whole') : '',
    parts: (transportParts ?? []).map((part) => ({ h: numberText(part.h.cm), w: numberText(part.w.cm), d: numberText(part.d.cm) })),
    partsSrc: partSources.size === 1 ? [...partSources][0] : '',
  };
}

/** Gleiche Namen bekommen in der Anzeige eine Nummer. Die Daten bleiben, wie sie sind. @param {Record<string, Item>} items @returns {Record<string, string>} */
export function displayNames(items) {
  const entries = Object.entries(items);
  const taken = new Set(entries.map(([, { name }]) => name));
  /** @type {Record<string, number>} */
  const counters = Object.create(null);
  return Object.fromEntries(entries.map(([id, { name }]) => {
    if (entries.filter(([, item]) => item.name === name).length < 2) return [id, name];
    let label;
    do {
      counters[name] = (counters[name] ?? 0) + 1;
      label = `${name} ${counters[name]}`;
    } while (taken.has(label));
    return [id, label];
  }));
}
