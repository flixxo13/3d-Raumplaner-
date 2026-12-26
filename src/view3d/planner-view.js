import {
  ACESFilmicToneMapping, Box3, BoxGeometry, BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, EdgesGeometry, Group,
  LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, PCFShadowMap, PerspectiveCamera, Plane, Raycaster,
  Scene, Shape, ShapeGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { isOnCorner } from '../core/corner.js';
import { clothDimming, outsideDimming, planningExposure, reflectionStrength, resolveLight } from '../core/daylight.js';
import { northOf } from '../core/facing.js';
import { bottomOf, ceilingFaces, cutBox, faceEdges, innerPoint, innerWalls, nominalPlanes, planeAt, sizeOf, wallFrame, wallTop, wallsOf } from '../core/room.js';
import { ROOM_BLIND_TRANSMISSION } from '../core/room-light.js';
import { sunDirection, sunPosition } from '../core/sun.js';
import { dragAlong, pickPart } from '../core/wall-pick.js';
import { DAY, instantAt } from '../data/showroom.js';
import { TONES, createFurniture } from './planner-furniture.js';
import { furnitureKeys, lightSceneOf } from './planner-light-scene.js';
import { createPlannerMaterials } from './planner-materials.js';
import { WALL_CM, createPlannerRoom } from './planner-room.js';
import { createLightQueue, createRoomLightMap } from './room-light-map.js';
import { tintSurroundings, windowEnvironment } from './sky.js';
import { toPlan, toScene } from './units.js';

/**
 * @typedef {import('../data/contract.js').Project} Project
 * @typedef {import('../data/contract.js').Room} Room
 * @typedef {import('../data/contract.js').Item} Item
 * @typedef {import('../data/contract.js').Placement} Placement
 * @typedef {import('./planner-furniture.js').Furniture} Furniture
 * @typedef {import('../core/wall-pick.js').Part} Part
 * @typedef {{ minutes: number, blind: number, lampOn: boolean }} LightState
 * @typedef {{ kind: 'item', index: number, point: [number, number, number] }} ItemHit
 * @typedef {{ kind: 'part', part: Part, z: number }} RoomHit
 */

const PIXEL_RATIO = { low: 1, medium: 1.5, high: 2 };
/** So viel größer als das Möbel ist die Fläche, die ein Finger trifft, in Metern je Seite. */
const TOUCH_MARGIN = 0.04;
/** So nah an einem Wandbuchstaben gilt eine Berührung ihm, in CSS-Pixeln. */
const LETTER_PX = 24;
/** So nah an der inneren Ecke greift ein Finger sie noch, in cm. */
const CORNER_GRIP_CM = 40;
/** Ab hier, gemessen von senkrecht, gilt der Blick als „von oben“. In Bogenmaß. */
const FROM_ABOVE = 0.35;
const ACCENT = 0xf2c879;
/** Genauigkeit der Lichtrechnung. Beim Ziehen zählt, dass sie dem Finger folgt. */
const DETAIL = { still: { rays: 128, columns: 6 }, moving: { rays: 40, columns: 3 } };

/**
 * @param {HTMLCanvasElement} canvas @param {() => void} onChange die Ansicht muss neu gezeichnet werden
 * @param {() => void} onCameraMoved jemand hat die Kamera zum ersten Mal bewegt oder zwischen 2D und 3D gekippt
 */
export function createPlannerView(canvas, onChange, onCameraMoved) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new Scene();
  const background = new Color(0x2a312e);
  scene.background = background;
  const lightMap = createRoomLightMap();
  const materials = createPlannerMaterials(lightMap.texture);
  let environment = windowEnvironment(renderer);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.2;

  const sun = new DirectionalLight();
  sun.intensity = 0;
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.012;
  sun.shadow.radius = 1.6;
  scene.add(sun, sun.target);
  /** Halbe Raumdiagonale mit Rand, in Metern: Darin liegt alles, was Schatten wirft. */
  let radius = 3;

  const camera = new PerspectiveCamera(42, 1, 0.05, 80);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.12;
  controls.minDistance = 0.8;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.listenToKeyEvents(canvas);
  controls.addEventListener('change', onChange);

  /** @type {Room | null} */
  let shownRoom = null;
  /** @type {ReturnType<typeof createPlannerRoom> | null} */
  let model = null;
  let extent = new Vector3(4, 2.5, 3.5);
  /** @type {{ item: Item, key: string, furniture: Furniture }[]} */
  let pieces = [];
  /** Wofür das Licht zuletzt bestellt wurde. @type {{ room: Room, items: Project['items'], placements: readonly Placement[], moving: boolean } | null} */
  let lightFor = null;
  /** Himmelslicht des gezeigten Stands. */
  let sky = 1;
  /** Leuchten des geschlossenen Rollos, vor der Dämpfung. */
  let clothGlow = 0;
  /** Ist etwas ausgewählt? Beim bloßen Anschauen stören die Hilfslinien der Schräge. */
  let planning = false;
  /** @type {LightState} */
  let lightState = { minutes: 15 * 60, blind: 0, lampOn: false };

  const lightQueue = createLightQueue((reply, /** @type {ReturnType<typeof lookOf>} */ look) => {
    const now = performance.now();
    if (lightMap.receive(reply, now, true)) placeLight();
    applyLook(look);
    onChange();
  });

  /** Was Sonne, Himmel und Lampe gerade hergeben. @param {Room} room */
  function lookOf(room) {
    const position = sunPosition(instantAt(lightState.minutes), DAY.latDeg, DAY.lonDeg);
    const direction = sunDirection(position, northOf(room));
    const size = sizeOf(room);
    /** Wie steil die Sonne auf die Fenster scheint, je Fenster. */
    const onWindows = Object.values(room.openings).flatMap(({ type, wall }) => {
      if (type !== 'window' || !size) return [];
      const { inward } = wallFrame(size, wall);
      return [direction[2] > 0 ? Math.max(0, -inward[0] * direction[0] - inward[1] * direction[1]) : 0];
    });
    // Ein Zimmer ohne Fenster wäre sonst stockdunkel.
    const lampOn = lightState.lampOn || onWindows.length === 0;
    return { light: resolveLight(position.elevation, lampOn), direction, lampOn, blind: lightState.blind, onWindows };
  }

  /** Bestellt neues Licht. Bis es da ist, bleibt das alte zu sehen. @param {import('./light-worker.js').LightRequest['scene']} [changed] */
  function requestLight(changed) {
    if (!lightFor) return;
    const look = lookOf(lightFor.room);
    lightQueue.request({ ...look.light, sunDirection: look.direction, blind: look.blind }, look, changed);
  }

  /** @param {ReturnType<typeof lookOf>} look */
  function applyLook({ light, direction, lampOn, onWindows }) {
    sun.color.setRGB(...light.sun);
    // Scheint die Sonne in kein Fenster, bleibt das Licht für stabile Shader an, aber ohne Stärke.
    sun.intensity = onWindows.some((share) => share > 0) ? 0.8 : 0;
    sun.position.copy(sun.target.position).addScaledVector(new Vector3(...toScene(direction)).normalize(), radius + 0.5);
    sky = light.sky[1];
    materials.shade.emissiveIntensity = lampOn ? 0.3 : 0;
    // Durch den Stoff scheint etwas Tageslicht, mit einem Hauch seiner Farbe.
    const onCloth = onWindows.reduce((sum, share) => sum + share, 0) / Math.max(1, onWindows.length);
    const [r, g, b] = [1, 0.93, 0.8].map((tint, k) =>
      tint * 0.75 * ROOM_BLIND_TRANSMISSION * (light.sky[k] + (light.sun[k] * onCloth) / Math.PI));
    materials.blind.emissive.setRGB(r, g, b);
    clothGlow = g;
    tintSurroundings(light, { outside: materials.outside, background, cut: materials.cut });
    renderer.shadowMap.needsUpdate = true;
  }

  function placeLight() {
    model?.litGeometries.forEach((geometry) => lightMap.place(geometry));
    for (const { furniture } of pieces) furniture.geometries.forEach((geometry) => lightMap.place(geometry));
  }
  /** @type {'overview' | 'top'} */
  let viewpoint = 'overview';
  /** Hat jemand die Kamera selbst bewegt? Bloßes Antippen zählt nicht. */
  let touched = false;
  let interacting = false;
  controls.addEventListener('start', () => { interacting = true; });
  controls.addEventListener('end', () => { interacting = false; });
  controls.addEventListener('change', () => {
    // Wer die Ansicht von oben mit dem Finger kippt, ist in 3D, und umgekehrt.
    const seen = isFromAbove() ? 'top' : 'overview';
    const switched = touched && seen !== viewpoint;
    if (switched) viewpoint = seen;
    const first = interacting && !touched;
    if (first) touched = true;
    if (first || switched) onCameraMoved();
  });
  /** Bildschirm und der Teil davon, den keine Bedienung verdeckt, in Pixeln. */
  let screen = { width: 1, height: 1, free: { left: 0, top: 0, right: 1, bottom: 1 } };

  // Auswahl: Rahmen am Boden und Kanten in der Farbe des Urteils.
  const frameMaterial = new MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false });
  const frame = new Mesh(new BufferGeometry(), frameMaterial);
  const edgeMaterial = new LineBasicMaterial({ toneMapped: false });
  const edges = new LineSegments(new BufferGeometry(), edgeMaterial);
  // Fläche, auf der der Schrank aufgerichtet werden kann.
  const areaMaterial = new MeshBasicMaterial({ color: TONES.tight, transparent: true, opacity: 0.4, depthWrite: false, side: DoubleSide, toneMapped: false });
  const area = new Mesh(new BufferGeometry(), areaMaterial);
  area.renderOrder = 3;
  frame.renderOrder = 4;
  // Was am Zimmer ausgewählt ist, auch durch eine ausgeblendete Wand hindurch zu sehen.
  const glow = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.3, depthTest: false, depthWrite: false, side: DoubleSide, toneMapped: false }));
  const glowLine = new LineSegments(new BufferGeometry(), new LineBasicMaterial({ color: ACCENT, depthTest: false, transparent: true, toneMapped: false }));
  const ruler = new LineSegments(new BufferGeometry(), new LineBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, toneMapped: false }));
  glow.renderOrder = glowLine.renderOrder = ruler.renderOrder = 6;
  glow.visible = glowLine.visible = ruler.visible = false;
  // Möbel, die in etwas stecken: rot überzogen, ihr Umriss auch durch andere Möbel hindurch. Vom Licht unabhängig, also auch nachts rot.
  const stuckMaterial = new MeshBasicMaterial({ color: TONES['no-fit'], transparent: true, opacity: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, toneMapped: false });
  const stuckLineMaterial = new LineBasicMaterial({ color: TONES['no-fit'], depthTest: false, transparent: true, toneMapped: false });
  const unitBox = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const unitEdges = new EdgesGeometry(unitBox);
  unitBox.dispose();
  /** Markierung je Möbel, entsteht beim ersten Mal. @type {WeakMap<Furniture, Group>} */
  const stuckMarks = new WeakMap();
  scene.add(frame, edges, area, glow, glowLine, ruler);
  /** @type {Item | null} */
  let framed = null;

  /** @param {Mesh | LineSegments} target @param {[number, number, number][]} plan @param {number[]} [index] */
  function setPoints(target, plan, index) {
    target.geometry.dispose();
    target.geometry = new BufferGeometry();
    target.geometry.setAttribute('position', new BufferAttribute(new Float32Array(plan.flatMap((point) => toScene(point))), 3));
    if (index) target.geometry.setIndex(index);
  }

  /** @param {Room} room @param {Part | null} part */
  function showPart(room, part) {
    const size = sizeOf(room);
    const visible = Boolean(part && size);
    glow.visible = glowLine.visible = visible;
    ruler.visible = visible && part?.kind === 'opening';
    if (!part || !size) return;
    const planes = nominalPlanes(room, size);
    /** Flächen zum Füllen und Strecken für den Rand. @type {[number, number, number][][]} */
    let faces = [];
    /** @type {[number, number, number][] | null} */
    let rim = null;
    if (part.kind === 'slope') {
      const plane = planes[part.index + 1];
      const polygons = ceilingFaces(size, planes).flatMap((face) => (face.plane === plane ? [face.polygon] : []));
      /** @param {import('../core/shape.js').Point} point @returns {[number, number, number]} */
      const lift = ([x, y]) => [x, y, planeAt(plane, x, y)];
      faces = polygons.map((polygon) => polygon.map(lift));
      rim = faceEdges(size, polygons).flatMap((edge) => edge.map(lift));
    } else if (part.kind === 'corner') {
      if (!size.cut) return;
      const { x0, y0, x1, y1 } = cutBox({ ...size, cut: size.cut });
      const [cx, cy] = innerPoint({ ...size, cut: size.cut });
      // Fläche der fehlenden Ecke, dazu ein runder Griff an der Stelle zum Ziehen.
      faces = [[[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]],
        Array.from({ length: 24 }, (_, i) => [cx + 16 * Math.cos((i * Math.PI) / 12), cy + 16 * Math.sin((i * Math.PI) / 12), 1])];
    } else {
      const opening = part.kind === 'opening' ? room.openings[part.id] : null;
      const wall = part.kind === 'wall' ? part.wall : /** @type {import('../core/room.js').Opening} */ (opening).wall;
      const { start, along, inward, length } = wallFrame(size, wall);
      const ahead = opening?.type === 'radiator' ? opening.depth.cm + 1 : 2;
      /** @param {number} s @param {number} z @returns {[number, number, number]} */
      const at = (s, z) => [start[0] + along[0] * s + inward[0] * ahead, start[1] + along[1] * s + inward[1] * ahead, z];
      if (opening) {
        const [low, from, to] = [bottomOf(opening), opening.from.cm, opening.from.cm + opening.width.cm];
        const high = low + opening.height.cm;
        faces = [[at(from, low), at(to, low), at(to, high), at(from, high)]];
        const middle = (low + high) / 2;
        setPoints(ruler, [[0, from], [to, length]].filter(([a, b]) => b > a).flatMap(([a, b]) => [
          at(a, middle), at(b, middle), at(a, middle - 8), at(a, middle + 8), at(b, middle - 8), at(b, middle + 8),
        ]));
      } else faces = [[at(0, 0), at(length, 0), ...wallTop(size, planes, wall).reverse().map(([s, z]) => at(s, z))]];
    }
    let first = 0;
    const index = faces.flatMap((face) => {
      const own = face.slice(2).flatMap((_, i) => [first, first + i + 1, first + i + 2]);
      first += face.length;
      return own;
    });
    setPoints(glow, faces.flat(), index);
    setPoints(glowLine, rim ?? faces.flatMap((face) => face.flatMap((point, i) => [point, face[(i + 1) % face.length]])));
  }

  /** @param {Furniture} furniture @param {boolean} on */
  function markStuck(furniture, on) {
    let mark = stuckMarks.get(furniture);
    if (!mark && on) {
      mark = new Group();
      // Dieselben Formen noch einmal. Sie gehören dem Möbel und werden mit ihm freigegeben.
      for (const geometry of furniture.geometries) mark.add(new Mesh(geometry, stuckMaterial));
      const outline = new LineSegments(unitEdges, stuckLineMaterial);
      outline.scale.set(...furniture.size);
      outline.renderOrder = 5;
      mark.add(outline);
      furniture.group.add(mark);
      stuckMarks.set(furniture, mark);
    }
    if (mark) mark.visible = on;
  }

  /** @param {Item} item */
  function buildFrame(item) {
    if (framed === item) return;
    framed = item;
    const [w, h, d] = toScene([item.w?.cm ?? 0, item.d.cm, item.h.cm]);
    const border = 0.035;
    /** @param {number} grow @param {Shape | import('three').Path} path */
    const rectangle = (grow, path) => {
      const [x, y] = [w / 2 + grow, d / 2 + grow];
      path.moveTo(-x, -y).lineTo(x, -y).lineTo(x, y).lineTo(-x, y).closePath();
      return path;
    };
    const outer = /** @type {Shape} */ (rectangle(0.01 + border, new Shape()));
    outer.holes = [rectangle(0.01, new Shape())];
    frame.geometry.dispose();
    frame.geometry = new ShapeGeometry(outer).rotateX(-Math.PI / 2);
    edges.geometry.dispose();
    const box = new BoxGeometry(w + 0.01, h + 0.01, d + 0.01).translate(0, h / 2, 0);
    edges.geometry = new EdgesGeometry(box);
    box.dispose();
  }

  /** @param {Room} room */
  function buildRoom(room) {
    const size = sizeOf(room);
    if (!size) throw new Error('Dieses Zimmer lässt sich nicht zeichnen.');
    const before = model && extent.clone();
    if (model) {
      scene.remove(model.root);
      model.dispose();
    }
    model = createPlannerRoom(room, size, materials);
    model.setBlind(lightState.blind);
    model.litGeometries.forEach((geometry) => lightMap.place(geometry));
    scene.add(model.root);
    model.cutAway(camera.position, isFromAbove(), planning);
    extent = new Vector3(...toScene([size.w, size.l, room.height.cm]));
    // Beim Ziehen einer Tür entsteht das Zimmer oft neu. Licht und Kamera hängen nur an seiner Größe.
    if (before?.equals(extent)) return false;
    const middle = extent.clone().multiplyScalar(0.5);
    radius = extent.length() / 2 + 0.3;
    sun.target.position.copy(middle);
    Object.assign(sun.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, near: 0.5, far: 2 * radius + 1.5 });
    sun.shadow.camera.updateProjectionMatrix();
    controls.cursor.set(middle.x, 0.6, middle.z);
    controls.maxTargetRadius = Math.max(extent.x, extent.z) / 2;
    controls.maxDistance = radius * 7;
    return true;
  }

  const isFromAbove = () => controls.getPolarAngle() < FROM_ABOVE;

  /** Blickrichtung, bei der Schrägen, Fenster und die inneren Wände hinten liegen, also zu sehen sind. @param {Room} room @param {import('../core/room.js').Size} size */
  function bestDirection(room, size) {
    let best = new Vector3(-0.5, 0.66, 0.92);
    let most = -1;
    for (const [x, z] of [[-0.5, 0.92], [0.5, 0.92], [-0.5, -0.92], [0.5, -0.92]]) {
      const far = wallsOf(size).filter((wall) => {
        const { inward } = wallFrame(size, wall);
        return inward[0] * x + inward[1] * z > 0;
      });
      const score = 3 * room.slopes.filter(({ wall }) => far.includes(wall)).length
        + Object.values(room.openings).filter(({ type, wall }) => type === 'window' && far.includes(wall)).length
        + 0.6 * innerWalls(size).filter((wall) => far.includes(wall)).length;
      if (score > most) [best, most] = [new Vector3(x, 0.66, z), score];
    }
    return best.normalize();
  }

  /** @param {'overview' | 'top'} [next] */
  function resetCamera(next = viewpoint) {
    viewpoint = next;
    const size = shownRoom && sizeOf(shownRoom);
    if (!shownRoom || !size) return;
    // Fast senkrecht: Genau senkrecht wüsste die Kamera nicht, wo oben ist.
    const direction = next === 'top' ? new Vector3(0, 1, 0.0001).normalize() : bestDirection(shownRoom, size);
    const center = new Vector3(extent.x / 2, next === 'top' ? 0 : extent.y * 0.36, extent.z / 2);
    const { width, height, free } = screen;
    camera.clearViewOffset();
    controls.target.copy(center);
    const margin = 0.15; // Wandstärke
    const corners = [-margin, extent.x + margin].flatMap((x) => [0, extent.y].flatMap((y) => [-margin, extent.z + margin].map((z) => new Vector3(x, y, z))));
    /** Umriss des Zimmers auf dem Bildschirm, wenn die Kamera so weit weg steht. @param {number} distance */
    const outline = (distance) => {
      camera.position.copy(center).addScaledVector(direction, distance);
      camera.lookAt(center);
      camera.updateMatrixWorld();
      const points = corners.map((corner) => corner.clone().project(camera));
      const xs = points.map(({ x }) => ((x + 1) / 2) * width);
      const ys = points.map(({ y }) => ((1 - y) / 2) * height);
      return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    };
    // Näher heißt größer: Die kleinste Entfernung suchen, bei der das Zimmer in den freien Bereich passt.
    let near = extent.length() / 2 + 0.5;
    let far = near * 12;
    for (let i = 0; i < 24; i++) {
      const middle = (near + far) / 2;
      const { x0, x1, y0, y1 } = outline(middle);
      if (x1 - x0 <= free.right - free.left && y1 - y0 <= free.bottom - free.top) far = middle;
      else near = middle;
    }
    const { x0, x1, y0, y1 } = outline(far);
    controls.maxDistance = Math.max(controls.maxDistance, far * 1.5);
    camera.setViewOffset(width, height, (x0 + x1 - free.left - free.right) / 2, (y0 + y1 - free.top - free.bottom) / 2, width, height);
    controls.update();
    touched = false;
    onChange();
  }

  const raycaster = new Raycaster();
  /** @param {number} clientX @param {number} clientY */
  function aim(clientX, clientY) {
    const box = canvas.getBoundingClientRect();
    raycaster.setFromCamera(new Vector2(
      ((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2), camera);
    return raycaster.ray;
  }

  /** @param {import('three').Ray} ray @returns {import('../core/wall-pick.js').Ray} */
  const toPlanRay = ({ origin, direction }) => ({ origin: toPlan(origin.x, origin.y, origin.z), direction: [direction.x, direction.z, direction.y] });

  return {
    /**
     * Zeigt den Stand. Baut nur neu, was sich geändert hat.
     * @param {{ room: Room, items: Project['items'], placements: readonly Placement[], selected: number | null, part: Part | null,
     *   tone: string, erectAt: [number, number][] | null, stuck: readonly number[], moving: boolean }} state `stuck`: Nummern der Möbel, die in etwas stecken. `moving`: Der Finger zieht gerade etwas
     */
    show({ room, items, placements, selected, part, tone, erectAt, stuck, moving }) {
      if (room !== shownRoom) {
        const resized = buildRoom(room);
        shownRoom = room;
        if (resized) resetCamera();
      }
      planning = selected !== null || part !== null;
      showPart(room, part);
      const keys = furnitureKeys(placements);
      const next = placements.map(({ itemId }, i) => {
        const [item, key] = [items[itemId], keys[i]];
        const old = pieces[i];
        if (old?.item === item && old.key === key) return old;
        const furniture = createFurniture(item, materials, key);
        furniture.geometries.forEach((geometry) => lightMap.place(geometry));
        return { item, key, furniture };
      });
      for (const old of pieces) {
        if (next.includes(old)) continue;
        scene.remove(old.furniture.group);
        old.furniture.dispose();
      }
      pieces = next;
      pieces.forEach(({ furniture: { group } }, i) => {
        const { x, y, z, rot } = placements[i];
        group.position.set(...toScene([x, y, z]));
        group.rotation.y = (-rot * Math.PI) / 180;
        group.updateMatrixWorld();
        if (!group.parent) scene.add(group);
        markStuck(pieces[i].furniture, stuck.includes(i));
      });

      const chosen = selected === null ? undefined : pieces[selected];
      frame.visible = edges.visible = Boolean(chosen);
      if (chosen) {
        buildFrame(chosen.item);
        const color = TONES[tone] ?? TONES.none;
        frameMaterial.color.copy(color);
        edgeMaterial.color.copy(color);
        const { position, rotation } = chosen.furniture.group;
        for (const mark of [frame, edges]) {
          mark.position.copy(position);
          mark.rotation.copy(rotation);
        }
        frame.position.y = 0.012;
      }
      area.visible = erectAt !== null;
      if (erectAt) {
        const corners = erectAt.map(([x, y]) => toScene([x, y, 0.9]));
        area.geometry.dispose();
        area.geometry = new BufferGeometry();
        area.geometry.setAttribute('position', new BufferAttribute(new Float32Array([0, 1, 2, 0, 2, 3].flatMap((i) => corners[i])), 3));
      }
      const before = lightFor;
      if (before?.room !== room || before.items !== items || before.placements !== placements || (before.moving && !moving)) {
        lightFor = { room, items, placements, moving };
        const size = sizeOf(room);
        if (size) requestLight({ data: lightSceneOf(room, size, items, placements), detail: moving ? DETAIL.moving : DETAIL.still });
      }
      renderer.shadowMap.needsUpdate = true;
      onChange();
    },

    /** Uhrzeit, Rollo und Lampe. @param {LightState} next */
    setLight(next) {
      lightState = next;
      model?.setBlind(next.blind);
      renderer.shadowMap.needsUpdate = true;
      requestLight();
      onChange();
    },

    /** @param {keyof typeof PIXEL_RATIO} quality */
    setQuality(quality) {
      renderer.setPixelRatio(Math.min(PIXEL_RATIO[quality], window.devicePixelRatio));
      onChange();
    },

    /** @param {number} width @param {number} height @param {typeof screen.free} free Bereich, den keine Bedienung verdeckt */
    resize(width, height, free) {
      renderer.setSize(width, height, false);
      screen = { width, height, free };
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      if (camera.view) camera.setViewOffset(width, height, camera.view.offsetX, camera.view.offsetY, width, height);
      if (!touched) resetCamera();
      onChange();
    },

    get cameraMoved() { return touched; },
    get viewpoint() { return viewpoint; },
    resetCamera,
    /**
     * Möbel, Tür, Fenster, Wand oder Schräge unter dem Finger, das vorderste zuerst.
     * @param {number} clientX @param {number} clientY @param {string | null} selectedId ausgewählte Tür oder ausgewähltes Fenster
     * @returns {ItemHit | RoomHit | null}
     */
    pick(clientX, clientY, selectedId) {
      const ray = aim(clientX, clientY);
      /** @type {{ index: number, point: [number, number, number], distance: number } | null} */
      let nearest = null;
      pieces.forEach(({ furniture: { group, size: [w, h, d] } }, index) => {
        const local = ray.clone().applyMatrix4(group.matrixWorld.clone().invert());
        const box = new Box3(
          new Vector3(-w / 2 - TOUCH_MARGIN, 0, -d / 2 - TOUCH_MARGIN), new Vector3(w / 2 + TOUCH_MARGIN, h + TOUCH_MARGIN, d / 2 + TOUCH_MARGIN));
        const hit = local.intersectBox(box, new Vector3());
        if (!hit) return;
        hit.applyMatrix4(group.matrixWorld);
        const distance = hit.distanceTo(ray.origin);
        if (!nearest || distance < nearest.distance) nearest = { index, point: toPlan(hit.x, hit.y, hit.z), distance };
      });
      const item = /** @type {{ index: number, point: [number, number, number], distance: number } | null} */ (nearest);
      const size = shownRoom && sizeOf(shownRoom);
      if (shownRoom && size && model) {
        const { hidden } = model;
        const fromAbove = isFromAbove();
        const hit = pickPart(shownRoom, size, toPlanRay(ray), { hidden, fromAbove, wallCm: WALL_CM, selectedId });
        // Eine Schräge ist nur ein Schleier: Was darunter steht, geht vor.
        if (hit && (!item || (hit.part.kind !== 'slope' && hit.distance / 100 < item.distance))) return { kind: 'part', part: hit.part, z: hit.z };
        // Der Buchstabe steht für seine Wand, wenn sie ausgeblendet ist oder von oben schmal aussieht.
        const box = canvas.getBoundingClientRect();
        const wall = item ? -1 : model.letters.findIndex((letter, i) => {
          if (!hidden[i] && !fromAbove) return false;
          const at = letter.clone().project(camera);
          return Math.hypot(((at.x + 1) / 2) * box.width - (clientX - box.left), ((1 - at.y) / 2) * box.height - (clientY - box.top)) <= LETTER_PX;
        });
        if (wall >= 0) return { kind: 'part', part: { kind: 'wall', wall, at: null }, z: 0 };
      }
      return item && { kind: 'item', index: item.index, point: item.point };
    },

    /** Wand und Stelle darauf, an die der Finger eine Öffnung zieht. @param {number} clientX @param {number} clientY @param {number} wall @param {number} z */
    wallPoint(clientX, clientY, wall, z) {
      const size = shownRoom && sizeOf(shownRoom);
      return size && model ? dragAlong(size, wall, z, toPlanRay(aim(clientX, clientY)), model.hidden) : null;
    },

    /** Greift der Finger die fehlende Ecke? Dann ihre Stelle im Grundriss. @param {number} clientX @param {number} clientY */
    cornerPoint(clientX, clientY) {
      const size = shownRoom && sizeOf(shownRoom);
      const point = this.planPoint(clientX, clientY, 0);
      return size && point && isOnCorner(size, point[0], point[1], CORNER_GRIP_CM) ? point : null;
    },

    /** Stelle im Grundriss unter dem Finger, in der angegebenen Höhe. @param {number} clientX @param {number} clientY @param {number} heightCm */
    planPoint(clientX, clientY, heightCm) {
      const hit = aim(clientX, clientY).intersectPlane(new Plane(new Vector3(0, 1, 0), -heightCm / 100), new Vector3());
      return hit ? toPlan(hit.x, hit.y, hit.z) : null;
    },

    /** Bildpunkt einer Stelle im Grundriss, null hinter der Kamera. @param {[number, number, number]} plan @returns {[number, number] | null} */
    screenPoint(plan) {
      const box = canvas.getBoundingClientRect();
      const point = new Vector3(...toScene(plan)).project(camera);
      if (point.z > 1) return null;
      return [box.left + ((point.x + 1) / 2) * box.width, box.top + ((1 - point.y) / 2) * box.height];
    },

    /** Übersetzt alle Shader, bevor bedient wird. */
    prepare: () => renderer.compileAsync(scene, camera),
    settle: () => controls.update(),
    draw() {
      if (lightMap.fading) {
        lightMap.advance(performance.now());
        onChange();
      }
      const exposure = planningExposure(lightMap.mean, sky);
      renderer.toneMappingExposure = exposure;
      materials.outside.uniforms.dimming.value = outsideDimming(exposure, sky);
      materials.blind.emissiveIntensity = clothDimming(exposure, clothGlow, sky);
      scene.environmentIntensity = reflectionStrength(lightMap.mean, sky);
      model?.cutAway(camera.position, isFromAbove(), planning);
      renderer.render(scene, camera);
    },
    /** Nach einem Verlust der Grafikkarte. */
    recover() {
      environment.dispose();
      environment = windowEnvironment(renderer);
      scene.environment = environment.texture;
      renderer.shadowMap.needsUpdate = true;
      onChange();
    },
    /** Belegte Geometrien und Texturen, für den Leck-Test. */
    get memory() { return { ...renderer.info.memory }; },
  };
}
