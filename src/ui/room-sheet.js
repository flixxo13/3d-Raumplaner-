import { WALL_NAMES, readRoom, toRoomValues } from '../data/room-form.js';
import { parseNumber } from '../data/form.js';
import { freeId } from '../state/planner.js';
import { drawPlan, slopeReach } from '../view2d/plan.js';
import { element } from './dom.js';
import { SOURCES, button, choiceField, showErrors, textField, valueOf } from './fields.js';

/**
 * @typedef {import('../data/contract.js').Room} Room
 * @typedef {import('../data/room-form.js').RoomValues} RoomValues
 */

const WALLS = WALL_NAMES.map((name, i) => /** @type {const} */ ([String(i), name]));
/** Ausgangswerte für neue Öffnungen: übliche Größen, deshalb „geschätzt“. */
const NEW_DOOR = { wall: '', from: '', width: '86', height: '200', sill: '', hinge: '', opens: '', src: 'estimated' };
const NEW_WINDOW = { wall: '', from: '', width: '120', height: '120', sill: '90', hinge: '', opens: '', src: 'estimated' };
/** Andere Herkunft als die beiden Knöpfe gibt es beim Raum nur aus fremden Dateien. Sie bleibt wählbar, wenn sie vorkommt. @param {string} src */
const sourcesWith = (src) => (src === 'spec' ? [.../** @type {[string, string][]} */ ([['spec', 'aus Unterlagen']]), ...SOURCES] : SOURCES);

/**
 * Formular für Maße, Dachschräge, Türen und Fenster.
 * @param {HTMLElement} body @param {Room | null} room @param {(room: Room) => void} onSave
 */
