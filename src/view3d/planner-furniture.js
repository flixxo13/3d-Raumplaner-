import { BufferAttribute, Color, Group, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { faceKeys } from '../core/room-light.js';
import { bindLight, mergeBindings } from './room-light-map.js';
import { shapeFor } from './shapes.js';
import { toPlan, toScene } from './units.js';

/**
 * Möbel aus einfachen Teilen, genau so groß wie in den Daten. Ursprung: Mitte der Grundfläche auf dem Boden,
 * Rückseite bei y = −Tiefe/2.
 *
 * @typedef {import('../data/contract.js').Item} Item
 * @typedef {import('../data/showroom.js').Part} Part
 * @typedef {import('./planner-materials.js').PlannerLook} Look
 * @typedef {import('three').BufferGeometry} BufferGeometry
 */

/**
 * @param {number} x @param {number} y @param {number} z linke, hintere, untere Ecke
 * @param {number} w @param {number} d @param {number} h @param {Look} look @param {Partial<Part>} [extra] @returns {Part}
 */
const part = (x, y, z, w, d, h, look, extra = {}) => ({
  at: [x, y, z], size: [Math.max(0.5, w), Math.max(0.5, d), Math.max(0.5, h)], look: /** @type {Part['look']} */ (look), ...extra,
});

/** Vier Beine. @param {number} w @param {number} d @param {number} h @param {number} thick */
const legs = (w, d, h, thick) => [-w / 2, w / 2 - thick].flatMap((x) => [-d / 2, d / 2 - thick].map((y) =>
  part(x, y, 0, thick, thick, h, 'oak', { round: 0.6 })));

/** Kasten mit gleich breiten Türen oder Schubladen. @param {number} w @param {number} d @param {number} h @param {number} across @param {number} up */
function fronts(w, d, h, across, up) {
  const base = Math.min(6, h * 0.08);
  const parts = [part(-w / 2, -d / 2, 0, w, d - 4, h, 'white', { round: 0.4 })];
  const [cw, ch] = [w / across, (h - base) / up];
  for (let i = 0; i < across; i++) {
    for (let j = 0; j < up; j++) {
      const x = -w / 2 + i * cw;
      const z = base + j * ch;
      parts.push(part(x + 0.3, d / 2 - 4, z + 0.3, cw - 0.6, 2.2, ch - 0.6, 'white', { round: 0.4 }));
      // Türen: senkrechter Griff an der Seite, Schubladen: waagerechter in der Mitte.
      parts.push(up === 1
        ? part(i % 2 ? x + 4 : x + cw - 5.4, d / 2 - 1.8, z + ch * 0.42, 1.4, 1.8, Math.min(30, ch * 0.3), 'metal')
        : part(x + cw / 2 - Math.min(8, cw / 4), d / 2 - 1.8, z + ch * 0.62, Math.min(16, cw / 2), 1.8, 1.4, 'metal'));
    }
  }
  return parts;
}

/** @param {Item} item @param {number} w @param {number} d @param {number} h @returns {Part[]} */
export function partsOf({ kind, frontH }, w, d, h) {
  switch (kind) {
    case 'wardrobe': return fronts(w, d, h, Math.max(1, Math.round(w / 50)), 1);
    case 'dresser': return fronts(w, d, h, w > 120 ? 2 : 1, Math.max(1, Math.round(h / 25)));
    case 'shelf': {
      const boards = Math.max(1, Math.round(h / 38));
      return [
        part(-w / 2, -d / 2, 0, 2, d, h, 'oak'), part(w / 2 - 2, -d / 2, 0, 2, d, h, 'oak'),
        part(-w / 2 + 2, -d / 2, 0, w - 4, 1, h, 'oak'),
        ...Array.from({ length: boards + 1 }, (_, i) => part(-w / 2 + 2, -d / 2, (i * (h - 2)) / boards, w - 4, d, 2, 'oak')),
      ];
    }
    case 'bed': {
      const top = Math.min(h, frontH?.cm ?? Math.min(32, h * 0.6) + 20);
      const frame = Math.max(top * 0.4, top - 20);
      const pillows = w >= 130 ? 2 : 1;
      const pillow = (w - 10) / pillows;
      return [
        part(-w / 2, -d / 2, 0, w, 5, h, 'oak', { round: 1.5 }),
        part(-w / 2, -d / 2 + 5, Math.min(6, frame / 2), w, d - 5, frame - Math.min(6, frame / 2), 'oak', { round: 1.5 }),
        ...legs(w - 12, d - 12, 6, 6),
        part(-w / 2 + 2, -d / 2 + 6, frame, w - 4, d - 8, top - frame - 4, 'cream', { shape: 'soft', round: 5 }),
        part(-w / 2 + 0.5, -d / 2 + 66, frame + 2, w - 1, d - 67, top - frame - 2, 'sage', { shape: 'soft', round: 6, wrinkle: 0.8 }),
        ...Array.from({ length: pillows }, (_, i) =>
          part(-w / 2 + 5 + i * pillow + 2, -d / 2 + 10, top - 8, pillow - 4, 46, Math.min(13, h - top + 8), 'linen', { shape: 'soft', round: 6, wrinkle: 0.8 })),
      ];
    }
    case 'sofa': {
      const arm = Math.min(18, w * 0.14);
      const back = Math.min(22, d * 0.3);
      const seat = Math.min(42, h * 0.55, frontH?.cm ?? Infinity);
      const cushions = Math.max(1, Math.round((w - 2 * arm) / 75));
      const wide = (w - 2 * arm) / cushions;
      return [
        ...legs(w - 8, d - 8, 8, 5),
        part(-w / 2, -d / 2, 8, w, d, seat - 20, 'sage', { shape: 'soft', round: 4 }),
        part(-w / 2, -d / 2, 10, w, back, h - 10, 'sage', { shape: 'soft', round: 7 }),
        ...[-w / 2, w / 2 - arm].map((x) => part(x, -d / 2, 10, arm, d, Math.min(h - 10, (frontH?.cm ?? seat + 16) - 10), 'sage', { shape: 'soft', round: 6 })),
        ...Array.from({ length: cushions }, (_, i) =>
          part(-w / 2 + arm + i * wide + 0.4, -d / 2 + back - 2, seat - 15, wide - 0.8, d - back + 1, 15, 'sage', { shape: 'soft', round: 5, wrinkle: 0.4 })),
      ];
    }
    case 'table': return [...legs(w - 4, d - 4, h - 3, 5), part(-w / 2, -d / 2, h - 3, w, d, 3, 'oak', { round: 0.8 })];
    case 'chair': {
      const seat = Math.min(46, h * 0.52);
      return [
        ...legs(w, d, seat - 3, 3.5),
        part(-w / 2, -d / 2, seat - 3, w, d, 3, 'oak', { round: 1 }),
        part(-w / 2, -d / 2, seat, 3.5, 3.5, h - seat, 'oak'), part(w / 2 - 3.5, -d / 2, seat, 3.5, 3.5, h - seat, 'oak'),
        part(-w / 2, -d / 2, h - (h - seat) * 0.5, w, 2.5, (h - seat) * 0.5, 'oak', { round: 1 }),
      ];
    }
    default: return [part(-w / 2, -d / 2, 0, w, d, h, 'cream', { round: Math.min(1, w / 4, d / 4, h / 4) })];
  }
}

/** Texturkoordinaten in Metern, je Dreieck von der Seite gesehen, auf die es zeigt. Maserung längs zur längsten Kante. @param {BufferGeometry} source @param {number} grain */
function metreUv(source, grain) {
  const geometry = source.index ? source.toNonIndexed() : source;
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    const first = i - (i % 3);
    const n = toPlan(normal.getX(first), normal.getY(first), normal.getZ(first)).map(Math.abs);
    const axis = n.indexOf(Math.max(...n));
    const [a, b] = [0, 1, 2].filter((k) => k !== axis);
    const point = toPlan(position.getX(i), position.getY(i), position.getZ(i));
    const along = b === grain ? b : a;
    uv.set([point[along] / 100, point[along === a ? b : a] / 100], i * 2);
  }
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  return geometry;
}

