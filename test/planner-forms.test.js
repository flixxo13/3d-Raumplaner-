import test from 'node:test';
import assert from 'node:assert/strict';
import { exampleProject } from '../src/data/example.js';
import { validateProject } from '../src/data/file.js';
import { KINDS, displayNames, readItem, startValues, toItemValues, unusualSize } from '../src/data/item-form.js';
import { readOpening, readRoom, readSlope, toOpeningValues, toRoomValues, toSlopeValues } from '../src/data/room-form.js';

const values = () => ({ width: '400', length: '350,5', sizeSrc: 'measured', height: '250', heightSrc: 'estimated' });
const wrap = (room) => ({ schemaVersion: 5, rooms: { r1: room }, items: {}, layouts: {} });
const cm = (value, src = 'measured') => ({ cm: value, src });
/** Schräge an D, dazu Tür und Fenster an B. */
const built = () => ({
  outline: [[0, 0], [400, 0], [400, 350.5], [0, 350.5]], outlineSrc: 'measured', height: cm(250, 'estimated'),
  slopes: [{ wall: 3, knee: cm(100), angle: { deg: 45, src: 'measured' } }],
  openings: {
    door1: { type: 'door', wall: 1, from: cm(10), width: cm(86), height: cm(200), hinge: 'end', opens: 'in' },
    window1: { type: 'window', wall: 1, from: cm(150, 'estimated'), width: cm(120, 'estimated'), height: cm(120, 'estimated'), sill: cm(0, 'estimated') },
  },
});

test('Zimmer: Eingabe ergibt einen gültigen Raum und kommt unverändert zurück', () => {
  const { room, errors } = readRoom(values(), null);
  assert.deepEqual(errors, {});
  assert.equal(validateProject(wrap(room)).error, null);
  assert.deepEqual(readRoom(toRoomValues(room), room).room, room);
  assert.deepEqual(room.outline[2], [400, 350.5]);
});

test('Zimmer: Türen, Fenster, Schrägen und Himmelsrichtung bleiben beim Ändern der Wandmaße erhalten', () => {
  const base = { ...built(), northDeg: 12 };
  const { room } = readRoom({ ...values(), width: '420' }, base);
  assert.deepEqual(room, { ...base, outline: [[0, 0], [420, 0], [420, 350.5], [0, 350.5]] });
});

const wrong = {
  width: { width: '' }, length: { length: '3,5' }, sizeSrc: { sizeSrc: '' }, height: { height: '-250' }, heightSrc: { heightSrc: '' },
};
for (const [key, change] of Object.entries(wrong)) {
  test(`Zimmer: Fehler bei ${key} → Meldung am Feld, kein Raum`, () => {
    const { room, errors } = readRoom({ ...values(), ...change }, null);
    assert.equal(room, null);
    assert.deepEqual(Object.keys(errors), [key]);
    assert.ok(errors[key].length > 10);
  });
}

test('Zimmer: zu klein für Tür, Fenster oder Kniestock → Meldung am passenden Maß, kein Raum', () => {
  const small = (change) => readRoom({ ...values(), ...change }, built());
  assert.match(small({ length: '260' }).errors.length, /Fenster ragt über das Ende von Wand B hinaus. Ändere zuerst das Fenster/);
  assert.match(small({ height: '190' }).errors.height, /Tür ist hier höher als Wand B/);
  const flat = { ...built(), openings: {}, slopes: [{ wall: 3, knee: cm(200), angle: { deg: 45, src: 'measured' } }] };
  assert.match(readRoom({ ...values(), height: '200' }, flat).errors.height, /Kniestock/);
});

test('Tür, Fenster, Schräge: unverändert zurück, auch mit gemischter Herkunft und Maßen außerhalb der üblichen Grenzen', () => {
  const room = built();
  room.openings.door1.from.src = 'estimated';
  room.openings.window1.width.cm = 15;
  for (const id of ['door1', 'window1']) assert.deepEqual(readOpening(toOpeningValues(room.openings[id]), room, id), { opening: room.openings[id], errors: {} });
  assert.equal(toOpeningValues(room.openings.door1).src, '');
  room.openings = {};
  room.slopes[0].angle = { deg: 3, src: 'spec' };
  assert.deepEqual(readSlope(toSlopeValues(room.slopes[0]), room, 0), { slope: room.slopes[0], errors: {} });
});

test('Tür: neue Zahl behält die Herkunft, gewählte Herkunft gilt für alle Maße', () => {
  const room = built();
  room.openings.door1.from.src = 'estimated';
  const shown = toOpeningValues(room.openings.door1);
  const moved = readOpening({ ...shown, from: '12,5' }, room, 'door1').opening;
  assert.deepEqual([moved.from, moved.width], [cm(12.5, 'estimated'), cm(86)]);
  const measured = readOpening({ ...shown, src: 'measured' }, room, 'door1').opening;
  assert.deepEqual([measured.from.src, measured.width.src, measured.height.src], ['measured', 'measured', 'measured']);
  assert.equal(measured.hinge, 'end');
});

