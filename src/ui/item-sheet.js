import { KINDS, MAX_PARTS, hasLowFront, readItem, startValues, toItemValues, unusualSize } from '../data/item-form.js';
import { parseNumber } from '../data/form.js';
import { element } from './dom.js';
import { ITEM_SOURCES, button, choiceField, showErrors, textField, valueOf } from './fields.js';

/**
 * @typedef {import('../data/contract.js').Item} Item
 * @typedef {import('../data/contract.js').Kind} Kind
 * @typedef {import('./messages.js').Message} Message
 */

const UNCHECKED = 'Nicht geprüft: Treppenhaus, Flure, Platz zum Drehen vor den Türen, Heizkörper, Lampen, Balken und Dachfenster. '
  + 'Türen und Schubladen von Möbeln und Fenster nur als Hinweis. Planungshilfe auf Basis deiner Maße, bitte vor Kauf und Aufbau nachmessen.';

/**
 * Oben die Türen, dann alle Möbel mit beiden Urteilen, darunter die Auswahl für neue.
 * @param {HTMLElement} body
 * @param {{ id: string, name: string, size: string, way: Message, message: Message | null }[]} items ohne Urteil: steht noch nicht im Zimmer
 * @param {{ doors: string, onDoors: () => void, onPick: (id: string) => void, onNew: (kind: Kind) => void }} options `doors`: kurzer Stand der Türen
 */
export function fillItemList(body, items, { doors, onDoors, onPick, onNew }) {
  const list = element('div', 'list', '');
  for (const { id, name, size, way, message } of items) {
    const row = button('', () => onPick(id), 'item');
    const symbol = element('span', 'symbol', message?.symbol ?? '+');
    symbol.setAttribute('aria-hidden', 'true');
    const label = element('span', 'item-name', name);
    const byWay = element('small', 'item-way', `Weg: ${way.symbol} ${way.title}`);
    byWay.dataset.tone = way.tone;
    label.append(element('small', '', size), byWay);
    row.dataset.tone = message?.tone ?? 'none';
    row.append(symbol, label, element('span', 'item-state', message?.title ?? 'Hinstellen'));
    list.append(row);
  }
  const kinds = element('div', 'kinds', '');
  for (const kind of /** @type {Kind[]} */ (Object.keys(KINDS))) kinds.append(button(KINDS[kind].name, () => onNew(kind)));
  const toDoors = button('', onDoors, 'item');
  const about = element('span', 'item-name', 'Türen auf dem Weg');
  about.append(element('small', '', doors));
  toDoors.append(about, element('span', '', 'Ändern'));
  body.replaceChildren(
    toDoors, element('h3', '', 'Deine Möbel'),
    ...(items.length ? [list] : [element('p', 'note', 'Noch keine Möbel. Womit fängst du an?')]),
    element('h3', '', 'Hinzufügen'), kinds,
    element('p', 'note', UNCHECKED),
  );
}

/**
 * Formular für ein Möbelstück.
 * @param {HTMLElement} body
 * @param {{ kind: Kind | undefined, item: Item | null, onSave: (item: Item) => void, onRemove?: () => void }} options `item` null: neu anlegen
 */
