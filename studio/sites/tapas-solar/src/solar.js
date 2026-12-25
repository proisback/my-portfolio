// Sun position and a simplified panel-output model for Pune (18.52 N).
// Plain astronomy plus an illustrative cloud factor per month. Shared by the
// SVG diagram, the generation curve and the 3D scene.
const RAD = Math.PI / 180;
export const LAT = 18.52;
export const PANEL_TILT = 15; // degrees, facing due south
export const LONGITUDE = 73.86; // Pune, degrees east
export const STD_MERIDIAN = 82.5; // Indian Standard Time
export const DAY_START = 5.5;
export const DAY_END = 19.5;

// day: mid-month day of year. clear: illustrative share of clear-sky output.
export const MONTHS = [
  { name: 'January', short: 'Jan', day: 17, clear: 0.9 },
  { name: 'February', short: 'Feb', day: 47, clear: 0.92 },
  { name: 'March', short: 'Mar', day: 75, clear: 0.92 },
  { name: 'April', short: 'Apr', day: 105, clear: 0.9 },
  { name: 'May', short: 'May', day: 135, clear: 0.84 },
  { name: 'June', short: 'Jun', day: 162, clear: 0.55 },
  { name: 'July', short: 'Jul', day: 198, clear: 0.4 },
  { name: 'August', short: 'Aug', day: 228, clear: 0.42 },
  { name: 'September', short: 'Sep', day: 258, clear: 0.6 },
  { name: 'October', short: 'Oct', day: 288, clear: 0.8 },
  { name: 'November', short: 'Nov', day: 318, clear: 0.87 },
  { name: 'December', short: 'Dec', day: 344, clear: 0.88 },
];

export function declination(day) {
  return 23.44 * Math.sin(RAD * (360 / 365) * (284 + day));
}

// Hours by which the IST clock runs ahead of the sun in Pune on a given day:
// the longitude gap to the IST meridian (4 minutes per degree) less the
// equation of time. About 0.3 h in November, 0.8 h in February.
export function clockOffset(day) {
  const B = RAD * (360 / 364) * (day - 81);
  const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  return ((STD_MERIDIAN - LONGITUDE) * 4 - eot) / 60;
}
export const solarNoon = (day) => 12 + clockOffset(day);

// hour is IST clock time. Returns altitude and azimuth in degrees. Azimuth is
// clockwise from north.
export function sunPosition(day, hour) {
  const d = declination(day) * RAD;
  const p = LAT * RAD;
  const h = (hour - clockOffset(day) - 12) * 15 * RAD;
  const sinAlt = Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(h);
  const alt = Math.asin(sinAlt);
  const az = Math.atan2(Math.sin(h), Math.cos(h) * Math.sin(p) - Math.tan(d) * Math.cos(p));
  return { alt: alt / RAD, az: (az / RAD + 180 + 360) % 360 };
}

// Unit vector pointing at the sun. x east, y up, z south.
export function sunVector(day, hour) {
  const { alt, az } = sunPosition(day, hour);
  const a = alt * RAD;
  const z = az * RAD;
  return { x: Math.cos(a) * Math.sin(z), y: Math.sin(a), z: -Math.cos(a) * Math.cos(z), alt, az };
}

// Output as a share of rated power (0 to about 0.8) for a panel tilted
// PANEL_TILT degrees to the south. Clear-sky beam through a simple air-mass
// model, a small diffuse term, an 80 percent system ratio, then the month's
// cloud factor.
export function panelOutput(monthIndex, hour) {
  const m = MONTHS[monthIndex];
  const { alt, az } = sunPosition(m.day, hour);
  if (alt <= 0.5) return 0;
  const a = alt * RAD;
  const b = PANEL_TILT * RAD;
  const cosInc = Math.sin(a) * Math.cos(b) + Math.cos(a) * Math.sin(b) * Math.cos((az - 180) * RAD);
  const airMass = 1 / (Math.sin(a) + 0.50572 * Math.pow(alt + 6.07995, -1.6364));
  const beam = 1.353 * Math.pow(0.7, Math.pow(airMass, 0.678));
  const plane = beam * Math.max(cosInc, 0) + 0.1 * beam;
  return Math.max(0, plane * 0.8 * m.clear);
}

// kWh per installed kW over one day of the given month.
export function dailyYield(monthIndex) {
  const step = 0.1;
  let sum = 0;
  for (let h = DAY_START; h <= DAY_END; h += step) sum += panelOutput(monthIndex, h) * step;
  return sum;
}

export function yearAverageYield() {
  let sum = 0;
  for (let i = 0; i < 12; i += 1) sum += dailyYield(i);
  return sum / 12;
}

export function sunriseSunset(day) {
  const d = declination(day) * RAD;
  const p = LAT * RAD;
  const half = Math.acos(-Math.tan(p) * Math.tan(d)) / RAD / 15;
  const noon = solarNoon(day);
  return { rise: noon - half, set: noon + half };
}

export function compass(az) {
  return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(az / 45) % 8];
}

export function clock(hour) {
  const total = Math.round(hour * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
