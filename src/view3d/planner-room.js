import {
  BoxGeometry, BufferAttribute, BufferGeometry, CircleGeometry, ExtrudeGeometry, Group, LineBasicMaterial, LineSegments,
  Matrix4, Mesh, Path, Shape, ShapeGeometry, Sprite, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bottomOf, ceilingFaces, faceEdges, innerWalls, lowestAt, nominalPlanes, outlineOf, planeAt, wallFrame, wallTop, wallsOf } from '../core/room.js';
import { toScene } from './units.js';

/**
 * @typedef {import('../data/contract.js').Room} Room
 * @typedef {import('../core/room.js').Size} Size
 * @typedef {import('../core/room.js').Opening} Opening
 * @typedef {import('./planner-materials.js').PlannerMaterials} Materials
 */

export const WALL_CM = 14;
/** So weit vor der Wand liegt ihr Buchstabe am Boden. */
const LETTER_CM = WALL_CM + 24;
/** Nur fürs Zeichnen: Ein Loch darf den Rand der Wand nicht berühren, sonst zerfällt die Fläche. */
const EDGE_CM = 0.4;
/** Nur fürs Zeichnen: An der inneren Ecke hört eine Wand kurz vorher auf, sonst flimmert ihr Ende auf der anderen. */
const INNER_GAP_CM = 0.1;

/** Quader zwischen zwei Ecken im Koordinatensystem einer Wand: längs, hoch, ins Zimmer. In cm. @param {number[]} min @param {number[]} max */
function boxIn(min, max) {
  const size = max.map((value, k) => (value - min[k]) / 100);
  return new BoxGeometry(size[0], size[1], size[2])
    .translate((min[0] + max[0]) / 200, (min[1] + max[1]) / 200, (min[2] + max[2]) / 200);
}

/** Umriss im Grundriss, ringsum um `grow` cm größer, als Form in Metern. @param {Size} size @param {number} grow */
function outlineShape(size, grow) {
  const outline = outlineOf(size);
  const shape = new Shape();
  outline.forEach(([x, y], wall) => {
    const [a, b] = [wallFrame(size, wall), wallFrame(size, (wall + outline.length - 1) % outline.length)];
    const at = [(x - (a.inward[0] + b.inward[0]) * grow) / 100, (y - (a.inward[1] + b.inward[1]) * grow) / 100];
    if (wall === 0) shape.moveTo(at[0], at[1]);
    else shape.lineTo(at[0], at[1]);
  });
  shape.closePath();
  return shape;
}

/**
 * Wandkörper mit Löchern für Türen und Fenster.
 * @param {[number, number][]} top @param {number} length @param {Opening[]} openings
 * @param {number} before @param {number} after So weit reicht er über Anfang und Ende hinaus
 */
function wallGeometry(top, length, openings, before, after) {
  const highest = (/** @type {number} */ s) => {
    const i = Math.max(1, top.findIndex(([at]) => at >= s));
    const [[s0, z0], [s1, z1]] = [top[i - 1], top[i]];
    return z0 + ((z1 - z0) * (s - s0)) / (s1 - s0);
  };
  const shape = new Shape();
  shape.moveTo(-before / 100, 0);
  /** @type {Path[]} */
  const holes = [];
  for (const opening of [...openings].sort((a, b) => a.from.cm - b.from.cm)) {
    const left = Math.max(EDGE_CM, opening.from.cm);
    const right = Math.min(length - EDGE_CM, opening.from.cm + opening.width.cm);
    const low = bottomOf(opening);
    const high = Math.min(low + opening.height.cm, highest(left) - EDGE_CM, highest(right) - EDGE_CM);
    const corners = [[left, low], [left, high], [right, high], [right, low]].map(([s, z]) => [s / 100, z / 100]);
    if (low < EDGE_CM) {
      // Bis zum Boden: kein Loch, sondern eine Kerbe im Umriss.
      for (const [s, z] of corners) shape.lineTo(s, z < EDGE_CM / 100 ? 0 : z);
    } else {
      const hole = new Path();
      hole.moveTo(corners[0][0], corners[0][1]);
      for (const [s, z] of corners.slice(1)) hole.lineTo(s, z);
      hole.closePath();
      holes.push(hole);
    }
  }
  shape.lineTo((length + after) / 100, 0);
  shape.lineTo((length + after) / 100, top[top.length - 1][1] / 100);
  for (const [s, z] of [...top].reverse()) shape.lineTo(Math.min(length + after, Math.max(-before, s)) / 100, z / 100);
  shape.lineTo(-before / 100, top[0][1] / 100);
  shape.closePath();
  shape.holes = holes;
  return new ExtrudeGeometry(shape, { depth: WALL_CM / 100, bevelEnabled: false }).translate(0, 0, -WALL_CM / 100);
}

