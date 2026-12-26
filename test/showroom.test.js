import test from 'node:test';
import assert from 'node:assert/strict';
import { PIECES, ROOM } from '../src/data/showroom.js';
import { FIRST_MINUTE, LAST_MINUTE, createShowroom } from '../src/state/showroom.js';

test('Rollo fährt mit der Projektzeit und hält genau am Ende an', () => {
  const room = createShowroom(() => {});
  room.toggleBlind();
  room.advance(300);
  assert.ok(room.moving && room.state.blind > 0 && room.state.blind < 1);
  room.advance(10_000);
  assert.equal(room.state.blind, 1);
  assert.equal(room.moving, false);
  room.toggleBlind({ instant: true });
  assert.equal(room.state.blind, 0);
});

test('Uhrzeit bleibt im Bereich des Reglers, Unsinn wird abgelehnt', () => {
  const room = createShowroom(() => {});
  room.setTime(0);
  assert.equal(room.state.minutes, FIRST_MINUTE);
  room.setTime(99_999);
  assert.equal(room.state.minutes, LAST_MINUTE);
  assert.throws(() => room.setTime(Number.NaN));
});

test('Lampe schaltet, jede Änderung wird gemeldet', () => {
  let reports = 0;
  const room = createShowroom(() => { reports++; });
  room.toggleLamp();
  assert.equal(room.state.lampOn, true);
  room.toggleLamp();
  assert.equal(room.state.lampOn, false);
  assert.equal(reports, 2);
});

test('Alle Möbel stehen im Raum', () => {
  for (const [id, { parts }] of Object.entries(PIECES)) {
    for (const { at, size } of parts) {
      for (const k of [0, 1, 2]) {
        const lowest = id === 'sill' && k === 1 ? -ROOM.window.depth : 0; // Die Fensterbank reicht in die Laibung.
        assert.ok(size[k] > 0 && at[k] >= lowest && at[k] + size[k] <= ROOM.size[k], `${id}: ${at} + ${size}`);
      }
    }
  }
});
