import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAX_FILE_BYTES, parseProject, serialize } from '../src/data/file.js';
import { readForm, toFormValues } from '../src/data/form.js';
import { createStore } from '../src/state/store.js';
import { buildValidator, outputFile } from '../scripts/build-schema.js';

const cm = (value, src = 'measured') => ({ cm: value, src });

// Nutzt jedes Feld des Datenvertrags, auch solche, die die Seite noch nicht zeigt.
const full = () => ({
  schemaVersion: 4,
  rooms: {
    r1: {
      outline: [[0, 0], [400, 0], [400, 350], [0, 350]], outlineSrc: 'measured',
      height: cm(250.5), northDeg: 12.5, entry: { w: cm(80), h: cm(198) },
      slopes: [{ wall: 3, knee: cm(0), angle: { deg: 45, src: 'estimated' } }],
      openings: {
        door1: { type: 'door', wall: 1, from: cm(10), width: cm(88.5), height: cm(200), hinge: 'end', opens: 'in' },
        window1: { type: 'window', wall: 1, from: cm(150), width: cm(120), height: cm(110), sill: cm(0, 'estimated') },
      },
    },
    r2: { height: cm(240, 'estimated'), slopes: [], openings: {}, entry: 'none' },
  },
  items: {
    i1: { name: 'Schrank „Groß“ 🚪', kind: 'wardrobe', w: cm(150, 'spec'), d: cm(60, 'spec'), h: cm(236, 'spec'), assembled: 'lying', assemblyHeight: cm(245) },
    i2: { name: '<b>Regal</b>', d: cm(30), h: cm(200), assembled: 'standing', transportParts: [{ w: cm(30), d: cm(2), h: cm(200) }] },
    i3: { name: 'Bett', kind: 'bed', w: cm(140), d: cm(205), h: cm(110), frontH: cm(50), assembled: 'placed', transportParts: [] },
  },
  access: { house: { w: cm(95), h: cm(205, 'estimated') }, flat: 'none' },
  layouts: { l1: { roomId: 'r1', placements: [{ itemId: 'i1', x: 75, y: 30, z: 0, rot: 90 }] } },
});

const bytesOf = (text) => new TextEncoder().encode(text);
const parse = (data) => parseProject(bytesOf(typeof data === 'string' ? data : JSON.stringify(data)));
const changed = (change) => { const data = full(); change(data); return data; };
/** Nimmt weg, was es vor Version 4 nicht gab. */
const withoutTransport = (p) => {
  delete p.access;
  for (const room of Object.values(p.rooms)) delete room.entry;
  for (const item of Object.values(p.items)) delete item.transportParts;
};
const values = {
  roomHeight: '250', roomHeightSrc: 'measured', height: '236,5', heightSrc: 'spec',
  depth: '60', depthSrc: 'spec', assembled: 'standing', assemblyHeight: '245',
};

test('Prüffunktion ist aus dem aktuellen Schema erzeugt', () => {
  assert.equal(readFileSync(outputFile, 'utf8'), buildValidator(), 'Bitte „npm run schema“ ausführen.');
});

test('AC-12: speichern, laden, erneut speichern ergibt dieselbe Datei', () => {
  for (const project of [full(), readForm(values).project]) {
    const first = serialize(project);
    const loaded = parse(first);
    assert.equal(loaded.error, null);
    assert.deepEqual(loaded.project, project);
    assert.equal(serialize(loaded.project), first);
  }
});

test('AC-12: auch der Weg über die Eingabefelder verändert nichts', () => {
  for (const project of [full(), readForm(values).project]) {
    const again = readForm(toFormValues(project), project);
    assert.deepEqual(again.errors, {});
    assert.equal(serialize(again.project), serialize(project));
  }
});

test('Eingaben ändern nur das gezeigte Möbelstück und den gezeigten Raum', () => {
  const base = full();
  const { project } = readForm({ ...toFormValues(base), depth: '55' }, base);
  const expected = changed((p) => { p.items.i1.d.cm = 55; });
  assert.deepEqual(project, expected);
  assert.deepEqual(base, full());
});

test('Ein höherer Schrank verwirft die unsichtbare, veraltete Montagehöhe', () => {
  const base = full();
  const { project } = readForm({ ...toFormValues(base), height: '246' }, base);
  assert.equal(project.items.i1.assemblyHeight, undefined);
  assert.equal(parse(serialize(project)).error, null);
});

test('AC-12: eine abgeschnittene Datei wird an jeder Stelle abgelehnt', () => {
  const bytes = bytesOf(serialize(full()).trimEnd());
  for (let length = 0; length < bytes.length; length++) {
    const { project, error } = parseProject(bytes.slice(0, length));
    assert.equal(project, null);
    assert.equal(error.code, 'unreadable', `Länge ${length}`);
  }
});

