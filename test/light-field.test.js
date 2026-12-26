import test from 'node:test';
import assert from 'node:assert/strict';
import { clothDimming, exposureFor, outsideDimming, planningExposure, reflectionStrength, resolveLight } from '../src/core/daylight.js';
import { createLightField } from '../src/core/light-field.js';

/** @typedef {import('../src/core/light-field.js').LightScene} LightScene */
/** @typedef {import('../src/core/light-field.js').Vec3} Vec3 */

const FLOOR = 4;
/** @type {Vec3} */ const DARK = [0, 0, 0];
/** @type {Vec3} */ const WHITE = [1, 1, 1];

/** @param {number} albedo @param {LightScene['blocks']} blocks @returns {LightScene} */
function scene(albedo, blocks = []) {
  /** @type {Vec3} */
  const all = [albedo, albedo, albedo];
  return {
    size: [400, 350, 250],
    window: { x0: 120, x1: 280, z0: 90, z1: 220, depth: 16 },
    lamp: [200, 175, 150],
    albedo: { floor: all, ceiling: all, walls: [all, all, all, all] },
    blocks,
  };
}

/** Helligkeit des Bodens an einer Stelle. @param {ReturnType<typeof createLightField>} field @param {number} x @param {number} y */
function floorAt(field, x, y) {
  const { cols, rows, start } = field.faces[FLOOR];
  return field.light[(start + Math.floor((y / 350) * rows) * cols + Math.floor((x / 400) * cols)) * 3];
}

const off = { sun: DARK, sunDirection: /** @type {Vec3} */ ([0, -0.8, 0.6]), sky: DARK, lamp: DARK, blind: 0 };
const bright = createLightField(scene(0.7));
const black = createLightField(scene(0));

test('Ohne Lichtquelle bleibt es ganz dunkel', () => {
  assert.equal(bright.update(off), 0);
});

test('Himmelslicht nimmt mit dem Abstand zum Fenster ab', () => {
  black.update({ ...off, sky: WHITE });
  const near = floorAt(black, 200, 60);
  const middle = floorAt(black, 200, 180);
  const far = floorAt(black, 200, 340);
  assert.ok(near > middle && middle > far && far > 0, `${near} ${middle} ${far}`);
});

test('Direktes Himmelslicht stimmt mit der Formel für ein Rechteck überein', () => {
  // Boden, 200 cm vor der Glasebene mittig. Beide Hälften über der Brüstung: E = L · (Winkelbeiträge), Glas 0,8.
  // Senkrechtes Rechteck auf waagerechter Fläche: E = L/2 · (atan(b/c) − c/√(a²+c²) · atan(b/√(a²+c²))) je Hälfte.
  const y = (Math.floor((184 / 350) * 39) + 0.5) * (350 / 39);
  const c = y + 16;
  /** @param {number} a Höhe */
  const upTo = (a) => Math.atan(80 / c) - (c / Math.hypot(a, c)) * Math.atan(80 / Math.hypot(a, c));
  const expected = 0.8 * (upTo(220) - upTo(90));
  black.update({ ...off, sky: WHITE });
  const got = floorAt(black, 200, 184);
  // Die Laibung schneidet oben und seitlich etwas ab, deshalb darf es bis zu 15 % weniger sein.
  assert.ok(got <= expected * 1.03 && got >= expected * 0.85, `${got} statt ${expected}`);
});

test('Helle Wände werfen Licht zurück, schwarze nicht', () => {
  assert.ok(bright.update({ ...off, sky: WHITE }) > 1.5 * black.update({ ...off, sky: WHITE }));
  assert.ok(bright.update({ ...off, sun: WHITE }) > black.update({ ...off, sun: WHITE }));
});

test('Geschlossenes Rollo nimmt mehr als 95 % des Tageslichts', () => {
  const open = bright.update({ ...off, sky: WHITE, sun: WHITE });
  const half = bright.update({ ...off, sky: WHITE, sun: WHITE, blind: 0.5 });
  const closed = bright.update({ ...off, sky: WHITE, sun: WHITE, blind: 1 });
  assert.ok(open > half && half > closed && closed > 0);
  assert.ok(closed < 0.05 * open, `${closed} von ${open}`);
});

