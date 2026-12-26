import './planner.css';
import { boxOf } from '../core/move.js';
import { innerPoint, sideWalls, sizeOf } from '../core/room.js';
import { exampleProject } from '../data/example.js';
import { sameContent, validateProject } from '../data/file.js';
import { parseNumber } from '../data/form.js';
import { describeDoors, doorsOf } from '../data/access-form.js';
import { displayNames } from '../data/item-form.js';
import { WALL_NAMES, numberText } from '../data/room-form.js';
import { readStored, writeStored } from '../data/storage.js';
import { createPlanner, footprintOf } from '../state/planner.js';
import { createPlannerView } from '../view3d/planner-view.js';
import { createAutoQuality } from './auto-quality.js';
import { createClashLabels } from './clash-labels.js';
import { element, find } from './dom.js';
import { button, showErrors, textField, valueOf } from './fields.js';
import { fillItemForm, fillItemList } from './item-sheet.js';
import { createLightCard } from './light-card.js';
import { createPartCard, measuresOf } from './part-card.js';
import { checkPlacement, checkStuck } from './planner-check.js';
import { describePlace } from './planner-messages.js';
import { fillRoomSheet } from './room-sheet.js';
import { checkWay } from './transport-check.js';
import { describeWay } from './transport-messages.js';
import { fillDoorForm, fillWaySheet } from './transport-sheet.js';

/** @typedef {import('../data/contract.js').Project} Project */

const canvas = find('#room', HTMLCanvasElement);
const status = find('#status', HTMLElement);
const hint = find('#hint', HTMLElement);
const bar = find('#bar', HTMLElement);
const undo = find('#undo', HTMLButtonElement);
const whole = find('#whole', HTMLButtonElement);
const viewButton = find('#view', HTMLButtonElement);
const card = find('#card', HTMLElement);
const partCard = find('#part', HTMLElement);
const measures = /** @type {HTMLElement[]} */ ([...document.querySelectorAll('.measure')]);
const clashLabels = createClashLabels(find('#clashes', HTMLElement));
const position = find('#position', HTMLFormElement);
const openPosition = find('#open-position', HTMLButtonElement);
const sheet = find('#sheet', HTMLElement);
const sheetTitle = find('#sheet-title', HTMLElement);
const sheetBody = find('#sheet-body', HTMLElement);

/** Nach einer Pause zählt der Abstand zum letzten Bild nicht als Bildzeit. */
const PAUSE_MS = 250;
/** Bis zu dieser Bewegung gilt eine Berührung als Antippen, in CSS-Pixeln. */
const TAP_PX = 9;

/** @param {string} message */
function fail(message) {
  status.textContent = message;
  for (const node of [bar, card, partCard, find('#light', HTMLElement), find('#clashes', HTMLElement), undo, whole, viewButton, hint, ...measures]) node.hidden = true;
}

