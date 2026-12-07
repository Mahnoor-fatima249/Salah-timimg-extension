const PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
const DEFAULTS = {
  lang: 'en', source: 'offline',
  city: 'Gujrat', country: 'Pakistan', lat: 32.5742, lng: 74.0754, hijriAdjust: -1,
  method: 1, school: 1, notify: true, azan: true, volume: 0.8, hour12: true,
  azanDefault: '', azanFajr: 'same',
  offsets: { Fajr: 0, Dhuhr: 0, Asr: 0, Maghrib: 0, Isha: 0 },
  jamaat: { Fajr: '', Dhuhr: '', Asr: '', Maghrib: '', Isha: '' }, jamaatRemind: 10,
  breakWin: true, muteTabs: false, preMin: 10,
  alerts: { Fajr: true, Dhuhr: true, Asr: true, Maghrib: true, Isha: true },
  nafl: { Tahajjud: false, Ishraq: false, Duha: false }, fastRemind: true, showDays: true
};

async function getSettings() {
  return chrome.storage.sync.get(DEFAULTS);
}

function ddmmyyyy(d) {
  const p = n => String(n).padStart(2, '0');
  return `${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()}`;
}

// One day of prayer times. Offline (default): calculated here. Online: downloaded from the Aladhan service and cached.
async function getDay(date, s) {
  const h = hijriOf(date, s.hijriAdjust);
  const hij = { hd: h.d, hm: h.m, hy: h.y };
  if (s.source !== 'online') {
    return { times: computeTimes(date, s.lat, s.lng, s.method, s.school), lat: s.lat, lng: s.lng, ...hij };
  }
  const key = ['v3', s.city, s.country, s.method, s.school, ddmmyyyy(date)].join('|');
  const { cache = {} } = await chrome.storage.local.get('cache');
  if (cache[key]) return { ...cache[key], ...hij };

  const url = `https://api.aladhan.com/v1/timingsByCity/${ddmmyyyy(date)}?city=${encodeURIComponent(s.city)}&country=${encodeURIComponent(s.country)}&method=${s.method}&school=${s.school}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Prayer API error ' + res.status);
  const json = await res.json();
  const tm = json.data.timings, meta = json.data.meta || {};
  const day = { times: {}, lat: parseFloat(meta.latitude), lng: parseFloat(meta.longitude) };
  for (const k of ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']) {
    const [hh, mm] = tm[k].slice(0, 5).split(':').map(Number);
    const dt = new Date(date);
    dt.setHours(hh, mm, 0, 0);
    day.times[k] = dt.getTime();
  }
  const fresh = {};
  for (const [k, v] of Object.entries(cache)) {
    if (Math.abs(Date.now() - v.times.Fajr) < 3 * 864e5) fresh[k] = v;
  }
  fresh[key] = day;
  await chrome.storage.local.set({ cache: fresh });
  return { ...day, ...hij };
}

// Match your local mosque: +/- minutes for each prayer.
function withOffsets(day, s) {
  const off = s.offsets || {};
  const times = { ...day.times };
  for (const n of PRAYERS) times[n] += (off[n] || 0) * 60000;
  return { ...day, times };
}

// Jamaat time for each prayer: "15" = 15 minutes after azan, "5:45" = a fixed time. Returns ms or null.
function jamaatTimes(times, s) {
  const out = {};
  for (const p of PRAYERS) {
    out[p] = null;
    const v = String((s.jamaat || {})[p] || '').trim();
    if (!v) continue;
    if (/^\d{1,3}$/.test(v)) {
      const m = parseInt(v, 10);
      if (m > 0) out[p] = times[p] + m * 60000;
    } else {
      const mm = v.match(/^(\d{1,2}):(\d{2})$/);
      if (mm) {
        const d = new Date(times[p]);
        d.setHours(+mm[1], +mm[2], 0, 0);
        let ms = d.getTime();
        if (ms < times[p] - 6 * 36e5) ms += 12 * 36e5;   // "8:00" after Maghrib means 8 PM
        out[p] = ms;
      }
    }
  }
  return out;
}

// Voluntary prayers: Tahajjud (last third of the night), Ishraq (20 minutes after sunrise), Chasht/Duha (mid-morning).
function computeNafl(today, tomorrow) {
  const DAY = 864e5, t = today.times, tm = tomorrow.times;
  const tahTonight = tm.Fajr - (tm.Fajr - t.Maghrib) / 3;
  const tahLast = t.Fajr - (t.Fajr - (t.Maghrib - DAY)) / 3;
  return {
    events: [
      { name: 'Tahajjud', time: tahLast }, { name: 'Tahajjud', time: tahTonight },
      { name: 'Ishraq', time: t.Sunrise + 20 * 60000 }, { name: 'Duha', time: (t.Sunrise + t.Dhuhr) / 2 }
    ],
    next: {
      Tahajjud: [tahLast, tahTonight].find(x => x > Date.now()) || tahTonight,
      Ishraq: [t.Sunrise + 20 * 60000, tm.Sunrise + 20 * 60000].find(x => x > Date.now()) || tm.Sunrise + 20 * 60000,
      Duha: [(t.Sunrise + t.Dhuhr) / 2, (tm.Sunrise + tm.Dhuhr) / 2].find(x => x > Date.now()) || (tm.Sunrise + tm.Dhuhr) / 2
    }
  };
}

async function getSchedule(s) {
  const now = new Date();
  const tmr = new Date(now);
  tmr.setDate(tmr.getDate() + 1);
  const today = withOffsets(await getDay(now, s), s);
  const tomorrow = withOffsets(await getDay(tmr, s), s);
  const events = [
    ...PRAYERS.map(name => ({ name, time: today.times[name], tomorrow: false })),
    { name: 'Fajr', time: tomorrow.times.Fajr, tomorrow: true }
  ];
  const nafl = computeNafl(today, tomorrow);
  return {
    today, tomorrow, events, next: events.find(e => e.time > Date.now()),
    jamaat: jamaatTimes(today.times, s), jamaatTomorrow: jamaatTimes(tomorrow.times, s),
    naflEvents: nafl.events, naflNext: nafl.next
  };
}

function dayKey(d) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
// Prayer log: true = prayed, 'q' = sent to qaza, missing = not marked.
async function getLog() {
  return (await chrome.storage.local.get('log')).log || {};
}
async function setPrayed(day, name, val) {
  const log = await getLog();
  log[day] = log[day] || {};
  if (val) log[day][name] = val; else delete log[day][name];
  const keep = {};
  for (const k of Object.keys(log).sort().slice(-120)) keep[k] = log[k];
  await chrome.storage.local.set({ log: keep });
}
const QAZA_KEYS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha', 'Witr'];
async function getQaza() {
  const q = (await chrome.storage.local.get('qaza')).qaza || {};
  const out = {};
  for (const k of QAZA_KEYS) out[k] = Math.max(0, q[k] || 0);
  return out;
}
async function setQaza(q) {
  await chrome.storage.local.set({ qaza: q });
}
