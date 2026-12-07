// Offline prayer times: standard astronomical formulas (sun position, hour angles), no network needed.
const PT_METHODS = {
  1: { f: 18, i: 18 },        // University of Islamic Sciences, Karachi
  2: { f: 15, i: 15 },        // ISNA
  3: { f: 18, i: 17 },        // Muslim World League
  4: { f: 18.5, imin: 90 },   // Umm al-Qura
  5: { f: 19.5, i: 17.5 }     // Egyptian General Authority
};

const _rad = d => (d * Math.PI) / 180, _deg = r => (r * 180) / Math.PI;
const _sin = d => Math.sin(_rad(d)), _cos = d => Math.cos(_rad(d)), _tan = d => Math.tan(_rad(d));
const _asin = x => _deg(Math.asin(x)), _acos = x => _deg(Math.acos(x)), _acot = x => _deg(Math.atan(1 / x));
const _fix = (a, m) => a - m * Math.floor(a / m);

function _sunPos(jd) {
  const D = jd - 2451545.0;
  const g = _fix(357.529 + 0.98560028 * D, 360);
  const q = _fix(280.459 + 0.98564736 * D, 360);
  const L = _fix(q + 1.915 * _sin(g) + 0.02 * _sin(2 * g), 360);
  const e = 23.439 - 0.00000036 * D;
  const RA = _fix(_deg(Math.atan2(_cos(e) * _sin(L), _cos(L))) / 15, 24);
  return { decl: _asin(_sin(e) * _sin(L)), eqt: q / 15 - RA };
}

// date = a local calendar date. Returns { Fajr, Sunrise, Dhuhr, Asr, Maghrib, Isha } as timestamps (ms).
function computeTimes(date, lat, lng, method, school) {
  const M = PT_METHODS[method] || PT_METHODS[1];
  const base = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const jDate = base / 864e5 + 2440587.5 - lng / 360;
  const sun = h => _sunPos(jDate + h / 24);
  const midDay = h => _fix(12 - sun(h).eqt, 24);
  const angleTime = (angle, h, ccw) => {
    const decl = sun(h).decl;
    const term = (-_sin(angle) - _sin(decl) * _sin(lat)) / (_cos(decl) * _cos(lat));
    return midDay(h) + ((ccw ? -1 : 1) * _acos(term)) / 15;
  };
  const asrTime = h => {
    const decl = sun(h).decl;
    return angleTime(-_acot((school === 1 ? 2 : 1) + _tan(Math.abs(lat - decl))), h, false);
  };
  let t = { fajr: 5, sunrise: 6, dhuhr: 12, asr: 13, sunset: 18, isha: 18 };
  for (let i = 0; i < 2; i++) {
    const sunrise = angleTime(0.833, t.sunrise, true), sunset = angleTime(0.833, t.sunset, false);
    const night = sunrise + 24 - sunset;
    let fajr = angleTime(M.f, t.fajr, true);
    if (!isFinite(fajr)) fajr = sunrise - night / 7;   // very high latitudes: one-seventh of the night
    let isha = M.imin ? sunset + M.imin / 60 : angleTime(M.i, t.isha, false);
    if (!isFinite(isha)) isha = sunset + night / 7;
    t = { fajr, sunrise, dhuhr: midDay(t.dhuhr), asr: asrTime(t.asr), sunset, isha };
  }
  const ms = h => base + (h - lng / 15) * 36e5;
  return { Fajr: ms(t.fajr), Sunrise: ms(t.sunrise), Dhuhr: ms(t.dhuhr) + 60000, Asr: ms(t.asr), Maghrib: ms(t.sunset), Isha: ms(t.isha) };
}
