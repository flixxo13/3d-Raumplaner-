import { createRoomLight } from '../core/room-light.js';

/**
 * Rechnet das Licht neben der Bedienung, damit Ziehen und Drehen nie darauf warten.
 *
 * @typedef {import('../core/room-light.js').RoomFace} RoomFace
 * @typedef {{
 *   scene?: { data: import('../core/room-light.js').RoomLightScene, detail: { rays: number, columns: number } },
 *   input: import('../core/room-light.js').LightInput,
 * }} LightRequest `scene` nur, wenn sich Zimmer oder Möbel geändert haben
 * @typedef {{ light: Float32Array, mean: number, layout?: { faces: RoomFace[], atlas: { width: number, height: number } } }} LightReply
 */

/** @type {ReturnType<typeof createRoomLight> | null} */
let field = null;

self.onmessage = (/** @type {MessageEvent<LightRequest>} */ { data: { scene, input } }) => {
  if (scene) field = createRoomLight(scene.data, scene.detail);
  if (!field) return;
  /** @type {LightReply} */
  const reply = field.solve(input);
  if (scene) reply.layout = { faces: field.faces, atlas: field.atlas };
  self.postMessage(reply, { transfer: [reply.light.buffer] });
};
