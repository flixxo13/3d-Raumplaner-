/**
 * Indirektes Licht für einen rechteckigen Raum mit einem Fenster in Wand 0 (y = 0).
 * Alle Flächen werden in kleine Felder geteilt. Von jedem Feld aus wird einmal verfolgt, was es sieht.
 * Danach kostet eine andere Tageszeit nur noch Additionen, das Licht kann also live mitlaufen.
 *
 * Koordinaten wie im Grundriss: x rechts, y unten, z oben, in cm. Werte sind Beleuchtungsstärken,
 * bezogen auf einen Tageshimmel mit der Leuchtdichte 1.
 *
 * Vereinfacht: nur achsenparallele Quader, nur matte Flächen, kein Spiegeln, Glas ist nur ein Faktor.
 *
 * @typedef {[number, number, number]} Vec3
 * @typedef {{ min: Vec3, max: Vec3, albedo: Vec3, solid: boolean }} Block `solid: false` empfängt Licht, wirft aber keinen Schatten
 * @typedef {{ x0: number, x1: number, z0: number, z1: number, depth: number }} WindowHole Glas liegt bei y = -depth
 * @typedef {{
 *   size: Vec3,
 *   window: WindowHole,
 *   lamp: Vec3,
 *   albedo: { floor: Vec3, ceiling: Vec3, walls: [Vec3, Vec3, Vec3, Vec3] },
 *   blocks: Block[],
 * }} LightScene
 * @typedef {{
 *   axis: 0 | 1 | 2, sign: 1 | -1, plane: number,
 *   min: [number, number], max: [number, number],
 *   cols: number, rows: number, start: number, x: number, y: number, albedo: Vec3,
 * }} Face `min`/`max` entlang der beiden anderen Achsen in der Reihenfolge x, y, z; `x`/`y` ist der Platz im Atlas
 */

const ROOM_TEXEL_CM = 9;
const BLOCK_TEXEL_CM = 10;
const RAYS = 128;
const STRIPS = 8;
const STRIP_COLUMNS = 6;
const BOUNCES = 5;
const LIVE_BOUNCES = 3;
const NOTHING = 0xffff;
const ATLAS_WIDTH = 256;
/** Dämpft die Lampe auf kurze Entfernung (cm²), damit nahe Wände nicht überstrahlen. */
const LAMP_SOFTNESS = 4000;
/** Der Boden draußen ist dunkler als der Himmel. */
const GROUND = 0.35;
const GLASS = 0.8;
/** Anteil, den der geschlossene Rollostoff durchlässt. */
export const BLIND_TRANSMISSION = 0.015;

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

/** @param {LightScene} scene */
function buildFaces({ size, window: hole, albedo, blocks }) {
  /** @type {Face[]} */
  const faces = [];
  let count = 0;
  /** @param {0|1|2} axis @param {1|-1} sign @param {number} plane @param {[number,number]} min @param {[number,number]} max @param {Vec3} color @param {number} texel */
  const add = (axis, sign, plane, min, max, color, texel) => {
    const cols = Math.max(1, Math.round((max[0] - min[0]) / texel));
    const rows = Math.max(1, Math.round((max[1] - min[1]) / texel));
    faces.push({ axis, sign, plane, min, max, cols, rows, start: count, x: 0, y: 0, albedo: color });
    count += cols * rows;
  };
  const [w, d, h] = size;
  // Reihenfolge wie bei sideIndex, die Normalen zeigen in den Raum.
  add(0, 1, 0, [0, 0], [d, h], albedo.walls[3], ROOM_TEXEL_CM);
  add(0, -1, w, [0, 0], [d, h], albedo.walls[1], ROOM_TEXEL_CM);
  add(1, 1, 0, [0, 0], [w, h], albedo.walls[0], ROOM_TEXEL_CM);
  add(1, -1, d, [0, 0], [w, h], albedo.walls[2], ROOM_TEXEL_CM);
  add(2, 1, 0, [0, 0], [w, d], albedo.floor, ROOM_TEXEL_CM);
  add(2, -1, h, [0, 0], [w, d], albedo.ceiling, ROOM_TEXEL_CM);
  // Fensterlaibung
  add(0, 1, hole.x0, [-hole.depth, hole.z0], [0, hole.z1], albedo.walls[0], ROOM_TEXEL_CM);
  add(0, -1, hole.x1, [-hole.depth, hole.z0], [0, hole.z1], albedo.walls[0], ROOM_TEXEL_CM);
  add(2, 1, hole.z0, [hole.x0, -hole.depth], [hole.x1, 0], albedo.walls[0], ROOM_TEXEL_CM);
  add(2, -1, hole.z1, [hole.x0, -hole.depth], [hole.x1, 0], albedo.walls[0], ROOM_TEXEL_CM);
  // Vorderseite von Fensterrahmen und Rollo
  add(1, 1, FRAME_CM - hole.depth, [hole.x0, hole.z0], [hole.x1, hole.z1], albedo.walls[0], ROOM_TEXEL_CM);
  for (const { min, max, albedo: color } of blocks) {
    for (const axis of /** @type {const} */ ([0, 1, 2])) {
      const [a, b] = FACE_AXES[axis];
      for (const sign of /** @type {const} */ ([-1, 1])) {
        add(axis, sign, sign > 0 ? max[axis] : min[axis], [min[a], min[b]], [max[a], max[b]], color, BLOCK_TEXEL_CM);
      }
    }
  }
  return { faces, count };
}