export function fillRoomSheet(body, room, onSave) {
  const values = toRoomValues(room);
  const form = document.createElement('form');
  form.autocomplete = 'off';
  form.noValidate = true;
  const plan = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  plan.setAttribute('class', 'plan');
  plan.setAttribute('role', 'img');
  plan.setAttribute('aria-label', 'Grundriss mit den Wänden A oben, B rechts, C unten, D links');

  const pair = element('div', 'pair', '');
  pair.append(textField('width', 'Wand A und C', values.width, { unit: 'cm' }), textField('length', 'Wand B und D', values.length, { unit: 'cm' }));
  const extras = element('div', '', '');

  /** Nummer im Formular, bleibt gleich, auch wenn davor etwas entfernt wird. */
  let counter = 0;

  /** @param {'slope' | 'door' | 'window'} type @param {string} title @param {HTMLElement[]} fields @param {string} [id] */
  function block(type, title, fields, id = '') {
    const box = element('section', 'block', '');
    box.dataset.type = type;
    box.dataset.id = id;
    const head = element('div', 'block-head', '');
    head.append(element('h3', '', title), button('Entfernen', () => { box.remove(); refresh(); }));
    box.append(head, ...fields);
    extras.append(box);
    return box;
  }

  /** @param {RoomValues['slopes'][number]} slope */
  function addSlope(slope) {
    const n = ++counter;
    const numbers = element('div', 'pair', '');
    numbers.append(textField(`${n}.knee`, 'Kniestock', slope.knee, { unit: 'cm' }), textField(`${n}.angle`, 'Neigung', slope.angle, { unit: '°' }));
    const box = block('slope', 'Dachschräge', [
      choiceField(`${n}.wall`, 'An welcher Wand ist es am niedrigsten?', WALLS, slope.wall),
      numbers,
      element('p', 'note', 'Kniestock: Höhe der Wand bis zum Beginn der Schräge. Die Neigung zeigt eine Wasserwaagen-App, wenn du das Handy an die Schräge legst.'),
      choiceField(`${n}.src`, 'Woher sind die Maße?', sourcesWith(slope.src), slope.src),
    ]);
    box.dataset.number = String(n);
    return box;
  }

  /** @param {Omit<RoomValues['openings'][number], 'id'>} opening @param {string} id */
  function addOpening(opening, id) {
    const n = ++counter;
    const isDoor = opening.type === 'door';
    const place = element('div', 'pair', '');
    place.append(textField(`${n}.from`, 'Von der linken Ecke', opening.from, { unit: 'cm' }), textField(`${n}.width`, 'Breite', opening.width, { unit: 'cm' }));
    const upright = element('div', 'pair', '');
    upright.append(...(isDoor ? [] : [textField(`${n}.sill`, 'Boden bis Fenster', opening.sill, { unit: 'cm' })]),
      textField(`${n}.height`, 'Höhe', opening.height, { unit: 'cm' }));
    const box = block(opening.type, isDoor ? 'Tür' : 'Fenster', [
      choiceField(`${n}.wall`, 'In welcher Wand?', WALLS, opening.wall),
      place, upright,
      element('p', 'note', 'Links heißt: Du stehst im Zimmer und schaust auf die Wand.'),
      ...(isDoor ? [
        choiceField(`${n}.opens`, 'Wohin geht sie auf?', [['in', 'ins Zimmer'], ['out', 'nach außen']], opening.opens),
        choiceField(`${n}.hinge`, 'Wo sitzt das Türband?', [['start', 'links'], ['end', 'rechts']], opening.hinge),
      ] : []),
      choiceField(`${n}.src`, 'Woher sind die Maße?', sourcesWith(opening.src), opening.src),
    ], id);
    box.dataset.number = String(n);
    return box;
  }

  const blocks = () => /** @type {HTMLElement[]} */ ([...extras.children]);

  /** Liest alle Felder. `keys` übersetzt die Fehlerschlüssel zurück zu den Feldern. */
  function read() {
    /** @type {RoomValues} */
    const read = {
      width: valueOf(form, 'width'), length: valueOf(form, 'length'), sizeSrc: valueOf(form, 'sizeSrc'),
      height: valueOf(form, 'height'), heightSrc: valueOf(form, 'heightSrc'), slopes: [], openings: [],
    };
    /** @type {Record<string, string>} */
    const keys = {};
    for (const box of blocks()) {
      const n = box.dataset.number;
      /** @param {string} key */
      const at = (key) => valueOf(box, `${n}.${key}`);
      if (box.dataset.type === 'slope') {
        keys[`slopes.${read.slopes.length}`] = String(n);
        read.slopes.push({ wall: at('wall'), knee: at('knee'), angle: at('angle'), src: at('src') });
      } else {
        keys[`openings.${read.openings.length}`] = String(n);
        read.openings.push({
          id: box.dataset.id ?? '', type: box.dataset.type === 'door' ? 'door' : 'window', wall: at('wall'), from: at('from'),
          width: at('width'), height: at('height'), sill: at('sill'), hinge: at('hinge'), opens: at('opens'), src: at('src'),
        });
      }
    }
    return { values: read, keys };
  }

  function refresh() {
    const { values: now } = read();
    /** @param {string} text @param {number} fallback */
    const size = (text, fallback) => {
      const cm = parseNumber(text);
      return cm !== null && cm >= 100 && cm <= 1500 ? cm : fallback;
    };
    const [w, l, h] = [size(now.width, 400), size(now.length, 350), parseNumber(now.height) ?? 250];
    drawPlan(plan, { w, l },
      now.slopes.flatMap(({ wall, knee, angle }) => {
        const reachCm = slopeReach(h, parseNumber(knee) ?? 100, parseNumber(angle.replace('°', '')) ?? 45);
        return wall && reachCm > 0 ? [{ wall: Number(wall), reachCm }] : [];
      }),
      now.openings.flatMap(({ type, wall, from, width, hinge, opens }) => {
        const [start, wide] = [parseNumber(from), parseNumber(width)];
        return wall && start !== null && start >= 0 && wide !== null && wide > 0
          ? [{ type, wall: Number(wall), from: start, width: wide, hinge, opens }] : [];
      }));
  }

  /** @param {HTMLElement} box */
  const reveal = (box) => {
    refresh();
    box.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  /** @param {string} prefix */
  const newId = (prefix) => freeId(prefix, Object.fromEntries([
    ...Object.keys(room?.openings ?? {}), ...blocks().map((box) => box.dataset.id ?? ''),
  ].map((id) => [id, true])));

  values.slopes.forEach(addSlope);
  values.openings.forEach((opening) => addOpening(opening, opening.id));
  const adders = element('div', 'adders', '');
  adders.append(
    button('+ Tür', () => reveal(addOpening({ type: 'door', ...NEW_DOOR }, newId('door')))),
    button('+ Fenster', () => reveal(addOpening({ type: 'window', ...NEW_WINDOW }, newId('window')))),
    button('+ Schräge', () => reveal(addSlope({ wall: '', knee: '', angle: '', src: 'measured' }))),
  );
  const save = element('button', 'primary', 'Übernehmen');
  save.setAttribute('type', 'submit');
  const foot = element('div', 'sheet-foot', '');
  foot.append(save);

  form.append(
    plan, pair,
    choiceField('sizeSrc', 'Woher sind die Wandmaße?', sourcesWith(values.sizeSrc), values.sizeSrc),
    textField('height', 'Raumhöhe', values.height, { unit: 'cm', hint: 'An der höchsten Stelle, ohne Schräge.' }),
    choiceField('heightSrc', 'Woher ist die Raumhöhe?', sourcesWith(values.heightSrc), values.heightSrc),
    extras, adders, foot,
  );
  form.addEventListener('input', (event) => {
    if (event.target instanceof HTMLElement) {
      const box = event.target.closest('[data-key]');
      const error = box?.lastElementChild;
      if (error instanceof HTMLElement) error.hidden = true;
    }
    refresh();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const { values: now, keys } = read();
    const { room: next, errors } = readRoom(now, room);
    showErrors(form, Object.fromEntries(Object.entries(errors).map(([key, message]) => {
      const [, group, last] = key.match(/^(\w+\.\d+)\.(\w+)$/) ?? [];
      return [group ? `${keys[group]}.${last}` : key, message];
    })));
    if (next) onSave(next);
  });
  body.replaceChildren(form);
  refresh();
}
