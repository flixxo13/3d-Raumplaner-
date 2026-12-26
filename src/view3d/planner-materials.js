import { BackSide, Color, DoubleSide, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { ALBEDO } from '../data/showroom.js';
import { plankTexture, weaveTexture, woodTexture } from './textures.js';

/** @typedef {'floor' | 'wall' | 'ceiling' | 'oak' | 'white' | 'cream' | 'linen' | 'sage' | 'metal'} PlannerLook */

/** Dieselben Farben und Texturen wie im Musterzimmer, aber für einfaches, sofort berechnetes Licht. */
export function createPlannerMaterials() {
  const weave = weaveTexture(48, 0.16);
  /** @param {PlannerLook} name @param {number} roughness @param {import('three').MeshStandardMaterialParameters} [extra] */
  const matte = (name, roughness, extra = {}) =>
    new MeshStandardMaterial({ color: new Color().setRGB(...ALBEDO[name]), roughness, ...extra });
  /** @param {PlannerLook} name */
  const fabric = (name) => matte(name, 1, { bumpMap: weave, bumpScale: 0.6, envMapIntensity: 0.6 });
  /** @type {Record<PlannerLook, MeshStandardMaterial>} */
  const looks = {
    floor: new MeshStandardMaterial({ map: plankTexture(ALBEDO.floor), roughness: 0.55 }),
    wall: matte('wall', 0.95),
    ceiling: matte('ceiling', 0.95),
    oak: new MeshStandardMaterial({ map: woodTexture(ALBEDO.oak), roughness: 0.5 }),
    white: matte('white', 0.5),
    cream: fabric('cream'),
    linen: fabric('linen'),
    sage: fabric('sage'),
    metal: matte('metal', 0.4),
  };
  return {
    looks,
    cut: new MeshBasicMaterial({ color: 0x8d9691 }),
    sky: new MeshBasicMaterial({ color: 0xcfe3f2 }),
    veil: new MeshBasicMaterial({ color: 0xf2c879, transparent: true, opacity: 0.2, depthWrite: false, side: BackSide }),
    swing: new MeshBasicMaterial({ color: 0x2f6f8f, transparent: true, opacity: 0.22, depthWrite: false, side: DoubleSide }),
  };
}

/** @typedef {ReturnType<typeof createPlannerMaterials>} PlannerMaterials */
