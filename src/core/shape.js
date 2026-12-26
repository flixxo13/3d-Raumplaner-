/**
 * Ebene Geometrie im Grundriss: x nach rechts, y nach unten, in cm.
 * @typedef {[number, number]} Point
 * @typedef {Point[]} Polygon konvex
 */

/** Rechteck mit Mitte, Breite und Tiefe, um `rot` Grad im Uhrzeigersinn gedreht. @returns {Polygon}
 * @param {number} x @param {number} y @param {number} w @param {number} d @param {number} rot */
export function rectangle(x, y, w, d, rot) {
  const [right, front] = axes(rot);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [
    x + (right[0] * i * w + front[0] * j * d) / 2,
    y + (right[1] * i * w + front[1] * j * d) / 2,
  ]);
}

/** Richtungen „nach rechts“ und „nach vorn“ eines gedrehten Möbels. @param {number} rot @returns {[Point, Point]} */
export function axes(rot) {
  // Vielfache von 90° exakt, sonst stünde ein bündiger Schrank rechnerisch in der Wand.
  const quarter = [[1, 0], [0, 1], [-1, 0], [0, -1]][rot / 90];
  const [cos, sin] = quarter ?? [Math.cos((rot * Math.PI) / 180), Math.sin((rot * Math.PI) / 180)];
  return [[cos, sin], [-sin, cos]];
}

/** Umschließendes Rechteck. @param {Polygon} polygon */
export function boundsOf(polygon) {
  const xs = polygon.map((p) => p[0]);
  const ys = polygon.map((p) => p[1]);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

/**
 * Behält den Teil eines Vielecks, für den `a·x + b·y + c >= 0` gilt.
 * @param {Polygon} polygon @param {number} a @param {number} b @param {number} c @returns {Polygon}
 */
export function clip(polygon, a, b, c) {
  /** @type {Polygon} */
  const kept = [];
  polygon.forEach((p, i) => {
    const q = polygon[(i + 1) % polygon.length];
    const atP = a * p[0] + b * p[1] + c;
    const atQ = a * q[0] + b * q[1] + c;
    if (atP >= 0) kept.push(p);
    if ((atP > 0 && atQ < 0) || (atP < 0 && atQ > 0)) {
      const t = atP / (atP - atQ);
      kept.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
    }
  });
  return kept;
}

/** Gemeinsame Fläche. @param {Polygon} polygon @param {Polygon} other Ecken im Uhrzeigersinn, wie bei `rectangle` @returns {Polygon} */
export function intersection(polygon, other) {
  return other.reduce((kept, p, i) => {
    const q = other[(i + 1) % other.length];
    const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
    return clip(kept, -dy, dx, dy * p[0] - dx * p[1]);
  }, polygon);
}

/**
 * Abstand zweier Vielecke entlang der besten Trennlinie. Negativ: So weit stecken sie ineinander.
 * @param {Polygon} a @param {Polygon} b
 */
export function separation(a, b) {
  let best = -Infinity;
  for (const polygon of [a, b]) {
    for (let i = 0; i < polygon.length; i++) {
      const p = polygon[i];
      const q = polygon[(i + 1) % polygon.length];
      const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const nx = (q[1] - p[1]) / length;
      const ny = (p[0] - q[0]) / length;
      const onA = a.map(([x, y]) => x * nx + y * ny);
      const onB = b.map(([x, y]) => x * nx + y * ny);
      best = Math.max(best, Math.min(...onB) - Math.max(...onA), Math.min(...onA) - Math.max(...onB));
    }
  }
  return best;
}

/** Kleinster Abstand des Ursprungs von einem Vieleck, 0 wenn er darin liegt. @param {Polygon} polygon */
export function distanceFromOrigin(polygon) {
  let nearest = Infinity;
  let left = 0;
  let right = 0;
  polygon.forEach((p, i) => {
    const q = polygon[(i + 1) % polygon.length];
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const square = dx * dx + dy * dy;
    const t = square === 0 ? 0 : Math.min(1, Math.max(0, -(p[0] * dx + p[1] * dy) / square));
    nearest = Math.min(nearest, Math.hypot(p[0] + t * dx, p[1] + t * dy));
    const turn = p[0] * q[1] - p[1] * q[0];
    if (turn > 0) left++;
    if (turn < 0) right++;
  });
  return polygon.length > 2 && (left === 0 || right === 0) ? 0 : nearest;
}