test('Obergrenze: 1 MB geht, ein Byte mehr nicht', () => {
  const text = serialize(full());
  const padded = text + ' '.repeat(MAX_FILE_BYTES - bytesOf(text).length);
  assert.equal(parse(padded).error, null);
  assert.equal(parse(`${padded} `).error.code, 'too_large');
});

const rejected = {
  'kein JSON': ['Hallo', 'unreadable'],
  'extrem verschachtelt': ['['.repeat(400_000) + ']'.repeat(400_000), 'unreadable'],
  'null': ['null', 'not_a_project'],
  'Liste': ['[]', 'not_a_project'],
  'fremdes JSON': [{ name: 'x' }, 'not_a_project'],
  'neuere Version': [changed((p) => { p.schemaVersion = 5; }), 'newer_version'],
  'unbekannte Version': [changed((p) => { p.schemaVersion = 0; }), 'schema'],
  'unbekanntes Feld': [changed((p) => { p.items.i1.color = 'rot'; }), 'schema'],
  'fehlendes Feld': [changed((p) => { delete p.items.i1.h; }), 'schema'],
  'Maß als Text': [changed((p) => { p.items.i1.h.cm = '236'; }), 'schema'],
  'Maß zu klein': [changed((p) => { p.items.i1.h.cm = 0.9; }), 'schema'],
  'Maß zu groß': [changed((p) => { p.rooms.r1.height.cm = 5001; }), 'schema'],
  'Maß unendlich': [serialize(full()).replace('250.5', '1e999'), 'schema'],
  'unbekannte Herkunft': [changed((p) => { p.items.i1.h.src = 'ki'; }), 'schema'],
  'ungültige ID': [changed((p) => { p.items['1 <x>'] = p.items.i2; }), 'schema'],
  'kein Raum': [changed((p) => { p.rooms = {}; }), 'schema'],
  '21 Räume': [changed((p) => { for (let i = 3; i <= 21; i++) p.rooms[`r${i}`] = p.rooms.r2; }), 'schema'],
  '501 Möbel': [changed((p) => { for (let i = 4; i <= 501; i++) p.items[`i${i}`] = p.items.i2; }), 'schema'],
  'Tür mit Brüstung': [changed((p) => { p.rooms.r1.openings.door1.sill = cm(90); }), 'schema'],
  'Fenster mit Türband': [changed((p) => { p.rooms.r1.openings.window1.hinge = 'end'; }), 'schema'],
  'unbekannte Öffnung': [changed((p) => { p.rooms.r1.openings.door1.type = 'luke'; }), 'schema'],
  'neue Version mit alter Liste': [changed((p) => { p.rooms.r1.openings = []; }), 'schema'],
  'Tür an fehlender Wand': [changed((p) => { p.rooms.r1.openings.door1.wall = 4; }), 'rules'],
  'Tür ohne Wände': [changed((p) => { delete p.rooms.r1.outline; p.rooms.r1.slopes = []; }), 'rules'],
  'Tür länger als die Wand': [changed((p) => { p.rooms.r1.openings.door1.from.cm = 300; }), 'rules'],
  'Tür und Fenster überlappen': [changed((p) => { p.rooms.r1.openings.window1.from.cm = 50; }), 'rules'],
  'vorn höher als ganz': [changed((p) => { p.items.i3.frontH.cm = 111; }), 'rules'],
  'Tür auf dem Weg ohne Höhe': [changed((p) => { delete p.access.house.h; }), 'schema'],
  'Tür auf dem Weg mit fremdem Wort': [changed((p) => { p.access.flat = 'zu'; }), 'schema'],
  'Tür auf dem Weg leer': [changed((p) => { p.access.flat = null; }), 'schema'],
  '21 Teile': [changed((p) => { p.items.i2.transportParts = Array(21).fill(p.items.i2.transportParts[0]); }), 'schema'],
  'Teil ohne Dicke': [changed((p) => { delete p.items.i2.transportParts[0].d; }), 'schema'],
  'leerer Name': [changed((p) => { p.items.i1.name = '  '; }), 'rules'],
  'Montagehöhe unter Schrankhöhe': [changed((p) => { p.items.i1.assemblyHeight.cm = 230; }), 'rules'],
  'Schräge an fehlender Wand': [changed((p) => { p.rooms.r1.slopes[0].wall = 4; }), 'rules'],
  'Aufstellung in fehlendem Raum': [changed((p) => { p.layouts.l1.roomId = 'constructor'; }), 'rules'],
  'Aufstellung mit fehlendem Möbel': [changed((p) => { p.layouts.l1.placements[0].itemId = 'toString'; }), 'rules'],
};
for (const [name, [data, code]] of Object.entries(rejected)) {
  test(`Import abgelehnt: ${name}`, () => {
    const { project, error } = parse(data);
    assert.equal(project, null);
    assert.equal(error.code, code);
    assert.ok(error.message.length > 10);
  });
}

