const $ = s => document.querySelector(s);
const q = new URLSearchParams(location.search);
const name = q.get('name') || 'Fajr';
const time = Number(q.get('time')) || Date.now();
const city = q.get('city') || '';
const AR = { Fajr: 'الفجر', Dhuhr: 'الظهر', Asr: 'العصر', Maghrib: 'المغرب', Isha: 'العشاء' };
const PH = { Fajr: 'dawn', Dhuhr: 'day', Asr: 'golden', Maghrib: 'dusk', Isha: 'night' };

document.body.dataset.phase = PH[name] || 'night';
$('#ar').textContent = AR[name] || '';
$('#meta').textContent = `${new Date(time).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}, ${city}`;
// the language comes from your settings
getSettings().then(s => {
  setLang(s.lang);
  applyI18n();
  const nm = name === 'Dhuhr' && new Date(time).getDay() === 5 ? t('p.Jumuah') : t('p.' + name);
  $('#en').textContent = t('break.time', { name: nm });
  $('#meta').textContent = `\u2066${new Date(time).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: s.hour12 })}\u2069${s.lang === 'ur' ? '، ' : ', '}${cityLabel(city, s.country, s.lang)}`;
});

async function act(type) {
  try { await chrome.runtime.sendMessage({ type, name, time, city }); } catch (e) {}
  const w = await chrome.windows.getCurrent();
  chrome.windows.remove(w.id);
}
$('#prayed').onclick = () => act('break-prayed');
$('#snooze').onclick = () => act('break-snooze');
$('#close').onclick = () => act('break-close');
document.addEventListener('keydown', e => { if (e.key === 'Escape') act('break-close'); });
$('#prayed').focus();

// The background is the real sky for your city at this moment.
const KEY = { Fajr: 'fajr', Dhuhr: 'dhuhr', Asr: 'asr', Maghrib: 'maghrib', Isha: 'isha' };
const FALLBACK = {
  Fajr: { sun: null, moon: null, twi: { side: 'left', k: 0.3 } },
  Dhuhr: { sun: 0.5, moon: null, twi: null },
  Asr: { sun: 0.78, moon: null, twi: null },
  Maghrib: { sun: 0.97, moon: null, twi: { side: 'right', k: 1 } },
  Isha: { sun: null, moon: null, twi: { side: 'right', k: 0.2 } }
}[name] || { sun: null, moon: null, twi: null };

async function paint() {
  const now = Date.now();
  let st = { c: SKY[KEY[name]] || SKY.night, ...FALLBACK };
  try {
    const sc = await getSchedule(await getSettings());
    const r = skyAt(now, sc.today.times, sc.tomorrow.times.Sunrise, moonPhase(now));
    st = { c: r.c, sun: r.sun, moon: r.moon, twi: r.twi };
  } catch (e) { /* offline: use the standard sky for this prayer */ }
  renderScene($('#bg'), { w: innerWidth, h: innerHeight, ...st, phase: moonPhase(now), now, seed: seedFor(now) });
}
paint();
addEventListener('resize', paint);
