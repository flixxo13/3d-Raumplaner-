import { FLOAT_NOISE_CM, RESERVE_CM, classify } from './height.js';
import { bounds } from './measure.js';
import { bottomOf, ceilingPlanes, planeAt, wallFrame } from './room.js';
import { axes, boundsOf, clip, distanceFromOrigin, rectangle, separation } from './shape.js';

/**
 * Prüft ein Möbelstück an seiner geplanten Stelle: Wände, Dachschräge, Aufrichten, Türen, andere Möbel.
 *
 * Unsichere Maße gehen als ungünstigster und günstigster Fall ein, wie in height.js. Die geplante Stelle
 * selbst hat keine Unsicherheit. Sie gilt als Abstand von der näheren Wand: Wer einen Schrank links an die
 * Wand stellt, stellt ihn auch dann dort hin, wenn das Zimmer etwas länger ist als gemessen.
 *
 * @typedef {import('./measure.js').Length} Length
 * @typedef {import('./measure.js').Rest} Rest
 * @typedef {import('./height.js').Verdict} Verdict
 * @typedef {import('./room.js').Size} Size
 * @typedef {import('./room.js').Room} Room
 * @typedef {import('./room.js').Door} Door
 * @typedef {import('./shape.js').Polygon} Polygon
 * @typedef {{ w: Length, d: Length, h: Length, low?: LowFront, opensFront?: boolean, assembled: 'lying' | 'standing' | 'placed', assemblyHeight?: Length }} Body
 * @typedef {{ h: Length, backCm: number }} LowFront Nur hinten, auf `backCm` Tiefe, ist das Möbel so hoch wie `h`, davor nur so hoch wie hier
 * @typedef {{ body: Body, x: number, y: number, z: number, rot: number }} Placed Mitte der Grundfläche. Bei `rot` 0 zeigt die Rückseite zu Wand 0.
 * @typedef {'worst' | 'best' | 'value'} Case
 * @typedef {{ where: 'here' | 'elsewhere' | 'first', rest: Rest, awayCm: number, turned: boolean, area: Polygon }} Erecting
 *   `turned`: quer zur geplanten Stellung, der Schrank muss danach gedreht werden.
 *   `elsewhere`: an einer anderen freien Stelle. `first`: nur, solange die anderen Möbel noch nicht stehen.
 * @typedef {(
 *   { code: 'outside', wall: number, rest: Rest }
 *   | { code: 'overlap', other: number, rest: Rest }
 *   | { code: 'stand', rest: Rest, sloped: boolean, moveCm: number | null }
 *   | { code: 'door', opening: string, rest: Rest }
 *   | { code: 'passage', opening: string, rest: Rest }
 *   | { code: 'space', rest: Rest }
 *   | { code: 'erect', rest: Rest, erecting: Erecting }
 *   | { code: 'no_floor', needCm: number }
 *   | { code: 'assembly_unknown' }
 * ) & { verdict: Verdict | null }} Finding
 * @typedef {{ verdict: Verdict | null, finding: Finding, erecting: Erecting | null, blockedWindows: string[],
 *   blockedFront: number | 'wall' | null }} PlaceResult `blockedFront`: was vor Türen oder Schubladen steht
 */

/** So viel Platz soll vor einer Tür bleiben, die nach außen aufgeht. Annahme, nicht gemessen. */
export const DOOR_PASSAGE_CM = 60;
/** So viel Platz brauchen Schranktüren und Schubladen ungefähr. Annahme, nur für einen Hinweis. */
export const FRONT_CLEAR_CM = 50;
/** Raster, in dem freie Stellen zum Aufrichten gesucht werden. Gröber fände Lücken nicht, feiner bringt nur Rechenzeit. */
const SEARCH_STEP_CM = 10;
/** Einen stehenden Schrank zu drehen ist mühsamer als ihn zu schieben. So viel weiter darf eine gerade Stelle weg sein. Annahme. */
const TURNING_COST_CM = 100;
/** So weit reicht ein Fensterflügel ins Zimmer, als Anteil der Fensterbreite: zwei Flügel. Annahme, nur für einen Hinweis. */
const WINDOW_SASH_SHARE = 0.5;
/** Bei diesen Drehungen steht ein Möbel gerade zur Wand. @param {number} rot */
const isStraight = (rot) => rot % 90 === 0;

