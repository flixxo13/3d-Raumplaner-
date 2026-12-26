import { DOOR_IDS } from '../core/transport.js';
import { DOORS, doorsOf, readAccess, toAccessValues } from '../data/access-form.js';
import { parseNumber } from '../data/form.js';
import { numberText } from '../data/room-form.js';
import { element } from './dom.js';
import { SOURCES, button, choiceField, showErrors, textField, valueOf } from './fields.js';
import { checkWay } from './transport-check.js';
import { WAY_UNCHECKED, describeDoor, describeWay } from './transport-messages.js';

/**
 * @typedef {import('../data/contract.js').Project} Project
 * @typedef {import('../core/transport.js').Doors} Doors
 * @typedef {import('./messages.js').Message} Message
 */

/** @param {string} heading @param {Message} message */
function verdictBox(heading, { tone, symbol, title, reason, advice }) {
  const box = element('section', 'door', '');
  box.dataset.tone = tone;
  const head = element('div', 'door-head', '');
  const icon = element('span', 'symbol', symbol);
  icon.setAttribute('aria-hidden', 'true');
  head.append(icon, element('strong', '', `${heading}: ${title}`));
  box.append(head, element('p', '', reason), ...(advice ? [element('p', 'note', advice)] : []));
  return box;
}

/**
 * Urteil je Tür für ein Möbelstück.
 * @param {HTMLElement} body @param {Project} project @param {string} id
 * @param {{ onDoors: () => void, onItem: () => void }} actions
 */
export function fillWaySheet(body, project, id, { onDoors, onItem }) {
  const item = project.items[id];
  const result = checkWay(project, id);
  const narrowest = result.doors.find(({ id: door }) => door === result.door);
  const buttons = element('div', 'pair', '');
  buttons.append(button('Türen ändern', onDoors), button('Maße und Teile', onItem));
  body.replaceChildren(
    verdictBox('Alle Türen', describeWay(result, item, project)),
    ...result.doors.map((door) => {
      const message = describeDoor(door, item, project);
      // Wie man es trägt, steht an der engsten Tür. Woanders nur, wenn es dort anders geht.
      const asBefore = door !== narrowest && door.piece === narrowest?.piece && door.pose === narrowest.pose;
      return verdictBox(DOORS[door.id], door.verdict === 'fits' && asBefore ? { ...message, advice: '' } : message);
    }),
    element('p', 'note', WAY_UNCHECKED), buttons,
  );
}

/** @param {HTMLElement} body @param {Project} project @param {(doors: Doors) => void} onSave */
export function fillDoorForm(body, project, onSave) {
  const before = doorsOf(project);
  const values = toAccessValues(before);
  const form = document.createElement('form');
  form.autocomplete = 'off';
  form.noValidate = true;
  /** Breiteste Tür im Raum. Dort steht meist das Türblatt, die freie Öffnung ist schmaler. */
  const widest = Math.max(0, ...Object.values(Object.values(project.rooms)[0].openings).map((opening) => (opening.type === 'door' ? opening.width.cm : 0)));
  const warning = element('p', 'note warning', '');
  warning.setAttribute('role', 'status');

  const blocks = DOOR_IDS.map((id) => {
    const { exists, w, h, src } = values[id];
    const box = element('section', 'block', '');
    const sizes = element('div', '', '');
    const pair = element('div', 'pair', '');
    pair.append(textField(`${id}.w`, 'Freie Breite', w, { unit: 'cm' }), textField(`${id}.h`, 'Freie Höhe', h, { unit: 'cm' }));
    const options = src === 'spec' ? /** @type {[string, string][]} */ ([['spec', 'aus Unterlagen'], ...SOURCES]) : SOURCES;
    sizes.append(pair, ...(id === 'room' ? [warning] : []), choiceField(`${id}.src`, 'Woher sind die Maße?', options, src));
    box.append(element('h3', '', DOORS[id]),
      choiceField(`${id}.exists`, 'Gibt es sie?', [['yes', 'ja'], ['none', 'nein']], exists), sizes);
    return { id, box, sizes };
  });
  const save = element('button', 'primary', 'Übernehmen');
  save.setAttribute('type', 'submit');
  const foot = element('div', 'sheet-foot', '');
  foot.append(save);
  form.append(
    element('p', 'note', 'Öffne die Tür ganz und miss die engste Stelle zwischen Rahmen und Tür, auch am Griff. Das Maß auf dem Türblatt ist größer.'),
    ...blocks.map(({ box }) => box), foot,
  );

  const update = () => {
    for (const { id, sizes } of blocks) sizes.hidden = valueOf(form, `${id}.exists`) === 'none';
    const free = parseNumber(valueOf(form, 'room.w')) ?? 0;
    warning.textContent = widest && free >= widest
      ? `Im Raum steht die Tür mit ${numberText(widest)} cm. Die freie Breite ist fast immer kleiner. Hast du bei offener Tür gemessen?` : '';
  };
  form.addEventListener('input', update);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const at = (/** @type {string} */ key) => valueOf(form, key);
    const read = /** @type {import('../data/access-form.js').AccessValues} */ (Object.fromEntries(DOOR_IDS.map((id) =>
      [id, { exists: at(`${id}.exists`), w: at(`${id}.w`), h: at(`${id}.h`), src: at(`${id}.src`) }])));
    const { doors, errors } = readAccess(read, before);
    showErrors(form, errors);
    if (doors) onSave(doors);
  });
  body.replaceChildren(form);
  update();
}
