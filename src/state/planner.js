import { boxOf, freeSpot, snapInto } from '../core/move.js';
import { sizeOf } from '../core/room.js';
import { SCHEMA_VERSION } from '../data/contract.js';
import { sameContent } from '../data/file.js';

/**
 * @typedef {import('../data/contract.js').Project} Project
 * @typedef {import('../data/contract.js').Room} Room
 * @typedef {import('../data/contract.js').Item} Item
 * @typedef {import('../data/contract.js').Placement} Placement
 */

const HISTORY = 50;

/** Kürzeste freie ID wie `i3`. @param {string} prefix @param {object} taken */
export function freeId(prefix, taken) {
  let number = 1;
  while (Object.hasOwn(taken, `${prefix}${number}`)) number++;
  return `${prefix}${number}`;
}

/** @param {Item} item @param {Placement} placement */
export const footprintOf = ({ w, d }, { x, y, rot }) => ({ x, y, rot, w: /** @type {NonNullable<Item['w']>} */ (w).cm, d: d.cm });

/**
 * Einziger Besitzer des Projekts auf der Zimmerseite. Zeigt den ersten Raum und dessen erste Aufstellung,
 * alles andere im Projekt bleibt erhalten. Ein Projekt wird nie verändert, sondern ersetzt.
 *
 * @param {(project: Project) => void} write speichert dauerhaft
 * @param {() => void} onChange
 */
