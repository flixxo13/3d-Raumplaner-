const RAD = Math.PI / 180;

/**
 * Sonnenstand in Grad. Näherungsformel aus dem Astronomical Almanac, für 1950 bis 2050.
 * Ohne Lichtbrechung in der Luft: Knapp über dem Horizont steht die echte Sonne bis zu 0,6° höher.
 *
 * @param {Date} instant @param {number} latDeg @param {number} lonDeg östlich positiv
 * @returns {{ elevation: number, azimuth: number }} Azimut ab Norden im Uhrzeigersinn
 */
export function sunPosition(instant, latDeg, lonDeg) {
  const days = instant.getTime() / 86_400_000 - 10_957.5; // seit 1.1.2000, 12 Uhr UTC
  const meanLongitude = 280.46 + 0.9856474 * days;
  const anomaly = (357.528 + 0.9856003 * days) * RAD;
  const longitude = (meanLongitude + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RAD;
  const tilt = (23.439 - 0.0000004 * days) * RAD;

  const declination = Math.asin(Math.sin(tilt) * Math.sin(longitude));
  const rightAscension = Math.atan2(Math.cos(tilt) * Math.sin(longitude), Math.cos(longitude));
  const siderealDeg = 280.46061837 + 360.98564736629 * days + lonDeg;
  const hourAngle = siderealDeg * RAD - rightAscension;
  const lat = latDeg * RAD;

  const elevation = Math.asin(
    Math.sin(lat) * Math.sin(declination) + Math.cos(lat) * Math.cos(declination) * Math.cos(hourAngle),
  );
  const azimuth = Math.atan2(
    -Math.sin(hourAngle),
    Math.tan(declination) * Math.cos(lat) - Math.sin(lat) * Math.cos(hourAngle),
  );
  return { elevation: elevation / RAD, azimuth: (azimuth / RAD + 360) % 360 };
}

/**
 * Richtung zur Sonne im Grundriss (x rechts, y unten, z oben), Länge 1.
 * @param {{ elevation: number, azimuth: number }} sun
 * @param {number} northDeg Himmelsrichtung von „oben“ im Grundriss
 * @returns {[number, number, number]}
 */
export function sunDirection({ elevation, azimuth }, northDeg) {
  const turn = (azimuth - northDeg) * RAD;
  const flat = Math.cos(elevation * RAD);
  return [flat * Math.sin(turn), -flat * Math.cos(turn), Math.sin(elevation * RAD)];
}
