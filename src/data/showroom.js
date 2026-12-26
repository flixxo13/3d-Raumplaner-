/**
 * Das feste Musterzimmer. Alle Maße in cm, Koordinaten wie im Datenvertrag:
 * x nach rechts, y nach unten, z ab Boden. Wand 0 liegt bei y = 0, danach im Uhrzeigersinn.
 *
 * Bewusst getrennt vom Datenvertrag v1: Fenster, Lampen und Möbelformen sind dort noch nicht festgelegt.
 *
 * @typedef {[number, number, number]} Vec3
 * @typedef {'oak' | 'white' | 'cream' | 'linen' | 'sage' | 'ochre' | 'wool' | 'metal' | 'clay' | 'leaf' | 'art' | 'shade' | 'bookRed' | 'bookBlue'} Look
 * @typedef {'box' | 'soft' | 'cylinder' | 'shade' | 'plant'} Shape
 * @typedef {{
 *   at: Vec3, size: Vec3, look: Look,
 *   shape?: Shape, round?: number, wrinkle?: number,
 *   open?: boolean,
 * }} Part `at` ist die Ecke mit den kleinsten Werten. `open`: hält in der Lichtrechnung kein Licht auf.
 * @typedef {{ name: string, wall?: number, parts: Part[] }} Piece `wall`: steht oder hängt an dieser Wand und wird mit ihr ausgeblendet
 */

/** Ein heller Frühlingstag, an dem morgens und abends Sonne zu sehen ist. Ort: grob die Mitte Deutschlands. */
export const DAY = { year: 2026, month: 4, day: 21, utcOffsetHours: 2, latDeg: 51, lonDeg: 10 };

/** @param {number} minutes Uhrzeit in Minuten seit Mitternacht */
export function instantAt(minutes) {
  return new Date(Date.UTC(DAY.year, DAY.month - 1, DAY.day, 0, minutes - DAY.utcOffsetHours * 60));
}

export const ROOM = {
  size: /** @type {Vec3} */ ([400, 350, 250]),
  /** Himmelsrichtung von „oben“ im Grundriss: Das Fenster zeigt nach Südwesten. */
  northDeg: 215,
  /** Fenster in Wand 0. `depth`: So tief sitzt das Glas in der Wand. */
  window: { x0: 120, x1: 285, z0: 85, z1: 225, depth: 16 },
};

/** Mitte des Leuchtmittels der Stehlampe. */
export const LAMP_AT = /** @type {Vec3} */ ([368, 34, 143]);

/** Schrank 150 × 60 × 236 mit drei Türen. @returns {Part[]} */
function wardrobe() {
  /** @type {Part[]} */
  const parts = [{ at: [342, 190, 0], size: [58, 150, 236], look: 'white' }];
  for (let i = 0; i < 3; i++) {
    parts.push({ at: [340, 190.4 + i * 50, 7], size: [2, 49.2, 228], look: 'white', round: 0.4, open: true });
    parts.push({ at: [337.6, i === 1 ? 234 : 193.5 + i * 50 + (i === 0 ? 41 : 0), 92], size: [2.4, 1.4, 34], look: 'metal', round: 0.5, open: true });
  }
  return parts;
}

/** @returns {Part[]} */
function radiator() {
  /** @type {Part[]} */
  const parts = [{ at: [140, 4, 14], size: [125, 5, 58], look: 'white', round: 1.5 }];
  for (let i = 0; i < 25; i++) {
    parts.push({ at: [141.2 + i * 5, 9, 16], size: [2.6, 1.6, 54], look: 'white', round: 0.7, open: true });
  }
  return parts;
}

/** @param {number} x @param {number} y @param {number} height @param {number} thickness @returns {Part} */
const leg = (x, y, height, thickness = 4) => ({
  at: [x, y, 0], size: [thickness, thickness, height], look: 'oak', round: 0.8, open: true,
});

