const $ = s => document.querySelector(s);
const AR = { Fajr: 'الفجر', Dhuhr: 'الظهر', Asr: 'العصر', Maghrib: 'المغرب', Isha: 'العشاء' };
const PR5 = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
let S, sched, log = {}, qaza = {}, timer, listSig = '', bannerSig = '', lastSky = 0, tab = 'P';

// the isolate marks keep a time like 3:20 PM in the right order inside Urdu sentences
const fmt = ms => '\u2066' + new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: S.hour12 }) + '\u2069';
const loc = () => (S.lang === 'ur' ? 'ur-PK' : 'en-US');
function dur(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}`;
}
const left = ms => ms >= 3600000 ? t('left.hm', { h: Math.floor(ms / 3600000), m: Math.floor((ms % 3600000) / 60000) }) : t('left.m', { m: Math.max(1, Math.ceil(ms / 60000)) });
const prayedOn = (key, n) => (log[key] || {})[n] === true;
const stateOn = (key, n) => (log[key] || {})[n];

const isRamadan = () => sched && sched.today.hm === 9;
const isFriday = () => new Date().getDay() === 5;
function dispName(n, hero) {
  if (n === 'Dhuhr' && isFriday()) return t('p.Jumuah');
  if (!hero && isRamadan()) {
    if (n === 'Fajr') return t('p.FajrR');
    if (n === 'Maghrib') return t('p.MaghribR');
  }
  return t('p.' + n);
}
const altName = n => (n === 'Dhuhr' && isFriday() ? (S.lang === 'ur' ? 'Jumu’ah' : 'الجمعة') : (S.lang === 'ur' ? n : AR[n]));

async function load() {
  S = await getSettings();
  setLang(S.lang);
  applyI18n();
  log = await getLog();
  qaza = await getQaza();
  $('#city').textContent = cityLabel(S.city, S.country, S.lang);
  try {
    sched = await getSchedule(S);
    $('#error').hidden = true;
    $('#content').hidden = false;
    $('#dates').textContent = `${new Date().toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' })}, ${sched.today.hd} ${t('hm.' + sched.today.hm)} ${sched.today.hy}`;
    renderQibla();
    renderDays();
    renderNafl();
    renderQaza();
    lastSky = 0; listSig = ''; bannerSig = '';
    tick();
    clearInterval(timer);
    timer = setInterval(tick, 1000);
  } catch (e) {
    clearInterval(timer);
    $('#content').hidden = true;
    $('#error').hidden = false;
  }
}

/* qibla */
const KAABA = { lat: 21.4225, lng: 39.8262 };
const WIND = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
function qiblaBearing(lat, lng) {
  const r = Math.PI / 180;
  const f1 = lat * r, f2 = KAABA.lat * r, dl = (KAABA.lng - lng) * r;
  const y = Math.sin(dl) * Math.cos(f2);
  const x = Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl);
  return (Math.atan2(y, x) / r + 360) % 360;
}
function renderQibla() {
  const { lat, lng } = sched.today;
  if (!isFinite(lat) || !isFinite(lng)) { $('#qibla').hidden = true; return; }
  const b = qiblaBearing(lat, lng);
  $('#qibla').hidden = false;
  $('#qArrow').setAttribute('transform', `rotate(${b} 32 32)`);
  $('#qDeg').textContent = `${Math.round(b)}° ${WIND[Math.round(b / 22.5) % 16]}`;
}

/* sky */
function phaseOf(now) {
  const x = sched.today.times;
  if (now < x.Fajr || now >= x.Isha) return 'night';
  if (now < x.Sunrise) return 'dawn';
  if (now < x.Asr) return 'day';
  if (now < x.Maghrib) return 'golden';
  return 'dusk';
}
function updateSky(now) {
  const phase = moonPhase(now);
  const s = skyAt(now, sched.today.times, sched.tomorrow.times.Sunrise, phase);
  const moonNote = s.moon !== null && s.c.star > 0.3 ? `${S.lang === 'ur' ? '، ' : ', '}${t('moon.' + moonName(phase))}` : '';
  $('#chip').textContent = t('sky.' + s.label) + moonNote;
  if (lastSky && now - lastSky < 30000) return;
  lastSky = now;
  renderScene($('#scene'), { w: 340, h: 230, c: s.c, sun: s.sun, moon: s.moon, twi: s.twi, phase, now, seed: seedFor(now) });
}

/* the window in which each prayer can still be prayed */
function windowEnds() {
  const x = sched.today.times;
  return { Fajr: x.Sunrise, Dhuhr: x.Asr, Asr: x.Maghrib, Maghrib: x.Isha, Isha: (x.Maghrib + sched.tomorrow.times.Fajr) / 2 };
}
function windowOf(now) {
  const x = sched.today.times, ends = windowEnds();
  let cur = null;
  for (const n of PR5) if (x[n] <= now) cur = n;
  if (!cur || now >= ends[cur]) return null;
  return { name: cur, start: x[cur], end: ends[cur] };
}