const wrongParts = {
  'Abstand leer': ['door1', { from: '' }, 'from'],
  'Tür über das Ende': ['door1', { from: '300' }, 'from'],
  'Fenster in der Tür': ['window1', { from: '50' }, 'from'],
  'Fenster höher als die Wand': ['window1', { height: '260' }, 'height'],
  'Türbreite sinnlos': ['door1', { width: '8,6' }, 'width'],
  'Fenster ab Boden negativ': ['window1', { sill: '-5' }, 'sill'],
};
for (const [name, [id, change, key]] of Object.entries(wrongParts)) {
  test(`${name} → Meldung bei ${key}, nichts wird übernommen`, () => {
    const room = built();
    const { opening, errors } = readOpening({ ...toOpeningValues(room.openings[id]), ...change }, room, id);
    assert.equal(opening, null);
    assert.deepEqual(Object.keys(errors), [key]);
    assert.ok(errors[key].length > 10);
  });
}

test('Schräge: Kniestock, Neigung und Fenster darunter werden geprüft', () => {
  const room = built();
  const read = (change, base = room) => readSlope({ ...toSlopeValues(base.slopes[0]), ...change }, base, 0);
  assert.deepEqual(Object.keys(read({ knee: '250' }).errors), ['knee']);
  assert.deepEqual(Object.keys(read({ angle: '95' }).errors), ['angle']);
  assert.equal(read({ knee: '80', angle: '50°' }).slope.angle.deg, 50);
  const under = { ...room, openings: { window1: { ...room.openings.window1, wall: 3, height: cm(90) } } };
  assert.match(read({ knee: '80' }, under).errors.knee, /Fenster ist hier höher als Wand D/);
});

test('Möbel: typische Startwerte sind gültig und gelten als geschätzt', () => {
  for (const kind of Object.keys(KINDS)) {
    const { item, errors } = readItem(startValues(kind), kind, null);
    assert.deepEqual(errors, {});
    assert.equal(item.h.src, 'estimated');
    const project = { ...wrap(readRoom(values(), null).room), items: { i1: item } };
    assert.equal(validateProject(project).error, null);
    assert.deepEqual(readItem(toItemValues(item), item.kind, item).item, item);
  }
});

test('Möbel: gemischte Herkunft bleibt, solange niemand neu wählt', () => {
  const base = { name: 'Schrank', d: { cm: 60, src: 'measured' }, h: { cm: 236, src: 'spec' }, assembled: 'lying' };
  const shown = toItemValues(base);
  assert.equal(shown.src, '');
  assert.deepEqual(Object.keys(readItem(shown, undefined, base).errors), ['w']);
  assert.deepEqual(Object.keys(readItem({ ...shown, w: '150' }, undefined, base).errors), ['src']);
  const { item } = readItem({ ...shown, w: '150', src: 'measured' }, undefined, base);
  assert.equal(item.h.src, 'measured');
  const whole = { ...base, w: { cm: 150, src: 'spec' } };
  assert.deepEqual(readItem(toItemValues(whole), undefined, whole).item, whole);
});

test('Möbel: Name, Aufbauart und Montagehöhe werden geprüft', () => {
  const start = startValues('wardrobe');
  assert.deepEqual(Object.keys(readItem({ ...start, name: ' ' }, 'wardrobe', null).errors), ['name']);
  assert.deepEqual(Object.keys(readItem({ ...start, assembled: '' }, 'wardrobe', null).errors), ['assembled']);
  assert.deepEqual(Object.keys(readItem({ ...start, assembled: 'standing', assemblyHeight: '150' }, 'wardrobe', null).errors), ['assemblyHeight']);
});

test('Beispielzimmer erfüllt den Datenvertrag', () => assert.equal(validateProject(exampleProject()).error, null));

test('Bett: Höhe ohne Kopfteil ist freiwillig, aber nie höher als das Bett', () => {
  const start = startValues('bed');
  assert.equal(readItem(start, 'bed', null).item.frontH.cm, 50);
  assert.equal('frontH' in readItem({ ...start, frontH: '' }, 'bed', null).item, false);
  assert.deepEqual(Object.keys(readItem({ ...start, frontH: '91' }, 'bed', null).errors), ['frontH']);
});

test('Ungewöhnliche Maße fallen auf, übliche nicht', () => {
  for (const kind of Object.keys(KINDS)) assert.equal(unusualSize(kind, KINDS[kind].d, KINDS[kind].h), '');
  assert.match(unusualSize('wardrobe', 200, 60), /vertauscht/);
  assert.match(unusualSize('bed', 200, 200), /Höhe/);
  assert.match(unusualSize(undefined, 355, 200), /Tiefe/);
});

test('Gleiche Namen bekommen Nummern, ohne vorhandene Namen zu treffen', () => {
  const named = (...names) => Object.fromEntries(names.map((name, i) => [`i${i}`, { name }]));
  assert.deepEqual(Object.values(displayNames(named('Bett', 'Schrank', 'Bett'))), ['Bett 1', 'Schrank', 'Bett 2']);
  assert.deepEqual(Object.values(displayNames(named('Bett', 'Bett 1', 'Bett'))), ['Bett 2', 'Bett 1', 'Bett 3']);
  assert.deepEqual(Object.values(displayNames(named('constructor', 'constructor'))), ['constructor 1', 'constructor 2']);
});
