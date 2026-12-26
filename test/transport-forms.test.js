import test from 'node:test';
import assert from 'node:assert/strict';
import { doorsOf, describeDoors, readAccess, toAccessValues } from '../src/data/access-form.js';
import { exampleProject } from '../src/data/example.js';
import { validateProject } from '../src/data/file.js';
import { readForm, toFormValues } from '../src/data/form.js';
import { readItem, startValues, toItemValues } from '../src/data/item-form.js';
import { createPlanner } from '../src/state/planner.js';
import { checkWay } from '../src/ui/transport-check.js';
import { describeDoor, describeWay } from '../src/ui/transport-messages.js';

const exact = (value) => ({ cm: value, src: 'measured' });
const way = (project, id) => describeWay(checkWay(project, id), project.items[id], project);
const changed = (change) => { const project = exampleProject(); change(project); return project; };

test('Türen: Eingabe und Anzeige ergeben dieselben Daten, leer heißt nicht erfasst', () => {
  for (const doors of [doorsOf(exampleProject()), {}, { flat: 'none', room: { w: exact(80.5), h: { cm: 200, src: 'estimated' } } }]) {
    assert.deepEqual(readAccess(toAccessValues(doors), doors), { doors, errors: {} });
  }
});

test('Türen: halbe und sinnlose Eingaben ergeben eine Meldung am Feld', () => {
  const values = toAccessValues({});
  values.house = { exists: 'yes', w: '95', h: '', src: 'measured' };
  values.flat = { exists: 'yes', w: '0,88', h: '200', src: 'measured' };
  values.room = { exists: 'yes', w: '80', h: '198', src: '' };
  const { doors, errors } = readAccess(values, {});
  assert.equal(doors, null);
  assert.deepEqual(Object.keys(errors), ['house.h', 'flat.w', 'room.src']);
});

test('Türen: speichern, zurücknehmen, Umzugs-Check verliert sie nicht', () => {
  const planner = createPlanner(() => {}, () => {});
  const before = exampleProject();
  planner.restore(before);
  planner.setDoors(doorsOf(before));
  assert.equal(planner.canUndo, false);
  planner.setDoors({ house: 'none' });
  assert.deepEqual(doorsOf(planner.project), { house: 'none' });
  assert.equal(validateProject(planner.project).error, null);
  planner.undo();
  assert.deepEqual(planner.project, before);
  const { project } = readForm({ ...toFormValues(before), roomHeight: '260' }, before);
  assert.deepEqual(doorsOf(project), doorsOf(before));
  assert.deepEqual(project.items, before.items);
});

test('Türen: kurzer Stand', () => {
  assert.equal(describeDoors({}), 'Noch nicht eingetragen');
  assert.equal(describeDoors({ house: 'none' }), 'Fehlt noch: Wohnungstür, Zimmertür');
  assert.equal(describeDoors(doorsOf(exampleProject())), 'Haustür 95 cm · Wohnungstür 88 cm · Zimmertür 80 cm');
});

test('Teile: Eingabe, Herkunft und Fehler', () => {
  const start = { ...startValues('wardrobe'), carried: 'parts', partsSrc: 'spec', parts: [{ h: '236', w: '75', d: '4,5' }] };
  const { item } = readItem(start, 'wardrobe', null);
  assert.deepEqual(item.transportParts, [{ w: { cm: 75, src: 'spec' }, d: { cm: 4.5, src: 'spec' }, h: { cm: 236, src: 'spec' } }]);
  assert.deepEqual(readItem(toItemValues(item), 'wardrobe', item).item, item);
  assert.deepEqual(readItem({ ...start, carried: 'whole' }, 'wardrobe', null).item.transportParts, []);
  assert.equal(readItem(startValues('wardrobe'), 'wardrobe', null).item.transportParts, undefined);
  assert.deepEqual(Object.keys(readItem({ ...start, partsSrc: '' }, 'wardrobe', null).errors), ['partsSrc']);
  assert.deepEqual(Object.keys(readItem({ ...start, parts: [{ h: '236', w: '', d: '4' }] }, 'wardrobe', null).errors), ['parts.0.w']);
});

test('Weg: Texte zu jedem Urteil', () => {
  const says = {
    passt: [changed(() => {}), 'wardrobe', 'Passt durch'],
    'am Stück': [changed((p) => { p.items.wardrobe.transportParts = []; }), 'wardrobe', 'Passt durch'],
    unbekannt: [changed((p) => { delete p.items.wardrobe.transportParts; }), 'wardrobe', 'Noch kein Urteil'],
    'ohne Tür': [changed((p) => { delete p.access.flat; }), 'wardrobe', 'Noch kein Urteil'],
    'gar keine Türen': [changed((p) => { delete p.access; delete p.rooms.r1.entry; }), 'wardrobe', 'Noch kein Urteil'],
    'Bett am Stück': [changed((p) => { delete p.items.bed.transportParts; }), 'bed', 'Noch kein Urteil'],
    geschätzt: [changed((p) => { p.items.dresser.d = { cm: 75, src: 'estimated' }; }), 'dresser', 'Bitte nachmessen'],
    'zu breit': [changed((p) => { p.items.dresser = { ...p.items.dresser, w: exact(120), d: exact(90), h: exact(100) }; }), 'dresser', 'Passt nicht durch'],
    eng: [changed((p) => { p.items.dresser = { ...p.items.dresser, w: exact(120), d: exact(76), h: exact(100) }; }), 'dresser', 'Knapp'],
  };
  for (const [name, [project, id, title]] of Object.entries(says)) {
    const message = way(project, id);
    assert.equal(message.title, title, name);
    const doors = checkWay(project, id).doors.map((door) => describeDoor(door, project.items[id], project));
    for (const { symbol, reason, advice } of [message, ...doors]) {
      assert.ok(symbol && reason.length > 10, name);
      assert.doesNotMatch(`${reason} ${advice}`, /undefined|NaN|null|garantiert/, name);
    }
  }
  assert.match(way(says.passt[0], 'wardrobe').reason, /nach deinen Maßen/);
  assert.match(way(says['ohne Tür'][0], 'wardrobe').reason, /Wohnungstür/);
  assert.match(way(says['zu breit'][0], 'dresser').reason, /Zimmertür/);
  const [project] = says['zu breit'];
  assert.match(describeDoor(checkWay(project, 'dresser').doors[2], project.items.dresser, project).reason, /Es fehlen etwa 10,0 cm/);
});

test('Weg: ein Schrank ohne Breite aus dem Umzugs-Check bekommt kein „passt“', () => {
  const project = changed((p) => { delete p.items.wardrobe.w; p.items.wardrobe.transportParts = []; });
  assert.match(way(project, 'wardrobe').reason, /Breite/);
});
