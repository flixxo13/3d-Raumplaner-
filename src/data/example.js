import { outlineOf } from '../core/room.js';
import { SCHEMA_VERSION } from './contract.js';

/** @param {number} cm @returns {import('./contract.js').Length} */
const about = (cm) => ({ cm, src: 'estimated' });
/** @param {number} cm @returns {import('./contract.js').Length} */
const exact = (cm) => ({ cm, src: 'measured' });

/** @param {number} w @param {number} h */
const passage = (w, h) => ({ w: exact(w), h: exact(h) });

/**
 * Erfundenes Dachzimmer zum Ausprobieren. Der Schrank lässt sich an seiner Stelle nicht aufrichten.
 * @returns {import('./contract.js').Project}
 */
export const exampleProject = () => ({
  schemaVersion: SCHEMA_VERSION,
  access: { house: passage(95, 205), flat: passage(88, 200) },
  rooms: { r1: {
    entry: passage(80, 198),
    outline: outlineOf({ w: 420, l: 380 }), outlineSrc: 'measured',
    height: exact(250),
    slopes: [{ wall: 3, knee: exact(100), angle: { deg: 45, src: 'measured' } }],
    openings: {
      door1: { type: 'door', wall: 2, from: exact(20), width: exact(86), height: exact(200), hinge: 'start', opens: 'in' },
      window1: { type: 'window', wall: 0, from: exact(190), width: exact(130), height: exact(125), sill: exact(90) },
    },
  } },
  items: {
    bed: { name: 'Bett', kind: 'bed', w: exact(140), d: exact(205), h: exact(85), frontH: exact(50), assembled: 'placed', transportParts: [
      { w: exact(85), d: exact(8), h: exact(140) }, { w: exact(30), d: exact(5), h: exact(205) },
    ] },
    wardrobe: { name: 'Schrank', kind: 'wardrobe', w: exact(150), d: exact(60), h: exact(200), assembled: 'lying', transportParts: [{ w: exact(75), d: exact(5), h: exact(200) }] },
    dresser: { name: 'Kommode', kind: 'dresser', w: about(100), d: about(45), h: about(80), assembled: 'placed', transportParts: [] },
  },
  layouts: { l1: { roomId: 'r1', placements: [
    { itemId: 'bed', x: 102.5, y: 90, z: 0, rot: 270 },
    { itemId: 'wardrobe', x: 200, y: 350, z: 0, rot: 180 },
    { itemId: 'dresser', x: 397.5, y: 170, z: 0, rot: 90 },
  ] } },
});
