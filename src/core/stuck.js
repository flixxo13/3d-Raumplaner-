import { createPlaceCheck, footprint, rearOf } from './place.js';
import { radiatorSpots } from './radiator.js';
import { cutBox, innerWalls, lowestAt, nominalPlanes, wallFrame } from './room.js';
import { boundsOf, clip, intersection, rectangle } from './shape.js';

/**
 * Welche Möbel stecken irgendwo drin, und wo? Nur, was sicher nicht passt, wie beim Urteil „Passt nicht“.
 *
 * @typedef {import('./place.js').Placed} Placed
 * @typedef {import('./place.js').Finding} Finding
 * @typedef {import('./shape.js').Polygon} Polygon
 * @typedef {{ finding: Finding, at: [number, number, number] }} Clash `at`: Stelle für die Beschriftung, in cm
 * @typedef {{ stuck: number[], clashes: Clash[] }} Stuck Nummern der Möbel. Stecken zwei ineinander, zählt das als eine Stelle
 */

/** So nah an der engsten Stelle zählt eine Ecke noch dazu, in cm. */
const SAME_CM = 1;

/** Mitte einer Fläche. @param {Polygon} polygon @returns {[number, number]} */
function middleOf(polygon) {
  const { x0, x1, y0, y1 } = boundsOf(polygon);
  return [(x0 + x1) / 2, (y0 + y1) / 2];
}

/** @param {Placed} item */
const topOf = ({ z, body }) => z + body.h.cm;

/** @param {import('./room.js').Room} room @param {import('./room.js').Size} size @param {Placed[]} items @returns {Stuck} */
export function findStuck(room, size, items) {
  const check = createPlaceCheck(room, size);
  const planes = nominalPlanes(room, size);
  const found = items.map((item, i) => check.stuck(item, items.filter((_, k) => k !== i)));
  /** Nummer des Möbels, in dem dieses steckt. @param {number} i */
  const partnerOf = (i) => {
    const finding = found[i];
    if (finding?.code !== 'overlap') return -1;
    return finding.other < i ? finding.other : finding.other + 1;
  };

  /** @param {Finding} finding @param {number} i @returns {[number, number, number]} */
  function placeOf(finding, i) {
    const item = items[i];
    const own = footprint(item);
    /** Mitte der gemeinsamen Fläche. Berühren sich beide nur in Rundungen, die Mitte des Möbels. @param {Polygon} shared @param {number} z @returns {[number, number, number]} */
    const over = (shared, z) => [...middleOf(shared.length ? shared : own), z];
    if (finding.code === 'overlap') {
      const other = items[partnerOf(i)];
      return over(intersection(own, footprint(other)), Math.min(topOf(item), topOf(other)));
    }
    if (finding.code === 'radiator') {
      const spot = radiatorSpots(room, size).find(({ id }) => id === finding.opening);
      if (!spot) return over(own, topOf(item));
      const { width, depth, sill, height } = spot.radiator;
      return over(intersection(own, rectangle(spot.x, spot.y, width.cm, depth.cm, spot.rot)), Math.min(topOf(item), sill.cm + height.cm));
    }
    if (finding.code === 'outside') {
      if (size.cut && innerWalls(size).includes(finding.wall)) {
        const { x0, y0, x1, y1 } = cutBox({ ...size, cut: size.cut });
        return over(intersection(own, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), topOf(item));
      }
      const { start, inward } = wallFrame(size, finding.wall);
      return over(clip(own, -inward[0], -inward[1], inward[0] * start[0] + inward[1] * start[1]), topOf(item));
    }
    // Decke: dort, wo das Möbel am weitesten hineinragt.
    const { low } = item.body;
    const corners = [
      ...rearOf(item).map((point) => ({ point, z: topOf(item) })),
      ...(low ? own.map((point) => ({ point, z: item.z + low.h.cm })) : []),
    ].map(({ point, z }) => ({ point, z, air: lowestAt(planes, point[0], point[1]) - z }));
    const least = Math.min(...corners.map(({ air }) => air));
    const lowest = corners.filter(({ air }) => air < least + SAME_CM);
    return over(lowest.map(({ point }) => point), lowest[0].z);
  }

  /** @type {Clash[]} */
  const clashes = [];
  found.forEach((finding, i) => {
    if (!finding) return;
    const partner = partnerOf(i);
    // Der Nachbar hat dieselbe Stelle schon gemeldet.
    if (partner >= 0 && partner < i && partnerOf(partner) === i) return;
    clashes.push({ finding, at: placeOf(finding, i) });
  });
  return { stuck: found.flatMap((finding, i) => (finding ? [i] : [])), clashes };
}
