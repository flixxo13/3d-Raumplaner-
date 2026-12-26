import { bottomOf, ceilingFaces, lowestAt, nominalPlanes, planeAt, wallFrame, wallsOf } from './room.js';

/**
 * Was am Zimmer selbst liegt unter dem Finger? Alles im Grundriss in cm, unabhängig von der Darstellung.
 *
 * @typedef {[number, number, number]} Point3
 * @typedef {{ origin: Point3, direction: Point3 }} Ray Richtung mit Länge 1
 * @typedef {import('./room.js').Room} Room
 * @typedef {import('./room.js').Size} Size
 * @typedef {{ kind: 'wall', wall: number, at: number | null } | { kind: 'opening', id: string } | { kind: 'slope', index: number } | { kind: 'corner' }} Part
 *   `at`: angetippte Stelle, gemessen vom Anfang der Wand. `corner`: die fehlende Ecke eines L
 * @typedef {{ part: Part, z: number, distance: number }} PartHit `z`: Höhe der getroffenen Stelle
 */

/** So weit neben Tür oder Fenster trifft ein Finger noch. */
const OPENING_MARGIN_CM = 6;
/** Von oben ist eine Wand nur ein schmaler Streifen. So viel Boden davor zählt dann mit. */
const FLOOR_MARGIN_CM = 25;
/** Eine Öffnung wechselt erst die Wand, wenn der Finger der anderen um so viel näher ist. */
const SWITCH_CM = 25;

/** @param {Point3} a @param {Point3} b */
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** @param {Ray} ray @param {number} t @returns {Point3} */
const pointAt = ({ origin, direction }, t) => [origin[0] + direction[0] * t, origin[1] + direction[1] * t, origin[2] + direction[2] * t];

/** Lage in Bezug auf eine Wand: längs `s`, ins Zimmer `t`, Höhe `z`. @param {import('./room.js').Size} size @param {number} wall @param {Point3} point */
function onWall(size, wall, [x, y, z]) {
  const { start, along, inward } = wallFrame(size, wall);
  const [dx, dy] = [x - start[0], y - start[1]];
  return { s: along[0] * dx + along[1] * dy, t: inward[0] * dx + inward[1] * dy, z };
}

/**
 * Entfernung bis zu einem Heizkörper, etwas größer gerechnet als er ist. Null, wenn der Strahl vorbeigeht.
 * @param {Size} size @param {import('./room.js').Radiator} radiator @param {Ray} ray
 */
function radiatorDistance(size, { wall, from, width, height, sill, depth }, ray) {
  const start = onWall(size, wall, ray.origin);
  const ahead = onWall(size, wall, pointAt(ray, 1));
  let near = 0;
  let far = Infinity;
  for (const [axis, low, high] of /** @type {const} */ ([
    ['s', from.cm, from.cm + width.cm], ['t', 0, depth.cm], ['z', sill.cm, sill.cm + height.cm],
  ])) {
    const speed = ahead[axis] - start[axis];
    const margin = axis === 't' ? 0 : OPENING_MARGIN_CM;
    const [a, b] = [low - margin, high + margin].map((edge) => (edge - start[axis]) / speed).sort((p, q) => p - q);
    // Genau längs der Fläche: Entweder liegt der Strahl ganz dazwischen oder ganz daneben.
    if (Math.abs(speed) < 1e-12) {
      if (start[axis] < low - margin || start[axis] > high + margin) return null;
      continue;
    }
    near = Math.max(near, a);
    far = Math.min(far, b);
  }
  return near <= far ? near : null;
}

/**
 * @param {Room} room @param {Size} size @param {Ray} ray
 * @param {{ hidden: boolean[], fromAbove: boolean, wallCm: number, selectedId: string | null }} view
 *   `hidden`: ausgeblendete Wände. Nur eine ausgewählte Öffnung bleibt dort greifbar, denn ihr Rahmen ist zu sehen.
 * @returns {PartHit | null}
 */
