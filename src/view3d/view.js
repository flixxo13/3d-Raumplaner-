import {
  ACESFilmicToneMapping, BackSide, BoxGeometry, Color, DirectionalLight, Mesh, MeshBasicMaterial, PCFShadowMap,
  PerspectiveCamera, PMREMGenerator, PlaneGeometry, Scene, Vector3, WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { exposureFor, resolveLight } from '../core/daylight.js';
import { BLIND_TRANSMISSION, createLightField } from '../core/light-field.js';
import { sunDirection, sunPosition } from '../core/sun.js';
import { DAY, ROOM, instantAt } from '../data/showroom.js';
import { createLightMap } from './light-map.js';
import { createMaterials } from './materials.js';
import { createRoomModel, lightScene, roundFaces } from './room-model.js';
import { toScene } from './units.js';

/**
 * @typedef {import('../state/showroom.js').ShowroomState} ShowroomState
 * @typedef {import('../state/showroom.js').Quality} Quality
 */

/** Profile ändern nur Auflösung und Schattenkarte, nie Maße oder Licht. */
const PROFILES = {
  low: { pixelRatio: 1, shadowMap: 1024 },
  medium: { pixelRatio: 1.5, shadowMap: 1024 },
  high: { pixelRatio: 2, shadowMap: 2048 },
};

const [ROOM_W, ROOM_H, ROOM_D] = toScene(ROOM.size);
const CENTER = new Vector3(ROOM_W / 2, 0.85, ROOM_D / 2);
/** Blickrichtung beim Start: von links vorn auf Fenster, Bett und Schrank. */
const START_DIRECTION = new Vector3(-0.5, 0.62, 0.92).normalize();

/** Neutrale Umgebung für Glanz: dunkler Raum mit hellem Fenster. @param {WebGLRenderer} renderer */
function windowEnvironment(renderer) {
  const scene = new Scene();
  const room = new Mesh(new BoxGeometry(4, 2.5, 3.5), new MeshBasicMaterial({ color: new Color(0.16, 0.15, 0.14), side: BackSide }));
  const pane = new Mesh(new PlaneGeometry(1.7, 1.4), new MeshBasicMaterial({ color: new Color(1, 1, 1) }));
  pane.position.set(0, 0.3, -1.74);
  scene.add(room, pane);
  const generator = new PMREMGenerator(renderer);
  const target = generator.fromScene(scene, 0.03);
  generator.dispose();
  for (const mesh of [room, pane]) {
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
  return target;
}

/** @param {HTMLCanvasElement} canvas @param {() => void} onChange die Ansicht muss neu gezeichnet werden */
export function createView(canvas, onChange) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new Scene();
  const background = new Color();
  scene.background = background;

  const field = createLightField(lightScene());
  const lightMap = createLightMap(field, roundFaces);
  const materials = createMaterials(lightMap.texture);
  const model = createRoomModel(field, materials);
  scene.add(model.root);

  // Die Schattenkamera umschließt genau den Raum.
  const sun = new DirectionalLight();
  sun.castShadow = true;
  sun.target.position.set(ROOM_W / 2, ROOM_H / 2, ROOM_D / 2);
  const radius = Math.hypot(ROOM_W + 0.4, ROOM_H + 0.4, ROOM_D + 0.4) / 2;
  Object.assign(sun.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, near: 0.5, far: 2 * radius + 1 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.012;
  sun.shadow.radius = 1.6;
  scene.add(sun, sun.target);

  let environment = windowEnvironment(renderer);
  scene.environment = environment.texture;

  const camera = new PerspectiveCamera(42, 1, 0.05, 40);
  const controls = new OrbitControls(camera, canvas);
  // Berührung: ein Finger dreht, zwei Finger zoomen und verschieben. Das ist die Voreinstellung von OrbitControls.
  controls.enableDamping = true;
  controls.dampingFactor = 0.12;
  controls.minDistance = 0.6;
  controls.maxDistance = 14;
  controls.maxPolarAngle = Math.PI * 0.52;
  controls.cursor.copy(CENTER);
  controls.maxTargetRadius = 2.1;
  controls.listenToKeyEvents(canvas);
  controls.addEventListener('change', onChange);

  /** @type {ShowroomState | null} */
  let shown = null;
  let touched = false;
  controls.addEventListener('start', () => { touched = true; });

  /** Stellt die Kamera so weit weg, dass der ganze Raum ins Bild passt. */
  function resetCamera() {
    const half = Math.tan((camera.fov * Math.PI) / 360);
    const right = new Vector3(START_DIRECTION.z, 0, -START_DIRECTION.x).normalize();
    const up = START_DIRECTION.clone().cross(right);
    let distance = 0;
    for (const x of [0, ROOM_W]) for (const y of [0, ROOM_H]) for (const z of [0, ROOM_D]) {
      const corner = new Vector3(x, y, z).sub(CENTER);
      const depth = corner.dot(START_DIRECTION);
      distance = Math.max(distance, depth + Math.abs(corner.dot(right)) / (half * camera.aspect), depth + Math.abs(corner.dot(up)) / half);
    }
    // Auf schmalen Bildschirmen dürfen die vorderen, leeren Ecken etwas über den Rand ragen.
    const tight = camera.aspect < 1 ? 0.86 : 1.02;
    controls.target.copy(CENTER);
    camera.position.copy(CENTER).addScaledVector(START_DIRECTION, distance * tight);
    controls.update();
    touched = false;
    onChange();
  }

  /** @param {ShowroomState} state */
  function applyLight({ minutes, blind, lampOn }) {
    const position = sunPosition(instantAt(minutes), DAY.latDeg, DAY.lonDeg);
    const direction = sunDirection(position, ROOM.northDeg);
    const light = resolveLight(position.elevation, lampOn);
    const mean = field.update({ ...light, sunDirection: direction, blind });
    lightMap.upload();

    sun.color.setRGB(...light.sun);
    // Steht die Sonne hinter dem Haus, bleibt das Licht für stabile Shader an, aber ohne Stärke.
    sun.intensity = direction[1] < 0 && direction[2] > 0 ? 0.8 : 0;
    sun.position.copy(sun.target.position).addScaledVector(new Vector3(...toScene(direction)).normalize(), radius + 0.5);
    model.setBlind(blind);
    renderer.shadowMap.needsUpdate = true;

    renderer.toneMappingExposure = exposureFor(mean);
    const { sky } = light;
    scene.environmentIntensity = 0.55 * sky[1] * (1 - 0.95 * blind);
    materials.shade.emissiveIntensity = lampOn ? 0.3 : 0;
    const { outside, blind: cloth, cut } = model.materials;
    outside.uniforms.sky.value.setRGB(sky[0] * 0.75, sky[1] * 0.92, sky[2] * 1.15);
    outside.uniforms.low.value.setRGB(sky[0] + light.sun[0] * 0.05, sky[1] + light.sun[1] * 0.05, sky[2] + light.sun[2] * 0.05);
    // Der Stoff leuchtet durch und wirft Raumlicht zurück.
    const onCloth = Math.max(0, -direction[1]) * (direction[2] > 0 ? 1 : 0);
    const back = mean * 0.7 / Math.PI;
    const [r, g, b] = [0.8, 0.74, 0.64].map((albedo, k) =>
      BLIND_TRANSMISSION * (sky[k] + (light.sun[k] * onCloth) / Math.PI) + back * albedo);
    cloth.color.setRGB(r, g, b);

    const day = Math.min(1, light.sky[1]);
    background.setRGB(0.012 + 0.5 * day, 0.014 + 0.47 * day, 0.019 + 0.43 * day);
    cut.color.setRGB(0.05 + 0.8 * day, 0.05 + 0.78 * day, 0.055 + 0.74 * day);
  }

  /** @param {Quality} quality */
  function applyQuality(quality) {
    const { pixelRatio, shadowMap } = PROFILES[quality];
    renderer.setPixelRatio(Math.min(pixelRatio, window.devicePixelRatio));
    if (sun.shadow.mapSize.x !== shadowMap) {
      sun.shadow.mapSize.set(shadowMap, shadowMap);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
    renderer.shadowMap.needsUpdate = true;
  }

  return {
    /** Übernimmt den Stand. Rechnet nur neu, was sich geändert hat. @param {ShowroomState} state */
    show(state) {
      if (state.quality !== shown?.quality) applyQuality(state.quality);
      if (state.minutes !== shown?.minutes || state.blind !== shown.blind || state.lampOn !== shown.lampOn) applyLight(state);
      shown = state;
      onChange();
    },

    /** @param {number} width @param {number} height @param {[number, number]} shift so viele Pixel rückt die Bildmitte nach links und oben, weg von den Knöpfen */
    resize(width, height, shift) {
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.setViewOffset(width, height, ...shift, width, height);
      if (!touched) resetCamera();
      onChange();
    },

    resetCamera,

    /** Übersetzt alle Shader, bevor bedient wird. */
    prepare: () => renderer.compileAsync(scene, camera),

    /** Dreht die Kamera um den Raum, für die Messung. @param {number} degrees */
    orbit(degrees) {
      const offset = camera.position.clone().sub(controls.target);
      offset.applyAxisAngle(new Vector3(0, 1, 0), (degrees * Math.PI) / 180);
      camera.position.copy(controls.target).add(offset);
      touched = true;
      onChange();
    },

    /** Führt das Nachlaufen der Finger weiter. Meldet Bewegung selbst über `onChange`. */
    settle: () => controls.update(),

    draw() {
      model.cutAway(camera.position);
      renderer.render(scene, camera);
    },

    /** Nach einem Verlust der Grafikkarte: alles Berechnete neu aufbauen. */
    recover() {
      environment.dispose();
      environment = windowEnvironment(renderer);
      scene.environment = environment.texture;
      const last = shown;
      shown = null;
      if (last) this.show(last);
    },
  };
}
