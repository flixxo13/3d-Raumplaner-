import test from 'node:test';
import assert from 'node:assert/strict';
import { exampleProject } from '../src/data/example.js';
import { validateProject } from '../src/data/file.js';
import { readItem, startValues } from '../src/data/item-form.js';
import { createPlanner } from '../src/state/planner.js';
import { checkPlacement } from '../src/ui/planner-check.js';
import { describePlace } from '../src/ui/planner-messages.js';

const start = (project = exampleProject()) => {
  const written = [];
  const planner = createPlanner((next) => { written.push(next); }, () => {});
  planner.restore(project);
  return { planner, written };
};
const make = (kind) => readItem(startValues(kind), kind, null).item;
const messageFor = (project, index = 0) => {
  const { placements } = project.layouts.l1;
  const { result, other, front } = checkPlacement(project, placements, index);
  return describePlace(result, other, project.items[placements[index].itemId], front);
};

test('Ziehen: viele Schritte, ein Speichern, ein Rückgängig', () => {
  const { planner, written } = start();
  const before = planner.project;
  for (let x = 200; x < 260; x += 5) planner.dragTo(1, x, 200);
  assert.equal(written.length, 0);
  planner.endDrag();
  assert.equal(written.length, 1);
  assert.equal(planner.placements[1].y, 200);
  assert.equal(validateProject(planner.project).error, null);
  planner.undo();
  assert.deepEqual(planner.project, before);
  assert.equal(planner.canUndo, false);
  assert.deepEqual(before, exampleProject());
});

test('Beispiel wird nie gespeichert, der eigene Stand bleibt und bekommt das neue Zimmer', () => {
  const own = {
    schemaVersion: 4, rooms: { r1: { height: { cm: 240, src: 'measured' }, slopes: [], openings: {} } },
    items: { i1: { name: 'Schrank', d: { cm: 60, src: 'spec' }, h: { cm: 200, src: 'spec' }, assembled: 'lying' } },
    layouts: { l1: { roomId: 'r1', placements: [] } },
  };
  const { planner, written } = start(own);
  planner.showExample(exampleProject());
  planner.setPlacement(1, { x: 250 });
  planner.addItem(make('chair'));
  planner.undo();
  assert.equal(written.length, 0);
  planner.setRoom(exampleProject().rooms.r1);
  assert.equal(written.length, 1);
  assert.deepEqual(planner.project, { ...own, rooms: { r1: exampleProject().rooms.r1 } });
  assert.equal(planner.canUndo, false);
});

test('Möbel anlegen, ändern, löschen, zurückholen; andere Räume bleiben unberührt', () => {
  const project = exampleProject();
  project.rooms.r2 = { height: { cm: 240, src: 'measured' }, slopes: [], openings: {} };
  project.layouts.l2 = { roomId: 'r2', placements: [{ itemId: 'dresser', x: 1, y: 2, z: 0, rot: 0 }] };
  const { planner } = start(project);
  planner.addItem(make('chair'));
  assert.equal(planner.selected, 3);
  assert.deepEqual(planner.project.layouts.l2, project.layouts.l2);
  assert.equal(validateProject(planner.project).error, null);
  const id = planner.placements[3].itemId;
  assert.ok(!Object.hasOwn(project.items, id));
  planner.removeItem(id);
  assert.equal(planner.project.items[id], undefined);
  assert.equal(planner.placements.length, 3);
  planner.undo();
  assert.equal(planner.placements.length, 4);
});

test('Neues Möbel landet auf freiem Boden, notfalls gedreht', () => {
  const { planner } = start();
  for (const kind of ['sofa', 'chair', 'table']) {
    planner.addItem(make(kind));
    const { finding } = checkPlacement(planner.project, planner.placements, planner.selected).result;
    assert.notEqual(finding.code, 'overlap', kind);
  }
});