export function pickPart(room, size, ray, { hidden, fromAbove, wallCm, selectedId }) {
  const planes = nominalPlanes(room, size);
  const { origin, direction } = ray;

  /** Stelle, an der der Strahl den Abstand `depth` von der Wand erreicht. @param {number} wall @param {number} depth */
  const crossing = (wall, depth) => {
    const { inward } = wallFrame(size, wall);
    const speed = inward[0] * direction[0] + inward[1] * direction[1];
    const distance = (depth - onWall(size, wall, origin).t) / speed;
    return distance > 0 && Number.isFinite(distance) ? { ...onWall(size, wall, pointAt(ray, distance)), distance } : null;
  };
  /** @param {number} wall @param {number} s @param {number} z @param {boolean} anyHeight */
  const openingAt = (wall, s, z, anyHeight) => Object.entries(room.openings).find(([, opening]) => {
    const low = bottomOf(opening);
    return opening.wall === wall && opening.type !== 'radiator'
      && s >= opening.from.cm - OPENING_MARGIN_CM && s <= opening.from.cm + opening.width.cm + OPENING_MARGIN_CM
      && (anyHeight || (z >= low - OPENING_MARGIN_CM && z <= low + opening.height.cm + OPENING_MARGIN_CM));
  })?.[0];

  const selected = selectedId === null ? undefined : room.openings[selectedId];
  if (selected && selectedId !== null && hidden[selected.wall]) {
    const hit = crossing(selected.wall, 0);
    if (hit && openingAt(selected.wall, hit.s, hit.z, false) === selectedId) {
      return { part: { kind: 'opening', id: selectedId }, z: hit.z, distance: hit.distance };
    }
  }

  /** @type {PartHit | null} */
  let nearest = null;
  /** @param {PartHit} next */
  const offer = (next) => { if (!nearest || next.distance < nearest.distance) nearest = next; };

  // Heizkörper stehen im Zimmer und bleiben zu sehen, auch wenn ihre Wand ausgeblendet ist.
  for (const [id, opening] of Object.entries(room.openings)) {
    const distance = opening.type === 'radiator' ? radiatorDistance(size, opening, ray) : null;
    if (distance !== null) offer({ part: { kind: 'opening', id }, z: Math.max(0, pointAt(ray, distance)[2]), distance });
  }

  for (const wall of wallsOf(size)) {
    if (hidden[wall]) {
      // Von einer ausgeblendeten Wand bleibt der Streifen am Boden. Dort sind ihre Türen und Fenster markiert.
      const toFloor = -origin[2] / direction[2];
      if (!(toFloor > 0)) continue;
      const { s, t } = onWall(size, wall, pointAt(ray, toFloor));
      const id = t <= 0 && t >= -wallCm - OPENING_MARGIN_CM ? openingAt(wall, s, 0, true) : undefined;
      if (id !== undefined) offer({ part: { kind: 'opening', id }, z: bottomOf(room.openings[id]), distance: toFloor });
      continue;
    }
    const { start, along, length } = wallFrame(size, wall);
    const top = (/** @type {number} */ s) => {
      const at = Math.min(length, Math.max(0, s));
      return lowestAt(planes, start[0] + along[0] * at, start[1] + along[1] * at);
    };
    // Erst die Innenseite, dann die Oberkante, von oben auch noch der Boden direkt davor.
    let hit = crossing(wall, 0);
    if (hit && hit.z > top(hit.s)) {
      hit = crossing(wall, -wallCm);
      if (hit && hit.z > top(hit.s)) hit = null;
    }
    if (hit && hit.z < 0) {
      const toFloor = -origin[2] / direction[2];
      const floor = onWall(size, wall, pointAt(ray, toFloor));
      hit = fromAbove && floor.t >= 0 && floor.t <= FLOOR_MARGIN_CM ? { ...floor, distance: toFloor } : null;
    }
    if (!hit || hit.s < 0 || hit.s > length) continue;
    const id = openingAt(wall, hit.s, hit.z, fromAbove);
    offer({ part: id === undefined ? { kind: 'wall', wall, at: hit.s } : { kind: 'opening', id }, z: Math.max(0, hit.z), distance: hit.distance });
  }
  if (nearest) return nearest;

  for (const { plane, polygon } of ceilingFaces(size, planes)) {
    const index = planes.indexOf(plane) - 1;
    if (index < 0) continue;
    const distance = (planeAt(plane, origin[0], origin[1]) - origin[2]) / (direction[2] - plane.kx * direction[0] - plane.ky * direction[1]);
    if (!(distance > 0)) continue;
    const [x, y, z] = pointAt(ray, distance);
    const within = polygon.every(([px, py], i) => {
      const [qx, qy] = polygon[(i + 1) % polygon.length];
      return (qx - px) * (y - py) - (qy - py) * (x - px) >= 0;
    });
    if (within && z >= 0) return { part: { kind: 'slope', index }, z, distance };
  }
  return null;
}

