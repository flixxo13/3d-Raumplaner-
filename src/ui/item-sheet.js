import { KINDS, readItem, startValues, toItemValues } from '../data/item-form.js';
import { element } from './dom.js';
import { ITEM_SOURCES, button, choiceField, showErrors, textField, valueOf } from './fields.js';

/**
 * @typedef {import('../data/contract.js').Item} Item
 * @typedef {import('../data/contract.js').Kind} Kind
 * @typedef {import('./messages.js').Message} Message
 */

/**
 * Liste aller Möbel mit Urteil, darunter die Auswahl für neue.
 * @param {HTMLElement} body
 * @param {{ id: string, name: string, message: Message | null }[]} items ohne Urteil: steht noch nicht im Zimmer
 * @param {{ onPick: (id: string) => void, onNew: (kind: Kind) => void }} actions
 */
export function fillItemList(body, items, { onPick, onNew }) {
  const list = element('div', 'list', '');
  for (const { id, name, message } of items) {
    const row = button('', () => onPick(id), 'item');
    const symbol = element('span', 'symbol', message?.symbol ?? '+');
    symbol.setAttribute('aria-hidden', 'true');
    row.dataset.tone = message?.tone ?? 'none';
    row.append(symbol, element('span', 'item-name', name), element('span', 'item-state', message?.title ?? 'Hinstellen'));
    list.append(row);
  }
  const kinds = element('div', 'kinds', '');
  for (const kind of /** @type {Kind[]} */ (Object.keys(KINDS))) kinds.append(button(KINDS[kind].name, () => onNew(kind)));
  body.replaceChildren(
    ...(items.length ? [list] : [element('p', 'note', 'Noch keine Möbel. Womit fängst du an?')]),
    element('h3', '', 'Hinzufügen'), kinds,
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
  const save = element('button', 'primary', item ? 'Übernehmen' : 'Ins Zimmer stellen');
  save.setAttribute('type', 'submit');
  const foot = element('div', 'sheet-foot', '');
  foot.append(save);

  form.append(
    textField('name', 'Name', values.name),
    sizes,
    ...(item ? [] : [element('p', 'note', 'Das sind typische Maße. Trag deine eigenen ein.')]),
    choiceField('src', values.src || !item ? 'Woher sind die Maße?' : 'Woher sind die Maße? Bisher gemischt.', ITEM_SOURCES, values.src),
    choiceField('assembled', 'Wie kommt es an seinen Platz?', [
      ['placed', 'nur hinstellen'], ['lying', 'liegend aufbauen, dann aufrichten'], ['standing', 'im Stehen aufbauen'],
    ], values.assembled),
    assembly, foot,
    ...(onRemove ? [button('Möbel löschen', onRemove, 'danger')] : []),
  );
  const update = () => { assembly.hidden = valueOf(form, 'assembled') !== 'standing'; };
  form.addEventListener('input', update);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const read = {
      name: valueOf(form, 'name'), w: valueOf(form, 'w'), d: valueOf(form, 'd'), h: valueOf(form, 'h'),
      src: valueOf(form, 'src'), assembled: valueOf(form, 'assembled'), assemblyHeight: valueOf(form, 'assemblyHeight'),
    };
    const { item: next, errors } = readItem(read, kind, item);
    showErrors(form, errors);
    if (next) onSave(next);
  });
  body.replaceChildren(form);
  update();
}
