import './showroom.css';
import { FIRST_MINUTE, LAST_MINUTE, createShowroom } from '../state/showroom.js';
import { createView } from '../view3d/view.js';
import { createAutoQuality } from './auto-quality.js';
import { find } from './dom.js';
import { createFrameMeter, createTapMeter } from './measure.js';

const canvas = find('#room', HTMLCanvasElement);
const status = find('#status', HTMLElement);
const hint = find('#hint', HTMLElement);
const controls = find('#controls', HTMLElement);
const time = find('#time', HTMLInputElement);
const timeText = find('#time-text', HTMLOutputElement);
const blind = find('#blind', HTMLButtonElement);
const lamp = find('#lamp', HTMLButtonElement);
const fold = find('#fold', HTMLButtonElement);
const foldBody = find('#fold-body', HTMLElement);
const more = find('#more', HTMLButtonElement);
const sheet = find('#sheet', HTMLElement);
const frames = find('#frames', HTMLElement);
const taps = find('#taps', HTMLElement);
const measure = find('#measure', HTMLButtonElement);

/** Nach einer Pause zählt der Abstand zum letzten Bild nicht als Bildzeit. */
const PAUSE_MS = 250;

/** @param {number} minutes */
const clockText = (minutes) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')} Uhr`;

/** @param {string} message */
function fail(message) {
  status.textContent = message;
  controls.hidden = true;
  more.hidden = true;
  hint.hidden = true;
}

async function start() {
  /** @type {ReturnType<typeof createView>} */
  let view;
  let requested = 0;
  let last = 0;
  let lightChanged = true;
  let lost = false;
  let automatic = true;
  /** @type {WakeLockSentinel | undefined} */
  let wakeLock;
  const tapMeter = createTapMeter();
  const frameMeter = createFrameMeter();
  const autoQuality = createAutoQuality();
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // Gezeichnet wird nur, wenn sich etwas ändert. Mehrere Änderungen ergeben ein Bild.
  function requestDraw() {
    if (requested || lost) return;
    requested = requestAnimationFrame(frame);
  }

  const room = createShowroom((state) => {
    lightChanged = true;
    time.value = String(state.minutes);
    timeText.value = clockText(state.minutes);
    time.setAttribute('aria-valuetext', timeText.value);
    blind.setAttribute('aria-pressed', String(state.blindClosed));
    lamp.setAttribute('aria-pressed', String(state.lampOn));
    requestDraw();
  });

  /** @param {number} now */
  function frame(now) {
    requested = 0;
    const gap = now - last;
    const continuous = gap < PAUSE_MS;
    last = now;

    if (room.moving) room.advance(continuous ? gap : 16);
    if (frameMeter.running) {
      const { degrees, text, done } = frameMeter.advance(gap);
      frames.textContent = text;
      frames.classList.add('result');
      view.orbit(degrees);
      if (done) stopMeasuring();
    } else if (!continuous) {
      autoQuality.restart();
    } else if (automatic) {
      const quality = autoQuality.next(gap, room.state.quality);
      if (quality !== room.state.quality) room.setQuality(quality);
    }

    if (lightChanged) {
      lightChanged = false;
      view.show(room.state);
    }
    view.settle();
    view.draw();
    tapMeter.drawn();
    if (room.moving || frameMeter.running) requestDraw();
  }

  function stopMeasuring() {
    frameMeter.stop();
    measure.textContent = 'Flüssigkeit messen';
    wakeLock?.release().catch(() => {});
    wakeLock = undefined;
  }

  async function startMeasuring() {
    frameMeter.start();
    measure.textContent = 'Messung abbrechen';
    last = performance.now();
    requestDraw();
    // Ohne diese Erlaubnis läuft die Messung auch, nur kann der Bildschirm ausgehen.
    wakeLock = await navigator.wakeLock?.request('screen').catch(() => undefined);
    if (!frameMeter.running) stopMeasuring();
  }

  /** @param {boolean} open */
  function openSheet(open) {
    sheet.hidden = !open;
    controls.hidden = open;
    more.setAttribute('aria-expanded', String(open));
    taps.textContent = tapMeter.text;
    if (open) sheet.focus();
    else more.focus();
  }

  try {
    view = createView(canvas, requestDraw);
  } catch (error) {
    console.error(error);
    fail('Die 3D-Ansicht startet auf diesem Gerät nicht. Der Umzugs-Check funktioniert trotzdem.');
    return;
  }

  time.min = String(FIRST_MINUTE);
  time.max = String(LAST_MINUTE);
  room.setTime(room.state.minutes);
  view.show(room.state);

  await view.prepare();

  controls.hidden = false;
  hint.hidden = false;
  new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = canvas;
    // Hochkant liegen die Knöpfe unter dem Raum, quer daneben.
    if (width && height) view.resize(width, height, height > width ? [0, height * 0.06] : [height < 480 ? 150 : 0, 0]);
  }).observe(canvas);

  canvas.addEventListener('webglcontextlost', () => {
    lost = true;
    cancelAnimationFrame(requested);
    requested = 0;
    status.textContent = 'Die 3D-Ansicht wurde unterbrochen und startet gleich neu …';
  });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false;
    status.textContent = '';
    view.recover();
  });

  time.addEventListener('input', () => room.setTime(Number(time.value)));
  blind.addEventListener('click', (event) => {
    tapMeter.tapped(event);
    room.toggleBlind({ instant: calm.matches });
  });
  lamp.addEventListener('click', (event) => {
    tapMeter.tapped(event);
    room.toggleLamp();
  });
  find('#reset', HTMLButtonElement).addEventListener('click', () => view.resetCamera());
  fold.addEventListener('click', () => {
    const open = Boolean(foldBody.hidden);
    foldBody.hidden = !open;
    controls.classList.toggle('folded', !open);
    fold.setAttribute('aria-expanded', String(open));
    fold.setAttribute('aria-label', open ? 'Bedienfeld einklappen' : 'Bedienfeld ausklappen');
  });
  canvas.addEventListener('pointerdown', () => { hint.hidden = true; }, { once: true });

  more.addEventListener('click', () => openSheet(Boolean(sheet.hidden)));
  find('#close', HTMLButtonElement).addEventListener('click', () => openSheet(false));
  sheet.addEventListener('keydown', (event) => { if (event.key === 'Escape') openSheet(false); });
  sheet.addEventListener('change', (event) => {
    if (!(event.target instanceof HTMLInputElement)) return;
    const { value } = event.target;
    automatic = value === 'auto';
    autoQuality.restart();
    if (value === 'low' || value === 'medium' || value === 'high') room.setQuality(value);
  });
  measure.addEventListener('click', () => {
    if (!frameMeter.running) startMeasuring();
    else {
      stopMeasuring();
      frames.textContent = 'Messung abgebrochen.';
    }
  });

  status.textContent = '';
}

// Erst den Ladehinweis zeigen, dann rechnen.
requestAnimationFrame(() => setTimeout(() => {
  start().catch((error) => {
    console.error(error);
    fail('Beim Aufbau des Zimmers ist ein Fehler aufgetreten. Lade die Seite bitte neu.');
  });
}));
