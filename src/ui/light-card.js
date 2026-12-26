import { facingOf, northWhen, windowWall } from '../core/facing.js';
import { WALL_NAMES } from '../data/room-form.js';
import { FIRST_MINUTE, LAST_MINUTE, createShowroom } from '../state/showroom.js';
import { find } from './dom.js';

/** @typedef {import('../data/contract.js').Room} Room */

const FACINGS = ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'];
/** Nachmittags scheint die Sonne in ein Fenster nach Südwesten, und es ist hell genug zum Planen. */
const START_MINUTE = 15 * 60;

/** @param {number} minutes */
const clockText = (minutes) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')} Uhr`;

/**
 * Kleine Karte für Uhrzeit, Rollo, Lampe und die Himmelsrichtung des Fensters.
 * @param {{ onLight: (state: { minutes: number, blind: number, lampOn: boolean }) => void, onNorth: (northDeg: number) => void, onClose: () => void }} handlers
 */
export function createLightCard({ onLight, onNorth, onClose }) {
  const card = find('#light', HTMLElement);
  const time = find('#time', HTMLInputElement);
  const timeText = find('#time-text', HTMLOutputElement);
  const blind = find('#blind', HTMLButtonElement);
  const lamp = find('#lamp', HTMLButtonElement);
  const facing = find('#facing', HTMLElement);
  const choice = find('#facing-choice', HTMLSelectElement);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  /** @type {Room | null} */
  let shown = null;

  const light = createShowroom((state) => {
    time.value = String(state.minutes);
    timeText.value = clockText(state.minutes);
    time.setAttribute('aria-valuetext', timeText.value);
    blind.setAttribute('aria-pressed', String(state.blindClosed));
    lamp.setAttribute('aria-pressed', String(state.lampOn));
    onLight(state);
  });

  time.min = String(FIRST_MINUTE);
  time.max = String(LAST_MINUTE);
  choice.replaceChildren(...FACINGS.map((name, i) => new Option(name, String(i))));
  time.addEventListener('input', () => light.setTime(Number(time.value)));
  blind.addEventListener('click', () => light.toggleBlind({ instant: calm.matches }));
  lamp.addEventListener('click', () => light.toggleLamp());
  choice.addEventListener('change', () => {
    const wall = shown && windowWall(shown);
    if (shown && wall !== null) onNorth(northWhen(shown, wall, Number(choice.value) * 45));
  });
  find('#light-close', HTMLButtonElement).addEventListener('click', onClose);
  card.addEventListener('keydown', (event) => { if (event.key === 'Escape') onClose(); });

  return {
    /** Meldet den Anfangsstand. */
    start() { light.setTime(START_MINUTE); },
    get moving() { return light.moving; },
    /** Lässt das Rollo weiterfahren. @param {number} ms */
    advance: (ms) => light.advance(ms),

    /** @param {Room} room @param {boolean} visible */
    refresh(room, visible) {
      card.hidden = !visible;
      if (!visible || room === shown) return;
      shown = room;
      const wall = windowWall(room);
      facing.hidden = blind.hidden = lamp.hidden = wall === null;
      find('#light-note', HTMLElement).hidden = wall !== null;
      if (wall === null) return;
      find('#facing-text', HTMLElement).textContent = `Fenster an Wand ${WALL_NAMES[wall]} zeigt nach`;
      choice.value = String(Math.round(facingOf(room, wall) / 45) % 8);
    },
  };
}
