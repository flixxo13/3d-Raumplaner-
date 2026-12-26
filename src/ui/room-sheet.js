import { isPossibleCut, reshape } from '../core/corner.js';
import { nearestPart } from '../core/wall-pick.js';
import { outlineOf, sizeOf } from '../core/room.js';
import { parseNumber } from '../data/form.js';
import { OPENING_NAMES, WALL_NAMES, readRoom, toRoomValues, wallLabels } from '../data/room-form.js';
import { drawPlan, slopeReach } from '../view2d/plan.js';
import { element } from './dom.js';
import { SOURCES, button, choiceField, showErrors, textField, valueOf } from './fields.js';
import { builtIn } from './part-card.js';

/**
 * @typedef {import('../data/contract.js').Room} Room
 * @typedef {import('../core/wall-pick.js').Part} Part
 */

/** Andere Herkunft als die beiden Knöpfe gibt es beim Raum nur aus fremden Dateien. Sie bleibt wählbar, wenn sie vorkommt. @param {string} src */
const sourcesWith = (src) => (src === 'spec' ? [.../** @type {[string, string][]} */ ([['spec', 'aus Unterlagen']]), ...SOURCES] : SOURCES);

/**
 * Formular für Form, Wandmaße und Raumhöhe. Türen, Fenster, Heizkörper und Schrägen entstehen danach direkt an der Wand.
 * @param {HTMLElement} body @param {Room | null} room
 * @param {(room: Room, part: Part | null) => void} onSave `part`: danach ausgewählt, wenn jemand es im Grundriss oder in der Liste angetippt hat
 */
