import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry,
  SRGBColorSpace, ShaderMaterial, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BLOCK_FACES, FACE_AXES, FRAME_CM, FRAME_FACE, sideIndex } from '../core/light-field.js';
import { ALBEDO, CONTACTS, LAMP_AT, PIECES, ROOM } from '../data/showroom.js';
import { mapGeometry } from './light-map.js';
import { shapeFor } from './shapes.js';
import { blindTexture } from './textures.js';
import { toScene } from './units.js';

/**
 * @typedef {import('../core/light-field.js').LightField} LightField
 * @typedef {import('../core/light-field.js').LightScene} LightScene
 * @typedef {import('../core/light-field.js').Vec3} Vec3
 * @typedef {import('./materials.js').MaterialName} MaterialName
 */

const WALL_CM = 14;
const parts = Object.values(PIECES).flatMap((piece) => piece.parts.map((part) => ({ part, wall: piece.wall })));

/** Dieselben Daten, wie die Lichtrechnung sie braucht. @returns {LightScene} */
export function lightScene() {
  return {
    size: ROOM.size,
    window: ROOM.window,
    lamp: LAMP_AT,
    albedo: { floor: ALBEDO.floor, ceiling: ALBEDO.ceiling, walls: [ALBEDO.wall, ALBEDO.wall, ALBEDO.wall, ALBEDO.wall] },
    blocks: parts.map(({ part: { at, size, look, open } }) => ({
      min: at,
      max: [at[0] + size[0], at[1] + size[1], at[2] + size[2]],
      albedo: ALBEDO[look],
      solid: !open,
    })),
  };
}

/** Quader aus zwei Ecken im Grundriss. @param {Vec3} min @param {Vec3} max */
function boxBetween(min, max) {
  const from = new Vector3(...toScene(min));
  const to = new Vector3(...toScene(max));
  const size = to.clone().sub(from);
  const middle = from.add(to).multiplyScalar(0.5);
  return new BoxGeometry(size.x, size.y, size.z).translate(middle.x, middle.y, middle.z);
}

/** Wände als Körper außen um den Raum, Wand 0 mit Fensterloch. Sie werfen Schatten. */
function wallBodies() {
  const [w, d, h] = ROOM.size;
  const { x0, x1, z0, z1 } = ROOM.window;
  const t = WALL_CM;
  return [
    boxBetween([-t, -t, 0], [x0, 0, h]), boxBetween([x1, -t, 0], [w + t, 0, h]),
    boxBetween([x0, -t, 0], [x1, 0, z0]), boxBetween([x0, -t, z1], [x1, 0, h]),
    boxBetween([w, 0, 0], [w + t, d, h]),
    boxBetween([-t, d, 0], [w + t, d + t, h]),
    boxBetween([-t, 0, 0], [0, d, h]),
  ];
}

/** Schnittkanten der vier Wände: Quader ohne die Seite, die in den Raum zeigt. */
function wallCuts() {
  const [w, d, h] = ROOM.size;
  const t = WALL_CM;
  // Seiten eines BoxGeometry: +x, −x, oben, unten, +z, −z
  const cuts = /** @type {const} */ ([
    [[-t, -t, 0], [w + t, 0, h], 4], [[w, 0, 0], [w + t, d, h], 1], [[-t, d, 0], [w + t, d + t, h], 5], [[-t, 0, 0], [0, d, h], 0],
  ]);
  return cuts.map(([min, max, inside]) => {
    const box = boxBetween([...min], [...max]);
    const index = Array.from(box.index?.array ?? []);
    box.setIndex(index.filter((_, i) => Math.floor(i / 6) !== inside));
    return box;
  });
}

/** Rechteckige Innenfläche. @param {import('../core/light-field.js').Face} face @param {[number, number]} min @param {[number, number]} max */
function panel(face, min, max) {
  const [a, b] = FACE_AXES[face.axis];
  // Etwas Überstand: Sonst blitzen an den Stößen einzelne Bildpunkte durch.
  const [u0, v0] = [min[0] - 0.3, min[1] - 0.3];
  const [u1, v1] = [max[0] + 0.3, max[1] + 0.3];
  const corners = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => {
    /** @type {Vec3} */
    const point = [0, 0, 0];
    point[face.axis] = face.plane;
    point[a] = u;
    point[b] = v;
    return new Vector3(...toScene(point));
  });
  /** @type {Vec3} */
  const planNormal = [0, 0, 0];
  planNormal[face.axis] = face.sign;
  const normal = new Vector3(...toScene(planNormal)).normalize();
  const turn = corners[1].clone().sub(corners[0]).cross(corners[2].clone().sub(corners[0])).dot(normal);
  const order = turn > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(order.flatMap((i) => corners[i].toArray())), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(order.flatMap(() => normal.toArray())), 3));
  return geometry;
}