async function start() {
  /** @type {ReturnType<typeof createPlannerView>} */
  let view;
  try {
    view = createPlannerView(canvas, requestDraw, () => refresh());
  } catch (error) {
    console.error(error);
    fail('Die 3D-Ansicht startet auf diesem Gerät nicht. Der Umzugs-Check funktioniert trotzdem.');
    return;
  }

  // ---------- Zeichnen: nur wenn sich etwas ändert, mehrere Änderungen ergeben ein Bild ----------
  let requested = 0;
  let last = 0;
  let lost = false;
  let stale = false;
  let lightOpen = false;
  const autoQuality = createAutoQuality();
  /** @type {import('../state/showroom.js').Quality} */
  let quality = 'medium';

  function requestDraw() {
    if (requested || lost) return;
    requested = requestAnimationFrame(frame);
  }

  /** @param {number} now */
  function frame(now) {
    requested = 0;
    const gap = now - last;
    last = now;
    if (gap >= PAUSE_MS) autoQuality.restart();
    else {
      const next = autoQuality.next(gap, quality);
      if (next !== quality) view.setQuality(quality = next);
    }
    if (lights.moving) lights.advance(gap < PAUSE_MS ? gap : 16);
    if (stale) {
      stale = false;
      refresh();
    }
    view.settle();
    view.draw();
    placeMeasures();
    clashLabels.place(sheet.hidden ? findStuck().clashes : [], view.screenPoint, { width: canvas.clientWidth, height: canvas.clientHeight });
    if (lights.moving) requestDraw();
  }

  /** Die Abstände stehen als Text über dem Bild und wandern mit Tür und Kamera. */
  function placeMeasures() {
    const shown = planner.room && sheet.hidden ? measuresOf(planner.room, planner.part) : [];
    measures.forEach((label, i) => {
      const { text, at } = shown[i] ?? { text: '' };
      const point = at && view.screenPoint(at);
      label.hidden = !text || !point;
      if (!text || !point) return;
      const [x, y] = point;
      label.textContent = text;
      label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    });
  }

  // ---------- Speichern ----------
  /** Letzter Stand, den diese Seite geschrieben oder gelesen hat. @type {Project | null} */
  let synced = null;
  let writes = Promise.resolve();
  let pending = 0;
  /** @param {Project} project */
  function write(project) {
    pending++;
    // Nacheinander, damit nie ein älterer Stand einen neueren überschreibt.
    writes = writes.then(() => writeStored(project)).then(() => {
      synced = project;
      status.textContent = '';
    }).catch((error) => {
      console.error('Speichern im Browser fehlgeschlagen', error);
      status.textContent = 'Dieser Browser konnte nicht speichern. Deine Änderungen gelten nur, bis du die Seite schließt.';
    }).finally(() => { pending--; });
  }

  const planner = createPlanner(write, () => {
    stale = true;
    requestDraw();
  });

  const lights = createLightCard({
    onLight: (state) => view.setLight(state),
    onNorth: (northDeg) => planner.setNorth(northDeg),
    onClose: () => {
      lightOpen = false;
      refresh();
      find('#open-light', HTMLButtonElement).focus();
    },
  });

  // ---------- Anzeige aus dem Stand ----------
  /** @param {Project} project @param {number} index */
  function judge(project, index) {
    const checked = checkPlacement(project, planner.placements, index);
    return checked && { message: describePlace(checked.result, checked.other, project.items[planner.placements[index].itemId], checked.front), result: checked.result };
  }

  /** @param {Project} project @param {string} id */
  const wayOf = (project, id) => describeWay(checkWay(project, id), project.items[id], project);

  const parts = createPartCard(partCard, planner, showHint);
  /** Möbel, die gerade nicht passen. Alle zu prüfen kostet Zeit, deshalb erst nach dem Loslassen. @type {{ project: Project | null, names: string[] }} */
  let misfits = { project: null, names: [] };
  function findMisfits() {
    const { project, part, placements } = planner;
    if (project && part && part.kind !== 'wall' && !planner.dragging && misfits.project !== project) {
      const names = displayNames(project.items);
      misfits = { project, names: placements.flatMap(({ itemId }, i) => (judge(project, i)?.message.tone === 'no-fit' ? [names[itemId]] : [])) };
    }
    return misfits.names;
  }

  /** Möbel, die in etwas stecken. Die schnelle Prüfung läuft auch beim Ziehen. @type {{ project: Project | null, found: import('../core/stuck.js').Stuck }} */
  let clashing = { project: null, found: { stuck: [], clashes: [] } };
  function findStuck() {
    const { project, placements } = planner;
    if (project && clashing.project !== project) clashing = { project, found: checkStuck(project, placements) };
    return clashing.found;
  }

  function refresh() {
    const { project, room, placements, selected, part } = planner;
    if (!project || !room || !sizeOf(room)) return;
    const judged = selected === null ? null : judge(project, selected);
    const erecting = judged?.result.erecting;
    const showArea = erecting && erecting.where !== 'here' && judged.result.verdict !== 'no_fit';
    view.show({
      room, items: project.items, placements: placements.every(({ itemId }) => project.items[itemId].w) ? placements : [], selected, part,
      tone: judged?.message.tone ?? 'none',
      erectAt: showArea ? erecting.area : null,
      stuck: findStuck().stuck,
      moving: planner.dragging,
    });
    if (judged && selected !== null) {
      const { tone, symbol, title, reason, advice } = judged.message;
      card.dataset.tone = tone;
      find('#card-symbol', HTMLElement).textContent = symbol;
      find('#card-title', HTMLElement).textContent = title;
      find('#card-name', HTMLElement).textContent = displayNames(project.items)[placements[selected].itemId];
      find('#card-reason', HTMLElement).textContent = reason;
      find('#card-advice', HTMLElement).textContent = advice;
      const way = wayOf(project, placements[selected].itemId);
      find('#open-way', HTMLElement).dataset.tone = way.tone;
      find('#way-symbol', HTMLElement).textContent = way.symbol;
      find('#way-title', HTMLElement).textContent = way.title;
      if (!position.hidden && !position.contains(document.activeElement)) fillPosition();
    }
    const busy = !sheet.hidden;
    parts.refresh(findMisfits());
    if (busy) partCard.hidden = true;
    card.hidden = busy || !judged;
    if (judged || part) lightOpen = false; // Unten ist nur für eine Karte Platz.
    lights.refresh(room, lightOpen && !busy);
    bar.hidden = busy || Boolean(judged) || Boolean(part) || lightOpen;
    whole.hidden = busy || !view.cameraMoved;
    undo.hidden = busy || !planner.canUndo;
    viewButton.hidden = busy;
    viewButton.textContent = view.viewpoint === 'top' ? 'In 3D' : 'In 2D';
  }

  // ---------- Fenster von unten ----------
  /** @param {string} title @param {() => void} fill @param {{ closable?: boolean }} [options] */
  function openSheet(title, fill, { closable = true } = {}) {
    sheetTitle.textContent = title;
    find('#sheet-close', HTMLButtonElement).hidden = !closable;
    fill();
    sheet.hidden = false;
    sheet.scrollTop = 0;
    hint.hidden = true;
    sheet.focus();
    refresh();
  }
  function closeSheet() {
    sheet.hidden = true;
    sheetBody.replaceChildren();
    canvas.focus({ preventScroll: true });
    refresh();
  }

  function openRoom() {
    // Im Beispiel beginnt hier das eigene Zimmer. Die Raumhöhe aus dem Umzugs-Check ist schon da.
    const room = planner.isExample ? ownRoom : planner.room;
    openSheet(planner.isExample ? 'Eigenes Zimmer' : 'Raum', () => fillRoomSheet(sheetBody, room, (next, part) => {
      const first = planner.isExample;
      planner.setRoom(next);
      if (part) planner.selectPart(part);
      closeSheet();
      if (first && !part) {
        showHint('Tipp auf eine Wand für Tür, Fenster, Heizung oder Schräge. Unter „Möbel“ kommen deine Möbel dazu.');
        return;
      }
      if (part) return;
      const waiting = Object.keys(planner.project?.items ?? {}).length > 0 && planner.placements.length === 0;
      if (planner.placements.length === 0) showHint(waiting ? 'Unter „Möbel“ stellst du deine Möbel hinein.' : 'Unter „Möbel“ geht es weiter.');
    }));
  }

  function openItems() {
    const { project } = planner;
    if (!project) return;
    const names = displayNames(project.items);
    openSheet('Möbel', () => fillItemList(sheetBody, Object.entries(project.items).map(([id, { w, d, h }]) => {
      const index = planner.placements.findIndex(({ itemId }) => itemId === id);
      const size = `${w ? numberText(w.cm) : '?'} × ${numberText(d.cm)} × ${numberText(h.cm)} cm`;
      return { id, name: names[id], size, way: wayOf(project, id), message: index < 0 ? null : judge(project, index)?.message ?? null };
    }), {
      doors: describeDoors(doorsOf(project)),
      onDoors: () => openDoors(openItems),
      onNew: (kind) => openSheet('Neues Möbel', () => fillItemForm(sheetBody, {
        kind, item: null, onSave: (item) => { planner.addItem(item); closeSheet(); showHint(DRAG_HINT); },
      })),
      onPick: (id) => {
        const index = planner.placements.findIndex(({ itemId }) => itemId === id);
        if (index >= 0) {
          planner.select(index);
          closeSheet();
        } else if (project.items[id].w) {
          planner.placeItem(id);
          closeSheet();
          showHint(DRAG_HINT);
        } else {
          // Aus dem Umzugs-Check kommt ein Schrank ohne Breite.
          openItem(id, () => planner.placeItem(id));
        }
      },
    }));
  }

  /** @param {string} id @param {() => void} [after] @param {() => void} [next] was danach zu sehen ist */
  function openItem(id, after, next = closeSheet) {
    const item = planner.project?.items[id];
    if (!item) return;
    openSheet(displayNames(planner.project?.items ?? {})[id], () => fillItemForm(sheetBody, {
      kind: item.kind, item,
      onSave: (changed) => { planner.updateItem(id, changed); after?.(); next(); },
      onRemove: () => { planner.removeItem(id); closeSheet(); showHint('Gelöscht. „Rückgängig“ holt es zurück.'); },
    }));
  }

  /** @param {() => void} after wohin es nach dem Speichern zurückgeht */
  function openDoors(after) {
    const { project } = planner;
    if (!project) return;
    openSheet('Türen auf dem Weg', () => fillDoorForm(sheetBody, project, (doors) => {
      planner.setDoors(doors);
      after();
    }));
  }

  /** @param {string} id */
  function openWay(id) {
    const { project } = planner;
    if (!project) return;
    openSheet(`Weg: ${displayNames(project.items)[id]}`, () => fillWaySheet(sheetBody, project, id, {
      onDoors: () => openDoors(() => openWay(id)), onItem: () => openItem(id, undefined, () => openWay(id)),
    }));
  }

  const DRAG_HINT = 'Zieh das Möbel mit dem Finger an seinen Platz.';
  let hintTimer = 0;
  /** @param {string} text */
  function showHint(text) {
    hint.textContent = text;
    hint.hidden = false;
    clearTimeout(hintTimer);
    hintTimer = window.setTimeout(() => { hint.hidden = true; }, 6000);
  }

  // ---------- Position als Zahl ----------
  function selectedBox() {
    const { project, selected, placements } = planner;
    if (!project || selected === null) return null;
    const placement = placements[selected];
    return { selected, placement, box: boxOf(footprintOf(project.items[placement.itemId], placement)) };
  }

  function fillPosition() {
    const now = selectedBox();
    const size = planner.room && sizeOf(planner.room);
    if (!now || !size) return;
    const [back, , , left] = sideWalls(size);
    const tidy = (/** @type {number} */ value) => numberText(Number(value.toFixed(1)));
    position.replaceChildren(
      textField('left', `von Wand ${WALL_NAMES[left]}`, tidy(now.box.x0), { unit: 'cm' }),
      textField('back', `von Wand ${WALL_NAMES[back]}`, tidy(now.box.y0), { unit: 'cm' }),
      textField('rot', 'gedreht', tidy(now.placement.rot), { unit: '°' }),
    );
  }

  /** Übernimmt gültige Zahlen sofort beim Verlassen des Feldes. */
  function applyPosition() {
    const now = selectedBox();
    const size = planner.room && sizeOf(planner.room);
    if (!now || !size) return;
    /** @type {Record<string, string>} */
    const errors = {};
    /** @param {string} key @param {number} max */
    const read = (key, max) => {
      const value = parseNumber(valueOf(position, key).replace('°', ''));
      if (value === null || value < 0 || value > max) errors[key] = `0 bis ${numberText(max)}`;
      return value ?? 0;
    };
    const [left, back, rot] = [read('left', size.w), read('back', size.l), read('rot', 360) % 360];
    showErrors(position, errors);
    if (Object.keys(errors).length) return;
    const item = planner.project?.items[now.placement.itemId];
    if (!item) return;
    // Nur geänderte Felder zählen, sonst würde gerundet, was niemand angefasst hat.
    const shown = (/** @type {number} */ value) => Number(value.toFixed(1));
    const turned = boxOf({ ...footprintOf(item, now.placement), rot });
    const rotated = rot !== shown(now.placement.rot);
    planner.setPlacement(now.selected, {
      ...(rotated ? { rot } : {}),
      x: left === shown(now.box.x0) && !rotated ? now.placement.x : left + (turned.x1 - turned.x0) / 2,
      y: back === shown(now.box.y0) && !rotated ? now.placement.y : back + (turned.y1 - turned.y0) / 2,
    });
  }
  position.addEventListener('change', applyPosition);
  position.addEventListener('submit', (event) => {
    event.preventDefault();
    applyPosition();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
  // Ein einzelnes Enter soll absenden, auch ohne sichtbaren Knopf.
  position.addEventListener('keydown', (event) => { if (event.key === 'Enter') position.requestSubmit(); });

  /** @param {boolean} open */
  function showPosition(open) {
    position.hidden = !open;
    openPosition.setAttribute('aria-expanded', String(open));
    if (open) fillPosition();
  }

  // ---------- Finger auf dem Bild ----------
  /**
   * @typedef {{ index: number, height: number, dx: number, dy: number }} ItemDrag
   * @typedef {{ id: string, z: number, offset: number }} OpeningDrag
   * @typedef {{ corner: true, dx: number, dy: number }} CornerDrag
   */
  /** @type {{ id: number, x: number, y: number, moved: boolean, drag: ItemDrag | OpeningDrag | CornerDrag | null } | null} */
  let touch = null;
  let fingers = 0;

  const selectedOpening = () => (planner.part?.kind === 'opening' ? planner.part.id : null);
  /** @param {PointerEvent} event */
  const pickAt = (event) => view.pick(event.clientX, event.clientY, selectedOpening());

  // Vor OrbitControls dran sein: Nur so lässt sich die Kamera rechtzeitig anhalten.
  canvas.addEventListener('pointerdown', (event) => {
    fingers++;
    if (fingers > 1) {
      if (touch && !touch.drag) touch.moved = true; // Zwei Finger bewegen die Kamera, kein Antippen.
      if (touch?.drag) event.stopImmediatePropagation();
      return;
    }
    if (position.contains(document.activeElement) || partCard.contains(document.activeElement)) /** @type {HTMLElement} */ (document.activeElement).blur();
    const hit = pickAt(event);
    touch = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false, drag: null };
    // Nur Ausgewähltes lässt sich ziehen, sonst verschiebt man beim Umschauen versehentlich etwas.
    const size = planner.part?.kind === 'corner' && planner.room ? sizeOf(planner.room) : null;
    const grip = size?.cut ? view.cornerPoint(event.clientX, event.clientY) : null;
    if (size?.cut && grip) {
      const [x, y] = innerPoint({ ...size, cut: size.cut });
      touch.drag = { corner: true, dx: x - grip[0], dy: y - grip[1] };
      canvas.setPointerCapture(event.pointerId);
      event.stopImmediatePropagation();
    } else if (hit?.kind === 'part' && hit.part.kind === 'opening' && hit.part.id === selectedOpening()) {
      const opening = planner.room?.openings[hit.part.id];
      const point = opening && view.wallPoint(event.clientX, event.clientY, opening.wall, hit.z);
      if (!opening || point?.wall !== opening.wall) return;
      touch.drag = { id: hit.part.id, z: hit.z, offset: opening.from.cm - point.s };
      canvas.setPointerCapture(event.pointerId);
      event.stopImmediatePropagation();
    } else if (hit?.kind === 'item' && hit.index === planner.selected) {
      const { x, y } = planner.placements[hit.index];
      touch.drag = { index: hit.index, height: hit.point[2], dx: x - hit.point[0], dy: y - hit.point[1] };
      canvas.setPointerCapture(event.pointerId);
      event.stopImmediatePropagation();
    }
  }, { capture: true });

  canvas.addEventListener('pointermove', (event) => {
    if (!touch || event.pointerId !== touch.id) {
      if (touch?.drag) event.stopImmediatePropagation();
      return;
    }
    if (Math.hypot(event.clientX - touch.x, event.clientY - touch.y) > TAP_PX) touch.moved = true;
    if (!touch.drag) return;
    event.stopImmediatePropagation();
    if (!touch.moved) return;
    hint.hidden = true;
    if ('corner' in touch.drag) {
      const to = view.planPoint(event.clientX, event.clientY, 0);
      if (to) planner.dragCorner(to[0] + touch.drag.dx, to[1] + touch.drag.dy);
      return;
    }
    if ('id' in touch.drag) {
      const { id, z, offset } = touch.drag;
      const wall = planner.room?.openings[id].wall;
      const to = wall === undefined ? null : view.wallPoint(event.clientX, event.clientY, wall, z);
      if (to) planner.dragOpening(id, to.wall, to.s + offset);
      return;
    }
    const point = view.planPoint(event.clientX, event.clientY, touch.drag.height);
    if (point) planner.dragTo(touch.drag.index, point[0] + touch.drag.dx, point[1] + touch.drag.dy);
  }, { capture: true });

  /** @param {PointerEvent} event */
  function release(event) {
    fingers = Math.max(0, fingers - 1);
    if (!touch || event.pointerId !== touch.id) return;
    const { moved, drag } = touch;
    touch = null;
    if (drag) planner.endDrag();
    else if (!moved && event.type === 'pointerup') {
      const hit = pickAt(event);
      showPosition(false);
      if (hit?.kind === 'part') planner.selectPart(hit.part);
      else planner.select(hit ? hit.index : null);
      if (hit) hint.hidden = true;
    }
  }
  canvas.addEventListener('pointerup', release, { capture: true });
  canvas.addEventListener('pointercancel', release, { capture: true });

  // ---------- Knöpfe ----------
  find('#open-items', HTMLButtonElement).addEventListener('click', openItems);
  find('#open-room', HTMLButtonElement).addEventListener('click', openRoom);
  find('#open-light', HTMLButtonElement).addEventListener('click', () => {
    lightOpen = true;
    hint.hidden = true;
    refresh();
    find('#time', HTMLInputElement).focus();
  });
  viewButton.addEventListener('click', () => {
    view.resetCamera(view.viewpoint === 'top' ? 'overview' : 'top');
    refresh();
  });
  whole.addEventListener('click', () => {
    view.resetCamera();
    refresh();
  });
  undo.addEventListener('click', () => {
    planner.undo();
    if (!position.hidden) fillPosition();
  });
  find('#card-close', HTMLButtonElement).addEventListener('click', () => { showPosition(false); planner.select(null); });
  find('#turn', HTMLButtonElement).addEventListener('click', () => {
    if (planner.selected !== null) planner.turn(planner.selected);
    if (!position.hidden) fillPosition();
  });
  openPosition.addEventListener('click', () => showPosition(Boolean(position.hidden)));
  find('#open-size', HTMLButtonElement).addEventListener('click', () => {
    if (planner.selected !== null) openItem(planner.placements[planner.selected].itemId);
  });
  find('#open-way', HTMLButtonElement).addEventListener('click', () => {
    if (planner.selected !== null) openWay(planner.placements[planner.selected].itemId);
  });
  find('#sheet-close', HTMLButtonElement).addEventListener('click', closeSheet);
  sheet.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !find('#sheet-close', HTMLButtonElement).hidden) closeSheet(); });

  // ---------- Laden ----------
  /** Raum aus dem Umzugs-Check, dem noch die Wände fehlen. @type {import('../data/contract.js').Room | null} */
  let ownRoom = null;

  /** @param {Project | null} stored */
  function open(stored) {
    synced = stored;
    planner.restore(stored);
    if (planner.room && sizeOf(planner.room)) return;
    if (planner.room?.outline) {
      fail('Dieses Zimmer hat eine Form, die hier noch nicht geht. Möglich sind bisher rechteckige und L-förmige Zimmer. Deine Daten sind unverändert.');
      return;
    }
    ownRoom = planner.room;
    planner.showExample(exampleProject());
    openSheet('Eigenes Zimmer in 3D', () => {
      const text = element('p', '', 'Gib dein Zimmer ein und schieb deine Möbel hinein. Bei jedem siehst du sofort, ob es passt und warum.');
      sheetBody.replaceChildren(text,
        button('Eigenes Zimmer eingeben', openRoom, 'primary'),
        button('Beispiel ausprobieren', () => {
          closeSheet();
          showHint('Beispielzimmer: Tipp den Schrank an und zieh ihn. Oder tipp auf eine Wand, vorn auf ihren Buchstaben.');
        }));
    }, { closable: false });
  }

  /** Hat eine andere Seite inzwischen gespeichert, gilt deren Stand. */
  async function syncFromStorage() {
    if (pending > 0 || planner.dragging || !sheet.hidden) return;
    try {
      const stored = await readStored();
      if (stored === undefined || pending > 0) return;
      const { project } = validateProject(stored);
      if (project && !sameContent(project, synced)) open(project);
    } catch (error) {
      console.error('Browserspeicher nicht lesbar', error);
    }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncFromStorage(); });
  window.addEventListener('pageshow', (event) => { if (event.persisted) syncFromStorage(); });

  /** @type {Project | null} */
  let stored = null;
  let unreadable = '';
  try {
    const raw = await readStored();
    if (raw !== undefined) {
      const { project, error } = validateProject(raw);
      stored = project;
      if (error) unreadable = error.message;
    }
  } catch (error) {
    console.error('Browserspeicher nicht lesbar', error);
  }

  view.setQuality(quality);
  lights.start();
  new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    // Der Platz der Karte bleibt immer frei, damit das Zimmer beim Antippen nicht springt.
    view.resize(width, height, height > width || height >= 480
      ? { left: 8, right: width - 8, top: 64, bottom: height - Math.min(250, height * 0.42) }
      : { left: 8, right: width - 356, top: 60, bottom: height - 12 });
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

  status.textContent = '';
  open(stored);
  refresh();
  if (unreadable) status.textContent = `Der gespeicherte Stand ist nicht lesbar. ${unreadable}`;
  await view.prepare();
  requestDraw();

  // Nur für die Prüfung im Browser: findet Möbel auf dem Bild und zählt belegten Speicher.
  if (import.meta.env.DEV) Object.assign(window, { planner, view });
}

requestAnimationFrame(() => setTimeout(() => {
  start().catch((error) => {
    console.error(error);
    fail('Beim Aufbau des Zimmers ist ein Fehler aufgetreten. Lade die Seite bitte neu.');
  });
}));
