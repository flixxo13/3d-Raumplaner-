import { Color, DoubleSide, MeshStandardMaterial } from 'three';
import { ALBEDO } from '../data/showroom.js';
import { plankTexture, rugTexture, weaveTexture, woodTexture } from './textures.js';

/** @typedef {keyof typeof ALBEDO} MaterialName */

/** @param {import('three').Texture} lightMap */
export function createMaterials(lightMap) {
  const weave = weaveTexture(48, 0.16);
  const coarse = weaveTexture(24, 0.16);
  /** @param {MaterialName} name */
  const paint = (name) => new Color().setRGB(...ALBEDO[name]);
  /** @param {MaterialName} name @param {number} roughness @param {import('three').MeshStandardMaterialParameters} [extra] */
  const matte = (name, roughness, extra = {}) =>
    new MeshStandardMaterial({ color: paint(name), roughness, lightMap, ...extra });
  /** @param {MaterialName} name @param {import('three').Texture} bumpMap @param {number} bumpScale */
  const fabric = (name, bumpMap, bumpScale) => matte(name, 1, { bumpMap, bumpScale, envMapIntensity: 0.3 });
  // Bei Holz und Teppich steckt die Farbe schon in der Textur.
  /** @param {import('three').Texture} map @param {number} roughness */
  const textured = (map, roughness) => new MeshStandardMaterial({ map, roughness, lightMap });

  /** @type {Record<MaterialName, MeshStandardMaterial>} */
  const materials = {
    floor: textured(plankTexture(ALBEDO.floor), 0.52),
    wall: matte('wall', 0.95, { envMapIntensity: 0.2 }),
    ceiling: matte('ceiling', 0.95, { envMapIntensity: 0.2 }),
    oak: textured(woodTexture(ALBEDO.oak), 0.5),
    white: matte('white', 0.45),
    cream: fabric('cream', weave, 0.5),
    linen: fabric('linen', weave, 0.6),
    sage: fabric('sage', coarse, 1.2),
    ochre: fabric('ochre', coarse, 1),
    wool: textured(rugTexture(ALBEDO.wool), 1),
    metal: matte('metal', 0.38),
    clay: matte('clay', 0.8),
    leaf: matte('leaf', 0.45, { side: DoubleSide }),
    art: matte('art', 0.7),
    shade: matte('shade', 0.9, { side: DoubleSide, emissive: new Color(1, 0.62, 0.3), emissiveIntensity: 0 }),
    bookRed: matte('bookRed', 0.7),
    bookBlue: matte('bookBlue', 0.7),
  };
  return materials;
}