/** @param {BufferGeometry[]} geometries */
function merge(geometries) {
  const merged = mergeGeometries(geometries.map((geometry) => (geometry.index ? geometry.toNonIndexed() : geometry)));
  for (const geometry of geometries) geometry.dispose();
  return merged;
}

/** Weiche dunkle Flächen unter den Möbeln. @param {number} [wall] nur die Möbel an dieser Wand */
function contactShadows(wall) {
  const geometries = CONTACTS.filter((contact) => contact.wall === wall).map(({ x0, y0, x1, y1, spread, strength }) => {
    const w = (x1 - x0) / 2;
    const d = (y1 - y0) / 2;
    const plane = new PlaneGeometry((2 * (w + spread)) / 100, (2 * (d + spread)) / 100).rotateX(-Math.PI / 2);
    const position = plane.getAttribute('position');
    const local = new Float32Array(position.count * 2);
    const shape = new Float32Array(position.count * 4);
    for (let i = 0; i < position.count; i++) {
      local.set([position.getX(i) * 100, position.getZ(i) * 100], i * 2);
      shape.set([w, d, spread, strength], i * 4);
    }
    plane.setAttribute('local', new BufferAttribute(local, 2));
    plane.setAttribute('shape', new BufferAttribute(shape, 4));
    // Knapp über dem Teppich, der 1,4 cm hoch ist.
    return plane.translate(...toScene([(x0 + x1) / 2, (y0 + y1) / 2, 1.6]));
  });
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */`
      attribute vec2 local;
      attribute vec4 shape;
      varying vec2 vLocal;
      varying vec4 vShape;
      void main() {
        vLocal = local;
        vShape = shape;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vLocal;
      varying vec4 vShape;
      void main() {
        vec2 q = abs(vLocal) - vShape.xy;
        float outside = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
        float fade = 1.0 - smoothstep(-vShape.z, vShape.z, outside);
        gl_FragColor = vec4(0.0, 0.0, 0.0, fade * vShape.w);
      }`,
  });
  const mesh = new Mesh(merge(geometries), material);
  mesh.renderOrder = 1;
  return mesh;
}