/** @param {Room} room @param {Size} size @param {Materials} materials */
export function createPlannerRoom(room, size, materials) {
  const { looks, cut, sky, swing } = materials;
  const root = new Group();
  // Von oben verdeckt die Wand ihre Türen und Fenster. Dort zeigen farbige Streifen wie im Grundriss, wo sie sind.
  const marks = new Group();
  root.add(marks);
  const planes = nominalPlanes(room, size);
  const { w, l } = size;
  const openings = Object.values(room.openings);

  /** @param {Group} group @param {BufferGeometry} geometry @param {import('three').Material | import('three').Material[]} material */
  const add = (group, geometry, material) => {
    const mesh = new Mesh(geometry, material);
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  // Eine Form liegt in x und y. Um 90° gekippt zeigt sie nach unten, deshalb zählen beim Boden die Rückseiten.
  const floor = new ShapeGeometry(outlineShape(size, 0)).rotateX(Math.PI / 2);
  floor.setIndex([...(floor.index?.array ?? [])].reverse());
  floor.computeVertexNormals();
  const position = floor.getAttribute('position');
  const uv = floor.getAttribute('uv');
  for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i), position.getZ(i)); // Texturen rechnen in Metern.
  add(root, floor, looks.floor);
  add(root, new ExtrudeGeometry(outlineShape(size, WALL_CM), { depth: 0.14, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, -0.005, 0), cut);

  const inner = innerWalls(size);
  const walls = wallsOf(size).map((wall) => {
    const { start, along, inward, length } = wallFrame(size, wall);
    const group = new Group();
    // Örtlich: x längs der Wand, y hoch, z ins Zimmer.
    const [ax, ay, az] = toScene([along[0] * 100, along[1] * 100, 0]);
    const [nx, ny, nz] = toScene([inward[0] * 100, inward[1] * 100, 0]);
    const [sx, sy, sz] = toScene([start[0], start[1], 0]);
    group.matrix = new Matrix4().set(ax, 0, nx, sx, ay, 1, ny, sy, az, 0, nz, sz, 0, 0, 0, 1);
    group.matrixAutoUpdate = false;
    root.add(group);

    /** @type {Mesh[]} */
    const traces = [];
    const attached = openings.filter((opening) => opening.wall === wall);
    const own = attached.filter(({ type }) => type !== 'radiator');
    const [before, after] = [wall === inner[1], wall === inner[0]].map((atInner) => (atInner ? -INNER_GAP_CM : WALL_CM));
    add(group, wallGeometry(wallTop(size, planes, wall), length, own, before, after), [looks.wall, cut]);

    // Fußleiste zwischen den Türen
    let from = 0;
    const doors = own.filter((opening) => bottomOf(opening) < 7).sort((a, b) => a.from.cm - b.from.cm);
    for (const [left, right] of [...doors.map((door) => [door.from.cm, door.from.cm + door.width.cm]), [length, length]]) {
      if (left - from > 1) add(group, boxIn([from, 0, 0], [left, 6, 1.2]), looks.white);
      from = right;
    }

    for (const opening of own) {
      const [x0, x1] = [opening.from.cm, opening.from.cm + opening.width.cm];
      const z0 = bottomOf(opening);
      const z1 = z0 + opening.height.cm;
      const above = Math.max(...[x0, x1].map((s) => lowestAt(planes, start[0] + along[0] * s, start[1] + along[1] * s)));
      const strip = new Mesh(boxIn([x0, above, -WALL_CM], [x1, above + 2, 0]), opening.type === 'door' ? materials.doorMark : materials.windowMark);
      strip.applyMatrix4(group.matrix);
      marks.add(strip);
      // Ist die Wand ausgeblendet, zeigt derselbe Streifen am Boden, dass hier etwas eingebaut ist.
      const trace = new Mesh(boxIn([x0, 0, -WALL_CM], [x1, 0.6, 0]), strip.material);
      trace.applyMatrix4(group.matrix);
      root.add(trace);
      traces.push(trace);
      if (opening.type === 'door') {
        add(group, boxIn([x0, 0.5, -6], [x1, z1, -2]), looks.white);
        for (const bar of [[[x0 - 5, 0, 0], [x0, z1 + 5, 1.4]], [[x1, 0, 0], [x1 + 5, z1 + 5, 1.4]], [[x0, z1, 0], [x1, z1 + 5, 1.4]]]) {
          add(group, boxIn(bar[0], bar[1]), looks.white);
        }
        const grip = opening.hinge === 'start' ? x1 - 8 : x0 + 8;
        const inner = opening.hinge === 'start' ? grip - 11 : grip + 11;
        add(group, boxIn([Math.min(grip, inner), 104, 1.5], [Math.max(grip, inner), 106, 3]), looks.metal);
        add(group, boxIn([grip - 1, 104, -2], [grip + 1, 106, 3]), looks.metal);
        // Viertelkreis am Boden: Hier schwenkt die Tür. Er bleibt sichtbar, auch wenn die Wand ausgeblendet ist.
        const inside = opening.opens === 'in';
        const quarter = opening.hinge === 'start' ? (inside ? 0 : -Math.PI / 2) : (inside ? Math.PI / 2 : Math.PI);
        const arc = new CircleGeometry(opening.width.cm / 100, 32, quarter, Math.PI / 2)
          .rotateX(Math.PI / 2).translate((opening.hinge === 'start' ? x0 : x1) / 100, 0.006, inside ? 0 : -WALL_CM / 100);
        const zone = new Mesh(arc, swing);
        zone.applyMatrix4(group.matrix);
        zone.renderOrder = 2;
        root.add(zone);
      } else {
        add(group, boxIn([x0, z0, -WALL_CM + 1], [x1, z1, -WALL_CM + 1.5]), sky);
        const middle = (x0 + x1) / 2;
        const sashes = opening.width.cm > 90 ? [[[middle - 4, z0, -11], [middle + 4, z1, -6]]] : [];
        for (const bar of [
          [[x0, z0, -11], [x0 + 6, z1, -6]], [[x1 - 6, z0, -11], [x1, z1, -6]],
          [[x0 + 6, z0, -11], [x1 - 6, z0 + 6, -6]], [[x0 + 6, z1 - 6, -11], [x1 - 6, z1, -6]], ...sashes,
        ]) add(group, boxIn(bar[0], bar[1]), looks.white);
        if (z0 > 10) add(group, boxIn([x0 - 4, z0 - 2.5, -6], [x1 + 4, z0, 4]), looks.white);
      }
    }

    for (const opening of attached) {
      if (opening.type !== 'radiator') continue;
      // Er steht im Zimmer und bleibt wie ein Möbel zu sehen, auch wenn seine Wand ausgeblendet ist.
      const [x0, x1] = [opening.from.cm, opening.from.cm + opening.width.cm];
      const [z0, z1] = [opening.sill.cm, opening.sill.cm + opening.height.cm];
      const deep = opening.depth.cm;
      const back = Math.min(4, deep / 3);
      const parts = [boxIn([x0, z0, back], [x1, z1, deep - 0.8])];
      // Senkrechte Rippen, wie bei einem üblichen Plattenheizkörper.
      const ribs = Math.max(2, Math.round((x1 - x0) / 7));
      const step = (x1 - x0) / ribs;
      for (let i = 0; i < ribs; i++) parts.push(boxIn([x0 + (i + 0.2) * step, z0 + 2, deep - 1], [x0 + (i + 0.8) * step, z1 - 2, deep]));
      const body = new Mesh(mergeGeometries(parts), looks.white);
      parts.forEach((part) => part.dispose());
      const warm = new Mesh(boxIn([x0, z1, back], [x1, z1 + 0.6, deep]), materials.radiatorMark);
      body.castShadow = body.receiveShadow = true;
      for (const mesh of [body, warm]) mesh.applyMatrix4(group.matrix);
      root.add(body);
      marks.add(warm);
    }

    const mark = new Sprite(materials.letters[wall]);
    mark.scale.setScalar(Math.max(0.42, Math.max(w, l) * 0.00085)); // In großen Räumen steht die Kamera weiter weg.
    mark.position.set(...toScene([
      start[0] + (along[0] * length) / 2 - inward[0] * LETTER_CM, start[1] + (along[1] * length) / 2 - inward[1] * LETTER_CM, 0,
    ]));
    root.add(mark);
    const inside = new Vector3(...toScene([inward[0], inward[1], 0])).normalize();
    return { group, traces, inside, origin: new Vector3(sx, sy, sz), letter: mark.position };
  });

  // Decke und Schrägen zeigen nur nach unten. Von oben schaut man dadurch hindurch.
  /** @type {number[]} */
  const edges = [];
  const faces = ceilingFaces(size, planes);
  for (const { plane, polygon } of faces) {
    const corners = polygon.map(([x, y]) => new Vector3(...toScene([x, y, planeAt(plane, x, y)])));
    const normal = corners[1].clone().sub(corners[0]).cross(corners[2].clone().sub(corners[0]));
    if (normal.y > 0) corners.reverse();
    const geometry = new BufferGeometry();
    const points = corners.slice(2).flatMap((_, i) => [corners[0], corners[i + 1], corners[i + 2]]);
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(points.flatMap((point) => point.toArray())), 3));
    geometry.computeVertexNormals();
    add(root, geometry, looks.ceiling);
    if (plane.kx || plane.ky) {
      // Schrägen bleiben von oben als Schleier zu sehen, sonst wüsste man nicht, wo es niedrig wird.
      const veil = new Mesh(geometry, materials.veil);
      veil.renderOrder = 5;
      root.add(veil);
    }
  }
  for (const plane of planes) {
    if (!plane.kx && !plane.ky) continue;
    const polygons = faces.flatMap((face) => (face.plane === plane ? [face.polygon] : []));
    for (const edge of faceEdges(size, polygons)) for (const [x, y] of edge) edges.push(...toScene([x, y, planeAt(plane, x, y)]));
  }
  const lineMaterial = new LineBasicMaterial({ color: 0xf2c879, transparent: true, opacity: 0.8 });
  const lines = new BufferGeometry();
  lines.setAttribute('position', new BufferAttribute(new Float32Array(edges), 3));
  root.add(new LineSegments(lines, lineMaterial));

  return {
    root,
    /** Blendet Wände aus, die zwischen Kamera und Zimmer stehen. @param {Vector3} camera @param {boolean} fromAbove */
    cutAway(camera, fromAbove) {
      for (const { group, traces, inside, origin } of walls) {
        group.visible = camera.clone().sub(origin).dot(inside) > 0;
        for (const trace of traces) trace.visible = !group.visible;
      }
      marks.visible = fromAbove;
    },
    /** Welche Wände sind gerade ausgeblendet? */
    get hidden() { return walls.map(({ group }) => !group.visible); },
    /** Mitte der Wandbuchstaben. */
    letters: walls.map(({ letter }) => letter),
    dispose() {
      lineMaterial.dispose();
      root.traverse((node) => {
        if (node instanceof Mesh || node instanceof LineSegments) node.geometry.dispose();
      });
    },
  };
}
