import { BufferAttribute, DataTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat } from 'three';
import { FACE_AXES } from '../core/light-grid.js';
import { toPlan } from './units.js';

/**
 * Bringt das berechnete Licht auf die Flächen des Zimmers. Solange für etwas Neues noch keine Rechnung da ist,
 * bekommt es das mittlere Licht im Zimmer.
 *
 * @typedef {import('three').BufferGeometry} BufferGeometry
 * @typedef {import('./light-worker.js').RoomFace} RoomFace
 * @typedef {import('./light-worker.js').LightReply} LightReply
 * @typedef {(axis: 0 | 1 | 2, sign: 1 | -1) => string} KeyFor Name der Lichtfläche für eine Seite, die in diese Richtung zeigt
 */

/** In dieser Zeit geht altes Licht in neues über. */
const FADE_MS = 220;
/** Rand am Ende des Bildes für das mittlere Licht. */
const SPARE_ROWS = 3;

/**
 * Merkt sich je Eckpunkt, von welcher Lichtfläche er beleuchtet wird. Die Geometrie steht dabei an ihrem Platz:
 * im Zimmer oder, bei Möbeln, um deren Ursprung.
 * @param {BufferGeometry} geometry @param {KeyFor} keyFor
 */
export function bindLight(geometry, keyFor) {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  /** @type {string[]} */
  const keys = [];
  const face = new Float32Array(position.count);
  const at = new Float32Array(position.count * 3);
  // Quader führen ihre Dreiecke nach Seiten geordnet. So verläuft die Grenze gerade an der Kante.
  const sides = !geometry.index && geometry.groups.length === 6 ? geometry.groups.map((group) => group.start + group.count) : null;
  for (let i = 0; i < position.count; i++) {
    let n = toPlan(normal.getX(i), normal.getY(i), normal.getZ(i));
    if (!geometry.index) {
      const first = i - (i % 3);
      n = [0, 0, 0];
      for (let j = first; j < first + 3; j++) toPlan(normal.getX(j), normal.getY(j), normal.getZ(j)).forEach((value, k) => { n[k] += value; });
    }
    let axis = /** @type {0 | 1 | 2} */ (Math.abs(n[2]) >= Math.max(Math.abs(n[0]), Math.abs(n[1])) ? 2 : Math.abs(n[0]) >= Math.abs(n[1]) ? 0 : 1);
    let sign = /** @type {1 | -1} */ (n[axis] < 0 ? -1 : 1);
    if (sides) {
      const side = sides.findIndex((end) => i < end); // +x, −x, oben, unten, +z, −z
      axis = /** @type {const} */ ([0, 2, 1])[side >> 1];
      sign = side % 2 ? -1 : 1;
    }
    const key = keyFor(axis, sign);
    let index = keys.indexOf(key);
    if (index < 0) index = keys.push(key) - 1;
    face[i] = index;
    at.set(toPlan(position.getX(i), position.getY(i), position.getZ(i)), i * 3);
  }
  geometry.userData.light = { keys, face, at };
  return geometry;
}

/** Fügt die Zuordnung zusammengefasster Geometrien an. @param {BufferGeometry} merged @param {BufferGeometry[]} parts */
export function mergeBindings(merged, parts) {
  /** @type {string[]} */
  const keys = [];
  const count = merged.getAttribute('position').count;
  const face = new Float32Array(count);
  const at = new Float32Array(count * 3);
  let first = 0;
  for (const { userData: { light } } of parts) {
    for (let i = 0; i < light.face.length; i++) face[first + i] = keys.length + light.face[i];
    at.set(light.at, first * 3);
    keys.push(...light.keys);
    first += light.face.length;
  }
  merged.userData.light = { keys, face, at };
  return merged;
}