function tick() {
  const now = Date.now();
  const next = sched.events.find(e => e.time > now);
  if (!next) return load();
  const toNext = next.time - now;
  const today = dayKey(new Date());

  $('.hero').dataset.phase = phaseOf(now);
  $('#label').textContent = t(next.tomorrow ? 'next.tom' : 'next.at', { time: fmt(next.time) });
  $('#nextName').textContent = dispName(next.name, true);
  $('#nextAr').textContent = altName(next.name);
  $('#count').textContent = dur(toNext);
  $('#count').classList.toggle('soon', toNext <= 15 * 60000);

  const w = windowOf(now);
  if (!w) {
    $('#winText').textContent = t('win.none');
    $('#winMark').hidden = true;
    $('#bar').hidden = true;
    $('#win').classList.remove('urgent');
  } else {
    const rem = w.end - now;
    const done = stateOn(today, w.name) === true;
    $('#bar').hidden = false;
    $('#barFill').style.width = `${((now - w.start) / (w.end - w.start)) * 100}%`;
    $('#win').classList.toggle('urgent', !done && rem <= 30 * 60000);
    $('#winText').textContent = done ? t('win.done', { name: dispName(w.name, true) }) : t('win.closes', { name: dispName(w.name, true), left: left(rem) });
    $('#winMark').hidden = !!done;
    $('#winMark').dataset.n = w.name;
  }

  // jamaat: the time left for the current prayer, or the time for the next one
  const jp = w ? w.name : next.name;
  const j = (!w && next.tomorrow ? sched.jamaatTomorrow : sched.jamaat)[jp];
  if (j && j > now) {
    $('#jam').hidden = false;
    $('#jam').textContent = w ? t('jam.in', { left: left(j - now) }) : t('jam.at', { time: fmt(j) });
  } else {
    $('#jam').hidden = true;
  }

  updateSky(now);
  renderBanner(now);
  renderList(now, next, today);
}

/* banner: Islamic days, Ramadan and Sunnah fasts */
function bannerItems(now) {
  const items = [];
  if (!S.showDays) return items;
  const h = { d: sched.today.hd, m: sched.today.hm };
  const tom = new Date(); tom.setDate(tom.getDate() + 1);
  const ht = hijriOf(tom, S.hijriAdjust);
  if (h.m === 9) items.push(t('ram.day', { n: h.d, fajr: fmt(sched.today.times.Fajr), maghrib: fmt(sched.today.times.Maghrib) }));
  for (const e of eventsAround(h, ht)) items.push(t('ev.' + e.when, { name: t('ev.' + e.k) }));
  const after = now >= sched.today.times.Maghrib;
  const f = after ? sunnahFast(tom, ht) : sunnahFast(new Date(), h);
  if (f) items.push(t((after ? 'fast.tom.' : 'fast.today.') + f));
  return items;
}
function renderBanner(now) {
  const items = bannerItems(now);
  const sig = items.join('|') + S.lang;
  if (sig === bannerSig) return;
  bannerSig = sig;
  $('#banner').hidden = !items.length;
  $('#banner').innerHTML = items.map(x => `<div class="bn">${x}</div>`).join('');
}

/* the five prayers */
function renderList(now, next, today) {
  const ends = windowEnds();
  const sig = [next.name, next.tomorrow, S.hour12, S.lang, ...PR5.map(n => (sched.today.times[n] <= now ? 1 : 0) + '' + (now >= ends[n] ? 1 : 0) + (stateOn(today, n) || '-') + (sched.jamaat[n] || ''))].join();
  if (sig === listSig) return;
  listSig = sig;
  $('#list').innerHTML = PR5.map(n => {
    const time = sched.today.times[n], past = time <= now, ended = now >= ends[n], st = stateOn(today, n), jam = sched.jamaat[n];
    const cls = [past ? 'past' : '', n === next.name && !next.tomorrow ? 'next' : '', st === true ? 'done' : ''].join(' ');
    const nm = dispName(n);
    let sub = '';
    if (st === 'q') sub = `<span class="sub">${t('row.inqaza')} <button class="mini" data-undo="${n}">${t('row.undo')}</button></span>`;
    else if (!st && ended) sub = `<button class="mini" data-q="${n}">${t('row.qaza')}</button>`;
    else if (jam) sub = `<span class="sub">${t('jam.at', { time: fmt(jam) })}</span>`;
    return `<li class="${cls}"><button class="tick" data-n="${n}" aria-pressed="${st === true}" aria-label="${t('row.mark', { name: nm })}" ${past ? '' : 'disabled'}>${st === true ? '✓' : ''}</button><div class="nm"><span class="n">${nm}</span>${sub}</div><span class="ar">${altName(n)}</span><time>${fmt(time)}</time></li>`;
  }).join('');
  renderWeek();
}

