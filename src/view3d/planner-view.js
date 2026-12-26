import {
  ACESFilmicToneMapping, Box3, BoxGeometry, BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, EdgesGeometry, HemisphereLight,
  LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, PCFShadowMap, PMREMGenerator, PerspectiveCamera, Plane, Raycaster,
  Scene, Shape, ShapeGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { sizeOf } from '../core/room.js';
import { TONES, createFurniture } from './planner-furniture.js';
import { createPlannerMaterials } from './planner-materials.js';
import { createPlannerRoom } from './planner-room.js';
import { toPlan, toScene } from './units.js';

/**
 * @typedef {import('../data/contract.js').Project} Project
 * @typedef {import('../data/contract.js').Room} Room
 * @typedef {import('../data/contract.js').Item} Item
 * @typedef {import('../data/contract.js').Placement} Placement
 * @typedef {import('./planner-furniture.js').Furniture} Furniture
 */

const PIXEL_RATIO = { low: 1, medium: 1.5, high: 2 };
/** So viel größer als das Möbel ist die Fläche, die ein Finger trifft, in Metern je Seite. */
const TOUCH_MARGIN = 0.04;

/**
 * @param {HTMLCanvasElement} canvas @param {() => void} onChange die Ansicht muss neu gezeichnet werden
 * @param {() => void} onCameraMoved jemand hat die Kamera bewegt
 */
export function createPlannerView(canvas, onChange, onCameraMoved) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new Scene();
  scene.background = new Color(0x2a312e);
  const materials = createPlannerMaterials();

  function neutralLight() {
    const generator = new PMREMGenerator(renderer);
    const source = new RoomEnvironment();
    const target = generator.fromScene(source, 0.04);
    source.dispose();
    generator.dispose();
    scene.environment = target.texture;
    scene.environmentIntensity = 0.32;
    return target;
  }
  let environment = neutralLight();
  scene.add(new HemisphereLight(0xffffff, 0xb89f86, 0.55));
  const sun = new DirectionalLight(0xfff2df, 2.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.015;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);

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
  /** @type {{ item: Item, furniture: Furniture }[]} */
  let pieces = [];
  /** @type {'overview' | 'top'} */
  let viewpoint = 'overview';
  /** Hat jemand die Kamera selbst bewegt? Bloßes Antippen zählt nicht. */
  let touched = false;
  let interacting = false;
  controls.addEventListener('start', () => { interacting = true; });
  controls.addEventListener('end', () => { interacting = false; });
  controls.addEventListener('change', () => {
    if (!interacting || touched) return;
    touched = true;
    onCameraMoved();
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
  scene.add(frame, edges, area);
  /** @type {Item | null} */
  let framed = null;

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
    if (model) {
      scene.remove(model.root);
      model.dispose();
    }
    model = createPlannerRoom(room, size, materials);
    scene.add(model.root);
    extent = new Vector3(...toScene([size.w, size.l, room.height.cm]));
    const middle = extent.clone().multiplyScalar(0.5);
    const radius = extent.length() / 2 + 0.3;
    sun.target.position.copy(middle);
    sun.position.copy(middle).add(new Vector3(0.35, 1.5, 0.55).normalize().multiplyScalar(radius + 1));
    Object.assign(sun.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, near: 0.5, far: 2 * radius + 1.5 });
    sun.shadow.camera.updateProjectionMatrix();
    controls.cursor.set(middle.x, 0.6, middle.z);
    controls.maxTargetRadius = Math.max(extent.x, extent.z) / 2;
    controls.maxDistance = radius * 7;
  }

  /** Blickrichtung, bei der Schrägen und Fenster hinten liegen, also zu sehen sind. @param {Room} room */
  function bestDirection(room) {
    let best = new Vector3(-0.5, 0.66, 0.92);
    let most = -1;
    for (const [x, z] of [[-0.5, 0.92], [0.5, 0.92], [-0.5, -0.92], [0.5, -0.92]]) {
      const far = [z > 0 ? 0 : 2, x < 0 ? 1 : 3];
      const score = 3 * room.slopes.filter(({ wall }) => far.includes(wall)).length
        + Object.values(room.openings).filter(({ type, wall }) => type === 'window' && far.includes(wall)).length;
      if (score > most) [best, most] = [new Vector3(x, 0.66, z), score];
    }
    return best.normalize();
  }

  /** @param {'overview' | 'top'} [next] */
  function resetCamera(next = viewpoint) {
    viewpoint = next;
    if (!shownRoom) return;
    // Fast senkrecht: Genau senkrecht wüsste die Kamera nicht, wo oben ist.
    const direction = next === 'top' ? new Vector3(0, 1, 0.0001).normalize() : bestDirection(shownRoom);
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

  return {
    /**
     * Zeigt den Stand. Baut nur neu, was sich geändert hat.
     * @param {{ room: Room, items: Project['items'], placements: readonly Placement[], selected: number | null,
     *   tone: string, erectAt: [number, number][] | null }} state
     */
    show({ room, items, placements, selected, tone, erectAt }) {
      if (room !== shownRoom) {
        const first = shownRoom === null;
        const before = extent.clone();
        buildRoom(room);
        shownRoom = room;
        if (first || !before.equals(extent)) resetCamera();
      }
      const next = placements.map(({ itemId }, i) => {
        const item = items[itemId];
        const old = pieces[i];
        if (old?.item === item) return old;
        return { item, furniture: createFurniture(item, materials) };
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
      renderer.shadowMap.needsUpdate = true;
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
    /** Der Finger gehört gerade einem Möbel, die Kamera hält still. @param {boolean} enabled */
    setCameraEnabled(enabled) { controls.enabled = enabled; },

    /** Möbel unter dem Finger, das vorderste zuerst. @param {number} clientX @param {number} clientY */
    pick(clientX, clientY) {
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
      return /** @type {{ index: number, point: [number, number, number], distance: number } | null} */ (nearest);
    },

    /** Stelle im Grundriss unter dem Finger, in der angegebenen Höhe. @param {number} clientX @param {number} clientY @param {number} heightCm */
    planPoint(clientX, clientY, heightCm) {
      const hit = aim(clientX, clientY).intersectPlane(new Plane(new Vector3(0, 1, 0), -heightCm / 100), new Vector3());
      return hit ? toPlan(hit.x, hit.y, hit.z) : null;
    },

    /** Bildpunkt einer Stelle im Grundriss. @param {[number, number, number]} plan @returns {[number, number]} */
    screenPoint(plan) {
      const box = canvas.getBoundingClientRect();
      const point = new Vector3(...toScene(plan)).project(camera);
      return [box.left + ((point.x + 1) / 2) * box.width, box.top + ((1 - point.y) / 2) * box.height];
    },

    /** Übersetzt alle Shader, bevor bedient wird. */
    prepare: () => renderer.compileAsync(scene, camera),
    settle: () => controls.update(),
    draw() {
      model?.cutAway(camera.position);
      renderer.render(scene, camera);
    },
    /** Nach einem Verlust der Grafikkarte. */
    recover() {
      environment.dispose();
      environment = neutralLight();
      renderer.shadowMap.needsUpdate = true;
      onChange();
    },
    /** Belegte Geometrien und Texturen, für den Leck-Test. */
    get memory() { return { ...renderer.info.memory }; },
  };
}