/** @type {Record<string, Piece>} */
export const PIECES = {
  bed: {
    name: 'Bett 160 × 200',
    parts: [
      leg(8, 98, 14, 6), leg(8, 256, 14, 6), leg(200, 98, 14, 6), leg(200, 256, 14, 6),
      { at: [2, 94, 14], size: [5, 172, 82], look: 'oak', round: 1.5 },
      { at: [7, 94, 14], size: [203, 172, 16], look: 'oak', round: 1.5 },
      { at: [8, 100, 30], size: [200, 160, 18], look: 'cream', shape: 'soft', round: 5 },
      { at: [70, 94, 34], size: [142, 172, 21], look: 'linen', shape: 'soft', round: 7, wrinkle: 1.6 },
      { at: [150, 92.5, 35], size: [46, 175, 23], look: 'sage', shape: 'soft', round: 7, wrinkle: 1.2, open: true },
      { at: [12, 104, 47], size: [48, 72, 17], look: 'cream', shape: 'soft', round: 8.5, wrinkle: 1 },
      { at: [12, 184, 47], size: [48, 72, 17], look: 'cream', shape: 'soft', round: 8.5, wrinkle: 1 },
    ],
  },
  nightstand: {
    name: 'Nachttisch',
    parts: [
      leg(5, 47, 18, 3), leg(5, 81, 18, 3), leg(36, 47, 18, 3), leg(36, 81, 18, 3),
      { at: [3, 45, 18], size: [38, 41, 30], look: 'oak', round: 1 },
      { at: [41, 46.5, 20], size: [1.6, 38, 26], look: 'white', round: 0.5, open: true },
      { at: [42.6, 62, 32], size: [1.8, 7, 1.4], look: 'metal', round: 0.5, open: true },
      { at: [12, 56, 48], size: [15, 21, 2.6], look: 'bookBlue', round: 0.3, open: true },
      { at: [13, 57, 50.6], size: [13, 19, 2.2], look: 'bookRed', round: 0.3, open: true },
    ],
  },
  wardrobe: { name: 'Schrank 150 × 60 × 236', wall: 1, parts: wardrobe() },
  armchair: {
    name: 'Sessel',
    parts: [
      leg(302, 62, 16), leg(302, 122, 16), leg(364, 62, 16), leg(364, 122, 16),
      { at: [298, 58, 16], size: [76, 72, 14], look: 'ochre', shape: 'soft', round: 4 },
      { at: [298, 70, 29], size: [60, 48, 15], look: 'ochre', shape: 'soft', round: 5, wrinkle: 0.5 },
      { at: [356, 60, 26], size: [18, 68, 54], look: 'ochre', shape: 'soft', round: 7, wrinkle: 0.4 },
      { at: [298, 58, 26], size: [72, 12, 30], look: 'ochre', shape: 'soft', round: 5 },
      { at: [298, 118, 26], size: [72, 12, 30], look: 'ochre', shape: 'soft', round: 5 },
    ],
  },
  floorLamp: {
    name: 'Stehlampe',
    parts: [
      { at: [353, 19, 0], size: [30, 30, 2.4], look: 'metal', shape: 'cylinder', open: true },
      { at: [367, 33, 2], size: [2, 2, 134], look: 'metal', shape: 'cylinder', open: true },
      { at: [348, 14, 129], size: [40, 40, 28], look: 'shade', shape: 'shade', open: true },
    ],
  },
  rug: {
    name: 'Teppich',
    parts: [{ at: [150, 66, 0], size: [140, 226, 1.4], look: 'wool', round: 0.6 }],
  },
  plant: {
    name: 'Zimmerpflanze',
    parts: [
      { at: [50, 12, 0], size: [32, 32, 30], look: 'clay', shape: 'cylinder' },
      { at: [31, 1, 28], size: [70, 66, 88], look: 'leaf', shape: 'plant', open: true },
    ],
  },
  radiator: { name: 'Heizkörper', wall: 0, parts: radiator() },
  sill: {
    name: 'Fensterbank',
    wall: 0,
    parts: [{ at: [114, -14, 83.6], size: [177, 20, 2.4], look: 'white', round: 0.6, open: true }],
  },
  door: {
    name: 'Zimmertür',
    wall: 2,
    parts: [
      { at: [228, 347, 0], size: [98, 3, 210], look: 'white', round: 0.6 },
      { at: [235, 345.6, 0.6], size: [84, 1.6, 202], look: 'white', round: 0.5, open: true },
      { at: [240, 340, 104], size: [12, 1.6, 1.8], look: 'metal', round: 0.7, open: true },
      { at: [240, 341, 104], size: [1.8, 5, 1.8], look: 'metal', round: 0.7, open: true },
    ],
  },
  picture: {
    name: 'Bild',
    wall: 3,
    parts: [
      { at: [0, 130, 128], size: [2.4, 100, 70], look: 'oak', round: 0.4, open: true },
      { at: [2.4, 133, 131], size: [0.3, 94, 64], look: 'art', open: true },
    ],
  },
  skirting0: { name: 'Fußleiste', wall: 0, parts: [{ at: [0, 0, 0], size: [400, 1.4, 7], look: 'white', round: 0.4, open: true }] },
  skirting1: { name: 'Fußleiste', wall: 1, parts: [{ at: [398.6, 0, 0], size: [1.4, 350, 7], look: 'white', round: 0.4, open: true }] },
  skirting2a: { name: 'Fußleiste', wall: 2, parts: [{ at: [0, 348.6, 0], size: [228, 1.4, 7], look: 'white', round: 0.4, open: true }] },
  skirting2b: { name: 'Fußleiste', wall: 2, parts: [{ at: [326, 348.6, 0], size: [74, 1.4, 7], look: 'white', round: 0.4, open: true }] },
  skirting3: { name: 'Fußleiste', wall: 3, parts: [{ at: [0, 0, 0], size: [1.4, 350, 7], look: 'white', round: 0.4, open: true }] },
};

