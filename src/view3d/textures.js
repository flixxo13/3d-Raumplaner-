import { DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, SRGBColorSpace } from 'three';
import { seededRandom } from '../core/light-field.js';

/** Weiches Rauschen, das sich nach `period` Schritten wiederholt. @param {number} seed @param {number} period */
function noise(seed, period) {
  const random = seededRandom(seed);
  const grid = Float32Array.from({ length: period * period }, random);
  /** @param {number} x @param {number} y */
  return (x, y) => {
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    const fx = x - cx;
    const fy = y - cy;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const x0 = ((cx % period) + period) % period;
    const y0 = ((cy % period) + period) % period;
    const x1 = (x0 + 1) % period;
    const y1 = (y0 + 1) % period;
    const top = grid[y0 * period + x0] * (1 - sx) + grid[y0 * period + x1] * sx;
    const bottom = grid[y1 * period + x0] * (1 - sx) + grid[y1 * period + x1] * sx;
    return top * (1 - sy) + bottom * sy;
  };
}

/** @param {number} value linear, 0 bis 1 */
const encode = (value) => {
  const v = Math.min(1, Math.max(0, value));
  return 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
};

/**
 * Kachelbare Textur. Eine Kachel deckt `metres` Meter ab.
 * @param {number} size @param {number} metres @param {boolean} color
 * @param {(x: number, y: number, out: number[]) => void} paint x und y von 0 bis 1, `out` linear
 */
function tile(size, metres, color, paint) {
  const data = new Uint8Array(size * size * 4);
  const out = [0, 0, 0];
  for (let y = 0, i = 0; y < size; y++) {
    for (let x = 0; x < size; x++, i += 4) {
      paint(x / size, y / size, out);
      for (let k = 0; k < 3; k++) data[i + k] = color ? encode(out[k]) : 255 * out[k];
      data[i + 3] = 255;
    }
  }
  const texture = new DataTexture(data, size, size);
  texture.colorSpace = color ? SRGBColorSpace : NoColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.repeat.set(1 / metres, 1 / metres);
  texture.needsUpdate = true;
  return texture;
}

/** Eichendielen, längs zu u. @param {readonly number[]} base */
export function plankTexture(base) {
  const ROWS = 14;
  const random = seededRandom(7);
  const rows = Array.from({ length: ROWS }, () => {
    const offset = random();
    const cut = 0.42 + random() * 0.16;
    return { offset, cut, tones: [random(), random()], shifts: [random() * 64, random() * 64] };
  });
  const broad = noise(1, 64);
  const fine = noise(2, 128);
  return tile(1024, 2.52, true, (x, y, out) => {
    const row = Math.min(ROWS - 1, Math.floor(y * ROWS));
    const { offset, cut, tones, shifts } = rows[row];
    const along = (x + offset) % 1;
    const board = along < cut ? 0 : 1;
    const across = y * ROWS - row;
    const wave = broad(x * 8 + shifts[board], y * 64 + shifts[board]);
    const rings = 0.5 + 0.5 * Math.sin((across * 5 + wave * 4 + shifts[board]) * 3.1);
    const fibre = fine(x * 32, y * 512);
    let shade = 0.84 + 0.22 * tones[board] + 0.1 * (rings - 0.5) + 0.2 * (fibre - 0.5) + 0.12 * (wave - 0.5);
    const edgeAcross = Math.min(across, 1 - across) * 180;
    const edgeAlong = Math.min(along, Math.abs(along - cut), 1 - along) * 2520;
    shade *= 0.45 + 0.55 * Math.min(1, Math.min(edgeAcross, edgeAlong) / 2.4);
    out[0] = base[0] * shade;
    out[1] = base[1] * shade * (0.97 + 0.05 * tones[board]);
    out[2] = base[2] * shade * (0.92 + 0.12 * tones[board]);
  });
}

/** Möbelholz ohne Fugen, Maserung längs zu u. @param {readonly number[]} base */
export function woodTexture(base) {
  const broad = noise(3, 16);
  const fine = noise(4, 256);
  return tile(512, 1.1, true, (x, y, out) => {
    const wave = broad(x * 2, y * 16);
    const shade = 0.98 + 0.12 * Math.sin((y * 22 + wave * 3) * 2 * Math.PI) * wave + 0.22 * (fine(x * 16, y * 256) - 0.5);
    for (let k = 0; k < 3; k++) out[k] = base[k] * shade;
  });
}

/** Höhenrelief für Stoff. @param {number} threads Fäden pro Kachel @param {number} metres */
export function weaveTexture(threads, metres) {
  const uneven = noise(5, 64);
  return tile(256, metres, false, (x, y, out) => {
    const over = Math.sin(x * threads * 2 * Math.PI) * Math.sin(y * threads * 2 * Math.PI);
    out.fill(0.5 + 0.28 * over + 0.4 * (uneven(x * 64, y * 64) - 0.5));
  });
}

/** Leinenartiger Rollostoff: feine Fäden, einzelne dickere quer. */
export function blindTexture() {
  const across = noise(9, 256);
  const along = noise(10, 256);
  return tile(512, 0.5, true, (x, y, out) => {
    const slub = across(x * 8, y * 256) ** 3;
    const shade = 0.68 + 0.24 * across(x * 32, y * 256) + 0.16 * along(x * 256, y * 16) - 0.26 * slub;
    out.fill(shade);
  });
}

/** Fleckige Wolle mit schmalen Streifen. @param {readonly number[]} base */
export function rugTexture(base) {
  const tuft = noise(6, 256);
  const patchy = noise(8, 16);
  return tile(512, 0.9, true, (x, y, out) => {
    const stripe = Math.abs(((y * 6) % 1) - 0.5) < 0.06 ? 0.68 : 1;
    const shade = stripe * (0.74 + 0.36 * tuft(x * 256, y * 256) + 0.14 * patchy(x * 16, y * 16));
    for (let k = 0; k < 3; k++) out[k] = base[k] * shade;
  });
}
