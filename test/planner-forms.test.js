import test from 'node:test';
import assert from 'node:assert/strict';
import { exampleProject } from '../src/data/example.js';
import { validateProject } from '../src/data/file.js';
import { KINDS, displayNames, readItem, startValues, toItemValues, unusualSize } from '../src/data/item-form.js';
import { readRoom, toRoomValues } from '../src/data/room-form.js';

const values = () => ({
  width: '400', length: '350,5', sizeSrc: 'measured', height: '250', heightSrc: 'estimated',
  slopes: [{ wall: '3', knee: '100', angle: '45°', src: 'measured' }],
  openings: [
    { id: 'door1', type: 'door', wall: '1', from: '10', width: '86', height: '200', sill: '', hinge: 'end', opens: 'in', src: 'measured' },
    { id: 'window1', type: 'window', wall: '1', from: '150', width: '120', height: '120', sill: '0', hinge: '', opens: '', src: 'estimated' },
  ],
});
const wrap = (room) => ({ schemaVersion: 4, rooms: { r1: room }, items: {}, layouts: {} });

test('Zimmer: Eingabe ergibt einen gültigen Raum und kommt unverändert zurück', () => {
  const { room, errors } = readRoom(values(), null);
  assert.deepEqual(errors, {});
  assert.equal(validateProject(wrap(room)).error, null);
  assert.deepEqual(readRoom(toRoomValues(room), room).room, room);
  assert.deepEqual(room.outline[2], [400, 350.5]);
});

test('Zimmer: Himmelsrichtung bleibt erhalten, obwohl das Formular sie nicht zeigt', () => {
  const { room } = readRoom(values(), { height: { cm: 1, src: 'measured' }, slopes: [], openings: {}, northDeg: 12 });
  assert.equal(room.northDeg, 12);
});

const wrong = {
  width: (v) => { v.width = ''; },
  length: (v) => { v.length = '3,5'; },
  sizeSrc: (v) => { v.sizeSrc = ''; },
  height: (v) => { v.height = '-250'; },
  'slopes.0.wall': (v) => { v.slopes[0].wall = ''; },
  'slopes.0.knee': (v) => { v.slopes[0].knee = '250'; },
  'slopes.0.angle': (v) => { v.slopes[0].angle = '95'; },
  'slopes.1.wall': (v) => { v.slopes.push({ ...v.slopes[0] }); },
  'openings.0.hinge': (v) => { v.openings[0].hinge = ''; },
  'openings.0.from': (v) => { v.openings[0].from = '300'; },
  'openings.0.src': (v) => { v.openings[0].src = ''; },
  'openings.1.from': (v) => { v.openings[1].from = '50'; },
  'openings.1.height': (v) => { v.openings[1].height = '260'; },
};
for (const [key, change] of Object.entries(wrong)) {
  test(`Zimmer: Fehler bei ${key} → Meldung am Feld, kein Raum`, () => {
    const input = values();
    change(input);
    const { room, errors } = readRoom(input, null);
    assert.equal(room, null);
    assert.deepEqual(Object.keys(errors), [key]);
    assert.ok(errors[key].length > 10);
  });
}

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