/**
 * Weiche Schatten direkt unter Möbeln: Grundfläche und Stärke.
 * @type {{ x0: number, y0: number, x1: number, y1: number, spread: number, strength: number, wall?: number }[]}
 */
export const CONTACTS = [
  { x0: 4, y0: 96, x1: 208, y1: 264, spread: 14, strength: 0.42 },
  { x0: 4, y0: 46, x1: 40, y1: 85, spread: 8, strength: 0.35 },
  { x0: 340, y0: 190, x1: 400, y1: 340, spread: 9, strength: 0.6, wall: 1 },
  { x0: 300, y0: 60, x1: 373, y1: 129, spread: 10, strength: 0.42 },
  { x0: 355, y0: 21, x1: 381, y1: 47, spread: 5, strength: 0.5 },
  { x0: 53, y0: 15, x1: 79, y1: 41, spread: 6, strength: 0.6 },
];

/** Anteil des zurückgeworfenen Lichts je Oberfläche, linear. */
export const ALBEDO = /** @type {Record<Look | 'floor' | 'wall' | 'ceiling', Vec3>} */ ({
  floor: [0.42, 0.27, 0.16],
  wall: [0.79, 0.76, 0.71],
  ceiling: [0.86, 0.85, 0.83],
  oak: [0.47, 0.31, 0.18],
  white: [0.8, 0.79, 0.77],
  cream: [0.76, 0.71, 0.63],
  linen: [0.7, 0.66, 0.59],
  sage: [0.2, 0.26, 0.2],
  ochre: [0.5, 0.27, 0.09],
  wool: [0.58, 0.52, 0.44],
  metal: [0.05, 0.047, 0.043],
  clay: [0.62, 0.55, 0.48],
  leaf: [0.07, 0.15, 0.05],
  art: [0.6, 0.5, 0.4],
  shade: [0.75, 0.68, 0.56],
  bookRed: [0.42, 0.12, 0.08],
  bookBlue: [0.08, 0.15, 0.24],
});
