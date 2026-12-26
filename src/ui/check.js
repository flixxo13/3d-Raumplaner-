import { checkHeight } from '../core/height.js';

/**
 * Reicht Raum und Möbel aus dem Projekt an die Höhenprüfung weiter.
 * @param {import('../data/contract.js').Project} project
 * @param {string} roomId
 * @param {string} itemId
 */
export function checkProject(project, roomId, itemId) {
  const room = project.rooms[roomId];
  const item = project.items[itemId];
  if (room.slopes.length > 0) throw new Error('Die Höhenprüfung gilt nur für flache Decken.');
  return checkHeight({
    roomHeight: room.height,
    height: item.h,
    depth: item.d,
    assembled: item.assembled,
    assemblyHeight: item.assemblyHeight,
  });
}
