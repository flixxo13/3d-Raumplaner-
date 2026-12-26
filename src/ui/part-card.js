import { sizeOf, wallFrame } from '../core/room.js';
import { WALL_NAMES, numberText, readOpening, readSlope, toOpeningValues, toSlopeValues } from '../data/room-form.js';
import { slopeReach } from '../view2d/plan.js';
import { element } from './dom.js';
import { button, textField, valueOf } from './fields.js';

/**
 * @typedef {import('../data/contract.js').Room} Room
 * @typedef {import('../core/wall-pick.js').Part} Part
 * @typedef {{ text: string, at: [number, number, number] }} Measure Abstand und die Stelle im Grundriss, an der er steht
 */

/** Name einer Öffnung. Gibt es mehrere gleiche, mit Nummer. @param {Room} room @param {string} id */
export function openingName(room, id) {
  const { type } = room.openings[id];
  const same = Object.keys(room.openings).filter((other) => room.openings[other].type === type);
  return `${type === 'door' ? 'Tür' : 'Fenster'}${same.length > 1 ? ` ${same.indexOf(id) + 1}` : ''}`;
}

/** Alles, was an den Wänden sitzt, mit Namen und Maßen. @param {Room} room @returns {{ part: Part, wall: number, name: string, size: string }[]} */
export function builtIn(room) {
  return [
    ...Object.entries(room.openings).map(([id, { wall, from, width, height }]) => ({
      part: /** @type {Part} */ ({ kind: 'opening', id }), wall, name: openingName(room, id),
      size: `${numberText(from.cm)} cm von links, ${numberText(width.cm)} × ${numberText(height.cm)} cm`,
    })),
    ...room.slopes.map(({ wall, knee, angle }, index) => ({
      part: /** @type {Part} */ ({ kind: 'slope', index }), wall, name: 'Schräge',
      size: `Kniestock ${numberText(knee.cm)} cm, ${numberText(angle.deg)}°`,
    })),
  ];
}

/** Abstände einer Öffnung zu beiden Ecken. @param {Room} room @param {Part | null} part @returns {Measure[]} */
export function measuresOf(room, part) {
  const size = sizeOf(room);
  if (!size || part?.kind !== 'opening') return [];
  const opening = room.openings[part.id];
  const { start, along, length } = wallFrame(size, opening.wall);
  const z = (opening.type === 'window' ? opening.sill.cm : 0) + opening.height.cm / 2;
  const end = opening.from.cm + opening.width.cm;
  return [[0, opening.from.cm], [end, length]].map(([a, b]) => {
    const middle = (a + b) / 2;
    return { text: b - a > 0.05 ? `${numberText(Number((b - a).toFixed(1)))} cm` : '', at: [start[0] + along[0] * middle, start[1] + along[1] * middle, z] };
  });
}

/**
 * Kleine Karte unter dem Raum für Wand, Tür, Fenster und Schräge. Jede gültige Eingabe gilt sofort.
 * @param {HTMLElement} card @param {ReturnType<typeof import('../state/planner.js').createPlanner>} planner
 * @param {(text: string) => void} showHint
 */