export function fillItemForm(body, { kind, item, onSave, onRemove }) {
  const values = item ? toItemValues(item) : startValues(kind ?? 'box');
  const form = document.createElement('form');
  form.autocomplete = 'off';
  form.noValidate = true;
  const sizes = element('div', 'triple', '');
  sizes.append(textField('w', 'Breite', values.w, { unit: 'cm' }), textField('d', 'Tiefe', values.d, { unit: 'cm' }), textField('h', 'Höhe', values.h, { unit: 'cm' }));
  const assembly = textField('assemblyHeight', 'Montagehöhe laut Hersteller', values.assemblyHeight, {
    unit: 'cm', hint: 'Raumhöhe, die laut Anleitung zum Aufbauen nötig ist. Ohne sie gibt es kein Urteil.',
  });
  const warning = element('p', 'note warning', '');
  warning.setAttribute('role', 'status');
  const partsBox = element('div', '', '');
  const partFields = element('div', '', '');
  const addPart = button('+ Weiteres Teil', () => showParts([...readParts(), { h: '', w: '', d: '' }]), 'add-part');
  partsBox.append(
    element('p', 'note', 'Trag die größten Teile oder Pakete ein, samt Verpackung. Trag für dünnere Teile als 1 cm eine 1 ein.'), partFields, addPart,
    choiceField('partsSrc', values.partsSrc || values.parts.length === 0 ? 'Woher sind die Maße der Teile?' : 'Woher sind die Maße der Teile? Bisher gemischt.', ITEM_SOURCES, values.partsSrc),
  );
  const readParts = () => [...partFields.children].map((_, i) => ({
    h: valueOf(partFields, `parts.${i}.h`), w: valueOf(partFields, `parts.${i}.w`), d: valueOf(partFields, `parts.${i}.d`),
  }));
  /** @param {import('../data/item-form.js').PartValues[]} parts */
  function showParts(parts) {
    partFields.replaceChildren(...parts.map((part, i) => {
      const box = element('section', 'block', '');
      const head = element('div', 'block-head', '');
      head.append(element('h3', '', `Teil ${i + 1}`),
        ...(parts.length > 1 ? [button('Entfernen', () => showParts(readParts().filter((_, other) => other !== i)))] : []));
      const row = element('div', 'triple', '');
      row.append(textField(`parts.${i}.h`, 'Länge', part.h, { unit: 'cm' }), textField(`parts.${i}.w`, 'Breite', part.w, { unit: 'cm' }), textField(`parts.${i}.d`, 'Dicke', part.d, { unit: 'cm' }));
      box.append(head, row);
      return box;
    }));
    addPart.hidden = parts.length >= MAX_PARTS;
  }
  showParts(values.parts.length ? values.parts : [{ h: '', w: '', d: '' }]);
  const save = element('button', 'primary', item ? 'Übernehmen' : 'Ins Zimmer stellen');
  save.setAttribute('type', 'submit');
  const foot = element('div', 'sheet-foot', '');
  foot.append(save);

  form.append(
    textField('name', 'Name', values.name),
    sizes, warning,
    ...(hasLowFront(kind) ? [textField('frontH', kind === 'bed' ? 'Höhe ohne Kopfteil' : 'Höhe ohne Rückenlehne', values.frontH, {
      unit: 'cm', hint: 'Bis zur höchsten Stelle davor. Unter einer Schräge zählt das.',
    })] : []),
    ...(item ? [] : [element('p', 'note', 'Das sind typische Maße. Trag deine eigenen ein.')]),
    choiceField('src', values.src || !item ? 'Woher sind die Maße?' : 'Woher sind die Maße? Bisher gemischt.', ITEM_SOURCES, values.src),
    choiceField('assembled', 'Wie kommt es an seinen Platz?', [
      ['placed', 'nur hinstellen'], ['lying', 'liegend aufbauen, dann aufrichten'], ['standing', 'im Stehen aufbauen'],
    ], values.assembled),
    assembly,
    choiceField('carried', 'Wie wird es ins Haus getragen?', [['whole', 'am Stück'], ['parts', 'zerlegt']], values.carried || (values.assembled === 'placed' ? 'whole' : '')),
    partsBox, foot,
    ...(onRemove ? [button('Möbel löschen', onRemove, 'danger')] : []),
  );
  const update = () => {
    assembly.hidden = valueOf(form, 'assembled') !== 'standing';
    partsBox.hidden = valueOf(form, 'carried') !== 'parts';
    warning.textContent = unusualSize(kind, parseNumber(valueOf(form, 'd')) ?? 0, parseNumber(valueOf(form, 'h')) ?? 0);
  };
  form.addEventListener('input', update);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const read = {
      name: valueOf(form, 'name'), w: valueOf(form, 'w'), d: valueOf(form, 'd'), h: valueOf(form, 'h'), frontH: valueOf(form, 'frontH'),
      src: valueOf(form, 'src'), assembled: valueOf(form, 'assembled'), assemblyHeight: valueOf(form, 'assemblyHeight'),
      carried: valueOf(form, 'carried'), parts: readParts(), partsSrc: valueOf(form, 'partsSrc'),
    };
    const { item: next, errors } = readItem(read, kind, item);
    showErrors(form, errors);
    if (next) onSave(next);
  });
  body.replaceChildren(form);
  update();
}
