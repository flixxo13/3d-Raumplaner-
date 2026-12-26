import { FLOAT_NOISE_CM } from './height.js';
import { cutBox } from './room.js';
import { boundsOf, rectangle, separation } from './shape.js';

/**
 * @typedef {import('./shape.js').Polygon} Polygon
 * @typedef {{ x: number, y: number, w: number, d: number, rot: number }} Footprint
 */

/** So nah rastet ein Möbel beim Ziehen an Wand oder Nachbar ein. Passt zur Genauigkeit eines Fingers. */
export const SNAP_CM = 7;

/** @param {Footprint} item */
export const boxOf = ({ x, y, w, d, rot }) => boundsOf(rectangle(x, y, w, d, rot));

/** Grundfläche der fehlenden Ecke eines L, im Rechteck keine. @param {import('./room.js').Size} size @returns {Footprint[]} */
function solidCorner(size) {
  if (!size.cut) return [];
  const { x0, y0, x1, y1 } = cutBox({ ...size, cut: size.cut });
  return [{ x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, d: y1 - y0, rot: 0 }];
}

/** @param {Footprint} item */
const polygonOf = ({ x, y, w, d, rot }) => rectangle(x, y, w, d, rot);

/**
 * Hält ein gezogenes Möbel im Zimmer, lässt es an Wänden und Nachbarn einrasten und sonst auf ganzen Zentimetern.
 * @param {import('./room.js').Size} size @param {Footprint} item @param {Footprint[]} others
 * @returns {{ x: number, y: number }}
 */
export function snapInto(size, item, others) {
  const own = boxOf(item);
  const corner = solidCorner(size);
  const boxes = [...others, ...corner].map(boxOf);
  /** @param {'x' | 'y'} axis @param {number} room */
  const along = (axis, room) => {
    const low = /** @type {'x0' | 'y0'} */ (`${axis}0`);
    const high = /** @type {'x1' | 'y1'} */ (`${axis}1`);
    const [crossLow, crossHigh] = axis === 'x' ? /** @type {const} */ (['y0', 'y1']) : /** @type {const} */ (['x0', 'x1']);
    const extent = own[high] - own[low];
    if (extent > room) return (room - extent) / 2 - own[low]; // Zu groß: mittig, das Urteil sagt es.
    const start = Math.min(room - extent, Math.max(0, own[low]));
    const targets = [0, room - extent];
    for (const box of boxes) {
      if (box[crossHigh] <= own[crossLow] + FLOAT_NOISE_CM || box[crossLow] >= own[crossHigh] - FLOAT_NOISE_CM) continue;
      targets.push(box[high], box[low] - extent);
    }
    const nearest = targets.filter((target) => target >= 0 && target <= room - extent + FLOAT_NOISE_CM)
      .sort((a, b) => Math.abs(a - start) - Math.abs(b - start))[0];
    const end = Math.abs(nearest - start) <= SNAP_CM ? nearest : Math.min(room - extent, Math.round(start));
    return end - own[low];
  };
  const spot = { x: item.x + along('x', size.w), y: item.y + along('y', size.l) };
  if (!corner.length || separation(polygonOf({ ...item, ...spot }), polygonOf(corner[0])) >= -FLOAT_NOISE_CM) return spot;
  // In die fehlende Ecke geschoben: auf dem kürzesten Weg zurück ins Zimmer, bündig an die innere Wand.
  const [block, moved] = [boxOf(corner[0]), boxOf({ ...item, ...spot })];
  const ways = [
    { x: block.x0 - moved.x1, y: 0 }, { x: block.x1 - moved.x0, y: 0 }, { x: 0, y: block.y0 - moved.y1 }, { x: 0, y: block.y1 - moved.y0 },
  ].filter(({ x, y }) => moved.x0 + x >= -FLOAT_NOISE_CM && moved.x1 + x <= size.w + FLOAT_NOISE_CM
    && moved.y0 + y >= -FLOAT_NOISE_CM && moved.y1 + y <= size.l + FLOAT_NOISE_CM)
    .sort((a, b) => Math.abs(a.x + a.y) - Math.abs(b.x + b.y));
  return ways.length ? { x: spot.x + ways[0].x, y: spot.y + ways[0].y } : spot;
}

/**
 * Freie Stelle für ein neues Möbel, möglichst nah an der Mitte und möglichst ungedreht.
 * Ohne freie Stelle die Mitte selbst, das Urteil zeigt dann den Konflikt.
 * @param {import('./room.js').Size} size @param {{ w: number, d: number }} item @param {Footprint[]} others
 * @returns {{ x: number, y: number, rot: number }}
 */
export function freeSpot(size, item, others) {
  const corner = solidCorner(size);
  const middle = { x: Math.round(size.w / 2), y: Math.round(size.l / 2), rot: 0 };
  // Ist mehr als die Hälfte weg, liegt die Mitte außerhalb. Dann zählt die Mitte des Arms über die ganze Breite.
  if (corner.length && separation(polygonOf({ ...item, ...middle }), polygonOf(corner[0])) < 0) {
    const { y0, y1 } = boxOf(corner[0]);
    middle.y = Math.round(y0 > 0 ? y0 / 2 : (y1 + size.l) / 2);
  }
  const boxes = [...others, ...corner].map(boxOf);
  for (const rot of [0, 90]) {
    const [halfX, halfY] = rot ? [item.d / 2, item.w / 2] : [item.w / 2, item.d / 2];
    let best = null;
    let nearest = Infinity;
    for (let x = halfX; x <= size.w - halfX; x += 10) {
      for (let y = halfY; y <= size.l - halfY; y += 10) {
        const away = Math.hypot(x - middle.x, y - middle.y);
        if (away < nearest && boxes.every((box) =>
          box.x1 <= x - halfX || box.x0 >= x + halfX || box.y1 <= y - halfY || box.y0 >= y + halfY)) {
          best = { x, y, rot };
          nearest = away;
        }
      }
    }
    if (best) return best;
  }
  return middle;
}