/** Erste sechs Flächen: Raum. Danach vier Laibungen, die Rahmenfront, dann je sechs pro Quader. */
export const REVEAL_FACES = 6;
export const FRAME_FACE = 10;
export const BLOCK_FACES = 11;
/** So weit steht der Rahmen vor dem Glas. */
export const FRAME_CM = 6;

/** Legt alle Flächen mit einem Feld Rand in ein Bild. @param {Face[]} faces */
function packAtlas(faces) {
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

/** @param {LightScene} scene */
export function createLightField(scene) {
  const { size, window: hole, lamp, blocks } = scene;
  const { faces, count } = buildFaces(scene);
  if (count >= NOTHING) throw new Error(`Zu viele Lichtfelder: ${count}`);
  const atlas = packAtlas(faces);
  const random = seededRandom(1);

  const solids = blocks.map((block, index) => ({ block, index })).filter(({ block }) => block.solid);
  const solidCount = solids.length;
  const bounds = new Float64Array(solidCount * 6);
  solids.forEach(({ block }, i) => bounds.set([...block.min, ...block.max], i * 6));

  const position = new Float32Array(count * 3);
  const faceOf = new Uint16Array(count);
  faces.forEach((face, f) => {
    const [a, b] = FACE_AXES[face.axis];
    for (let row = 0; row < face.rows; row++) {
      for (let col = 0; col < face.cols; col++) {
        const p = face.start + row * face.cols + col;
        faceOf[p] = f;
        position[p * 3 + face.axis] = face.plane + face.sign * 0.05;
        position[p * 3 + a] = face.min[0] + ((col + 0.5) / face.cols) * (face.max[0] - face.min[0]);
        position[p * 3 + b] = face.min[1] + ((row + 0.5) / face.rows) * (face.max[1] - face.min[1]);
      }
    }
  });

  /** @param {number} x @param {number} z */
  const inHole = (x, z) => x > hole.x0 && x < hole.x1 && z > hole.z0 && z < hole.z1;

  /** Felder, die niemand sieht: im Fensterloch, in Möbeln oder außerhalb des Raums. @param {number} p */
  function isHidden(p) {
    const x = position[p * 3];
    const y = position[p * 3 + 1];
    const z = position[p * 3 + 2];
    const f = faceOf[p];
    if (f === 2) { if (inHole(x, z)) return true; }
    else if (f < REVEAL_FACES || f >= BLOCK_FACES) {
      if (x <= 0 || x >= size[0] || y <= 0 || y >= size[1] || z <= 0 || z >= size[2]) return true;
    }
    for (let i = 0; i < solidCount * 6; i += 6) {
      if (x > bounds[i] && y > bounds[i + 1] && z > bounds[i + 2]
        && x < bounds[i + 3] && y < bounds[i + 4] && z < bounds[i + 5]) return true;
    }
    return false;
  }
  const hidden = Uint8Array.from({ length: count }, (_, p) => (isHidden(p) ? 1 : 0));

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

  /**
   * Entfernung bis zum nächsten Quader, `limit` ohne Treffer. Setzt `hitSide`.
   * @param {number} ox @param {number} oy @param {number} oz
   * @param {number} dx @param {number} dy @param {number} dz @param {number} limit
   */
  function hitBlock(ox, oy, oz, dx, dy, dz, limit) {
    const ix = 1 / dx;
    const iy = 1 / dy;
    const iz = 1 / dz;
    let nearest = limit;
    hitSide = -1;
    for (let i = 0, s = 0; s < solidCount; s++, i += 6) {
      const x1 = (bounds[i] - ox) * ix;
      const x2 = (bounds[i + 3] - ox) * ix;
      const y1 = (bounds[i + 1] - oy) * iy;
      const y2 = (bounds[i + 4] - oy) * iy;
      const z1 = (bounds[i + 2] - oz) * iz;
      const z2 = (bounds[i + 5] - oz) * iz;
      const nx = x1 < x2 ? x1 : x2;
      const ny = y1 < y2 ? y1 : y2;
      const nz = z1 < z2 ? z1 : z2;
      const near = nx > ny ? (nx > nz ? nx : nz) : (ny > nz ? ny : nz);
      if (near <= 0 || near >= nearest) continue;
      const fx = x1 < x2 ? x2 : x1;
      const fy = y1 < y2 ? y2 : y1;
      const fz = z1 < z2 ? z2 : z1;
      if (near > fx || near > fy || near > fz) continue;
      nearest = near;
      const axis = near === nx ? 0 : near === ny ? 1 : 2;
      const direction = axis === 0 ? dx : axis === 1 ? dy : dz;
      hitSide = BLOCK_FACES + solids[s].index * 6 + sideIndex(axis, -direction);
    }
    return nearest;
  }
  let hitSide = -1;

  const point = [0, 0, 0];
  /** Feld, das ein Strahl trifft, oder NOTHING am Fenster. @param {number} p @param {number} dx @param {number} dy @param {number} dz */
  function trace(p, dx, dy, dz) {
    const ox = position[p * 3];
    const oy = Math.max(position[p * 3 + 1], 0.05); // Laibungen schauen vereinfacht aus der Wandebene
    const oz = position[p * 3 + 2];
    const tx = dx > 0 ? (size[0] - ox) / dx : dx < 0 ? -ox / dx : Infinity;
    const ty = dy > 0 ? (size[1] - oy) / dy : dy < 0 ? -oy / dy : Infinity;
    const tz = dz > 0 ? (size[2] - oz) / dz : dz < 0 ? -oz / dz : Infinity;
    const wall = Math.min(tx, ty, tz);
    const t = hitBlock(ox, oy, oz, dx, dy, dz, wall);
    let f = hitSide;
    if (f < 0) {
      f = wall === tx ? sideIndex(0, -dx) : wall === ty ? sideIndex(1, -dy) : sideIndex(2, -dz);
      f ^= 1; // Bei den Raumflächen kommt die Seite mit Normale + zuerst.
    }
    point[0] = ox + t * dx;
    point[1] = oy + t * dy;
    point[2] = oz + t * dz;
    if (f === 2 && inHole(point[0], point[2])) return NOTHING;
    const face = faces[f];
    const [a, b] = FACE_AXES[face.axis];
    const col = Math.floor(((point[a] - face.min[0]) / (face.max[0] - face.min[0])) * face.cols);
    const row = Math.floor(((point[b] - face.min[1]) / (face.max[1] - face.min[1])) * face.rows);
    return face.start + Math.min(face.rows - 1, Math.max(0, row)) * face.cols + Math.min(face.cols - 1, Math.max(0, col));
  }

  // Was sieht jedes Feld? Kosinusgewichtete Richtungen, je Feld anders gedreht.
  const seen = new Uint16Array(count * RAYS).fill(NOTHING);
  for (let p = 0; p < count; p++) {
    if (hidden[p]) continue;
    const { axis, sign } = faces[faceOf[p]];
    const [a, b] = FACE_AXES[axis];
    const turn = random() * 2 * Math.PI;
    const shift = random();
    const d = [0, 0, 0];
    for (let r = 0; r < RAYS; r++) {
      const radius = Math.sqrt((r + shift) / RAYS);
      const angle = turn + r * 2.399963;
      d[axis] = sign * Math.sqrt(Math.max(1e-6, 1 - radius * radius));
      d[a] = radius * Math.cos(angle);
      d[b] = radius * Math.sin(angle);
      seen[p * RAYS + r] = trace(p, d[0], d[1], d[2]);
    }
  }

  // Direktes Himmelslicht je waagerechtem Fensterstreifen, für ein beliebig weit geschlossenes Rollo.
  const stripLight = Array.from({ length: STRIPS }, () => new Float32Array(count));
  const stripHeight = (hole.z1 - hole.z0) / STRIPS;
  const columnWidth = (hole.x1 - hole.x0) / STRIP_COLUMNS;
  const sampleArea = stripHeight * columnWidth;
  for (let p = 0; p < count; p++) {
    if (hidden[p]) continue;
    const { axis, sign } = faces[faceOf[p]];
    const ox = position[p * 3];
    const oy = position[p * 3 + 1];
    const oz = position[p * 3 + 2];
    for (let s = 0; s < STRIPS; s++) {
      let sum = 0;
      for (let c = 0; c < STRIP_COLUMNS; c++) {
        const dx = hole.x0 + (c + random()) * columnWidth - ox;
        const dy = -hole.depth - oy;
        const dz = hole.z0 + (s + random()) * stripHeight - oz;
        const facing = sign * (axis === 0 ? dx : axis === 1 ? dy : dz);
        if (facing <= 0) continue;
        const crossing = oy > 0 ? oy / (oy + hole.depth) : 0;
        if (crossing > 0 && !inHole(ox + dx * crossing, oz + dz * crossing)) continue;
        if (hitBlock(ox, oy, oz, dx, dy, dz, 1) < 1) continue;
        const square = dx * dx + dy * dy + dz * dz;
        const slope = Math.min(1, Math.max(0, 0.5 + (4 * dz) / Math.sqrt(square)));
        sum += ((GROUND + (1 - GROUND) * slope) * facing * -dy) / (square * Math.max(square, sampleArea));
      }
      stripLight[s][p] = sum * sampleArea * GLASS;
    }
  }

  // Stehlampe: Der ganze Schirm leuchtet, nach oben und unten etwas heller. Viele Punkte ergeben weiche Ränder.
  const lampLight = new Float32Array(count);
  const LAMP_POINTS = 12;
  for (let p = 0; p < count; p++) {
    if (hidden[p]) continue;
    const { axis, sign } = faces[faceOf[p]];
    for (let i = 0; i < LAMP_POINTS; i++) {
      const angle = (i / LAMP_POINTS) * 2 * Math.PI;
      const dx = lamp[0] + 13 * Math.cos(angle) - position[p * 3];
      const dy = lamp[1] + 13 * Math.sin(angle) - position[p * 3 + 1];
      const dz = lamp[2] + ((i % 3) - 1) * 9 - position[p * 3 + 2];
      const facing = sign * (axis === 0 ? dx : axis === 1 ? dy : dz);
      if (facing <= 0) continue;
      const y = position[p * 3 + 1];
      if (y < 0 && !inHole(position[p * 3] - (y / dy) * dx, position[p * 3 + 2] - (y / dy) * dz)) continue;
      if (hitBlock(position[p * 3], position[p * 3 + 1], position[p * 3 + 2], dx, dy, dz, 1) < 1) continue;
      const square = dx * dx + dy * dy + dz * dz;
      const distance = Math.sqrt(square);
      const steep = Math.min(1, Math.max(0, (Math.abs(dz) / distance - 0.45) / 0.45));
      const strength = 0.5 + 0.35 * steep * steep * (3 - 2 * steep);
      lampLight[p] += (strength * facing * 10_000) / (distance * (square + LAMP_SOFTNESS) * LAMP_POINTS);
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
        for (let i = p * RAYS, end = i + RAYS; i < end; i++) {
          const q = seen[i] * 3;
          if (q === NOTHING * 3) continue;
          r += bounce[q];
          g += bounce[q + 1];
          b += bounce[q + 2];
        }
      }
      out[p * 3] = r / RAYS;
      out[p * 3 + 1] = g / RAYS;
      out[p * 3 + 2] = b / RAYS;
    }
    lend(out);
    smooth(out);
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

  /** @param {Float32Array} single */
  function solve(single) {
    const direct = new Float32Array(count * 3);
    for (let p = 0; p < count; p++) direct.fill(single[p], p * 3, p * 3 + 3);
    lend(direct);
    const total = reflect(direct, BOUNCES);
    for (let k = 0; k < total.length; k++) total[k] += direct[k];
    return total;
  }
  const stripBase = stripLight.map(solve);
  const lampBase = solve(lampLight);

  const visibleCount = hidden.reduce((sum, value) => sum + 1 - value, 0);
  const light = new Float32Array(count * 3);

  /** Direkte Sonne je Feld. @param {Vec3} direction @param {Vec3} color @param {number} openBottom Unterkante des Rollos */
  function sunLight(direction, color, openBottom) {
    const direct = new Float32Array(count * 3);
    const [dx, dy, dz] = direction;
    if (dy >= 0 || dz <= 0 || color[0] <= 0) return direct;
    for (let p = 0; p < count; p++) {
      const face = faces[faceOf[p]];
      const cos = face.sign * direction[face.axis];
      if (hidden[p] || cos <= 0) continue;
      const [a, b] = FACE_AXES[face.axis];
      const stepA = (face.max[0] - face.min[0]) / face.cols / 4;
      const stepB = (face.max[1] - face.min[1]) / face.rows / 4;
      let lit = 0;
      for (let i = 0; i < 4; i++) {
        point[0] = position[p * 3];
        point[1] = position[p * 3 + 1];
        point[2] = position[p * 3 + 2];
        point[a] += i & 1 ? stepA : -stepA;
        point[b] += i & 2 ? stepB : -stepB;
        const inner = -point[1] / dy;
        if (point[1] > 0 && !inHole(point[0] + dx * inner, point[2] + dz * inner)) continue;
        const outer = -(point[1] + hole.depth) / dy;
        const z = point[2] + dz * outer;
        if (!inHole(point[0] + dx * outer, z) || z > openBottom) continue;
        if (hitBlock(point[0], point[1], point[2], dx, dy, dz, outer) < outer) continue;
        lit++;
      }
      const amount = (lit / 4) * cos * GLASS;
      direct[p * 3] = amount * color[0];
      direct[p * 3 + 1] = amount * color[1];
      direct[p * 3 + 2] = amount * color[2];
    }
    lend(direct);
    return direct;
  }

  return {
    faces,
    atlas,
    count,
    /** Je Feld r, g, b. Ohne direktes Sonnenlicht, das zeichnet die Grafikkarte mit scharfem Schatten. */
    light,

    /**
     * @param {{ sun: Vec3, sunDirection: Vec3, sky: Vec3, lamp: Vec3, blind: number }} input `blind` 0 offen, 1 zu
     * @returns {number} mittlere Beleuchtung im Raum, mit Sonne
     */
    update({ sun, sunDirection, sky, lamp: lampColor, blind }) {
      const openBottom = hole.z1 - blind * (hole.z1 - hole.z0);
      const direct = sunLight(sunDirection, sun, openBottom);
      const reflected = reflect(direct, LIVE_BOUNCES);
      const onBlind = (Math.max(0, -sunDirection[1]) * (sunDirection[2] > 0 ? 1 : 0)) / Math.PI;
      let mean = 0;
      for (let k = 0; k < 3; k++) {
        const glow = BLIND_TRANSMISSION * (sky[k] + sun[k] * onBlind);
        const strips = stripBase.map((_, s) => {
          const open = Math.min(1, Math.max(0, (openBottom - hole.z0) / stripHeight - s));
          return open * sky[k] + (1 - open) * glow;
        });
        for (let i = k; i < light.length; i += 3) {
          let value = reflected[i] + lampBase[i] * lampColor[k];
          for (let s = 0; s < STRIPS; s++) value += stripBase[s][i] * strips[s];
          light[i] = value;
        }
      }
      for (let p = 0; p < count; p++) {
        if (hidden[p]) continue;
        const i = p * 3;
        mean += 0.2126 * (light[i] + direct[i]) + 0.7152 * (light[i + 1] + direct[i + 1])
          + 0.0722 * (light[i + 2] + direct[i + 2]);
      }
      return mean / visibleCount;
    },
  };
}

/** @typedef {ReturnType<typeof createLightField>} LightField */