function renderWeek() {
  const full = d => PR5.filter(n => prayedOn(dayKey(d), n)).length;
  const days = [];
  let total = 0;
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const c = full(d);
    total += c;
    days.push({ c, label: d.toLocaleDateString(loc(), { weekday: 'narrow' }), today: i === 0 });
  }
  let streak = 0;
  for (let i = days[6].c === 5 ? 0 : 1; i < 400; i++) {
    const d = new Date(); d.setDate(d.getDate() - i);
    if (full(d) === 5) streak++; else break;
  }
  $('#weekBars').innerHTML = days.map(d =>
    `<div class="wd${d.today ? ' today' : ''}" title="${d.c} / 5"><i style="height:${Math.max(4, d.c * 6)}px${d.c ? '' : ';background:var(--line)'}"></i><span>${d.label}</span></div>`).join('');
  $('#weekText').textContent = t('week.text', { n: total }) + (streak > 0 ? t('week.streak', { n: streak }) : '');
}

async function mark(n, force) {
  const k = dayKey(new Date()), cur = (log[k] || {})[n];
  const target = force !== undefined ? force : cur !== true;
  if (cur === 'q' && target === true) { qaza[n] = Math.max(0, (qaza[n] || 0) - 1); await setQaza(qaza); }
  await setPrayed(k, n, target ? true : false);
  log = await getLog();
  listSig = '';
  renderQaza();
  tick();
}
async function toQaza(n, on) {
  const k = dayKey(new Date());
  qaza[n] = Math.max(0, (qaza[n] || 0) + (on ? 1 : -1));
  await setQaza(qaza);
  await setPrayed(k, n, on ? 'q' : false);
  log = await getLog();
  listSig = '';
  renderQaza();
  tick();
}
$('#list').onclick = e => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  if (b.dataset.n) mark(b.dataset.n);
  else if (b.dataset.q) toQaza(b.dataset.q, true);
  else if (b.dataset.undo) toQaza(b.dataset.undo, false);
};
$('#winMark').onclick = () => mark($('#winMark').dataset.n, true);

/* more: Islamic days, qaza, voluntary prayers */
function renderDays() {
  $('#daysCard').hidden = !S.showDays;
  if (!S.showDays) return;
  $('#days').innerHTML = upcomingDays(new Date(), S.hijriAdjust, 5).map(u =>
    `<li><span>${t('ev.' + u.k)}</span><small>${u.date.toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short' })}, ${u.days === 1 ? t('days.tomorrow') : t('days.in', { n: u.days })}</small></li>`).join('');
}
function renderQaza() {
  const total = QAZA_KEYS.reduce((a, k) => a + (qaza[k] || 0), 0);
  $('#qazaTotal').textContent = t('qaza.total', { n: total });
  $('#qazaRows').innerHTML = QAZA_KEYS.map(k => {
    const name = t('p.' + k), v = qaza[k] || 0;
    return `<div class="qr"><span>${name}</span><button class="rnd" data-qs="${k}" aria-label="${t('qaza.sub', { name })}" ${v ? '' : 'disabled'}>−</button><b>${v}</b><button class="rnd" data-qa="${k}" aria-label="${t('qaza.add', { name })}">+</button></div>`;
  }).join('');
}
$('#qazaRows').onclick = async e => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  const k = b.dataset.qa || b.dataset.qs;
  qaza[k] = Math.max(0, (qaza[k] || 0) + (b.dataset.qa ? 1 : -1));
  await setQaza(qaza);
  renderQaza();
};
function renderNafl() {
  $('#naflRows').innerHTML = ['Tahajjud', 'Ishraq', 'Duha'].map(k =>
    `<label class="nrow"><span class="nn">${t('nafl.' + k)}<small>${t('nafl.' + k + '.hint')}</small></span><time>${fmt(sched.naflNext[k])}</time><input type="checkbox" data-nafl="${k}" aria-label="${t('nafl.remind', { name: t('nafl.' + k) })}" ${(S.nafl || {})[k] ? 'checked' : ''}></label>`).join('');
}
$('#naflRows').onchange = async e => {
  const k = e.target.dataset.nafl;
  if (!k) return;
  S.nafl = { ...(S.nafl || {}), [k]: e.target.checked };
  await chrome.storage.sync.set({ nafl: S.nafl });
};

