/** Where the sun (or moon) stands over someone's city (pure; unit-tested in sun.test.ts). */
const DAY = 86_400_000;
const J2000 = Date.UTC(2000, 0, 1, 12);
const rad = Math.PI / 180;
const sin = (deg: number) => Math.sin(deg * rad);
const cos = (deg: number) => Math.cos(deg * rad);

export type Sky = {
  /** The sun is up. */
  day: boolean;
  /** 0 → 1 from sunrise to sunset, or from sunset to sunrise at night. */
  progress: number;
};

/** Low-precision solar equations (a minute or two off): plenty for a dot on an arc. */
export function skyAt(lat: number, lng: number, now: number): Sky {
  const cycle = Math.round((now - J2000) / DAY + lng / 360);
  const noon = cycle - lng / 360;
  const anomaly = 357.5291 + 0.98560028 * noon;
  const longitude = anomaly + 1.9148 * sin(anomaly) + 0.02 * sin(2 * anomaly) + 282.9372;
  const transit = J2000 + (noon + 0.0053 * sin(anomaly) - 0.0069 * sin(2 * longitude)) * DAY;
  const sinDec = sin(longitude) * sin(23.44);
  const cosHour = (sin(-0.833) - sin(lat) * sinDec) / (cos(lat) * Math.sqrt(1 - sinDec ** 2));
  // Beyond ±1 the sun doesn't set (or rise) that day: half the day either side of noon (or midnight).
  const half = (Math.acos(Math.min(1, Math.max(-1, cosHour))) / (2 * Math.PI)) * DAY;
  const sinceNoon = now - transit;
  if (Math.abs(sinceNoon) <= half && half > 0) return { day: true, progress: (sinceNoon + half) / (2 * half) };
  const sinceSunset = (sinceNoon - half + DAY) % DAY;
  return { day: false, progress: Math.min(1, sinceSunset / (DAY - 2 * half)) };
}
