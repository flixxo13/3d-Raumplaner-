import { outlineOf, wallFrame, wallsOf } from '../core/room.js';
import { WALL_NAMES } from '../data/room-form.js';

const SVG = 'http://www.w3.org/2000/svg';

/** @param {string} tag @param {Record<string, string | number>} attributes */
function shape(tag, attributes) {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  return node;
}

/**
 * Kleiner Grundriss mit Wandbuchstaben, damit klar ist, welche Wand gemeint ist.
 * Zeichnet auch halb ausgefüllte Eingaben: Was noch fehlt, wird weggelassen.
 *
 * @param {SVGSVGElement} svg
 * @param {import('../core/room.js').Size} size
 * @param {{ wall: number, reachCm: number }[]} slopes `reachCm`: so weit reicht die Schräge ins Zimmer
 * @param {{ type: 'door' | 'window' | 'radiator', wall: number, from: number, width: number, hinge: string, opens: string, depth: number, blocked?: boolean }[]} openings
 * @param {import('../core/room.js').Size} [built] Zimmer, in dem Schrägen und Öffnungen eingebaut sind, solange `size` erst eine Vorschau ist
 */
export function drawPlan(svg, size, slopes, openings, built = size) {
  const { w, l } = size;
  const margin = Math.max(w, l) * 0.14;
  const thick = Math.max(w, l) * 0.018;
  svg.setAttribute('viewBox', `${-margin} ${-margin} ${w + 2 * margin} ${l + 2 * margin}`);
  const points = outlineOf(size).map((point) => point.join(',')).join(' ');
  // Schrägen reichen rechnerisch über die fehlende Ecke hinaus, gezeichnet werden sie nur im Zimmer.
  const inside = shape('clipPath', { id: 'plan-inside' });
  inside.append(shape('polygon', { points }));
  svg.replaceChildren(inside, shape('polygon', { points, class: 'plan-floor', 'stroke-width': thick }));

  for (const { wall, reachCm } of slopes) {
    const { start, along, inward } = wallFrame(built, wall);
    const far = w + l; // Lang genug für jede Wand, der Rest wird abgeschnitten.
    const corners = [[-far, 0], [far, 0], [far, reachCm], [-far, reachCm]].map(([s, t]) =>
      `${start[0] + along[0] * s + inward[0] * t},${start[1] + along[1] * s + inward[1] * t}`);
    svg.append(shape('polygon', { points: corners.join(' '), class: 'plan-slope', 'clip-path': 'url(#plan-inside)' }));
  }
  for (const { type, wall, from, width, hinge, opens, depth, blocked } of openings) {
    const { start, along, inward } = wallFrame(built, wall);
    /** @param {number} s @param {number} t */
    const at = (s, t) => `${start[0] + along[0] * s + inward[0] * t} ${start[1] + along[1] * s + inward[1] * t}`;
    if (type === 'radiator') {
      svg.append(shape('path', { d: `M${at(from, 0)}L${at(from + width, 0)}L${at(from + width, depth)}L${at(from, depth)}Z`, class: blocked ? 'plan-blocked' : 'plan-radiator' }));
      continue;
    }
    svg.append(shape('path', { d: `M${at(from, 0)}L${at(from + width, 0)}`, class: blocked ? 'plan-blocked' : `plan-${type}`, 'stroke-width': thick * 2.2 }));
    if (!blocked && type === 'door' && opens === 'in' && hinge) {
      const [fixed, free, sweep] = hinge === 'start' ? [from, from + width, 1] : [from + width, from, 0];
      svg.append(shape('path', { d: `M${at(free, 0)}A${width} ${width} 0 0 ${sweep} ${at(fixed, width)}L${at(fixed, 0)}`, class: 'plan-swing', 'stroke-width': thick * 0.6 }));
    }
  }
  wallsOf(size).forEach((wall) => {
    const { start, along, inward, length } = wallFrame(size, wall);
    const text = shape('text', {
      x: start[0] + (along[0] * length) / 2 - inward[0] * margin * 0.55,
      y: start[1] + (along[1] * length) / 2 - inward[1] * margin * 0.55,
      'font-size': margin * 0.7, class: 'plan-name',
    });
    text.textContent = WALL_NAMES[wall];
    svg.append(text);
  });
}

/** So weit reicht eine Schräge ins Zimmer, bis sie die Decke trifft. @param {number} height @param {number} knee @param {number} angleDeg */
export const slopeReach = (height, knee, angleDeg) => (height - knee) / Math.tan((angleDeg * Math.PI) / 180);
