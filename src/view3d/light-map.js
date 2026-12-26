import { BufferAttribute, DataTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat } from 'three';
import { FACE_AXES } from '../core/light-field.js';
import { toPlan } from './units.js';

/**
 * @typedef {import('../core/light-field.js').LightField} LightField
 * @typedef {import('../core/light-field.js').Face} Face
 * @typedef {import('three').BufferGeometry} BufferGeometry
 */

/**
 * Bringt die berechnete Beleuchtung als Textur auf die Grafikkarte.
 * @param {LightField} field @param {number[]} roundFaces erste von sechs Flächen je rundem Teil
 */
export function createLightMap(field, roundFaces) {
  const { width, height } = field.atlas;
  const data = new Uint16Array(width * height * 4).fill(DataUtils.toHalfFloat(1));
  const texture = new DataTexture(data, width, height, RGBAFormat, HalfFloatType);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.channel = 1;

  const light = new Float32Array(field.light.length);

  /** Runde Teile sind als Quader berechnet. Hier gehen ihre vier Seiten ineinander über. @param {number} first */
  function blendSides(first) {
    for (let side = 0; side < 4; side++) {
      const face = field.faces[first + side];
      for (let col = 0; col < face.cols; col++) {
        const sine = ((col + 0.5) / face.cols) * 2 - 1;
        const neighbour = field.faces[first + (side < 2 ? 2 : 0) + (sine > 0 ? 1 : 0)];
        const share = sine * sine;
        for (let row = 0; row < face.rows; row++) {
          const to = (face.start + row * face.cols + col) * 3;
          const from = (neighbour.start + row * neighbour.cols + (neighbour.cols >> 1)) * 3;
          for (let k = 0; k < 3; k++) light[to + k] = field.light[to + k] * (1 - share) + field.light[from + k] * share;
        }
      }
    }
  }

  return {
    texture,
    upload() {
      light.set(field.light);
      roundFaces.forEach(blendSides);
      for (const { cols, rows, start, x, y } of field.faces) {
        // Der Rand wiederholt die Außenfelder, damit beim Glätten nichts vom Nachbarn hineinläuft.
        for (let row = -1; row <= rows; row++) {
          for (let col = -1; col <= cols; col++) {
            const r = Math.min(rows - 1, Math.max(0, row));
            const c = Math.min(cols - 1, Math.max(0, col));
            const from = (start + r * cols + c) * 3;
            const to = ((y + row) * width + x + col) * 4;
            data[to] = DataUtils.toHalfFloat(light[from]);
            data[to + 1] = DataUtils.toHalfFloat(light[from + 1]);
            data[to + 2] = DataUtils.toHalfFloat(light[from + 2]);
          }
        }
      }
      texture.needsUpdate = true;
    },
  };
}

/**
 * Gibt jedem Dreieck seine Stelle in der Lichtkarte (uv1) und Materialkoordinaten in Metern (uv).
 * Die Geometrie steht schon an ihrem Platz im Raum.
 *
 * @param {BufferGeometry} source @param {LightField['atlas']} atlas
 * @param {(axis: 0 | 1 | 2, sign: 1 | -1) => Face} faceFor
 * @param {0 | 1 | 2} [grain] Grundrissachse, entlang der die Maserung läuft
 */
export function mapGeometry(source, atlas, faceFor, grain = 0) {
  const geometry = source.index ? source.toNonIndexed() : source;
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const uv = new Float32Array(position.count * 2);
  const uv1 = new Float32Array(position.count * 2);
  // Quader führen ihre Dreiecke nach Seiten geordnet. So verläuft die Grenze gerade an der Kante.
  const sideEnds = geometry.groups.length === 6 ? geometry.groups.map((group) => group.start + group.count) : null;
  for (let i = 0; i < position.count; i += 3) {
    const n = [0, 0, 0];
    for (let j = i; j < i + 3; j++) {
      const planNormal = toPlan(normal.getX(j), normal.getY(j), normal.getZ(j));
      for (let k = 0; k < 3; k++) n[k] += planNormal[k];
    }
    const strongest = Math.max(...n.map(Math.abs));
    let axis = /** @type {0 | 1 | 2} */ (n.findIndex((value) => Math.abs(value) === strongest));
    /** @type {1 | -1} */
    let sign = n[axis] < 0 ? -1 : 1;
    if (sideEnds) {
      const side = sideEnds.findIndex((end) => i < end); // +x, −x, oben, unten, +z, −z
      axis = /** @type {const} */ ([0, 2, 1])[side >> 1];
      sign = side % 2 ? -1 : 1;
    }
    const face = faceFor(axis, sign);
    const [a, b] = FACE_AXES[axis];
    const along = a === grain ? a : b === grain ? b : a;
    const across = along === a ? b : a;
    for (let j = i; j < i + 3; j++) {
      const point = toPlan(position.getX(j), position.getY(j), position.getZ(j));
      const u = Math.min(1, Math.max(0, (point[a] - face.min[0]) / (face.max[0] - face.min[0])));
      const v = Math.min(1, Math.max(0, (point[b] - face.min[1]) / (face.max[1] - face.min[1])));
      uv1[j * 2] = (face.x + u * face.cols) / atlas.width;
      uv1[j * 2 + 1] = (face.y + v * face.rows) / atlas.height;
      uv[j * 2] = point[along] / 100;
      // Versatz je Achse, damit gegenüberliegende Seiten nicht dieselbe Maserung zeigen.
      uv[j * 2 + 1] = point[across] / 100 + face.plane * 0.0137;
    }
  }
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  geometry.setAttribute('uv1', new BufferAttribute(uv1, 2));
  return geometry;
}