export function createPlanner(write, onChange) {
  /** @type {Project | null} */
  let project = null;
  /** @type {Project[]} */
  let history = [];
  /** Nummer der ausgewählten Aufstellung. @type {number | null} */
  let selected = null;
  /** Im Beispielzimmer wird nichts gespeichert. Der eigene Stand wartet hier, bis ein eigenes Zimmer entsteht. */
  let example = false;
  /** @type {Project | null} */
  let own = null;
  /** Stand vor dem laufenden Ziehen. @type {Project | null} */
  let beforeDrag = null;

  /** @param {Project} next */
  function commit(next) {
    if (sameContent(project, next)) return;
    // Vor dem ersten Zimmer gibt es nichts, wohin „Rückgängig“ führen könnte.
    if (project && sizeOf(current().room)) history = [...history.slice(1 - HISTORY), project];
    project = next;
    if (!example) write(next);
    onChange();
  }

  function current() {
    if (!project) throw new Error('Es gibt noch kein Zimmer.');
    const roomId = Object.keys(project.rooms)[0];
    const layoutId = Object.keys(project.layouts).find((id) => project?.layouts[id].roomId === roomId);
    return { project, roomId, room: project.rooms[roomId], layoutId, placements: layoutId ? project.layouts[layoutId].placements : [] };
  }

  /** @param {Placement[]} placements @param {Project} [base] @returns {Project} */
  function withPlacements(placements, base) {
    const { project: now, roomId, layoutId } = current();
    const from = base ?? now;
    return { ...from, layouts: { ...from.layouts, [layoutId ?? freeId('l', from.layouts)]: { roomId, placements } } };
  }

  /** Stellt ein Möbel an eine freie Stelle. @param {Project} base @param {string} itemId */
  function placed(base, itemId) {
    const { room, placements } = current();
    const size = sizeOf(room);
    const item = base.items[itemId];
    if (!size || !item.w) throw new Error('Zum Hinstellen fehlen Maße.');
    const others = placements.flatMap((placement) => {
      const other = base.items[placement.itemId];
      return other.w ? [footprintOf(other, placement)] : [];
    });
    const spot = freeSpot(size, { w: item.w.cm, d: item.d.cm }, others);
    return withPlacements([...placements, { itemId, ...spot, z: 0 }], base);
  }

  /** @param {number} index @param {Partial<Placement>} change */
  const moved = (index, change) =>
    withPlacements(current().placements.map((placement, i) => (i === index ? { ...placement, ...change } : placement)));

  return {
    get project() { return project; },
    get isExample() { return example; },
    get selected() { return selected; },
    get dragging() { return beforeDrag !== null; },
    get canUndo() { return history.length > 0; },
    get room() { return project ? current().room : null; },
    get placements() { return project ? current().placements : []; },

    /** Übernimmt einen Stand, der schon gespeichert ist. @param {Project | null} stored */
    restore(stored) {
      project = stored;
      example = false;
      history = [];
      selected = null;
      beforeDrag = null;
      onChange();
    },

    /** Zeigt ein Beispiel, ohne den eigenen Stand anzufassen. @param {Project} shown */
    showExample(shown) {
      own = project;
      this.restore(shown);
      example = true;
      onChange();
    },

    /** @param {number | null} index */
    select(index) {
      selected = index;
      onChange();
    },

    undo() {
      if (history.length === 0) return;
      project = /** @type {Project} */ (history.at(-1));
      history = history.slice(0, -1);
      if (selected !== null && selected >= current().placements.length) selected = null;
      if (!example) write(project);
      onChange();
    },

    /** Aus dem Beispiel heraus beginnt damit das eigene Zimmer. @param {Room} room */
    setRoom(room) {
      if (example) {
        example = false;
        project = own;
        history = [];
        selected = null;
      }
      if (!project) {
        commit({ schemaVersion: SCHEMA_VERSION, rooms: { r1: room }, items: {}, layouts: { l1: { roomId: 'r1', placements: [] } } });
        return;
      }
      const { roomId } = current();
      commit({ ...project, rooms: { ...project.rooms, [roomId]: room } });
    },

    /** Freie Maße der Türen auf dem Weg ins Zimmer. @param {import('../core/transport.js').Doors} doors */
    setDoors({ house, flat, room: entry }) {
      const { project: now, roomId } = current();
      const room = { ...now.rooms[roomId], entry };
      if (!entry) delete room.entry;
      commit({
        ...now,
        access: { ...(house ? { house } : {}), ...(flat ? { flat } : {}) },
        rooms: { ...now.rooms, [roomId]: room },
      });
    },

    /** Legt ein Möbel an und stellt es hin. @param {Item} item */
    addItem(item) {
      const { project: now, placements } = current();
      const id = freeId('i', now.items);
      selected = placements.length;
      commit(placed({ ...now, items: { ...now.items, [id]: item } }, id));
    },

    /** @param {string} itemId */
    placeItem(itemId) {
      const { project: now, placements } = current();
      selected = placements.length;
      commit(placed(now, itemId));
    },

    /** @param {string} itemId @param {Item} item */
    updateItem(itemId, item) {
      const { project: now } = current();
      commit({ ...now, items: { ...now.items, [itemId]: item } });
    },

    /** Löscht ein Möbel samt allen Aufstellungen, auch in anderen Räumen. @param {string} itemId */
    removeItem(itemId) {
      const { project: now } = current();
      const { [itemId]: _, ...items } = now.items;
      const layouts = Object.fromEntries(Object.entries(now.layouts).map(([id, layout]) =>
        [id, { ...layout, placements: layout.placements.filter((placement) => placement.itemId !== itemId) }]));
      selected = null;
      commit({ ...now, items, layouts });
    },

    /** Position aus der Zahleneingabe, wird nicht eingerastet. @param {number} index @param {Partial<Pick<Placement, 'x' | 'y' | 'rot'>>} change */
    setPlacement(index, change) { commit(moved(index, change)); },

    /** Dreht um 90°. Stand das Möbel an einer Wand, bleibt es dort. @param {number} index */
    turn(index) {
      const { project: now, room, placements } = current();
      const size = sizeOf(room);
      const placement = placements[index];
      if (!size) return;
      const item = now.items[placement.itemId];
      const before = boxOf(footprintOf(item, placement));
      const rot = (placement.rot + 90) % 360;
      const after = boxOf(footprintOf(item, { ...placement, rot }));
      const [halfX, halfY] = [(after.x1 - after.x0) / 2, (after.y1 - after.y0) / 2];
      const x = before.x0 <= 0 ? halfX : before.x1 >= size.w ? size.w - halfX : placement.x;
      const y = before.y0 <= 0 ? halfY : before.y1 >= size.l ? size.l - halfY : placement.y;
      const others = otherFootprints(index);
      commit(moved(index, { rot, ...snapInto(size, { ...footprintOf(item, placement), x, y, rot }, others) }));
    },

    /** Zieht ein Möbel. Bis `endDrag` wird nichts gespeichert. @param {number} index @param {number} x @param {number} y */
    dragTo(index, x, y) {
      const { project: now, room, placements } = current();
      const size = sizeOf(room);
      if (!size) return;
      beforeDrag ??= now;
      const placement = placements[index];
      const spot = snapInto(size, { ...footprintOf(now.items[placement.itemId], placement), x, y }, otherFootprints(index));
      if (spot.x === placement.x && spot.y === placement.y) return;
      project = moved(index, spot);
      onChange();
    },

    /** Der ganze Weg des Fingers ist ein Schritt für „Rückgängig“. */
    endDrag() {
      if (!beforeDrag || !project) return;
      const dropped = project;
      project = beforeDrag;
      beforeDrag = null;
      commit(dropped);
      onChange();
    },
  };

  /** @param {number} index */
  function otherFootprints(index) {
    const { project: now, placements } = current();
    return placements.flatMap((placement, i) => {
      const item = now.items[placement.itemId];
      return i !== index && item.w ? [footprintOf(item, placement)] : [];
    });
  }
}