const contactMaterial = {
  vertexShader: /* glsl */`
    varying vec2 vLocal;
    void main() {
      vLocal = position.xz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */`
    uniform vec2 half_;
    varying vec2 vLocal;
    void main() {
      vec2 q = abs(vLocal) - half_;
      float outside = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
      gl_FragColor = vec4(0.0, 0.0, 0.0, 0.3 * (1.0 - smoothstep(-0.1, 0.12, outside)));
    }`,
};

/**
 * @param {Item} item mit Breite @param {import('./planner-materials.js').PlannerMaterials} materials
 * @param {string} key Name in der Lichtrechnung
 */
export function createFurniture(item, materials, key) {
  const [w, d, h] = [item.w?.cm ?? 0, item.d.cm, item.h.cm];
  const group = new Group();
  /** @type {Map<Look, BufferGeometry[]>} */
  const byLook = new Map();
  for (const [i, piece] of partsOf(item, w, d, h).entries()) {
    const middle = /** @type {[number, number, number]} */ (piece.at.map((value, k) => value + piece.size[k] / 2));
    const geometry = metreUv(shapeFor(piece), piece.size.indexOf(Math.max(...piece.size))).translate(...toScene(middle));
    const look = /** @type {Look} */ (piece.look);
    bindLight(geometry, (axis, sign) => faceKeys.item(key, i, axis, sign));
    byLook.set(look, [...(byLook.get(look) ?? []), geometry]);
  }
  for (const [look, geometries] of byLook) {
    const mesh = new Mesh(mergeBindings(mergeGeometries(geometries), geometries), materials.looks[look]);
    for (const geometry of geometries) geometry.dispose();
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  const contact = new Mesh(
    new PlaneGeometry(w / 100 + 0.24, d / 100 + 0.24).rotateX(-Math.PI / 2),
    new ShaderMaterial({ ...contactMaterial, uniforms: { half_: { value: [w / 200, d / 200] } }, transparent: true, depthWrite: false }),
  );
  contact.position.y = 0.004;
  contact.renderOrder = 1;
  group.add(contact);
  return {
    group,
    size: toScene([w, d, h]),
    /** Alles, was sein Licht aus der Lichtkarte bekommt. */
    geometries: group.children.flatMap((child) => (child instanceof Mesh && child !== contact ? [/** @type {BufferGeometry} */ (child.geometry)] : [])),
    dispose() {
      contact.material.dispose();
      for (const child of group.children) if (child instanceof Mesh) child.geometry.dispose();
    },
  };
}

/** @typedef {ReturnType<typeof createFurniture>} Furniture */
export const TONES = /** @type {Record<string, Color>} */ ({
  fits: new Color(0x2fbf71), tight: new Color(0xf0a828), remeasure: new Color(0x4d9bff), 'no-fit': new Color(0xf2553f), none: new Color(0xaab4af),
});