/* tabs */
function selectTab(x) {
  tab = x;
  $('#tabP').setAttribute('aria-selected', x === 'P');
  $('#tabM').setAttribute('aria-selected', x === 'M');
  $('#tabP').tabIndex = x === 'P' ? 0 : -1;
  $('#tabM').tabIndex = x === 'M' ? 0 : -1;
  $('#paneP').hidden = x !== 'P';
  $('#paneM').hidden = x !== 'M';
}
$('#tabP').onclick = () => selectTab('P');
$('#tabM').onclick = () => selectTab('M');
document.querySelector('.tabs').onkeydown = e => {
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { selectTab(tab === 'P' ? 'M' : 'P'); $(tab === 'P' ? '#tabP' : '#tabM').focus(); }
};

/* settings */
async function azanStatus() {
  const { azanLib = [], azanName } = await chrome.storage.local.get(['azanLib', 'azanName']);
  const cur = azanLib.find(a => a.id === S.azanDefault) || azanLib[0];
  $('#azanSrc').textContent = ['chime', 'bell', 'rise'].includes(S.azanDefault)
    ? t('azan.src.tone', { name: t('tone.' + S.azanDefault) })
    : cur ? t('azan.src.file', { name: cur.name }) + (azanLib.length > 1 ? t('azan.src.more', { n: azanLib.length - 1 }) : '')
    : azanName ? t('azan.src.file', { name: azanName })
    : t('azan.src.none');
}

function openSettings() {
  $('#fLang').value = S.lang;
  $('#locName').textContent = cityLabel(S.city, S.country, S.lang);
  $('#locSrc').textContent = S.source === 'online' ? t('loc.online') : t('loc.offline');
  $('#fMethod').value = S.method;
  $('#fSchool').value = S.school;
  $('#fNotify').checked = S.notify;
  $('#fAzan').checked = S.azan;
  $('#fBreak').checked = S.breakWin;
  $('#fMute').checked = S.muteTabs;
  $('#fFast').checked = S.fastRemind;
  $('#fDays').checked = S.showDays;
  $('#fVolume').value = S.volume;
  $('#fHour12').checked = S.hour12;
  $('#fPre').value = S.preMin;
  $('#fJamRemind').value = S.jamaatRemind;
  document.querySelectorAll('[data-alert]').forEach(c => { c.checked = S.alerts[c.dataset.alert] !== false; });
  document.querySelectorAll('[data-off]').forEach(i => { i.value = (S.offsets || {})[i.dataset.off] || 0; });
  document.querySelectorAll('[data-jam]').forEach(i => { i.value = (S.jamaat || {})[i.dataset.jam] || ''; });
  $('#testMsg').textContent = '';
  azanStatus();
  $('#main').hidden = true;
  $('#settings').hidden = false;
}
function closeSettings() {
  $('#settings').hidden = true;
  $('#main').hidden = false;
}

$('#gear').onclick = openSettings;
$('#cancel').onclick = closeSettings;
$('#retry').onclick = load;
$('#changeLoc').onclick = () => chrome.runtime.openOptionsPage();
$('#pickAzan').onclick = () => chrome.runtime.openOptionsPage();
$('#testAzan').onclick = async () => {
  $('#testMsg').textContent = t('test.start');
  try {
    const r = await chrome.runtime.sendMessage({ type: 'test-azan', volume: Number($('#fVolume').value) });
    $('#testMsg').textContent = !r || !r.ok ? t('test.fail1') : r.source === 'file' ? t('test.file') : t('test.tone');
  } catch (e) {
    $('#testMsg').textContent = t('test.fail2');
  }
};
$('#stopAzan').onclick = () => { chrome.runtime.sendMessage({ type: 'stop-azan' }); $('#testMsg').textContent = t('test.stopped'); };
$('#settings').onsubmit = async e => {
  e.preventDefault();
  const alerts = {}, offsets = {}, jamaat = {};
  document.querySelectorAll('[data-alert]').forEach(c => { alerts[c.dataset.alert] = c.checked; });
  document.querySelectorAll('[data-off]').forEach(i => { offsets[i.dataset.off] = Math.max(-30, Math.min(30, parseInt(i.value, 10) || 0)); });
  document.querySelectorAll('[data-jam]').forEach(i => { jamaat[i.dataset.jam] = i.value.trim(); });
  await chrome.storage.sync.set({
    lang: $('#fLang').value,
    method: Number($('#fMethod').value),
    school: Number($('#fSchool').value),
    notify: $('#fNotify').checked,
    azan: $('#fAzan').checked,
    breakWin: $('#fBreak').checked,
    muteTabs: $('#fMute').checked,
    fastRemind: $('#fFast').checked,
    showDays: $('#fDays').checked,
    volume: Number($('#fVolume').value),
    hour12: $('#fHour12').checked,
    preMin: Number($('#fPre').value),
    jamaatRemind: Number($('#fJamRemind').value),
    alerts, offsets, jamaat
  });
  closeSettings();
  load();
};

load();
