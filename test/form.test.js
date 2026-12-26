import test from 'node:test';
import assert from 'node:assert/strict';
import { readForm, parseNumber } from '../src/data/form.js';
import { describe } from '../src/ui/messages.js';
import { checkProject } from '../src/ui/check.js';

const valid = {
  roomHeight: '250', roomHeightSrc: 'measured',
  height: '236', heightSrc: 'spec',
  depth: '60', depthSrc: 'spec',
  assembled: 'lying', assemblyHeight: '',
};

test('Gültige Eingabe ergibt den Datenvertrag v3', () => {
  const { project, errors } = readForm(valid);
  assert.deepEqual(errors, {});
  assert.deepEqual(project, {
    schemaVersion: 3,
    rooms: { r1: { height: { cm: 250, src: 'measured' }, slopes: [], openings: {} } },
    items: { i1: {
      name: 'Schrank', kind: 'wardrobe',
      d: { cm: 60, src: 'spec' }, h: { cm: 236, src: 'spec' },
      assembled: 'lying',
    } },
    layouts: { l1: { roomId: 'r1', placements: [] } },
  });
  assert.equal(checkProject(project, 'r1', 'i1').verdict, 'fits');
});

test('Zahlen: Komma, Punkt und „cm“ gehen, alles andere nicht', () => {
  assert.equal(parseNumber('236,5'), 236.5);
  assert.equal(parseNumber(' 236.5 cm '), 236.5);
  for (const text of ['', 'abc', '1e3', '2,3,4', '0x10', 'Infinity', 'NaN', '24O', '--5']) {
    assert.equal(parseNumber(text), null, text);
  }
});

// AC-09: leere, negative oder sinnlose Eingaben → Meldung und kein Urteil.
for (const field of ['roomHeight', 'height', 'depth']) {
  for (const value of ['', '   ', '-240', '0', 'abc', '1e3', '2,40', '99999']) {
    test(`AC-09: ${field} = „${value}“ → Meldung, kein Projekt`, () => {
      const { project, errors } = readForm({ ...valid, [field]: value });
      assert.equal(project, null);
      assert.deepEqual(Object.keys(errors), [field]);
      assert.ok(errors[field].length > 10);
    });
  }
}

test('AC-09: fehlende Auswahl → Meldung', () => {
  for (const field of ['roomHeightSrc', 'heightSrc', 'depthSrc', 'assembled']) {
    const { project, errors } = readForm({ ...valid, [field]: '' });
    assert.equal(project, null);
    assert.deepEqual(Object.keys(errors), [field]);
  }
});

test('Meter und Millimeter werden erkannt', () => {
  assert.match(readForm({ ...valid, roomHeight: '2,40' }).errors.roomHeight, /240 cm/);
  assert.match(readForm({ ...valid, height: '2360' }).errors.height, /236 cm/);
});

test('Montagehöhe: freiwillig, aber nie kleiner als der Schrank und nur stehend', () => {
  const standing = { ...valid, assembled: 'standing' };
  assert.equal(readForm(standing).errors.assemblyHeight, undefined);
  assert.ok(readForm({ ...standing, assemblyHeight: '230' }).errors.assemblyHeight);
  assert.ok(readForm({ ...standing, assemblyHeight: 'viel' }).errors.assemblyHeight);
  assert.deepEqual(readForm({ ...standing, assemblyHeight: '245' }).project?.items.i1.assemblyHeight,
    { cm: 245, src: 'spec' });
  const lying = readForm({ ...valid, assemblyHeight: 'viel' });
  assert.deepEqual(lying.errors, {});
  assert.equal(lying.project?.items.i1.assemblyHeight, undefined);
});

test('Nur hingestellt: es zählt die eigene Höhe', () => {
  const { project } = readForm({ ...valid, assembled: 'placed', roomHeight: '240' });
  assert.equal(checkProject(project, 'r1', 'i1').verdict, 'tight');
});

const textFor = (changes) => {
  const { project } = readForm({ ...valid, ...changes });
  return describe(checkProject(project, 'r1', 'i1'), project.rooms.r1, project.items.i1);
};

test('Jedes Urteil hat Symbol, Wort und Grund', () => {
  const variants = {
    'Höhe passt': {},
    'Höhe knapp': { height: '240' },
    'Bitte nachmessen': { roomHeightSrc: 'estimated' },
    'Höhe passt nicht': { roomHeight: '240' },
    'Noch kein Urteil': { assembled: 'standing' },
  };
  const symbols = new Set();
  for (const [title, changes] of Object.entries(variants)) {
    const text = textFor(changes);
    assert.equal(text.title, title);
    assert.ok(text.reason.length > 20);
    symbols.add(text.symbol);
  }
  assert.equal(symbols.size, 5);
});

test('Nachmessen nennt das Maß, „passt nicht“ die fehlenden Zentimeter', () => {
  assert.match(textFor({ roomHeightSrc: 'estimated' }).advice, /Raumhöhe/);
  assert.match(textFor({ roomHeight: '240' }).reason, /3,5 cm/);
});

test('„Passt“ sagt ehrlich, wie weit die Maße abweichen dürfen', () => {
  const estimated = textFor({ roomHeight: '240', roomHeightSrc: 'estimated', height: '200', heightSrc: 'estimated' });
  assert.equal(estimated.title, 'Höhe passt');
  assert.match(estimated.reason, /geschätzte Maße um 10 cm/);
  assert.doesNotMatch(textFor({}).reason, /geschätzt/);
  // Die Tiefe zählt beim Aufbau im Stehen nicht mit.
  const standing = textFor({ depthSrc: 'estimated', assembled: 'standing', assemblyHeight: '240' });
  assert.equal(standing.title, 'Höhe passt');
  assert.doesNotMatch(standing.reason, /geschätzt/);
});
