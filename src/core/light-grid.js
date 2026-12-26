/**
 * Gemeinsamer Unterbau der beiden Lichtrechnungen: Flächen aus kleinen Feldern, ihr Platz im Bild und die Rückwürfe.
 *
 * @typedef {[number, number, number]} Vec3
 * @typedef {{
 *   axis: 0 | 1 | 2, sign: 1 | -1, plane: number,
 *   min: [number, number], max: [number, number],
 *   cols: number, rows: number, start: number, x: number, y: number, albedo: Vec3,
 * }} Face `min`/`max` entlang der beiden anderen Achsen in der Reihenfolge x, y, z; `x`/`y` ist der Platz im Atlas
 */

/** Steht für „trifft nichts“, etwa am Fenster. */
export const NOTHING = 0xffff;
const ATLAS_WIDTH = 256;

/** Die beiden Achsen einer Fläche. */
export const FACE_AXES = /** @type {const} */ ([[1, 2], [0, 2], [0, 1]]);

/** Reihenfolge der sechs Seiten eines Quaders. @param {number} axis @param {number} sign */
export const sideIndex = (axis, sign) => axis * 2 + (sign > 0 ? 1 : 0);

/** Zufall mit festem Start, damit jedes Gerät dasselbe Bild rechnet. @param {number} seed */
export function seededRandom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Legt alle Flächen mit einem Feld Rand in ein Bild. @param {Face[]} faces */
export function packAtlas(faces) {
  let x = 0;
  let y = 0;
  let shelf = 0;
  for (const face of [...faces].sort((a, b) => b.rows - a.rows)) {
    if (x + face.cols + 2 > ATLAS_WIDTH) {
      x = 0;
      y += shelf;
      shelf = 0;
    }
    face.x = x + 1;
    face.y = y + 1;
    x += face.cols + 2;
    shelf = Math.max(shelf, face.rows + 2);
  }
  return { width: ATLAS_WIDTH, height: y + shelf };
}

/**
 * Verteilt Licht zwischen den Feldern.
 * @param {{ faces: Face[], faceOf: Uint16Array, hidden: Uint8Array, seen: Uint16Array, rays: number, passes?: number }} grid
 *   `seen`: je Feld `rays` Nummern der Felder, die es sieht. `hidden`: Felder, die niemand sieht.
 *   `passes`: wie oft geglättet wird
 */
export function createBounces({ faces, faceOf, hidden, seen, rays, passes = 1 }) {
  const count = faceOf.length;

  // Verdeckte Felder übernehmen den Wert des nächsten sichtbaren, sonst wären Möbelkanten schwarz gesäumt.
  /** @type {number[]} */
  const borrowed = [];
  for (const face of faces) {
    for (let row = 0; row < face.rows; row++) {
      for (let col = 0; col < face.cols; col++) {
        const p = face.start + row * face.cols + col;
        if (!hidden[p]) continue;
        let best = Infinity;
        let source = -1;
        for (let r = Math.max(0, row - 2); r <= Math.min(face.rows - 1, row + 2); r++) {
          for (let c = Math.max(0, col - 2); c <= Math.min(face.cols - 1, col + 2); c++) {
            const q = face.start + r * face.cols + c;
            const distance = (r - row) ** 2 + (c - col) ** 2;
            if (!hidden[q] && distance < best) { best = distance; source = q; }
          }
        }
        if (source >= 0) borrowed.push(p, source);
      }
    }
  }

  const scratch = new Float32Array(count * 3);
  /** Verteilt Werte auf verdeckte Felder. @param {Float32Array} light */
  function lend(light) {
    for (let i = 0; i < borrowed.length; i += 2) {
      const to = borrowed[i] * 3;
      const from = borrowed[i + 1] * 3;
      light[to] = light[from];
      light[to + 1] = light[from + 1];
      light[to + 2] = light[from + 2];
    }
  }

  /** Glättet das Rauschen der Strahlen, nur innerhalb einer Fläche. @param {Float32Array} light */
  function smooth(light) {
    for (const alongRow of [true, false]) {
      scratch.set(light);
      for (const face of faces) {
        const stride = alongRow ? 3 : face.cols * 3;
        const last = (alongRow ? face.cols : face.rows) - 1;
        if (last === 0) continue;
        for (let row = 0; row < face.rows; row++) {
          for (let col = 0; col < face.cols; col++) {
            const p = (face.start + row * face.cols + col) * 3;
            const at = alongRow ? col : row;
            const before = at > 0 ? p - stride : p;
            const after = at < last ? p + stride : p;
            for (let k = 0; k < 3; k++) {
              light[p + k] = (scratch[before + k] + 2 * scratch[p + k] + scratch[after + k]) / 4;
            }
          }
        }
      }
    }
  }

  const bounce = new Float32Array(count * 3);
  /** Licht, das von allen anderen Flächen zurückkommt. @param {Float32Array} light @param {Float32Array} out */
  function gather(light, out) {
    for (let p = 0; p < count; p++) {
      const { albedo } = faces[faceOf[p]];
      bounce[p * 3] = light[p * 3] * albedo[0];
      bounce[p * 3 + 1] = light[p * 3 + 1] * albedo[1];
      bounce[p * 3 + 2] = light[p * 3 + 2] * albedo[2];
    }
    for (let p = 0; p < count; p++) {
      let r = 0;
      let g = 0;
      let b = 0;
      if (!hidden[p]) {
        for (let i = p * rays, end = i + rays; i < end; i++) {
          const q = seen[i] * 3;
          if (q === NOTHING * 3) continue;
          r += bounce[q];
          g += bounce[q + 1];
          b += bounce[q + 2];
        }
      }
      out[p * 3] = r / rays;
      out[p * 3 + 1] = g / rays;
      out[p * 3 + 2] = b / rays;
    }
    lend(out);
    for (let i = 0; i < passes; i++) smooth(out);
  }

  /** Summe aller Rückwürfe eines direkten Lichts, ohne das direkte Licht. @param {Float32Array} direct @param {number} bounces */
  function reflect(direct, bounces) {
    const total = new Float32Array(count * 3);
    const next = new Float32Array(count * 3);
    let current = direct;
    for (let i = 0; i < bounces; i++) {
      gather(current, next);
      for (let k = 0; k < total.length; k++) total[k] += next[k];
      current = next;
    }
    return total;
  }

  return { lend, reflect };
}
