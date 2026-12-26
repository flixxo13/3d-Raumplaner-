import './style.css';
import { readForm, shownIds } from '../data/form.js';
import { checkProject } from './check.js';
import { element, find } from './dom.js';
import { SLOPED_ROOM, describe } from './messages.js';
import { createProjectPanel } from './project-panel.js';

const UNCHECKED = 'Geprüft ist nur die Höhe. Nicht geprüft: Stellfläche, freier Boden zum Aufbauen, '
  + 'Türen und Treppenhaus, Heizkörper, Dachschrägen.';

const form = find('#form', HTMLFormElement);
const result = find('#result', HTMLElement);
const standing = find('#standing', HTMLElement);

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

const readValues = () => /** @type {Record<string, string>} */ (Object.fromEntries(new FormData(form)));

/** Die Zusatzfrage muss zur gewählten Aufbauart passen. */
function updateStanding() {
  standing.hidden = readValues().assembled !== 'standing';
}

/** @param {Record<string, string | undefined>} values */
function writeValues(values) {
  for (const input of form.querySelectorAll('input')) {
    const value = values[input.name] ?? '';
    if (input.type === 'radio') input.checked = input.value === value;
    else input.value = value;
    setError(input.name, '');
  }
  updateStanding();
  clearResult();
}

/** Prüft die Eingaben, zeigt Fehler am Feld und springt zum ersten. */
function submitValues() {
  const { project, errors } = readForm(readValues(), panel.project);
  const messages = /** @type {Record<string, string | undefined>} */ (errors);
  for (const node of form.querySelectorAll('[data-field]')) {
    const field = /** @type {HTMLElement} */ (node).dataset.field ?? '';
    setError(field, messages[field] ?? '');
  }
  if (!project) {
    form.querySelector('[aria-invalid]')?.closest('[data-field]')?.scrollIntoView({ block: 'center' });
    /** @type {HTMLElement | null} */ (form.querySelector('[aria-invalid]'))?.focus({ preventScroll: true });
  }
  return project;
}

const panel = createProjectPanel({ readValues, writeValues, submitValues });

// Ein altes Urteil darf nie neben geänderten Eingaben stehen bleiben.
form.addEventListener('input', (event) => {
  clearResult();
  const { target } = event;
  if (!(target instanceof HTMLInputElement)) return;
  setError(target.name, '');
  updateStanding();
  panel.refresh();
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  clearResult();
  const project = submitValues();
  if (!project) return;
  panel.save(project);

  const { roomId, itemId = '' } = shownIds(project);
  const room = project.rooms[roomId];
  showResult(room.slopes.length > 0
    ? SLOPED_ROOM
    : describe(checkProject(project, roomId, itemId), room, project.items[itemId]));
  result.focus({ preventScroll: true });
  result.scrollIntoView({ block: 'nearest' });
});

// Der Browser stellt wegen autocomplete="off" keine Eingaben selbst wieder her, das macht nur der gespeicherte Stand.
panel.start();