test('Alte Datei aus Version 1 bleibt lesbar, alle Angaben bleiben', () => {
  const bytes = readFileSync(new URL('./fixtures/projekt-v1.json', import.meta.url));
  const old = JSON.parse(bytes.toString());
  assert.equal(old.schemaVersion, 1);
  const { project, error } = parseProject(bytes);
  assert.equal(error, null);
  assert.equal(project.schemaVersion, 4);
  for (const room of Object.values(old.rooms)) room.openings = {};
  assert.deepEqual(project, { ...old, schemaVersion: 4 });
  assert.equal(serialize(parse(serialize(project)).project), serialize(project));
});

test('Datei aus Version 2 bleibt lesbar, alle Angaben bleiben', () => {
  const old = changed((p) => { p.schemaVersion = 2; delete p.items.i3.frontH; withoutTransport(p); });
  const { project, error } = parse(old);
  assert.equal(error, null);
  assert.deepEqual(project, { ...old, schemaVersion: 4 });
});

test('Datei aus Version 3 bleibt lesbar, Türen und Teile gelten als nicht erfasst', () => {
  const old = changed((p) => { p.schemaVersion = 3; withoutTransport(p); });
  const { project, error } = parse(old);
  assert.equal(error, null);
  assert.deepEqual(project, { ...old, schemaVersion: 4 });
  assert.equal(project.access, undefined);
});

test('Version 1 mit unerlaubtem Inhalt wird nicht durch das Anheben gültig', () => {
  const old = JSON.parse(readFileSync(new URL('./fixtures/projekt-v1.json', import.meta.url), 'utf8'));
  old.rooms.r1.openings = [{ type: 'door' }];
  assert.equal(parse(old).error.code, 'schema');
  for (const rooms of [null, [], 'x', { r1: null }]) assert.equal(parse({ ...old, rooms }).error.code, 'schema');
});

test('Umzugs-Check: zeigt das erste Möbel, das aufgebaut wird, und kommt ohne Möbel aus', () => {
  const base = changed((p) => {
    p.items = { bett: { name: 'Bett', d: cm(200), h: cm(50), assembled: 'placed' }, ...p.items };
  });
  const { project } = readForm({ ...toFormValues(base), depth: '55' }, base);
  assert.equal(project.items.i1.d.cm, 55);
  assert.deepEqual(project.items.bett, base.items.bett);
  const empty = changed((p) => { p.items = {}; p.layouts.l1.placements = []; });
  assert.equal(parse(empty).error, null);
  assert.equal(toFormValues(empty).height, '');
  assert.equal(toFormValues(empty).roomHeight, '250,5');
  assert.equal(readForm({ ...toFormValues(empty), ...values }, empty).project.items.i1.h.cm, 236.5);
});

test('Kaputte Zeichen werden abgelehnt statt still ersetzt', () => {
  const bytes = bytesOf(serialize(full()));
  bytes[bytes.indexOf(0xf0)] = 0xff;
  assert.equal(parseProject(bytes).error.code, 'unreadable');
});

test('„__proto__“ wird ignoriert und verändert keine Objekte', () => {
  const text = serialize(full()).replace('{', '{ "__proto__": { "polluted": true },');
  const { project } = parse(text);
  assert.deepEqual(project, full());
  assert.equal({}.polluted, undefined);
  assert.equal(project.polluted, undefined);
});

test('Laden und Rückgängig: Stand, Entwurf und Speicher kommen zurück', async () => {
  const written = [];
  const store = createStore(async (project) => { written.push(project); });
  const before = readForm(values).project;
  await store.save(before);
  await store.importProject(full(), { roomHeight: '2' });
  assert.deepEqual(store.project, full());

  // Prüfen ohne Änderung lässt „Rückgängig“ stehen.
  await store.save(full());
  assert.equal(store.canUndoImport, true);

  const { draft, written: done } = store.undoImport();
  await done;
  assert.deepEqual(draft, { roomHeight: '2' });
  assert.equal(store.project, before);
  assert.equal(written.at(-1), before);
  assert.equal(store.canUndoImport, false);
});

test('Nach einer gespeicherten Änderung gibt es kein Rückgängig mehr', async () => {
  const store = createStore(async () => {});
  await store.importProject(full(), {});
  await store.save(changed((p) => { p.items.i1.h.cm = 230; }));
  assert.equal(store.canUndoImport, false);
});