export function fillRoomSheet(body, room, onSave) {
  const values = toRoomValues(room);
  /** Zimmer, auf dem die Eingabe aufbaut. Hier Entferntes fehlt darin schon, gilt aber erst mit „Übernehmen“. */
  let base = room;
  const form = document.createElement('form');
  form.autocomplete = 'off';
  form.noValidate = true;
  const plan = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  plan.setAttribute('class', 'plan');
  plan.setAttribute('role', 'img');
  plan.setAttribute('aria-label', 'Grundriss, Wände im Uhrzeigersinn ab oben: A, B, C und so weiter');

  const pair = element('div', 'pair', '');
  pair.append(textField('width', 'Wand A und C', values.width, { unit: 'cm' }), textField('length', 'Wand B und D', values.length, { unit: 'cm' }));

  const shapes = choiceField('corner', 'Form des Zimmers', [
    ['none', 'Rechteck'], ['0', 'Ecke oben links fehlt'], ['1', 'Ecke oben rechts fehlt'], ['2', 'Ecke unten rechts fehlt'], ['3', 'Ecke unten links fehlt'],
  ], values.corner ?? 'none');
  for (const label of shapes.querySelectorAll('label > span')) {
    label.replaceChildren(element('span', 'unseen', label.textContent ?? ''), element('i', '', ''));
  }
  const cutPair = element('div', 'pair', '');
  cutPair.append(textField('cutWidth', '', values.cutWidth, { unit: 'cm' }), textField('cutLength', '', values.cutLength, { unit: 'cm' }));
  // Was bei der gewählten Form keine Wand mehr hätte. Im Raum ist es oft nicht zu sehen, weil vordere Wände ausgeblendet sind.
  /** @type {string | null} */
  let blocked = null;
  const blockedText = element('p', 'error', '');
  const blockedBox = element('div', 'blocked-part', '');
  blockedBox.setAttribute('role', 'status');
  blockedBox.append(blockedText, button('Entfernen', () => {
    if (!base || blocked === null) return;
    const { [blocked]: _, ...openings } = base.openings;
    base = { ...base, openings };
    list.querySelector(`[data-id="${CSS.escape(blocked)}"]`)?.remove();
    refresh();
  }));
  const cornerNow = () => {
    const value = valueOf(form, 'corner');
    return value === 'none' ? null : Number(value);
  };

  /** Übernimmt gültige Maße, sonst stehen die Fehler an den Feldern. @param {(room: Room) => Part | null} [choose] */
  function submit(choose = () => null) {
    const { room: next, errors } = readRoom({
      width: valueOf(form, 'width'), length: valueOf(form, 'length'),
      corner: valueOf(form, 'corner'), cutWidth: valueOf(form, 'cutWidth'), cutLength: valueOf(form, 'cutLength'), sizeSrc: valueOf(form, 'sizeSrc'),
      height: valueOf(form, 'height'), heightSrc: valueOf(form, 'heightSrc'),
    }, base);
    if (errors.corner && blocked !== null) delete errors.corner; // Steht schon mit Knopf unter der Form.
    showErrors(form, errors);
    if (!next && Object.keys(errors).length === 0) plan.scrollIntoView({ block: 'center' });
    if (next) onSave(next, choose(next));
  }

  function refresh() {
    /** Unfertige Zahlen zeichnen das zuletzt sinnvolle Maß. @param {string} key @param {number} fallback */
    const size = (key, fallback) => {
      const cm = parseNumber(valueOf(form, key));
      return cm !== null && cm >= 100 && cm <= 1500 ? cm : fallback;
    };
    const height = parseNumber(valueOf(form, 'height')) ?? 250;
    const corner = cornerNow();
    cutPair.hidden = corner === null;
    for (const [key, text] of Object.entries(wallLabels(corner))) {
      const label = form.querySelector(`[data-key="${key}"] label`);
      if (label) label.textContent = text;
    }
    /** @type {import('../core/room.js').Size} */
    const shown = { w: size('width', 400), l: size('length', 350) };
    if (corner !== null) {
      const cut = { corner, w: parseNumber(valueOf(form, 'cutWidth')) ?? 0, l: parseNumber(valueOf(form, 'cutLength')) ?? 0 };
      shown.cut = isPossibleCut(shown, cut) ? cut : { corner, w: shown.w * 0.35, l: shown.l * 0.35 };
    }
    // Eingebautes bleibt, wo es ist, auch wenn gerade eine andere Form gewählt ist.
    const old = base && sizeOf(base);
    const resized = old && old.cut?.corner !== shown.cut?.corner ? { ...old, w: shown.w, l: shown.l } : shown;
    // Passt die alte Ecke nicht mehr in die neuen Maße, zeigt die Vorschau das Eingebaute im alten Zimmer.
    const built = old && resized.cut && !isPossibleCut(resized, resized.cut) ? old : resized;
    blocked = base && old && old.cut?.corner !== shown.cut?.corner
      ? reshape({ ...base, outline: outlineOf(built) }, shown.cut ?? null, 'estimated').blocked : null;
    blockedBox.hidden = blocked === null;
    if (base && blocked !== null) blockedText.textContent = `${OPENING_NAMES[base.openings[blocked].type].is} ist bei dieser Form im Weg (im Grundriss rot). Vorher im Raum verschieben oder hier entfernen.`;
    drawPlan(plan, shown,
      (base?.slopes ?? []).map(({ wall, knee, angle }) => ({ wall, reachCm: Math.max(0, slopeReach(height, knee.cm, angle.deg)) })),
      Object.entries(base?.openings ?? {}).map(([id, opening]) => ({
        blocked: id === blocked,
        type: opening.type, wall: opening.wall, from: opening.from.cm, width: opening.width.cm,
        hinge: opening.type === 'door' ? opening.hinge : '', opens: opening.type === 'door' ? opening.opens : '',
        depth: opening.type === 'radiator' ? opening.depth.cm : 0,
      })), built);
  }

  plan.addEventListener('click', (event) => {
    const matrix = plan.getScreenCTM();
    if (!matrix) return;
    const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    submit((next) => {
      const size = sizeOf(next);
      return size && nearestPart(next, size, x, y);
    });
  });

  const save = element('button', 'primary', 'Übernehmen');
  save.setAttribute('type', 'submit');
  const foot = element('div', 'sheet-foot', '');
  foot.append(save);

  const parts = room ? builtIn(room) : [];
  const list = element('div', 'list', '');
  for (const { part, wall, name, size } of parts) {
    const row = button('', () => submit(() => part), 'item');
    if (part.kind === 'opening') row.dataset.id = part.id;
    const label = element('span', 'item-name', `${name}, Wand ${WALL_NAMES[wall]}`);
    label.append(element('small', '', size));
    row.append(label, element('span', '', 'Ändern'));
    list.append(row);
  }

  form.append(
    plan,
    element('p', 'note', 'Türen, Fenster, Heizkörper und Schrägen: Tipp hier oder im Raum auf eine Wand.'),
    shapes,
    blockedBox,
    pair,
    cutPair,
    choiceField('sizeSrc', 'Woher sind die Wandmaße?', sourcesWith(values.sizeSrc), values.sizeSrc),
    textField('height', 'Raumhöhe', values.height, { unit: 'cm', hint: 'An der höchsten Stelle, ohne Schräge.' }),
    choiceField('heightSrc', 'Woher ist die Raumhöhe?', sourcesWith(values.heightSrc), values.heightSrc),
    ...(parts.length ? [element('h3', '', 'Eingebaut'), list] : []),
    foot,
  );
  form.addEventListener('input', (event) => {
    if (event.target instanceof HTMLElement) {
      const error = event.target.closest('[data-key]')?.lastElementChild;
      if (error instanceof HTMLElement) error.hidden = true;
    }
    refresh();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    submit();
  });
  body.replaceChildren(form);
  refresh();
}
