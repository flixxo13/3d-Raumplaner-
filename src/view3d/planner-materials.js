import { BackSide, CanvasTexture, Color, DoubleSide, MeshBasicMaterial, MeshStandardMaterial, SRGBColorSpace, SpriteMaterial } from 'three';
import { WALL_NAMES } from '../data/room-form.js';
import { ALBEDO } from '../data/showroom.js';
import { outsideMaterial } from './sky.js';
import { blindTexture, plankTexture, weaveTexture, woodTexture } from './textures.js';

/** @typedef {'floor' | 'wall' | 'ceiling' | 'oak' | 'white' | 'cream' | 'linen' | 'sage' | 'metal'} PlannerLook */

/** @param {string} name */
function letter(name) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  if (context) {
    context.fillStyle = 'rgb(24 29 27 / 0.72)';
    context.beginPath();
    context.arc(64, 64, 60, 0, 2 * Math.PI);
    context.fill();
    context.fillStyle = '#f1f4f2';
    context.font = '700 76px system-ui, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(name, 64, 69);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return new SpriteMaterial({ map, toneMapped: false });
}

/** Dieselben Farben und Texturen wie im Musterzimmer. @param {import('three').Texture} lightMap */
export function createPlannerMaterials(lightMap) {
  const weave = weaveTexture(48, 0.16);
  /** @param {PlannerLook | 'shade'} name @param {number} roughness @param {import('three').MeshStandardMaterialParameters} [extra] */
  const matte = (name, roughness, extra = {}) =>
    new MeshStandardMaterial({ color: new Color().setRGB(...ALBEDO[name]), roughness, lightMap, ...extra });
  /** @param {PlannerLook} name */
  const fabric = (name) => matte(name, 1, { bumpMap: weave, bumpScale: 0.6, envMapIntensity: 0.3 });
  /** @type {Record<PlannerLook, MeshStandardMaterial>} */
  const looks = {
    floor: new MeshStandardMaterial({ map: plankTexture(ALBEDO.floor), roughness: 0.52, lightMap }),
    wall: matte('wall', 0.95, { envMapIntensity: 0.2 }),
    ceiling: matte('ceiling', 0.95, { envMapIntensity: 0.2 }),
    oak: new MeshStandardMaterial({ map: woodTexture(ALBEDO.oak), roughness: 0.5, lightMap }),
    white: matte('white', 0.5),
    cream: fabric('cream'),
    linen: fabric('linen'),
    sage: fabric('sage'),
    metal: matte('metal', 0.4),
  };
  const cloth = blindTexture();
  return {
    looks,
    letters: WALL_NAMES.map(letter),
    doorMark: new MeshBasicMaterial({ color: 0x4f9fcb, toneMapped: false }),
    windowMark: new MeshBasicMaterial({ color: 0xe2f4ff, toneMapped: false }),
    radiatorMark: new MeshBasicMaterial({ color: 0xe58a5a, toneMapped: false }),
    cut: new MeshBasicMaterial({ toneMapped: false }),
    outside: outsideMaterial(),
    // Raumlicht kommt aus der Lichtkarte, durchscheinendes Tageslicht als `emissive`.
    blind: new MeshStandardMaterial({
      map: cloth, emissiveMap: cloth, lightMap, color: new Color(1, 0.93, 0.8), roughness: 1, envMapIntensity: 0, side: DoubleSide,
    }),
    shade: matte('shade', 0.9, { emissive: new Color(1, 0.72, 0.42), emissiveIntensity: 0 }),
    // Unsichtbare Körper: werfen den Schatten von allem, was gerade ausgeblendet sein kann.
    shell: new MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: DoubleSide }),
    veil: new MeshBasicMaterial({ color: 0xf2c879, transparent: true, opacity: 0.2, depthWrite: false, side: BackSide, toneMapped: false }),
    swing: new MeshBasicMaterial({ color: 0x2f6f8f, transparent: true, opacity: 0.22, depthWrite: false, side: DoubleSide, toneMapped: false }),
  };
}

/** @typedef {ReturnType<typeof createPlannerMaterials>} PlannerMaterials */
