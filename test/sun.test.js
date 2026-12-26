import test from 'node:test';
import assert from 'node:assert/strict';
import { sunDirection, sunPosition } from '../src/core/sun.js';

// Vergleichswerte aus PyEphem 4 (unabhängige Rechnung), 51° Nord, 10° Ost, ohne Lichtbrechung.
const reference = [
  ['2026-04-21T06:00Z', 15.67, 90.4],
  ['2026-04-21T10:00Z', 47.77, 150.65],
  ['2026-04-21T16:00Z', 21.65, 262.29],
  ['2026-12-21T11:00Z', 15.45, 175.71],
  ['2026-06-21T19:00Z', 3.98, 303.21],
];

for (const [when, elevation, azimuth] of reference) {
  test(`Sonnenstand ${when} stimmt auf 0,1°`, () => {
    const sun = sunPosition(new Date(/** @type {string} */ (when)), 51, 10);
    assert.ok(Math.abs(sun.elevation - Number(elevation)) < 0.1, `Höhe ${sun.elevation}`);
    assert.ok(Math.abs(sun.azimuth - Number(azimuth)) < 0.1, `Azimut ${sun.azimuth}`);
  });
}

test('Richtung im Grundriss: „oben“ zeigt nach Norden, Sonne im Osten steht rechts', () => {
  const [x, y, z] = sunDirection({ elevation: 0, azimuth: 90 }, 0);
  assert.ok(Math.abs(x - 1) < 1e-9 && Math.abs(y) < 1e-9 && Math.abs(z) < 1e-9);
  const up = sunDirection({ elevation: 0, azimuth: 215 }, 215);
  assert.ok(Math.abs(up[1] + 1) < 1e-9);
});