test('Drehen an der Wand: bleibt an der Wand und im Zimmer', () => {
  const { planner } = start();
  planner.turn(1);
  const { x, y, rot } = planner.placements[1];
  assert.equal(rot, 270);
  assert.equal(y, 380 - 75);
  assert.ok(x >= 30 && x <= 390);
  assert.notEqual(checkPlacement(planner.project, planner.placements, 1).result.finding.code, 'outside');
});

test('Texte: jedes Urteil mit Symbol, Wort und Grund', () => {
  const texts = new Map();
  /** @param {string} name @param {(p: any) => void} change */
  const say = (name, change) => {
    const project = exampleProject();
    project.layouts.l1.placements = [{ itemId: 'wardrobe', x: 300, y: 60, z: 0, rot: 0 }];
    change(project);
    texts.set(name, messageFor(project));
  };
  say('passt', () => {});
  say('umweg', (p) => { p.layouts.l1.placements[0].y = 350; p.layouts.l1.placements[0].x = 210; p.layouts.l1.placements[0].rot = 180; p.rooms.r1.outline = [[0, 0], [420, 0], [420, 380], [0, 380]]; p.layouts.l1.placements.push({ itemId: 'bed', x: 210, y: 200, z: 0, rot: 90 }); });
  say('schräge', (p) => { p.layouts.l1.placements[0].x = 90; });
  say('geschätzt', (p) => { p.rooms.r1.height = { cm: 215, src: 'estimated' }; p.rooms.r1.openings = {}; });
  say('ohne Maß', (p) => { p.items.wardrobe.assembled = 'standing'; });
  say('tür', (p) => { p.items.wardrobe.assembled = 'placed'; p.layouts.l1.placements[0].y = 340; p.layouts.l1.placements[0].x = 340; });
  say('überschneidet', (p) => { p.layouts.l1.placements.push({ itemId: 'bed', x: 300, y: 100, z: 0, rot: 0 }); });
  const titles = Object.fromEntries([...texts].map(([name, { title }]) => [name, title]));
  assert.deepEqual(titles, {
    passt: 'Passt hier', umweg: 'Passt mit Umweg', schräge: 'Passt nicht', geschätzt: 'Bitte nachmessen',
    'ohne Maß': 'Noch kein Urteil', tür: 'Passt nicht', überschneidet: 'Hier kein Platz',
  });
  for (const { symbol, title, reason, advice } of texts.values()) {
    assert.ok(symbol && title && reason.length > 15);
    assert.doesNotMatch(`${reason} ${advice}`, /undefined|NaN|null|garantiert/);
  }
  assert.match(texts.get('schräge').advice, /weiter von der Schräge weg/);
  assert.match(texts.get('überschneidet').reason, /„Bett“/);
  assert.match(texts.get('tür').reason, /Tür/);
});

test('Texte: zu niedrige Decke nennt Ursache und nötige Höhe, falsche Maße fallen auf', () => {
  const project = exampleProject();
  project.layouts.l1.placements = [{ itemId: 'wardrobe', x: 300, y: 60, z: 0, rot: 0 }];
  const { wardrobe } = project.items;
  wardrobe.h.cm = 245;
  const tall = messageFor(project);
  assert.equal(tall.title, 'Passt nicht');
  assert.match(tall.reason, /Decke ist zu niedrig zum Aufrichten: Schräg gekippt braucht es 252,2 cm Höhe, es fehlen etwa 2,2 cm/);
  // Nachgestellt vom S23: Schrank ohne Art, Decke 240, es fehlen 238,6 cm.
  Object.assign(project, exampleProject());
  project.rooms.r1 = { ...project.rooms.r1, outline: [[0, 0], [1200, 0], [1200, 1200], [0, 1200]], height: { cm: 240, src: 'measured' }, slopes: [], openings: {} };
  project.items.wardrobe = { name: 'Schrank', w: { cm: 200, src: 'measured' }, d: { cm: 355, src: 'measured' }, h: { cm: 321, src: 'measured' }, assembled: 'lying' };
  project.layouts.l1.placements = [{ itemId: 'wardrobe', x: 600, y: 600, z: 0, rot: 0 }];
  const swapped = messageFor(project);
  assert.equal(swapped.title, 'Passt nicht');
  assert.match(swapped.advice, /Tiefe 355 cm ist ungewöhnlich viel/);
});