/** Himmel und Horizont, nur durch das Fenster zu sehen. */
function outside() {
  const { x0, x1, z0, z1, depth } = ROOM.window;
  const material = new ShaderMaterial({
    uniforms: { sky: { value: new Color() }, low: { value: new Color() } },
    vertexShader: /* glsl */`
      varying vec3 vWorld;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 sky;
      uniform vec3 low;
      varying vec3 vWorld;
      void main() {
        vec3 ray = normalize(vWorld - cameraPosition);
        float along = atan(ray.x, -ray.z);
        float hills = 0.03 + 0.012 * sin(along * 5.0 + 1.0) + 0.007 * sin(along * 13.0) + 0.003 * sin(along * 61.0);
        float trees = -0.03 + 0.018 * sin(along * 9.0 + 2.0) + 0.012 * abs(sin(along * 37.0)) + 0.006 * abs(sin(along * 83.0));
        vec3 color = mix(low, sky, smoothstep(0.0, 0.55, ray.y));
        float edge = fwidth(ray.y) + 0.0015;
        vec3 light = mix(vec3(dot(sky, vec3(0.3, 0.5, 0.2))), sky, 0.4);
        color = mix(light * vec3(0.3, 0.34, 0.36), color, smoothstep(hills - edge, hills + edge, ray.y));
        vec3 meadow = light * mix(vec3(0.34, 0.36, 0.3), vec3(0.25, 0.27, 0.21), smoothstep(-0.05, -0.7, ray.y));
        vec3 ground = mix(meadow, light * vec3(0.12, 0.15, 0.11), smoothstep(-0.06, -0.045, ray.y));
        color = mix(ground, color, smoothstep(trees - edge, trees + edge, ray.y));
        gl_FragColor = vec4(color * 0.6, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const plane = new PlaneGeometry((x1 - x0) / 100, (z1 - z0) / 100);
  const mesh = new Mesh(plane, material);
  mesh.position.set(...toScene([(x0 + x1) / 2, -depth, (z0 + z1) / 2]));
  return { mesh, material };
}

/** Bild an der Wand: ruhige Formen statt eines fremden Motivs. */
function artTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 376;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.fillStyle = '#e9dfcd';
  context.fillRect(0, 0, 376, 256);
  /** @param {string} color @param {number} x @param {number} y @param {number} radius */
  const disc = (color, x, y, radius) => {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, radius, 0, 2 * Math.PI);
    context.fill();
  };
  disc('#c98a3c', 250, 96, 52);
  disc('#5d6f5c', 120, 262, 108);
  disc('#9a4a32', 292, 300, 120);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  // Materialkoordinaten sind Meter im Raum. Die Bildfläche beginnt bei y = 133 cm und z = 131 cm.
  const face = PIECES.picture.parts[1];
  texture.repeat.set(100 / face.size[1], 100 / face.size[2]);
  texture.offset.set(-face.at[1] / face.size[1], -(face.at[2] + (face.at[0] + face.size[0]) * 1.37) / face.size[2]);
  return texture;
}

/** Erste Lichtfläche aller runden Möbelteile. */
export const roundFaces = parts.flatMap(({ part }, i) =>
  (part.shape === 'cylinder' || part.shape === 'shade' ? [BLOCK_FACES + i * 6] : []));

/** @param {LightField} field @param {Record<MaterialName, import('three').MeshStandardMaterial>} materials */
export function createRoomModel(field, materials) {
  const root = new Group();
  const walls = [0, 1, 2, 3].map(() => new Group());
  const ceiling = new Group();
  root.add(...walls, ceiling);
  const { faces, atlas } = field;
  const [w, d, h] = ROOM.size;
  const hole = ROOM.window;

  /** @param {Group} group @param {BufferGeometry[]} geometries @param {MaterialName} name */
  const addMesh = (group, geometries, name) => {
    const mesh = new Mesh(merge(geometries), materials[name]);
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  /** @param {number} f @param {[number, number]} [min] @param {[number, number]} [max] */
  const inner = (f, min = faces[f].min, max = faces[f].max) => mapGeometry(panel(faces[f], min, max), atlas, () => faces[f]);

  // Innenflächen. Flächenindex: 0 = Wand 3, 1 = Wand 1, 2 = Wand 0, 3 = Wand 2, 4 = Boden, 5 = Decke.
  addMesh(walls[0], [
    inner(2, [0, 0], [hole.x0, h]), inner(2, [hole.x1, 0], [w, h]),
    inner(2, [hole.x0, 0], [hole.x1, hole.z0]), inner(2, [hole.x0, hole.z1], [hole.x1, h]),
    inner(6), inner(7), inner(8), inner(9),
  ], 'wall');
  addMesh(walls[1], [inner(1)], 'wall');
  addMesh(walls[2], [inner(3)], 'wall');
  addMesh(walls[3], [inner(0)], 'wall');
  addMesh(root, [inner(4)], 'floor');
  addMesh(ceiling, [inner(5)], 'ceiling');

  // Schnittkanten der Wände und der Bodenplatte, wie bei einem Architekturmodell.
  const cut = new MeshBasicMaterial({ toneMapped: false });
  wallCuts().forEach((box, i) => walls[i].add(new Mesh(box, cut)));
  root.add(new Mesh(boxBetween([-WALL_CM, -WALL_CM, -WALL_CM], [w + WALL_CM, d + WALL_CM, -0.5]), cut));

  // Möbel, je Material ein Zeichenaufruf. An der Wand Befestigtes verschwindet mit der Wand.
  /** @type {Map<Group, Map<MaterialName, BufferGeometry[]>>} */
  const batches = new Map();
  parts.forEach(({ part, wall }, i) => {
    const group = wall === undefined ? root : walls[wall];
    const middle = /** @type {Vec3} */ (part.at.map((value, k) => value + part.size[k] / 2));
    const geometry = shapeFor(part).translate(...toScene(middle));
    const longest = /** @type {0 | 1 | 2} */ (part.size.indexOf(Math.max(...part.size)));
    const mapped = mapGeometry(geometry, atlas, (axis, sign) => faces[BLOCK_FACES + i * 6 + sideIndex(axis, sign)], longest);
    const batch = batches.get(group) ?? new Map();
    batches.set(group, batch);
    batch.set(part.look, [...(batch.get(part.look) ?? []), mapped]);
  });
  for (const [group, batch] of batches) {
    for (const [name, geometries] of batch) {
      const mesh = addMesh(group, geometries, name);
      mesh.castShadow = group === root;
    }
  }

  const art = artTexture();
  if (art) {
    materials.art.map = art;
    materials.art.color.set(0xffffff);
  }

  // Fensterrahmen, zwei Flügel. Seitlich bekommt er das Licht der Laibung.
  const y1 = -hole.depth + FRAME_CM;
  const y0 = -hole.depth + 0.5;
  const middleX = (hole.x0 + hole.x1) / 2;
  const bars = [
    boxBetween([hole.x0, y0, hole.z0], [hole.x0 + 6, y1, hole.z1]), boxBetween([hole.x1 - 6, y0, hole.z0], [hole.x1, y1, hole.z1]),
    boxBetween([hole.x0, y0, hole.z0], [hole.x1, y1, hole.z0 + 6]), boxBetween([hole.x0, y0, hole.z1 - 6], [hole.x1, y1, hole.z1]),
    boxBetween([middleX - 5, y0, hole.z0], [middleX + 5, y1, hole.z1]),
    boxBetween([middleX - 1, y1, 148], [middleX + 1, y1 + 4, 151]), boxBetween([middleX - 1, y1 + 2.4, 138], [middleX + 1, y1 + 4, 151]),
  ].map((bar) => mapGeometry(bar, atlas, (axis, sign) => (axis === 0 ? faces[sign > 0 ? 6 : 7] : axis === 2 ? faces[sign > 0 ? 8 : 9] : faces[FRAME_FACE])));
  addMesh(walls[0], bars, 'white');

  const view = outside();
  walls[0].add(view.mesh);

  // Rollo: Stoff wird in der Höhe skaliert, Ursprung oben. Dazu Kassette und Fallstab.
  const blindY = y1 + 6.4;
  const blindHeight = hole.z1 - hole.z0 - 7;
  const weave = blindTexture();
  const { lightMap } = materials.wall;
  // Raumlicht kommt aus der Lichtkarte, durchscheinendes Tageslicht als `emissive`.
  const blindMaterial = new MeshStandardMaterial({
    map: weave, emissiveMap: weave, lightMap, color: new Color(1, 0.93, 0.8), roughness: 1, envMapIntensity: 0,
  });
  const clothTop = toScene([middleX, blindY, hole.z1 - 7]);
  const clothShape = mapGeometry(
    new PlaneGeometry((hole.x1 - hole.x0 - 2) / 100, blindHeight / 100).translate(clothTop[0], clothTop[1] - blindHeight / 200, clothTop[2]),
    atlas, () => faces[FRAME_FACE],
  ).translate(-clothTop[0], -clothTop[1], -clothTop[2]).scale(1, 100 / blindHeight, 1);
  const cloth = new Mesh(clothShape, blindMaterial);
  cloth.position.set(...clothTop);
  const trim = [
    boxBetween([hole.x0 + 0.5, blindY - 3.5, hole.z1 - 7.5], [hole.x1 - 0.5, blindY + 3.5, hole.z1 - 0.2]),
    boxBetween([hole.x0 + 1, blindY - 0.7, -1.2], [hole.x1 - 1, blindY + 0.7, 1.2]),
  ].map((piece) => mapGeometry(piece, atlas, () => faces[FRAME_FACE]));
  addMesh(walls[0], [trim[0]], 'white');
  const rod = addMesh(walls[0], [trim[1]], 'white');
  walls[0].add(cloth);

  // Unsichtbare Körper werfen die Schatten von allem, was gerade ausgeblendet sein kann.
  const hidden = new MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: DoubleSide });
  const shell = new Mesh(merge([...wallBodies(), boxBetween([-WALL_CM, -WALL_CM, h], [w + WALL_CM, d + WALL_CM, h + WALL_CM]),
    boxBetween([middleX - 5, -hole.depth + 0.5, hole.z0], [middleX + 5, y1, hole.z1]),
    ...parts.filter(({ part, wall }) => wall !== undefined && !part.open).map(({ part: { at, size } }) =>
      boxBetween(at, [at[0] + size[0], at[1] + size[1], at[2] + size[2]]))]), hidden);
  const blindCaster = new Mesh(new BoxGeometry((hole.x1 - hole.x0) / 100, 1, 0.01).translate(0, -0.5, 0), hidden);
  blindCaster.position.set(...toScene([middleX, blindY, hole.z1]));
  shell.castShadow = true;
  blindCaster.castShadow = true;
  root.add(shell, blindCaster, contactShadows());
  walls[1].add(contactShadows(1));

  return {
    root,
    materials: { cut, blind: blindMaterial, outside: view.material },

    /** @param {number} blind 0 offen, 1 zu */
    setBlind(blind) {
      const drop = Math.max(0.03, (blind * blindHeight) / 100);
      cloth.scale.y = drop;
      rod.position.y = cloth.position.y - drop;
      blindCaster.scale.y = Math.max(0.001, (blind * (hole.z1 - hole.z0)) / 100);
    },

    /** Blendet aus, was zwischen Kamera und Raum steht. @param {Vector3} camera in Metern */
    cutAway(camera) {
      walls[0].visible = camera.z > 0;
      walls[1].visible = camera.x < w / 100;
      walls[2].visible = camera.z < d / 100;
      walls[3].visible = camera.x > 0;
      ceiling.visible = camera.y < h / 100;
    },
  };
}
/** @typedef {ReturnType<typeof createRoomModel>} RoomModel */
