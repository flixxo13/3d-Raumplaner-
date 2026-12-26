import { readLength } from './form.js';
import { ASK_SOURCE, numberText } from './room-form.js';

/**
 * @typedef {import('./contract.js').Item} Item
 * @typedef {import('./contract.js').Kind} Kind
 * @typedef {'name' | 'w' | 'd' | 'h' | 'src' | 'assembled' | 'assemblyHeight'} ItemField
 * @typedef {Record<ItemField, string>} ItemValues
 */

/**
 * Möbelarten mit typischen Maßen. Sie sind nur ein Startwert und gelten deshalb als geschätzt.
 * @type {Record<Kind, { name: string, w: number, d: number, h: number, assembled: Item['assembled'] }>}
 */
export const KINDS = {
  wardrobe: { name: 'Schrank', w: 150, d: 60, h: 200, assembled: 'lying' },
  shelf: { name: 'Regal', w: 80, d: 30, h: 200, assembled: 'lying' },
  dresser: { name: 'Kommode', w: 100, d: 45, h: 80, assembled: 'placed' },
  bed: { name: 'Bett', w: 160, d: 210, h: 90, assembled: 'placed' },
  sofa: { name: 'Sofa', w: 200, d: 90, h: 85, assembled: 'placed' },
  table: { name: 'Tisch', w: 140, d: 80, h: 75, assembled: 'placed' },
  chair: { name: 'Stuhl', w: 45, d: 50, h: 90, assembled: 'placed' },
  box: { name: 'Anderes', w: 60, d: 60, h: 60, assembled: 'placed' },
};

const LIMITS = {
  w: { label: 'Breite', min: 5, max: 600 },
  d: { label: 'Tiefe', min: 5, max: 400 },
  h: { label: 'Höhe', min: 2, max: 400 },
  assemblyHeight: { label: 'Montagehöhe', min: 30, max: 500 },
};

/** @param {Kind} kind @returns {ItemValues} */
export function startValues(kind) {
  const { name, w, d, h, assembled } = KINDS[kind];
  return { name, w: String(w), d: String(d), h: String(h), src: 'estimated', assembled, assemblyHeight: '' };
}

/** @param {ItemValues} values @param {Kind | undefined} kind @param {Item | null} base @returns {{ item: Item | null, errors: Partial<Record<ItemField, string>> }} */
export function readItem(values, kind, base) {
  /** @type {Partial<Record<ItemField, string>>} */
  const errors = {};
  const name = values.name.trim();
  if (name === '') errors.name = 'Bitte gib dem Möbelstück einen Namen.';
  else if ([...name].length > 100) errors.name = 'Der Name darf höchstens 100 Zeichen haben.';

  const chosen = (/** @type {const} */ (['measured', 'spec', 'estimated'])).find((src) => src === values.src);
  /** @param {'w' | 'd' | 'h'} field @returns {import('./contract.js').Length} */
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

  if (Object.keys(errors).length > 0 || !assembled) return { item: null, errors };
  return {
    errors,
    item: { name, ...(kind ? { kind } : {}), w, d, h, assembled, ...(assemblyHeight ? { assemblyHeight } : {}) },
  };
}

/** Gegenstück zu readItem. @param {Item} item @returns {ItemValues} */
export function toItemValues({ name, w, d, h, assembled, assemblyHeight }) {
  const same = d.src === h.src && (!w || w.src === d.src);
  return {
    name, w: w ? numberText(w.cm) : '', d: numberText(d.cm), h: numberText(h.cm),
    src: same ? d.src : '', assembled, assemblyHeight: assemblyHeight ? numberText(assemblyHeight.cm) : '',
  };
}
