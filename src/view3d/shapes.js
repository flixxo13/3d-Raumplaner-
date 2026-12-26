import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { seededRandom } from '../core/light-field.js';

/**
 * Formen in Metern, Mitte im Ursprung.
 * @typedef {import('../data/showroom.js').Part} Part
 */

/** Stoffkörper: rundum weich, mit leichten Falten. @param {number} w @param {number} h @param {number} d @param {number} radius @param {number} wrinkle */
function soft(w, h, d, radius, wrinkle) {
  const steps = (/** @type {number} */ length) => Math.min(44, Math.max(8, Math.round(length / 0.05)));
  const box = new BoxGeometry(w, h, d, steps(w), 8, steps(d));
  box.deleteAttribute('uv');
  box.deleteAttribute('normal');
  const geometry = mergeVertices(box);
  const position = geometry.getAttribute('position');
  const r = Math.min(radius, w / 2, h / 2, d / 2) * 0.999;
  const core = new Vector3(w / 2 - r, h / 2 - r, d / 2 - r);
  const point = new Vector3();
  const inner = new Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    inner.copy(point).clamp(core.clone().negate(), core);
    const outward = point.clone().sub(inner).normalize();
    const { x, y, z } = point;
    const fold = Math.sin(x * 9 + 2.1 * Math.sin(z * 5.3)) * Math.sin(z * 7 + 1.7 * Math.sin(x * 4.1 + y * 6))
      + 0.45 * Math.sin(x * 23 + 3 * Math.sin(z * 11)) * Math.sin(z * 19 + 2 * Math.sin(x * 13));
    point.copy(inner).addScaledVector(outward, r + fold * wrinkle * 0.5);
    position.setXYZ(i, point.x, point.y, point.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Blätter an gebogenen Stielen. @param {number} w @param {number} h @param {number} d */
function plant(w, h, d) {
  const random = seededRandom(12);
  /** @type {number[]} */
  const positions = [];
  const LEAVES = 26;
  const SEGMENTS = 8;
  for (let leaf = 0; leaf < LEAVES; leaf++) {
    const share = leaf / LEAVES;
    const angle = leaf * 2.399963 + random() * 0.4;
    const reach = (0.35 + 0.65 * share) * (0.85 + 0.15 * random());
    const height = h * (1 - 0.62 * share) * (0.86 + 0.14 * random());
    const width = 0.032 + 0.02 * random();
    const side = new Vector3(-Math.sin(angle), 0, Math.cos(angle));
    /** @param {number} t @param {number} across */
    const at = (t, across) => {
      const blade = Math.max(0, (t - 0.38) / 0.62);
      const half = across * (0.0022 + width * Math.sin(Math.PI * Math.min(1, blade) ** 0.8));
      const bend = t * t;
      return new Vector3(
        Math.cos(angle) * reach * bend * w * 0.5,
        -h / 2 + height * Math.sin(t * 1.75) - Math.abs(across) * 0.006 * Math.sign(blade),
        Math.sin(angle) * reach * bend * d * 0.5,
      ).addScaledVector(side, half);
    };
    for (let s = 0; s < SEGMENTS; s++) {
      for (const half of [-1, 0]) {
        const a = at(s / SEGMENTS, half);
        const b = at(s / SEGMENTS, half + 1);
        const c = at((s + 1) / SEGMENTS, half + 1);
        const e = at((s + 1) / SEGMENTS, half);
        for (const v of [a, b, c, a, c, e]) positions.push(v.x, v.y, v.z);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** @param {Part} part @returns {BufferGeometry} */
export function shapeFor({ size, shape = 'box', round = 0, wrinkle = 0 }) {
  const [w, d, h] = size.map((cm) => cm / 100);
  switch (shape) {
    case 'soft': return soft(w, h, d, round / 100, wrinkle / 100);
    case 'cylinder': return new CylinderGeometry(w / 2, w / 2 * (w > 0.2 && h > 0.2 ? 0.8 : 1), h, 40);
    case 'shade': return new CylinderGeometry(w / 2 * 0.78, w / 2, h, 48, 1, true);
    case 'plant': return plant(w, h, d);
    default: return round ? new RoundedBoxGeometry(w, h, d, 2, round / 100) : new BoxGeometry(w, h, d);
  }
}