/** Stellen im Raster, dazu immer die letzte bündig an der Wand: Sie ist am weitesten von einer Schräge weg. @param {number} last */
function steps(last) {
  if (last < 0) return [];
  const count = Math.floor(last / SEARCH_STEP_CM) + 1;
  return [...Array.from({ length: count }, (_, i) => i * SEARCH_STEP_CM), last];
}

/** @param {Length | import('./measure.js').Angle} measure */
const uncertainty = (measure) => {
  const { low, high } = bounds(measure);
  return (high - low) / 2;
};

/** @param {number} nominal @param {[string, number][]} parts Name und Unsicherheit, alle ungünstig zusammen @returns {Rest} */
function restWithParts(nominal, parts) {
  const total = parts.reduce((sum, [, value]) => sum + value, 0);
  const decisive = parts.reduce((most, part) => (part[1] > most[1] ? part : most))[0];
  return { nominal, min: nominal - total, max: nominal + total, decisive };
}

/**
 * Baut die Rechnung für ein Zimmer einmal auf. Beim Verschieben wird nur noch `check` aufgerufen.
 * @param {Room} room @param {Size} size
 */
export function createPlaceCheck(room, size) {
  const outlineSrc = room.outlineSrc ?? 'estimated'; // Unbekannte Herkunft gilt vorsichtig als geschätzt.
  const width = /** @type {Length} */ ({ cm: size.w, src: outlineSrc });
  const length = /** @type {Length} */ ({ cm: size.l, src: outlineSrc });

  /** Wert eines Raummaßes: ungünstig ist immer der kleinste. @param {Length | import('./measure.js').Angle} measure @param {Case} which */
  const small = (measure, which) => bounds(measure)[which === 'worst' ? 'low' : which === 'best' ? 'high' : 'value'];
  /** Wert eines Möbelmaßes: ungünstig ist immer der größte. @param {Length} measure @param {Case} which */
  const large = (measure, which) => bounds(measure)[which === 'worst' ? 'high' : which === 'best' ? 'low' : 'value'];

  /**
   * Decke für einen Fall. `right`, `bottom`: Das Möbel steht näher an Wand 1 beziehungsweise Wand 2.
   * @param {(name: string) => Case} pick @param {boolean} right @param {boolean} bottom
   */
  function planesFor(pick, right, bottom) {
    const shifted = {
      w: right ? size.w : small(width, pick('roomSize')),
      l: bottom ? size.l : small(length, pick('roomSize')),
    };
    return ceilingPlanes(shifted, small(room.height, pick('roomHeight')), room.slopes.map(({ wall, knee, angle }) => ({
      wall, knee: small(knee, pick('knee')), angle: small(angle, pick('angle')),
    })));
  }

  /**
   * Rest aus einer Rechnung, die mit jedem Maß in eine Richtung läuft.
   * @param {string[]} names @param {(pick: (name: string) => Case) => number} restOf @returns {Rest}
   */
  function restOver(names, restOf) {
    let decisive = '';
    let largest = -1;
    for (const name of names) {
      const shift = restOf((n) => (n === name ? 'best' : 'value')) - restOf((n) => (n === name ? 'worst' : 'value'));
      if (shift > largest) [largest, decisive] = [shift, name];
    }
    return { nominal: restOf(() => 'value'), min: restOf(() => 'worst'), max: restOf(() => 'best'), decisive };
  }

  const roomNames = ['roomHeight', ...(room.slopes.length ? ['knee', 'angle', 'roomSize'] : [])];
  /** @param {number} x @param {number} y @returns {[boolean, boolean]} */
  const nearSides = (x, y) => [x > size.w / 2, y > size.l / 2];

  /** Luft über den Ecken einer Grundfläche. @param {import('./room.js').Plane[]} planes @param {Polygon} polygon @param {number} top */
  function above(planes, polygon, top) {
    let least = Infinity;
    for (const plane of planes) for (const [x, y] of polygon) least = Math.min(least, planeAt(plane, x, y) - top);
    return least;
  }

  /**
   * Luft beim Aufrichten über eine Bodenkante. Der Schrank liegt in Richtung `u` und dreht sich um `edge`,
   * bis er hinter dieser Kante steht. Die Decke ist eben oder nach oben gewölbt, also reichen die Ecken,
   * und deren Kreisbögen kommen einer Ebene an genau einer berechenbaren Stelle am nächsten.
   * @param {import('./room.js').Plane[]} planes @param {Polygon} edge @param {[number, number]} u @param {number} h @param {number} d
   */
  function aboveTilt(planes, edge, u, h, d) {
    const lean = Math.atan2(d, h);
    // Abstand von der Kante und Winkel im Liegen, für die drei Ecken, die sich bewegen.
    const corners = [[Math.hypot(h, d), lean], [h, 0], [d, Math.PI / 2]];
    let least = Infinity;
    for (const plane of planes) {
      const k = plane.kx * u[0] + plane.ky * u[1];
      const closest = Math.PI / 2 + Math.atan(k);
      for (const [x, y] of edge) {
        const base = planeAt(plane, x, y);
        for (const [radius, from] of corners) {
          for (const angle of [from, from + Math.PI / 2, Math.min(from + Math.PI / 2, Math.max(from, closest))]) {
            least = Math.min(least, base + k * radius * Math.cos(angle) - radius * Math.sin(angle));
          }
        }
      }
    }
    return least;
  }

  /** Steht die Fläche ganz im Zimmer, auch wenn es in diesem Fall kleiner ist? @param {Polygon} polygon @param {Case} which @param {boolean} right @param {boolean} bottom */
  function isInside(polygon, which, right, bottom) {
    const lessW = size.w - small(width, which);
    const lessL = size.l - small(length, which);
    const box = boundsOf(polygon);
    return box.x0 >= (right ? lessW : 0) - FLOAT_NOISE_CM && box.x1 <= size.w - (right ? 0 : lessW) + FLOAT_NOISE_CM
      && box.y0 >= (bottom ? lessL : 0) - FLOAT_NOISE_CM && box.y1 <= size.l - (bottom ? 0 : lessL) + FLOAT_NOISE_CM;
  }

  /**
   * Eine Stelle zum Aufbauen: Luft nach oben und die Bodenfläche, die dabei frei sein muss.
   * @param {Body} body @param {number} x @param {number} y @param {number} rot @param {1 | -1} side Liegt nach vorn oder nach hinten
   */
  function buildSpot(body, x, y, rot, side) {
    const w = body.w.cm;
    const d = body.d.cm;
    if (body.assembled === 'standing') {
      const footprint = rectangle(x, y, w, d, rot);
      const needed = /** @type {Length} */ (body.assemblyHeight);
      return {
        area: () => footprint,
        /** @param {(name: string) => Case} pick @param {boolean} right @param {boolean} bottom */
        air: (pick, right, bottom) => above(planesFor(pick, right, bottom), footprint, large(needed, pick('assemblyHeight'))),
      };
    }
    const [across, front] = axes(rot);
    const u = /** @type {[number, number]} */ ([front[0] * side, front[1] * side]);
    const edge = /** @type {Polygon} */ ([-1, 1].map((i) => [
      x + (u[0] * d + across[0] * i * w) / 2, y + (u[1] * d + across[1] * i * w) / 2,
    ]));
    return {
      /** Vom Fuß im Stehen bis zum Kopf im Liegen: Höhe plus Tiefe. @param {Case} which */
      area: (which) => {
        const h = large(body.h, which);
        return rectangle(x + (u[0] * h) / 2, y + (u[1] * h) / 2, w, h + d, rot);
      },
      /** @param {(name: string) => Case} pick @param {boolean} right @param {boolean} bottom */
      air: (pick, right, bottom) => aboveTilt(planesFor(pick, right, bottom), edge, u, large(body.h, pick('height')), large(body.d, pick('depth'))),
    };
  }

  /**
   * Beste Stelle im Raster: erst genug Luft, dann möglichst nah.
   * @param {Placed} item @param {Polygon[]} obstacles @param {Case} which
   */
  function searchSpot({ body, x, y, rot }, obstacles, which) {
    const pick = () => which;
    const planes = [false, true].map((right) => [false, true].map((bottom) => planesFor(pick, right, bottom)));
    const boxes = obstacles.map((polygon) => ({ polygon, ...boundsOf(polygon) }));
    // Im günstigsten Fall ist das Zimmer größer als geplant.
    const spanW = Math.max(size.w, small(width, which));
    const spanL = Math.max(size.l, small(length, which));
    const standing = body.assembled === 'standing';
    const h = large(body.h, which);
    const d = body.d.cm;
    const w = body.w.cm;
    const along = standing ? d : h + d;
    const top = standing ? large(/** @type {Length} */ (body.assemblyHeight), which) : 0;
    /** @type {{ x: number, y: number, rot: number, side: 1 | -1, turned: boolean, air: number, effort: number } | null} */
    let best = null;
    let bestScore = -Infinity;
    const start = Math.round(rot / 90) % 4;
    for (let turn = 0; turn < 4; turn++) {
      const facing = ((start + turn) % 4) * 90;
      const [across, front] = axes(facing);
      const lengthwise = front[1] !== 0;
      const sx = lengthwise ? w : along;
      const sy = lengthwise ? along : w;
      for (const left of steps(spanW - sx)) {
        for (const up of steps(spanL - sy)) {
          const [right, bottom] = nearSides(left + sx / 2, up + sy / 2);
          const area = /** @type {Polygon} */ ([[left, up], [left + sx, up], [left + sx, up + sy], [left, up + sy]]);
          // Mitte der Stellfläche: am hinteren Ende der freien Fläche.
          const px = left + sx / 2 - (front[0] * (along - d)) / 2;
          const py = up + sy / 2 - (front[1] * (along - d)) / 2;
          const effort = Math.hypot(px - x, py - y) + (turn % 2 ? TURNING_COST_CM : 0);
          if (bestScore >= RESERVE_CM && best && effort >= best.effort - FLOAT_NOISE_CM) continue;
          // Im günstigsten Fall wird das größere Zimmer von links oben gezählt.
          const real = which !== 'best';
          if (!isInside(area, which, real && right, real && bottom)) continue;
          if (boxes.some((box) => box.x0 < left + sx - FLOAT_NOISE_CM && left < box.x1 - FLOAT_NOISE_CM
            && box.y0 < up + sy - FLOAT_NOISE_CM && up < box.y1 - FLOAT_NOISE_CM
            && separation(area, box.polygon) < -FLOAT_NOISE_CM)) continue;
          const ceiling = planes[Number(right)][Number(bottom)];
          const edge = /** @type {Polygon} */ ([-1, 1].map((i) => [
            px + (front[0] * d + across[0] * i * w) / 2, py + (front[1] * d + across[1] * i * w) / 2,
          ]));
          const air = standing ? above(ceiling, area, top) : aboveTilt(ceiling, edge, front, h, large(body.d, which));
          const score = Math.min(air, RESERVE_CM);
          if (score > bestScore + FLOAT_NOISE_CM || (score > bestScore - FLOAT_NOISE_CM && best && effort < best.effort)) {
            // Um 180° gedreht liegen heißt: wie geplant gedreht, nur zur anderen Seite umgelegt.
            const flipped = turn === 2;
            best = { x: px, y: py, rot: flipped ? start * 90 : facing, side: flipped ? -1 : 1, turned: turn % 2 === 1, air, effort };
            bestScore = score;
          }
        }
      }
    }
    return best;
  }

  /** Aufrichten oder Aufbauen im Stehen. @param {Placed} item @param {Polygon[]} obstacles @returns {Finding | null} */
  function checkErecting(item, obstacles) {
    const { body, x, y, rot } = item;
    if (body.assembled === 'placed') return null;
    if (body.assembled === 'standing' && !body.assemblyHeight) return { code: 'assembly_unknown', verdict: null };
    const names = [...roomNames, ...(body.assembled === 'standing' ? ['assemblyHeight'] : ['height', 'depth'])];

    /** @param {{ x: number, y: number, rot: number, side: 1 | -1, turned?: boolean }} at @param {Erecting['where']} where @returns {Erecting} */
    const describe = (at, where) => {
      const spot = buildSpot(body, at.x, at.y, at.rot, at.side);
      const near = nearSides(at.x, at.y);
      return {
        where,
        rest: restOver(names, (pick) => spot.air(pick, ...near)),
        awayCm: Math.hypot(at.x - x, at.y - y),
        turned: at.turned ?? false,
        area: spot.area('value'),
      };
    };

    /** @type {Erecting | null} */
    let best = null;
    /** @param {Erecting} next */
    const offer = (next) => {
      if (!best || Math.min(next.rest.min, RESERVE_CM) > Math.min(best.rest.min, RESERVE_CM) + FLOAT_NOISE_CM) best = next;
      return best.rest.min >= RESERVE_CM - FLOAT_NOISE_CM;
    };

    for (const side of /** @type {const} */ ([1, -1])) {
      const area = buildSpot(body, x, y, rot, side).area('worst');
      const near = nearSides(x, y);
      if (isInside(area, 'worst', ...near) && obstacles.every((other) => separation(area, other) >= -FLOAT_NOISE_CM)
        && offer(describe({ x, y, rot, side }, 'here'))) break;
    }
    for (const [where, blocked] of /** @type {[Erecting['where'], Polygon[]][]} */ ([
      ['elsewhere', obstacles], ...(obstacles.length ? [['first', []]] : []),
    ])) {
      if (best && /** @type {Erecting} */ (best).rest.min >= RESERVE_CM - FLOAT_NOISE_CM) break;
      const spot = searchSpot(item, blocked, 'worst');
      if (spot) offer(describe(spot, where));
    }
    if (!best) {
      // Mit den ungünstigsten Maßen reicht der Boden nicht. Mit den günstigsten vielleicht schon.
      const spot = searchSpot(item, [], 'best');
      const needCm = body.assembled === 'standing' ? Math.max(body.w.cm, body.d.cm) : body.h.cm + body.d.cm;
      if (!spot || spot.air >= 0) return { code: 'no_floor', verdict: spot ? 'remeasure' : null, needCm };
      best = describe(spot, 'first');
    }
    let erecting = /** @type {Erecting} */ (best);
    let verdict = classify(erecting.rest);
    if (verdict === 'no_fit') {
      // „Passt nicht“ nur, wenn auch mit den günstigsten Maßen keine Stelle bleibt.
      const spot = searchSpot(item, [], 'best');
      if (spot && spot.air >= -FLOAT_NOISE_CM) [erecting, verdict] = [describe(spot, 'first'), 'remeasure'];
    }
    return { code: 'erect', verdict, rest: erecting.rest, erecting };
  }

  /** Höhe an der geplanten Stelle. @param {Placed} item @param {Polygon} polygon @returns {Finding} */
  function checkStanding({ body, x, y, z, rot }, polygon) {
    const near = nearSides(x, y);
    const { low } = body;
    const back = low ? Math.min(low.backCm, body.d.cm) : 0;
    const [, front] = axes(rot);
    const shift = (body.d.cm - back) / 2;
    const rear = low ? rectangle(x - front[0] * shift, y - front[1] * shift, body.w.cm, back, rot) : polygon;
    /** @param {import('./room.js').Plane[]} planes @param {(name: string) => Case} pick */
    const air = (planes, pick) => Math.min(above(planes, rear, z + large(body.h, pick('height'))),
      low ? above(planes, polygon, z + large(low.h, pick('frontHeight'))) : Infinity);
    const rest = restOver([...roomNames, 'height', ...(low ? ['frontHeight'] : [])], (pick) => air(planesFor(pick, ...near), pick));
    const worstCase = () => /** @type {const} */ ('worst');
    const planes = planesFor(worstCase, ...near);
    const flat = air([planes[0]], worstCase);
    // Wie weit weg von der einen Schräge wäre genug Platz? Bei mehreren hilft keine einfache Antwort.
    const tooLow = planes.slice(1).filter((plane) => air([plane], worstCase) < RESERVE_CM);
    const moveCm = tooLow.length === 1 && flat >= RESERVE_CM
      ? (RESERVE_CM - air(tooLow, worstCase)) / Math.hypot(tooLow[0].kx, tooLow[0].ky) : null;
    return { code: 'stand', verdict: classify(rest), rest, sloped: rest.min < flat - FLOAT_NOISE_CM, moveCm };
  }

  /** @param {Polygon} polygon @returns {Finding | null} */
  function checkWalls(polygon) {
    const box = boundsOf(polygon);
    const beyond = [-box.y0, box.x1 - size.w, box.y1 - size.l, -box.x0];
    const most = Math.max(...beyond);
    if (most <= FLOAT_NOISE_CM) return null;
    return { code: 'outside', verdict: 'no_fit', wall: beyond.indexOf(most), rest: { nominal: -most, min: -most, max: -most, decisive: '' } };
  }

  /** Türen und Fenster an der geplanten Stelle. @param {Placed} item @param {Polygon} polygon */
  function checkOpenings({ body, x, y, z }, polygon) {
    /** @type {Finding[]} */
    const findings = [];
    /** @type {string[]} */
    const blockedWindows = [];
    for (const [id, opening] of Object.entries(room.openings)) {
      const { start, along, inward, length: wallCm } = wallFrame(size, opening.wall);
      const from = opening.from.cm;
      const wide = opening.width.cm;
      const bottom = bottomOf(opening);
      if (z >= bottom + opening.height.cm || z + body.h.cm <= bottom) continue;
      const fromEnd = opening.type === 'door' && opening.hinge === 'end';
      // Entlang der Wand ab dem Türband gerechnet, quer dazu ins Zimmer.
      const local = /** @type {Polygon} */ (polygon.map(([px, py]) => {
        const s = (px - start[0]) * along[0] + (py - start[1]) * along[1] - from;
        return [fromEnd ? wide - s : s, (px - start[0]) * inward[0] + (py - start[1]) * inward[1]];
      }));
      const front = clip(clip(local, 1, 0, 0), 0, 1, 0);
      if (opening.type === 'window') {
        const depth = boundsOf(clip(front, -1, 0, wide)).y0;
        if (depth < wide * WINDOW_SASH_SHARE - FLOAT_NOISE_CM) blockedWindows.push(id);
        continue;
      }
      const s = (x - start[0]) * along[0] + (y - start[1]) * along[1];
      const parts = /** @type {[string, number][]} */ ([
        ['doorWidth', uncertainty(opening.width)],
        ['doorFrom', uncertainty(opening.from)],
        ['itemSize', Math.max(uncertainty(body.w), uncertainty(body.d))],
        ['roomSize', s > wallCm / 2 ? uncertainty(width) : 0],
      ]);
      if (opening.opens === 'in') {
        if (front.length < 3) continue;
        const rest = restWithParts(distanceFromOrigin(front) - wide, parts);
        findings.push({ code: 'door', opening: id, verdict: classify(rest), rest });
      } else {
        const before = clip(front, -1, 0, wide);
        if (before.length < 3 || boundsOf(before).x1 - boundsOf(before).x0 < FLOAT_NOISE_CM) continue;
        const rest = restWithParts(boundsOf(before).y0 - DOOR_PASSAGE_CM, [parts[2]]);
        findings.push({ code: 'passage', opening: id, verdict: classify(rest), rest });
      }
    }
    return { findings, blockedWindows };
  }

  /**
   * Reicht die Lücke zwischen den Nachbarn? Nur für gerade stehende Möbel, sonst wäre die Lücke nicht eindeutig.
   * @param {Placed} item @param {Placed[]} others
   */
  function checkGaps({ body, x, y, z, rot }, others) {
    if (!isStraight(rot)) return [];
    const own = boundsOf(rectangle(x, y, body.w.cm, body.d.cm, rot));
    const neighbours = others.filter((other) => isStraight(other.rot)
      && other.z < z + body.h.cm && z < other.z + other.body.h.cm).map((other) => ({
      other, box: boundsOf(rectangle(other.x, other.y, other.body.w.cm, other.body.d.cm, other.rot)),
    }));
    const turned = (rot / 90) % 2 === 1;
    return /** @type {const} */ ([['x', 'y', size.w, width, turned], ['y', 'x', size.l, length, !turned]]).map(([a, b, room_, measure, useDepth]) => {
      const lowKey = /** @type {'x0' | 'y0'} */ (`${a}0`);
      const highKey = /** @type {'x1' | 'y1'} */ (`${a}1`);
      const crossLow = /** @type {'x0' | 'y0'} */ (`${b}0`);
      const crossHigh = /** @type {'x1' | 'y1'} */ (`${b}1`);
      let from = 0;
      let to = room_;
      /** @type {typeof neighbours[number] | null} */
      let before = null;
      /** @type {typeof neighbours[number] | null} */
      let after = null;
      for (const next of neighbours) {
        const { box } = next;
        if (box[crossHigh] <= own[crossLow] + FLOAT_NOISE_CM || box[crossLow] >= own[crossHigh] - FLOAT_NOISE_CM) continue;
        if (box[highKey] <= own[lowKey] + FLOAT_NOISE_CM && box[highKey] > from) [from, before] = [box[highKey], next];
        if (box[lowKey] >= own[highKey] - FLOAT_NOISE_CM && box[lowKey] < to) [to, after] = [box[lowKey], next];
      }
      /** @param {typeof neighbours[number] | null} next */
      const size_ = (next) => (next
        ? uncertainty((next.other.rot / 90) % 2 === (a === 'x' ? 0 : 1) ? next.other.body.w : next.other.body.d) : 0);
      // Stehen beide Grenzen an derselben Wand, spielt die Länge des Zimmers keine Rolle.
      const lowSide = !before || before.box[lowKey] + before.box[highKey] < room_;
      const highSide = !after || after.box[lowKey] + after.box[highKey] >= room_;
      const rest = restWithParts(to - from - (own[highKey] - own[lowKey]), [
        ['roomSize', lowSide === highSide ? uncertainty(measure) : 0],
        ['itemSize', uncertainty(useDepth ? body.d : body.w)],
        ['otherSize', size_(before) + size_(after)],
      ]);
      return /** @type {Finding} */ ({ code: 'space', verdict: classify(rest), rest });
    });
  }

  /** Was steht vor Türen oder Schubladen? @param {Placed} item @param {Placed[]} others @param {Polygon[]} obstacles */
  function checkFront({ body, x, y, z, rot }, others, obstacles) {
    if (!body.opensFront) return null;
    const [, front] = axes(rot);
    const reach = (body.d.cm + FRONT_CLEAR_CM) / 2;
    const zone = rectangle(x + front[0] * reach, y + front[1] * reach, body.w.cm, FRONT_CLEAR_CM, rot);
    const other = obstacles.findIndex((obstacle, i) => others[i].z < z + body.h.cm && z < others[i].z + others[i].body.h.cm
      && separation(zone, obstacle) < -FLOAT_NOISE_CM);
    if (other >= 0) return other;
    return isInside(zone, 'value', false, false) ? null : 'wall';
  }

  /** @param {Placed} item @returns {Polygon} */
  const footprint = ({ body, x, y, rot }) => rectangle(x, y, body.w.cm, body.d.cm, rot);

  return {
    /** @param {Placed} item @param {Placed[]} others @returns {PlaceResult} */
    check(item, others) {
      const polygon = footprint(item);
      const obstacles = others.map(footprint);
      /** @type {Finding[]} */
      const findings = [];
      const outside = checkWalls(polygon);
      if (outside) findings.push(outside);
      let deepest = -FLOAT_NOISE_CM;
      let other = -1;
      obstacles.forEach((obstacle, i) => {
        if (others[i].z >= item.z + item.body.h.cm || item.z >= others[i].z + others[i].body.h.cm) return;
        const gap = separation(polygon, obstacle);
        if (gap < deepest) [deepest, other] = [gap, i];
      });
      if (other >= 0) {
        findings.push({ code: 'overlap', verdict: 'no_fit', other, rest: { nominal: deepest, min: deepest, max: deepest, decisive: '' } });
      }
      const standing = checkStanding(item, polygon);
      const erect = checkErecting(item, obstacles);
      const { findings: doors, blockedWindows } = checkOpenings(item, polygon);
      findings.push(standing, ...doors);
      if (erect) findings.push(erect);
      if (!outside) findings.push(...checkGaps(item, others));

      const finding = worst(findings);
      return {
        verdict: finding.verdict,
        finding,
        erecting: erect && 'erecting' in erect ? erect.erecting : null,
        blockedWindows,
        blockedFront: checkFront(item, others, obstacles),
      };
    },
  };
}

const SEVERITY = /** @type {const} */ (['no_fit', 'remeasure', null, 'tight', 'fits']);

/** Das schlechteste Urteil zählt. Bei Gleichstand das erste, bei „passt“ die knappste Höhe. @param {Finding[]} findings */
function worst(findings) {
  const rank = (/** @type {Finding} */ { verdict }) => SEVERITY.indexOf(verdict);
  const lowest = Math.min(...findings.map(rank));
  const same = findings.filter((finding) => rank(finding) === lowest);
  return lowest < SEVERITY.indexOf('fits') ? same[0] : same.find(({ code }) => code === 'erect') ?? same[0];
}