export function createRoomLightMap() {
  const texture = new DataTexture(new Uint16Array(4 * 4 * 4), 4, 4, RGBAFormat, HalfFloatType);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.channel = 1;

  /** @type {{ faces: Map<string, RoomFace>, width: number, height: number, shape: string } | null} */
  let layout = null;
  /** Je Bildpunkt das Feld, dessen Licht er zeigt. */
  let source = new Uint32Array(0);
  /** @type {Float32Array} */
  let from = new Float32Array(0);
  let to = from;
  let shown = from;
  const mean = { from: 0.3, to: 0.3, shown: 0.3 };
  let started = -Infinity;
  let fading = false;

  function upload() {
    const data = /** @type {Uint16Array} */ (texture.image.data);
    const half = DataUtils.toHalfFloat;
    for (let i = 0; i < source.length; i++) {
      const p = source[i] * 3;
      data[i * 4] = half(shown[p]);
      data[i * 4 + 1] = half(shown[p + 1]);
      data[i * 4 + 2] = half(shown[p + 2]);
    }
    data.fill(half(mean.shown), source.length * 4);
    texture.needsUpdate = true;
  }

  /** @param {RoomFace[]} faces @param {{ width: number, height: number }} atlas */
  function arrange(faces, { width, height }) {
    source = new Uint32Array(width * height);
    for (const { cols, rows, start, x, y } of faces) {
      // Der Rand wiederholt die Außenfelder, damit beim Glätten nichts vom Nachbarn hineinläuft.
      for (let row = -1; row <= rows; row++) {
        for (let col = -1; col <= cols; col++) {
          source[(y + row) * width + x + col] = start + Math.min(rows - 1, Math.max(0, row)) * cols + Math.min(cols - 1, Math.max(0, col));
        }
      }
    }
    // Die Größe einer Textur steht auf der Grafikkarte fest. Danach entsteht sie dort neu.
    texture.dispose();
    texture.image = { data: new Uint16Array(width * (height + SPARE_ROWS) * 4), width, height: height + SPARE_ROWS };
  }
  upload();

  return {
    texture,
    /** Mittlere Beleuchtung, wie sie gerade zu sehen ist. */
    get mean() { return mean.shown; },
    get fading() { return fading; },

    /** @param {LightReply} reply @param {number} now @param {boolean} soft weich übergehen @returns {boolean} Haben sich Lichtflächen verschoben? Dann `place` für alles. */
    receive({ light, mean: average, layout: next }, now, soft) {
      let moved = false;
      let same = layout !== null;
      if (next) {
        const shape = JSON.stringify(next.faces.map(({ key, x, y, cols, rows }) => [key, x, y, cols, rows]));
        same = layout?.shape === shape;
        const old = layout;
        moved = !old || !same || next.faces.some((face) => {
          const before = old.faces.get(face.key);
          return !before || face.min.some((value, k) => value !== before.min[k]) || face.max.some((value, k) => value !== before.max[k]);
        });
        if (!same) arrange(next.faces, next.atlas);
        layout = { faces: new Map(next.faces.map((face) => [face.key, face])), width: next.atlas.width, height: next.atlas.height + SPARE_ROWS, shape };
      }
      from = same && soft ? shown.slice() : light;
      mean.from = same && soft ? mean.shown : average;
      to = light;
      mean.to = average;
      shown = Float32Array.from(from);
      mean.shown = mean.from;
      started = now;
      fading = true;
      if (moved) this.advance(now); // Neue Anordnung und neues Licht gehören ins selbe Bild.
      return moved;
    },

    /** Führt den Übergang weiter. @param {number} now */
    advance(now) {
      if (!fading) return;
      const share = from === to ? 1 : Math.min(1, Math.max(0, (now - started) / FADE_MS));
      for (let i = 0; i < shown.length; i++) shown[i] = from[i] + (to[i] - from[i]) * share;
      mean.shown = mean.from + (mean.to - mean.from) * share;
      if (share === 1) fading = false;
      upload();
    },

    /** Setzt die Stellen in der Lichtkarte. @param {BufferGeometry} geometry */
    place(geometry) {
      const { light } = geometry.userData;
      if (!light) return;
      const { keys, face, at } = /** @type {{ keys: string[], face: Float32Array, at: Float32Array }} */ (light);
      const uv = geometry.getAttribute('uv1') ?? new BufferAttribute(new Float32Array(face.length * 2), 2);
      const array = /** @type {Float32Array} */ (uv.array);
      const faces = keys.map((key) => layout?.faces.get(key));
      const { width, height } = layout ?? { width: 4, height: 4 };
      for (let i = 0; i < face.length; i++) {
        const target = faces[face[i]];
        if (!target) {
          array[i * 2] = 0.5;
          array[i * 2 + 1] = (height - SPARE_ROWS / 2) / height;
          continue;
        }
        const [a, b] = FACE_AXES[target.axis];
        const u = Math.min(1, Math.max(0, (at[i * 3 + a] - target.min[0]) / (target.max[0] - target.min[0])));
        const v = Math.min(1, Math.max(0, (at[i * 3 + b] - target.min[1]) / (target.max[1] - target.min[1])));
        array[i * 2] = (target.x + u * target.cols) / width;
        array[i * 2 + 1] = (target.y + v * target.rows) / height;
      }
      uv.needsUpdate = true;
      geometry.setAttribute('uv1', uv);
    },
  };
}

/** @typedef {ReturnType<typeof createRoomLightMap>} RoomLightMap */

/**
 * Nimmt Aufträge für die Lichtrechnung an. Es läuft immer nur eine, danach zählt nur der neueste Stand.
 * @template T
 * @param {(reply: LightReply, look: T) => void} onLight `look`: was zu dieser Rechnung gehört
 */
export function createLightQueue(onLight) {
  /** @typedef {import('./light-worker.js').LightRequest} LightRequest */
  const worker = new Worker(new URL('./light-worker.js', import.meta.url), { type: 'module' });
  /** @type {{ look: T } | null} */
  let running = null;
  /** @type {LightRequest['scene']} */
  let scene;
  /** @type {{ input: LightRequest['input'], look: T } | null} */
  let next = null;

  function send() {
    if (running || !next) return;
    /** @type {LightRequest} */
    const request = { input: next.input };
    if (scene) request.scene = scene;
    running = { look: next.look };
    next = null;
    scene = undefined;
    worker.postMessage(request);
  }
  worker.onmessage = (/** @type {MessageEvent<LightReply>} */ { data }) => {
    const done = running;
    running = null;
    if (done) onLight(data, done.look);
    send();
  };
  // Ohne Lichtrechnung bleibt das gleichmäßige Licht, geplant werden kann trotzdem.
  worker.onerror = (event) => console.error('Die Lichtrechnung ist ausgefallen', event.message);

  return {
    /** @param {LightRequest['input']} input @param {T} look @param {LightRequest['scene']} [changed] nur wenn sich Zimmer oder Möbel geändert haben */
    request(input, look, changed) {
      next = { input, look };
      if (changed) scene = changed;
      send();
    },
  };
}
