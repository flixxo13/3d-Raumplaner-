import { wallFrame } from '../core/room.js';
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
 * @param {{ w: number, l: number }} size
 * @param {{ wall: number, reachCm: number }[]} slopes `reachCm`: so weit reicht die Schräge ins Zimmer
 * @param {{ type: 'door' | 'window', wall: number, from: number, width: number, hinge: string, opens: string }[]} openings
 */
export function drawPlan(svg, size, slopes, openings) {
  const { w, l } = size;
  const margin = Math.max(w, l) * 0.14;
  const thick = Math.max(w, l) * 0.018;
  svg.setAttribute('viewBox', `${-margin} ${-margin} ${w + 2 * margin} ${l + 2 * margin}`);
  svg.replaceChildren(shape('rect', { x: 0, y: 0, width: w, height: l, class: 'plan-floor', 'stroke-width': thick }));

  for (const { wall, reachCm } of slopes) {
    const { start, along, inward, length } = wallFrame(size, wall);
    const deep = Math.min(reachCm, wall % 2 ? w : l);
    const points = [[0, 0], [length, 0], [length, deep], [0, deep]].map(([s, t]) =>
      `${start[0] + along[0] * s + inward[0] * t},${start[1] + along[1] * s + inward[1] * t}`);
    svg.append(shape('polygon', { points: points.join(' '), class: 'plan-slope' }));
  }
  for (const { type, wall, from, width, hinge, opens } of openings) {
    const { start, along, inward } = wallFrame(size, wall);
    /** @param {number} s @param {number} t */
    const at = (s, t) => `${start[0] + along[0] * s + inward[0] * t} ${start[1] + along[1] * s + inward[1] * t}`;
    svg.append(shape('path', { d: `M${at(from, 0)}L${at(from + width, 0)}`, class: `plan-${type}`, 'stroke-width': thick * 2.2 }));
    if (type === 'door' && opens === 'in' && hinge) {
      const [fixed, free, sweep] = hinge === 'start' ? [from, from + width, 1] : [from + width, from, 0];
      svg.append(shape('path', { d: `M${at(free, 0)}A${width} ${width} 0 0 ${sweep} ${at(fixed, width)}L${at(fixed, 0)}`, class: 'plan-swing', 'stroke-width': thick * 0.6 }));
    }
  }
  WALL_NAMES.forEach((name, wall) => {
    const { start, along, inward, length } = wallFrame(size, wall);
    const text = shape('text', {
      x: start[0] + (along[0] * length) / 2 - inward[0] * margin * 0.55,
      y: start[1] + (along[1] * length) / 2 - inward[1] * margin * 0.55,
      'font-size': margin * 0.7, class: 'plan-name',
    });
    text.textContent = name;
    svg.append(text);
  });
}

/** So weit reicht eine Schräge ins Zimmer, bis sie die Decke trifft. @param {number} height @param {number} knee @param {number} angleDeg */
export const slopeReach = (height, knee, angleDeg) => (height - knee) / Math.tan((angleDeg * Math.PI) / 180);
