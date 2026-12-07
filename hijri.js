// Hijri dates (computed on the device) and Islamic days.
const HIJRI_FMT = (() => {
  for (const cal of ['islamic-umalqura', 'islamic-civil', 'islamic']) {
    try { return new Intl.DateTimeFormat('en-u-ca-' + cal + '-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric' }); } catch (e) { /* try next */ }
  }
  return null;
})();

// adjust = days to add (Pakistan usually follows moon sighting, about a day after Saudi Arabia: -1).
function hijriOf(date, adjust) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate() + (adjust || 0), 12);
  if (!HIJRI_FMT) return { d: 1, m: 1, y: 1447 };
  const p = {};
  HIJRI_FMT.formatToParts(d).forEach(x => { p[x.type] = x.value; });
  return { d: parseInt(p.day, 10), m: parseInt(p.month, 10), y: parseInt(p.year || p.relatedYear, 10) };
}

// night:true means the night before the day (the Islamic day begins at Maghrib).
const ISLAMIC_DAYS = [
  { k: 'newyear', m: 1, d: 1 },
  { k: 'ashura', m: 1, d: 10 },
  { k: 'mawlid', m: 3, d: 12 },
  { k: 'miraj', m: 7, d: 27, night: true },
  { k: 'barat', m: 8, d: 15, night: true },
  { k: 'ramadan', m: 9, d: 1, night: true },
  { k: 'qadr', m: 9, d: 27, night: true },
  { k: 'eidfitr', m: 10, d: 1 },
  { k: 'arafah', m: 12, d: 9 },
  { k: 'eidadha', m: 12, d: 10 }
];

// Events happening today, tonight or tomorrow.
function eventsAround(h, hTomorrow) {
  const out = [];
  for (const ev of ISLAMIC_DAYS) {
    if (ev.m === h.m && ev.d === h.d) out.push({ k: ev.k, when: 'today' });
    else if (ev.m === hTomorrow.m && ev.d === hTomorrow.d) out.push({ k: ev.k, when: ev.night ? 'tonight' : 'tomorrow' });
  }
  return out;
}

// The next few Islamic days after today: [{ k, date, days }]
function upcomingDays(from, adjust, count) {
  const out = [];
  for (let i = 1; i <= 420 && out.length < count; i++) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i, 12);
    const h = hijriOf(d, adjust);
    for (const ev of ISLAMIC_DAYS) if (ev.m === h.m && ev.d === h.d) out.push({ k: ev.k, date: d, days: i });
  }
  return out;
}

// Is a Sunnah fast recommended on this date? Returns 'white', 'mon', 'thu' or null.
function sunnahFast(date, h) {
  if (h.m === 9) return null;                                           // Ramadan: the fast is obligatory
  if ((h.m === 10 && h.d === 1) || (h.m === 12 && h.d >= 10 && h.d <= 13)) return null;   // fasting is not allowed on Eid and Tashreeq
  if (h.d >= 13 && h.d <= 15) return 'white';
  const wd = date.getDay();
  return wd === 1 ? 'mon' : wd === 4 ? 'thu' : null;
}
