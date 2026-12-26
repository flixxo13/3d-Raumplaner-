/** @typedef {[number, number, number]} Rgb lineares Licht */

/** @param {number} from @param {number} to @param {number} value */
function smooth(from, to, value) {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/** @param {Rgb} a @param {Rgb} b @param {number} t @returns {Rgb} */
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** @param {Rgb} color @param {number} gain @returns {Rgb} */
const scale = (color, gain) => [color[0] * gain, color[1] * gain, color[2] * gain];

/** @type {Rgb} */ const SUN_LOW = [1, 0.46, 0.17];
/** @type {Rgb} */ const SUN_HIGH = [1, 0.9, 0.76];
/** @type {Rgb} */ const SKY_DAY = [0.86, 0.95, 1.08];
/** @type {Rgb} */ const SKY_LOW_SUN = [0.98, 0.86, 0.86];
/** @type {Rgb} */ const SKY_DUSK = [0.4, 0.55, 1];
/** @type {Rgb} */ const LAMP = [1, 0.7, 0.42];

// Stärken im Verhältnis zum Tageshimmel (1). Nach Augenmaß gewählt, keine Messwerte.
const SUN_GAIN = 8;
const NIGHT_GAIN = 0.03;
const LAMP_GAIN = 0.3;
/** So viel dunkler als sein Licht im Zimmer wirkt der Nachthimmel im Fenster. */
const NIGHT_VIEW = 0.16;

/**
 * Einziger Ort, der das wirksame Licht berechnet.
 * @param {number} elevation Sonnenhöhe in Grad @param {boolean} lampOn
 */
export function resolveLight(elevation, lampOn) {
  const day = smooth(-7, 14, elevation);
  const skyColor = mix(mix(SKY_DUSK, SKY_LOW_SUN, smooth(-5, 3, elevation)), SKY_DAY, smooth(4, 22, elevation));
  return {
    sun: scale(mix(SUN_LOW, SUN_HIGH, smooth(0, 32, elevation)), SUN_GAIN * smooth(-0.5, 14, elevation)),
    sky: scale(skyColor, NIGHT_GAIN + day),
    /** Himmel, wie man ihn durch das Fenster sieht. */
    view: scale(skyColor, NIGHT_GAIN * NIGHT_VIEW + day),
    lamp: scale(LAMP, lampOn ? LAMP_GAIN : 0),
  };
}

/**
 * Belichtung wie beim Auge: gleicht Helligkeit nur teilweise aus, damit die Nacht dunkel bleibt.
 * @param {number} meanLight mittlere Beleuchtung im Raum
 */
export function exposureFor(meanLight) {
  return 1.85 / Math.sqrt(meanLight + 0.004);
}

/** So viel Licht hat das Musterzimmer tagsüber im Mittel. Darauf sind Glanz und Belichtung abgestimmt. */
const WELL_LIT = 0.24;

/**
 * Belichtung im eigenen Zimmer. Wie im Musterzimmer, aber nie so dunkel, dass man nicht mehr planen kann:
 * nachts ein schwaches Restlicht, am Tag mehr. Am Tag gleicht sie außerdem stärker aus, sonst wirken weiße Möbel in
 * einem Nordzimmer grau.
 * @param {number} meanLight mittlere Beleuchtung im Raum @param {number} day 0 Nacht, 1 heller Tag
 */
export function planningExposure(meanLight, day) {
  const light = Math.max(meanLight, 1e-6);
  const daytime = Math.min(1, Math.max(0, day));
  const level = light * exposureFor(light) * (WELL_LIT / light) ** (0.15 * daytime);
  const least = 0.12 + 0.18 * daytime;
  return Math.hypot(level, least) / light;
}

/**
 * Wie stark die Aussicht im Fenster gedämpft wird. Die Belichtung hebt ein dunkles Zimmer an, der Himmel soll dabei
 * aussehen wie aus einem gut beleuchteten: nachts dunkel, am Tag mit erkennbarer Landschaft.
 * @param {number} exposure Belichtung des Bildes @param {number} sky Himmelslicht @returns {number} höchstens 1
 */
export const outsideDimming = (exposure, sky) => Math.min(1, exposureFor(WELL_LIT * sky) / exposure);

/**
 * Wie stark das Leuchten des geschlossenen Rollos gedämpft wird. Im dunklen Zimmer wäre der Stoff sonst eine weiße
 * Fläche: Er soll heller sein als die Wand, aber als Stoff zu erkennen.
 * @param {number} exposure Belichtung des Bildes @param {number} glow Leuchten des Stoffs @param {number} sky Himmelslicht
 */
export const clothDimming = (exposure, glow, sky) => 1 / (1 + (glow * exposure) / (0.04 + 0.5 * Math.min(1, sky)));

/**
 * Stärke der Umgebung, die sich in Flächen spiegelt. Sie hängt am Licht im Zimmer: Sonst überstrahlt sie bei kleinen
 * oder abgewandten Fenstern alles, weil dann länger belichtet wird.
 * @param {number} meanLight @param {number} sky Himmelslicht
 */
export const reflectionStrength = (meanLight, sky) => 0.55 * Math.min(sky, meanLight / WELL_LIT);