export function createPartCard(card, planner, showHint) {
  /** Was die Karte gerade zeigt. Nur bei einem Wechsel entsteht sie neu, sonst ginge beim Tippen der Fokus verloren. */
  let shownKey = '';
  /** @type {unknown} */
  let shownState = null;
  const title = element('strong', '', '');
  const note = element('span', '', '');
  const problem = element('p', 'error', '');
  problem.setAttribute('role', 'alert');
  const warning = element('p', 'note warning', '');
  warning.setAttribute('role', 'status');
  /** @type {HTMLFormElement | null} */
  let form = null;
  let source = button('', () => {});

  /** @param {HTMLElement[]} body @param {boolean} removable */
  function build(body, removable) {
    const head = element('div', 'card-head', '');
    const names = element('div', 'card-title', '');
    names.append(title, note);
    const close = button('✕', () => planner.select(null), 'card-close');
    close.setAttribute('aria-label', 'Auswahl aufheben');
    head.append(names, ...(removable ? [button('Löschen', () => {
      planner.removePart();
      showHint('Gelöscht. „Rückgängig“ holt es zurück.');
    }, 'quiet')] : []), close);
    problem.textContent = '';
    card.replaceChildren(head, ...body);
  }

  /** @param {HTMLElement[]} fields @param {HTMLElement[]} [extras] */
  function buildForm(fields, extras = []) {
    form = document.createElement('form');
    form.autocomplete = 'off';
    form.noValidate = true;
    const row = element('div', 'numbers', '');
    row.style.setProperty('--count', String(fields.length));
    row.append(...fields);
    // Ein Knopf statt zwei: Die Karte bleibt niedrig, und die untere Wand bleibt sichtbar.
    source = button('', () => apply(source.dataset.src === 'measured' ? 'estimated' : 'measured'));
    const switches = element('div', 'buttons', '');
    switches.append(...extras, source);
    form.append(row, problem, switches, warning);
    form.addEventListener('change', () => apply());
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    });
    // Ohne sichtbaren Absendeknopf schließt Enter sonst bei mehreren Feldern nichts ab.
    form.addEventListener('keydown', (event) => { if (event.key === 'Enter' && event.target instanceof HTMLInputElement && event.target.type === 'text') form?.requestSubmit(); });
    build([form], true);
  }

  /** Übernimmt die Zahlen, wenn alle stimmen. Sonst bleibt der Raum, wie er ist, und die Karte sagt, warum. @param {string} [src] neue Herkunft für alle Maße */
  function apply(src = '') {
    const { room, part } = planner;
    if (!form || !room || !part || part.kind === 'wall') return;
    const box = form;
    const at = (/** @type {string} */ key) => valueOf(box, key);
    /** @type {Record<string, string>} */
    let errors;
    if (part.kind === 'opening') {
      const read = readOpening({ from: at('from'), width: at('width'), height: at('height'), sill: at('sill'), src }, room, part.id);
      errors = read.errors;
      if (read.opening) planner.updateOpening(part.id, read.opening);
    } else {
      const read = readSlope({ knee: at('knee'), angle: at('angle'), src }, room, part.index);
      errors = read.errors;
      if (read.slope) planner.updateSlope(part.index, read.slope);
    }
    problem.textContent = Object.values(errors)[0] ?? '';
    for (const field of /** @type {NodeListOf<HTMLElement>} */ (box.querySelectorAll('.numbers [data-key]'))) {
      const input = field.querySelector('input');
      if (errors[field.dataset.key ?? '']) input?.setAttribute('aria-invalid', 'true');
      else input?.removeAttribute('aria-invalid');
    }
  }

  /** Schreibt den Stand in die Felder. Wo gerade getippt wird, bleibt der Text. @param {Record<string, string>} values */
  function fill(values) {
    if (!form) return;
    for (const field of /** @type {NodeListOf<HTMLElement>} */ (form.querySelectorAll('[data-key]'))) {
      const value = values[field.dataset.key ?? ''];
      for (const input of field.querySelectorAll('input')) {
        if (input !== document.activeElement) {
          input.value = value;
          input.removeAttribute('aria-invalid');
        }
      }
    }
    source.dataset.src = values.src;
    source.textContent = `${{ measured: 'gemessen', estimated: 'geschätzt', spec: 'Unterlagen' }[values.src] ?? 'gemischt'} ⇄`;
    source.setAttribute('aria-label', `Herkunft der Maße: ${source.textContent.slice(0, -2)}. Ändern`);
    problem.textContent = '';
  }

  /** @param {'hinge' | 'opens'} key @param {string} a @param {string} b */
  function flip(key, a, b) {
    const { room, part } = planner;
    const door = part?.kind === 'opening' ? room?.openings[part.id] : undefined;
    if (part?.kind === 'opening' && door?.type === 'door') planner.updateOpening(part.id, /** @type {typeof door} */ ({ ...door, [key]: door[key] === a ? b : a }));
  }

  /** @param {Room} room @param {Extract<Part, { kind: 'wall' }>} part */
  function buildWall(room, part) {
    const own = builtIn(room).filter(({ wall }) => wall === part.wall);
    const existing = element('div', 'buttons existing', '');
    existing.append(...own.map(({ part: other, name }) => button(`${name} ändern`, () => planner.selectPart(other))));
    const adders = element('div', 'buttons', '');
    /** @param {boolean} added @param {string} hint @param {string} none */
    const tell = (added, hint, none) => {
      if (!added) problem.textContent = none;
      else showHint(planner.isExample ? `${hint} Das Beispiel wird nicht gespeichert.` : hint);
    };
    const drag = 'Zieh es an der Wand entlang.';
    adders.append(
      button('+ Tür', () => tell(planner.addOpening('door', part.wall, part.at), drag.replace('es', 'sie'), 'Für eine Tür ist an dieser Wand kein Platz.')),
      button('+ Fenster', () => tell(planner.addOpening('window', part.wall, part.at), drag, 'Für ein Fenster ist an dieser Wand kein Platz.')),
    );
    if (!own.some(({ part: { kind } }) => kind === 'slope')) {
      adders.append(button('+ Schräge', () => tell(planner.addSlope(part.wall), 'Trag Kniestock und Neigung ein.', 'Hier geht keine Schräge: Türen oder Fenster sind zu hoch dafür.')));
    }
    form = null;
    build([...(own.length ? [existing] : []), problem, adders], false);
  }

  return {
    /** @param {string[]} misfits Namen der Möbel, die so nicht passen */
    refresh(misfits) {
      const { room, part } = planner;
      const size = room && sizeOf(room);
      card.hidden = !part || !size;
      if (!room || !size || !part) {
        shownKey = '';
        return;
      }
      const key = part.kind === 'wall' ? `wall ${part.wall} ${part.at}` : part.kind === 'opening' ? `opening ${part.id}` : `slope ${part.index}`;
      const fresh = key !== shownKey;
      shownKey = key;
      if (part.kind === 'wall') {
        if (fresh || shownState !== room) buildWall(room, part);
        shownState = room;
        title.textContent = `Wand ${WALL_NAMES[part.wall]}`;
        note.textContent = `${numberText(part.wall % 2 ? size.l : size.w)} cm`;
        return;
      }
      warning.textContent = misfits.length ? `Passt so nicht: ${misfits.join(', ')}` : '';
      const state = part.kind === 'opening' ? room.openings[part.id] : room.slopes[part.index];
      if (part.kind === 'opening') {
        const opening = room.openings[part.id];
        if (fresh) {
          const isDoor = opening.type === 'door';
          const swing = [button('', () => flip('hinge', 'start', 'end'), 'swing'), button('', () => flip('opens', 'in', 'out'), 'swing')];
          buildForm([
            textField('from', 'von links', '', { unit: 'cm' }), textField('width', 'breit', '', { unit: 'cm' }), textField('height', 'hoch', '', { unit: 'cm' }),
            ...(isDoor ? [] : [textField('sill', 'ab Boden', '', { unit: 'cm' })]),
          ], isDoor ? swing : []);
        }
        if (fresh || state !== shownState) fill(toOpeningValues(opening));
        title.textContent = openingName(room, part.id);
        note.textContent = `Wand ${WALL_NAMES[opening.wall]}`;
        if (opening.type === 'door') {
          const [hinge, opens] = card.querySelectorAll('.swing');
          hinge.textContent = `Band ${opening.hinge === 'start' ? 'links' : 'rechts'} ⇄`;
          opens.textContent = `Nach ${opening.opens === 'in' ? 'innen' : 'außen'} ⇄`;
        }
      } else {
        const slope = room.slopes[part.index];
        if (fresh) buildForm([textField('knee', 'Kniestock', '', { unit: 'cm' }), textField('angle', 'Neigung', '', { unit: '°' })]);
        if (fresh || state !== shownState) fill(toSlopeValues(slope));
        title.textContent = 'Schräge';
        note.textContent = `Wand ${WALL_NAMES[slope.wall]}, ${numberText(Math.round(slopeReach(room.height.cm, slope.knee.cm, slope.angle.deg)))} cm tief`;
      }
      shownState = state;
    },
  };
}