test('Schrank: Bett direkt davor gibt einen Hinweis und ändert das Urteil nicht', () => {
  const project = exampleProject();
  project.layouts.l1.placements = [{ itemId: 'wardrobe', x: 300, y: 30, z: 0, rot: 0 }];
  const free = messageFor(project);
  assert.doesNotMatch(free.advice, /davor/);
  project.items.wardrobe.assembled = 'placed';
  project.layouts.l1.placements.push({ itemId: 'bed', x: 300, y: 170, z: 0, rot: 0 });
  const blocked = messageFor(project);
  assert.equal(blocked.title, 'Passt hier');
  assert.match(blocked.advice, /Direkt davor steht „Bett“, Türen gehen vielleicht nicht ganz auf/);
});

test('Tür ziehen: viele Schritte, ein Speichern, ein Rückgängig, Abstand gilt danach als geschätzt', () => {
  const { planner, written } = start();
  const before = planner.project;
  planner.selectPart({ kind: 'opening', id: 'door1' });
  for (let from = 20; from <= 150; from += 10) planner.dragOpening('door1', 2, from);
  assert.equal(written.length, 0);
  planner.endDrag();
  assert.equal(written.length, 1);
  assert.deepEqual(planner.room.openings.door1.from, { cm: 150, src: 'estimated' });
  assert.equal(planner.room.openings.door1.width.src, 'measured');
  assert.equal(validateProject(planner.project).error, null);
  planner.undo();
  assert.deepEqual(planner.project, before);
  assert.deepEqual(planner.part, { kind: 'opening', id: 'door1' });
});

test('Tür antippen ohne Ziehen ändert nichts', () => {
  const { planner, written } = start();
  planner.dragOpening('door1', 2, 20.4);
  planner.endDrag();
  assert.equal(written.length, 0);
  assert.equal(planner.canUndo, false);
  assert.equal(planner.room.openings.door1.from.src, 'measured');
});

test('Einbauen, entfernen, zurückholen: Auswahl passt immer zum Stand', () => {
  const { planner } = start();
  planner.select(1);
  assert.equal(planner.addOpening('window', 1, 200), true);
  assert.equal(planner.selected, null);
  assert.deepEqual(planner.part, { kind: 'opening', id: 'window2' });
  assert.equal(validateProject(planner.project).error, null);
  planner.undo();
  assert.equal(planner.part, null);
  assert.equal(planner.addSlope(1), true);
  assert.deepEqual(planner.part, { kind: 'slope', index: 1 });
  planner.removePart();
  assert.equal(planner.room.slopes.length, 1);
  planner.undo();
  assert.equal(planner.room.slopes.length, 2);
  planner.undo();
  assert.deepEqual(planner.project, exampleProject());
  planner.selectPart({ kind: 'wall', wall: 0, at: null });
  planner.addItem(make('chair'));
  assert.equal(planner.part, null);
});

test('Urteil folgt der verschobenen Tür', () => {
  const { planner } = start();
  const title = () => describePlace(...(({ result, other, front }) => [result, other, planner.project.items.wardrobe, front])(checkPlacement(planner.project, planner.placements, 1))).title;
  planner.setPlacement(1, { x: 330 });
  planner.updateItem('wardrobe', { ...planner.project.items.wardrobe, assembled: 'placed' });
  planner.dragOpening('door1', 2, 300);
  planner.endDrag();
  assert.equal(title(), 'Passt hier');
  planner.dragOpening('door1', 2, 40);
  planner.endDrag();
  assert.equal(title(), 'Passt nicht');
});
