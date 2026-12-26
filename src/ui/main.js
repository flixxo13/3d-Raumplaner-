import './style.css';
import { readForm } from '../data/form.js';
import { checkProject } from './check.js';
import { describe } from './messages.js';

const UNCHECKED = 'Geprüft ist nur die Höhe. Nicht geprüft: Stellfläche, freier Boden zum Aufbauen, '
  + 'Türen und Treppenhaus, Heizkörper, Dachschrägen.';

/** @template {Element} T @param {string} selector @param {new () => T} type @returns {T} */
function find(selector, type) {
  const element = document.querySelector(selector);
  if (!(element instanceof type)) throw new Error(`Element fehlt: ${selector}`);
  return element;
}

const form = find('#form', HTMLFormElement);
const result = find('#result', HTMLElement);
const standing = find('#standing', HTMLElement);

/** @param {string} tag @param {string} className @param {string} text */
function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

/** @param {string} field @param {string} message */
function setError(field, message) {
  const error = find(`#${field}-error`, HTMLElement);
  error.textContent = message;
  error.hidden = message === '';
  for (const input of form.querySelectorAll(`[name="${field}"]`)) {
    if (message) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }
}

/** @param {import('./messages.js').Message} message */
function showResult({ tone, symbol, title, reason, advice }) {
  const heading = element('h2', 'verdict', '');
  const icon = element('span', 'symbol', symbol);
  icon.setAttribute('aria-hidden', 'true');
  heading.append(icon, title);
  result.dataset.tone = tone;
  result.replaceChildren(heading, element('p', '', reason));
  if (advice) result.append(element('p', '', advice));
  result.append(element('p', 'scope', UNCHECKED));
}

function clearResult() {
  delete result.dataset.tone;
  result.replaceChildren();
}

// Ein altes Urteil darf nie neben geänderten Eingaben stehen bleiben.
form.addEventListener('input', (event) => {
  clearResult();
  const { target } = event;
  if (!(target instanceof HTMLInputElement)) return;
  setError(target.name, '');
  if (target.name === 'assembled') standing.hidden = target.value !== 'standing';
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  clearResult();

  const values = /** @type {Record<string, string>} */ (Object.fromEntries(new FormData(form)));
  const { project, errors } = readForm(values);
  const messages = /** @type {Record<string, string | undefined>} */ (errors);
  for (const node of form.querySelectorAll('[data-field]')) {
    const field = /** @type {HTMLElement} */ (node).dataset.field ?? '';
    setError(field, messages[field] ?? '');
  }
  if (!project) {
    form.querySelector('[aria-invalid]')?.closest('[data-field]')?.scrollIntoView({ block: 'center' });
    /** @type {HTMLElement | null} */ (form.querySelector('[aria-invalid]'))?.focus({ preventScroll: true });
    return;
  }

  showResult(describe(checkProject(project, 'r1', 'i1'), project.rooms.r1, project.items.i1));
  result.focus({ preventScroll: true });
  result.scrollIntoView({ block: 'nearest' });
});

// Der Browser stellt nach dem Neuladen Eingaben wieder her, die Zusatzfrage muss dazu passen.
window.addEventListener('pageshow', () => {
  standing.hidden = new FormData(form).get('assembled') !== 'standing';
});