test('Ein Möbelstück verschattet die Lampe', () => {
  const shaded = createLightField(scene(0, [{ min: [150, 125, 60], max: [250, 225, 70], albedo: DARK, solid: true }]));
  shaded.update({ ...off, lamp: WHITE });
  black.update({ ...off, lamp: WHITE });
  assert.equal(floorAt(shaded, 200, 175), 0);
  assert.ok(floorAt(black, 200, 175) > 0);
  assert.ok(floorAt(shaded, 20, 20) > 0);
});

test('Gleiche Eingabe ergibt gleiches Licht', () => {
  const input = { ...off, sky: WHITE, sun: WHITE };
  bright.update(input);
  const first = Float32Array.from(bright.light);
  bright.update({ ...off, lamp: WHITE });
  bright.update(input);
  assert.deepEqual(bright.light, first);
});

test('Tageszeit ändert Farbe und Stärke, die Lampe bleibt unabhängig', () => {
  const noon = resolveLight(48, false);
  const evening = resolveLight(8, false);
  const night = resolveLight(-14, true);
  assert.ok(noon.sun[2] / noon.sun[0] > evening.sun[2] / evening.sun[0], 'abends wärmer');
  assert.deepEqual(night.sun.map(Math.abs), DARK);
  assert.ok(night.sky[1] < 0.05 * noon.sky[1]);
  assert.deepEqual(noon.lamp, DARK);
  assert.deepEqual(night.lamp, resolveLight(48, true).lamp);
});

test('Belichtung gleicht nur teilweise aus: Dunkles bleibt dunkler', () => {
  assert.ok(exposureFor(0.01) > exposureFor(0.3));
  assert.ok(0.01 * exposureFor(0.01) < 0.3 * exposureFor(0.3));
});

test('Im eigenen Zimmer bleibt auch die dunkelste Nacht erkennbar, gut beleuchtete Bilder ändern sich kaum', () => {
  const shown = (/** @type {number} */ mean, /** @type {number} */ day) => mean * planningExposure(mean, day);
  assert.ok(shown(0.00005, 0.03) > 0.1, 'Nacht, Rollo zu');
  assert.ok(shown(0.003, 1) > 1.8 * shown(0.00005, 0), 'Rollo am Tag heller als nachts');
  assert.ok(shown(0.3, 1) > shown(0.03, 1), 'mehr Licht bleibt heller');
  assert.ok(Math.abs(shown(0.24, 1) / (0.24 * exposureFor(0.24)) - 1) < 0.06);
  assert.ok(Number.isFinite(planningExposure(0, 0)));
});

test('Himmel und Rollo leuchten nicht, wenn die Belichtung ein dunkles Zimmer anhebt', () => {
  // Mittleres Licht im Zimmer, Himmelslicht, Himmel im Fenster und Leuchten des Rollos
  const night = resolveLight(-30, false);
  const day = resolveLight(35, false);
  for (const mean of [0.00001, 0.0007, 0.02]) {
    const exposure = planningExposure(mean, night.sky[1]);
    assert.ok(night.view[1] * 0.6 * exposure * outsideDimming(exposure, night.sky[1]) < 0.06, `Nachthimmel bei ${mean}`);
    const glow = 0.0113 * night.sky[1];
    assert.ok(glow * exposure * clothDimming(exposure, glow, night.sky[1]) < 0.12, `Rollo nachts bei ${mean}`);
  }
  const exposure = planningExposure(0.0006, day.sky[1]);
  const cloth = 0.0113 * exposure * clothDimming(exposure, 0.0113, day.sky[1]);
  assert.ok(cloth > 0.3 && cloth < 0.6, `Rollo am Tag: ${cloth}`);
  assert.equal(outsideDimming(1, 1), 1, 'im hellen Zimmer bleibt der Himmel, wie er ist');
});

test('Spiegelungen überstrahlen ein schwach beleuchtetes Zimmer nicht', () => {
  assert.ok(Math.abs(reflectionStrength(0.24, 1) - 0.55) < 1e-9);
  for (const mean of [0.003, 0.03, 0.1]) {
    // Gleiches Verhältnis zum übrigen Licht wie im gut beleuchteten Zimmer
    assert.ok(Math.abs(reflectionStrength(mean, 1) / mean - 0.55 / 0.24) < 1e-9);
  }
  assert.ok(reflectionStrength(0.24, 0.03) < 0.02, 'nachts mit Lampe fast keine');
});
