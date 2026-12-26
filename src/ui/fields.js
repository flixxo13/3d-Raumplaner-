import { element } from './dom.js';

let nextId = 0;

/**
 * Formularfelder aus Daten. Jedes Feld trägt seinen Schlüssel in `data-key`, darüber finden
 * Auslesen und Fehlermeldungen es wieder.
 */

/** @param {string} key @param {HTMLElement[]} children @param {string} [tag] */
function field(key, children, tag = 'div') {
  const box = element(tag, 'field', '');
  box.dataset.key = key;
  const error = element('p', 'error', '');
  error.id = `field-${++nextId}-error`;
  error.hidden = true;
  box.append(...children, error);
  return box;
}

/** @param {string} key @param {string} label @param {string} value @param {{ unit?: string, hint?: string }} [options] */
export function textField(key, label, value, { unit = '', hint = '' } = {}) {
  const input = document.createElement('input');
  input.id = `field-${++nextId}`;
  input.type = 'text';
  input.value = value;
  input.autocomplete = 'off';
  if (unit) input.inputMode = 'decimal';
  const name = document.createElement('label');
  name.htmlFor = input.id;
  name.textContent = label;
  const row = element('div', 'input', '');
  row.append(input);
  if (unit) {
    const mark = element('span', '', unit);
    mark.setAttribute('aria-hidden', 'true');
    row.append(mark);
  }
  const box = field(key, [name, ...(hint ? [element('p', 'note', hint)] : []), row]);
  input.setAttribute('aria-describedby', box.lastElementChild?.id ?? '');
  return box;
}

/** @param {string} key @param {string} label @param {readonly (readonly [string, string])[]} options Wert und Beschriftung @param {string} value */
export function choiceField(key, label, options, value) {
  const choices = element('div', 'choices', '');
  const name = `field-${++nextId}`;
  for (const [option, text] of options) {
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = name;
    input.value = option;
    input.checked = option === value;
    const wrap = document.createElement('label');
    wrap.append(input, element('span', '', text));
    choices.append(wrap);
  }
  return field(key, [element('legend', '', label), choices], 'fieldset');
}

/** Wert eines Feldes, leer wenn es fehlt oder nichts gewählt ist. @param {ParentNode} root @param {string} key */
export function valueOf(root, key) {
  const box = root.querySelector(`[data-key="${CSS.escape(key)}"]`);
  const input = box?.querySelector('input:checked') ?? box?.querySelector('input[type="text"]');
  return input instanceof HTMLInputElement ? input.value : '';
}

/** Zeigt Fehler an ihren Feldern und springt zum ersten. @param {HTMLElement} root @param {Record<string, string | undefined>} errors */
export function showErrors(root, errors) {
  /** @type {HTMLElement | null} */
  let first = null;
  for (const box of /** @type {NodeListOf<HTMLElement>} */ (root.querySelectorAll('[data-key]'))) {
    const message = errors[box.dataset.key ?? ''] ?? '';
    const error = /** @type {HTMLElement} */ (box.lastElementChild);
    error.textContent = message;
    error.hidden = message === '';
    for (const input of box.querySelectorAll('input')) {
      if (message) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
    if (message) first ??= box;
  }
  /** @type {HTMLElement | null | undefined} */ (first?.querySelector('input'))?.focus({ preventScroll: true });
  first?.scrollIntoView({ block: 'center' });
}

/** @param {string} text @param {() => void} onClick @param {string} [className] */
export function button(text, onClick, className = '') {
  const node = document.createElement('button');
  node.type = 'button';
  node.className = className;
  node.textContent = text;
  node.addEventListener('click', onClick);
  return node;
}

export const SOURCES = /** @type {const} */ ([['measured', 'gemessen'], ['estimated', 'geschätzt']]);
export const ITEM_SOURCES = /** @type {const} */ ([['spec', 'Hersteller'], ...SOURCES]);