/**
 * Stelle auf der waagerechten Linie einer Wand, die dem Strahl am nächsten kommt. Das geht aus jeder Richtung
 * ruhig, auch von oben, wo die Wandfläche selbst fast keine Breite hat.
 * @param {Size} size @param {number} wall @param {number} z @param {Ray} ray
 * @returns {{ s: number, gap: number } | null} `gap`: Abstand des Strahls vom Wandstück. Null: Blick genau längs der Wand
 */
export function alongWall(size, wall, z, ray) {
  const { start, along, length } = wallFrame(size, wall);
  const { origin, direction } = ray;
  /** @type {Point3} */
  const line = [along[0], along[1], 0];
  /** @type {Point3} */
  const between = [start[0] - origin[0], start[1] - origin[1], z - origin[2]];
  const slant = dot(line, direction);
  const spread = 1 - slant * slant;
  if (spread < 0.01) return null;
  const s = (slant * dot(direction, between) - dot(line, between)) / spread;
  const at = Math.min(length, Math.max(0, s));
  /** @type {Point3} */
  const toWall = [between[0] + line[0] * at, between[1] + line[1] * at, between[2]];
  const ahead = dot(toWall, direction);
  return { s, gap: Math.hypot(...toWall.map((value, k) => value - direction[k] * ahead)) };
}

/**
 * Wand und Stelle beim Ziehen. Bleibt an der jetzigen Wand, bis eine andere deutlich näher am Finger ist.
 * @param {Size} size @param {number} current @param {number} z @param {Ray} ray @param {boolean[]} hidden
 */
export function dragAlong(size, current, z, ray, hidden) {
  let best = { wall: current, s: 0, gap: Infinity };
  for (const wall of [current, ...wallsOf(size)]) {
    if (wall !== current && hidden[wall]) continue;
    const found = alongWall(size, wall, z, ray);
    const lead = wall === current || best.wall !== current ? 0 : SWITCH_CM;
    if (found && found.gap + lead < best.gap) best = { wall, ...found };
  }
  return best.gap === Infinity ? null : { wall: best.wall, s: best.s };
}

/**
 * Dasselbe im kleinen Grundriss: Wand, Tür oder Fenster, die der Stelle am nächsten sind.
 * @param {Room} room @param {Size} size @param {number} x @param {number} y @returns {Part}
 */
export function nearestPart(room, size, x, y) {
  const { wall, s } = wallsOf(size).map((wall) => {
    const at = onWall(size, wall, [x, y, 0]);
    const beyond = Math.max(0, -at.s, at.s - wallFrame(size, wall).length);
    return { wall, s: at.s, away: Math.hypot(beyond, at.t) };
  }).sort((a, b) => a.away - b.away)[0];
  const id = Object.keys(room.openings).find((key) => {
    const { wall: own, from, width } = room.openings[key];
    return own === wall && s >= from.cm - OPENING_MARGIN_CM && s <= from.cm + width.cm + OPENING_MARGIN_CM;
  });
  return id === undefined ? { kind: 'wall', wall, at: Math.min(wallFrame(size, wall).length, Math.max(0, s)) } : { kind: 'opening', id };
}
