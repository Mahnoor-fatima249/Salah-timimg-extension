const $ = s => document.querySelector(s);
const MAX_BYTES = 8 * 1024 * 1024;
const MAX_FILES = 6;
let lib = [];
let S = {};
let prev = null;

const uid = () => Math.random().toString(36).slice(2, 10);
const mb = n => `${(n / 1048576).toFixed(1)} MB`;
const esc = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sayLib = x => { $('#msg').textContent = x; };
const sayLoc = x => { $('#locMsg').textContent = x; };

async function init() {
  S = await getSettings();
  setLang(S.lang);
  applyI18n();
  document.title = t('app.title');
  const st = await chrome.storage.local.get(['azanLib', 'azanData', 'azanName']);
  lib = st.azanLib || [];
  if (st.azanData && !lib.length) { // move the single file from an older version into the library
    lib = [{ id: uid(), name: st.azanName || 'My azan', data: st.azanData, size: Math.round(st.azanData.length * 0.75) }];
    await chrome.storage.local.set({ azanLib: lib });
    await chrome.storage.local.remove(['azanData', 'azanName']);
    await chrome.storage.sync.set({ azanDefault: lib[0].id });
    S.azanDefault = lib[0].id;
  }
  renderLocation();
  renderLib();
}

/* location */
function renderLocation() {
  $('#locCur').textContent = t('loc.current', { name: cityLabel(S.city, S.country, S.lang), lat: Number(S.lat).toFixed(3), lng: Number(S.lng).toFixed(3) });
  $('#cityList').innerHTML = CITIES.map(c => `<option value="${esc(cityLabel(c[0], c[1], S.lang))}"></option>`).join('');
  document.querySelectorAll('input[name=src]').forEach(r => { r.checked = r.value === S.source; });
  $('#hAdj').value = String(S.hijriAdjust);
}
function findCity(text) {
  const q = text.trim().toLowerCase();
  if (!q) return null;
  return CITIES.find(c => [cityLabel(c[0], c[1], 'en'), cityLabel(c[0], c[1], 'ur'), c[0], c[5] || ''].some(x => x.toLowerCase() === q))
    || CITIES.find(c => c[0].toLowerCase().startsWith(q) || (c[5] && c[5].startsWith(text.trim())));
}
async function setPlace(p) {
  await chrome.storage.sync.set(p);
  Object.assign(S, p);
  renderLocation();
}
$('#cityUse').onclick = async () => {
  const c = findCity($('#cityIn').value);
  if (!c) { sayLoc(t('loc.notfound')); return; }
  await setPlace({ city: c[0], country: c[1], lat: c[2], lng: c[3], hijriAdjust: c[4] });
  $('#cityIn').value = '';
  sayLoc(t('loc.saved'));
};
$('#gps').onclick = async () => {
  sayLoc(t('loc.gps.busy'));
  let ok = false;
  try { ok = await chrome.permissions.request({ permissions: ['geolocation'] }); } catch (e) { ok = false; }
  if (!ok || !navigator.geolocation) { sayLoc(t('loc.gps.denied')); return; }
  navigator.geolocation.getCurrentPosition(async pos => {
    const lat = pos.coords.latitude, lng = pos.coords.longitude;
    const { city, km } = nearestCity(lat, lng);
    const near = km < 60;
    const name = near ? city[0] : `${lat.toFixed(2)}, ${lng.toFixed(2)}`;
    await setPlace({ city: name, country: km < 400 ? city[1] : '', lat, lng, hijriAdjust: km < 400 ? city[4] : S.hijriAdjust });
    sayLoc(t('loc.gps.ok', { name: cityLabel(name, near ? city[1] : '', S.lang) }));
  }, () => sayLoc(t('loc.gps.fail')), { timeout: 15000, maximumAge: 600000 });
};
$('#mSave').onclick = async () => {
  const name = $('#mName').value.trim(), lat = parseFloat($('#mLat').value), lng = parseFloat($('#mLng').value);
  if (!name || !(lat >= -90 && lat <= 90) || !(lng >= -180 && lng <= 180)) { sayLoc(t('loc.bad')); return; }
  const { city, km } = nearestCity(lat, lng);
  await setPlace({ city: name, country: km < 400 ? city[1] : '', lat, lng });
  sayLoc(t('loc.saved'));
};
document.querySelectorAll('input[name=src]').forEach(r => { r.onchange = async () => { if (r.checked) { await setPlace({ source: r.value }); sayLoc(t('loc.saved')); } }; });
$('#hAdj').onchange = async e => { await setPlace({ hijriAdjust: Number(e.target.value) }); sayLoc(t('loc.saved')); };

/* azan library */
function renderLib() {
  $('#lib').innerHTML = lib.length
    ? lib.map(a => `<li><span class="nm" title="${esc(a.name)}">${esc(a.name)}</span><span class="sz">${mb(a.size || 0)}</span><button class="btn ghost" data-play="${a.id}">${t('lib.play')}</button><button class="btn ghost" data-del="${a.id}" aria-label="${t('lib.remove')} ${esc(a.name)}">${t('lib.remove')}</button></li>`).join('')
    : `<li><span class="hint">${t('lib.empty')}</span></li>`;
  const opts = lib.map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('');
  const tones = `<optgroup label="${t('lib.tones')}">` + TONE_IDS.map(x => `<option value="${x}">${t('tone.' + x)}</option>`).join('') + '</optgroup>';
  const files = lib.length ? `<optgroup label="${t('lib.group')}">${opts}</optgroup>` : '';
  const valid = v => TONE_IDS.includes(v) || lib.some(a => a.id === v);
  $('#selDefault').innerHTML = files + tones;
  $('#selFajr').innerHTML = `<option value="same">${t('lib.same')}</option>` + files + tones;
  $('#selDefault').value = valid(S.azanDefault) ? S.azanDefault : (lib[0] ? lib[0].id : 'chime');
  $('#selFajr').value = S.azanFajr === 'same' || valid(S.azanFajr) ? S.azanFajr : 'same';
}
function stop() { if (prev) { prev.pause(); prev = null; } }
$('#pickLabel').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') $('#file').click(); });
const readFile = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });

$('#file').onchange = async e => {
  const files = [...e.target.files];
  e.target.value = '';
  let added = 0;
  for (const f of files) {
    if (lib.length >= MAX_FILES) { sayLib(t('lib.full', { n: MAX_FILES })); break; }
    if (!f.type.startsWith('audio/')) { sayLib(t('lib.notaudio', { name: f.name })); continue; }
    if (f.size > MAX_BYTES) { sayLib(t('lib.toobig', { name: f.name })); continue; }
    lib.push({ id: uid(), name: f.name.replace(/\.[^.]+$/, ''), data: await readFile(f), size: f.size });
    added++;
  }
  if (!added) return;
  await chrome.storage.local.set({ azanLib: lib });
  if (!S.azanDefault) {
    S.azanDefault = lib[0].id;
    await chrome.storage.sync.set({ azanDefault: S.azanDefault });
  }
  sayLib(added === 1 ? t('lib.added') : t('lib.addedN', { n: added }));
  renderLib();
};

$('#lib').onclick = async e => {
  const play = e.target.closest('[data-play]');
  const del = e.target.closest('[data-del]');
  if (play) {
    stop();
    const a = lib.find(x => x.id === play.dataset.play);
    prev = new Audio(a.data);
    prev.volume = S.volume;
    prev.play().catch(() => sayLib(t('lib.playfail')));
  }
  if (del) {
    stop();
    const id = del.dataset.del;
    lib = lib.filter(x => x.id !== id);
    await chrome.storage.local.set({ azanLib: lib });
    const patch = {};
    if (S.azanDefault === id) { S.azanDefault = lib[0] ? lib[0].id : 'chime'; patch.azanDefault = S.azanDefault; }
    if (S.azanFajr === id) { S.azanFajr = 'same'; patch.azanFajr = 'same'; }
    if (Object.keys(patch).length) await chrome.storage.sync.set(patch);
    sayLib(t('lib.removed'));
    renderLib();
  }
};
$('#stop').onclick = stop;
$('#selDefault').onchange = async e => { S.azanDefault = e.target.value; await chrome.storage.sync.set({ azanDefault: S.azanDefault }); sayLib(t('lib.saved')); };
$('#selFajr').onchange = async e => { S.azanFajr = e.target.value; await chrome.storage.sync.set({ azanFajr: S.azanFajr }); sayLib(t('lib.saved')); };

function preview(id) {
  stop();
  if (id === 'same') id = S.azanDefault;
  if (TONE_IDS.includes(id)) { playTone(id, S.volume); return; }
  const a = lib.find(x => x.id === id) || lib[0];
  if (!a) { playTone('chime', S.volume); return; }
  prev = new Audio(a.data);
  prev.volume = S.volume;
  prev.play().catch(() => sayLib(t('lib.playfail')));
}
$('#prevDefault').onclick = () => preview($('#selDefault').value);
$('#prevFajr').onclick = () => preview($('#selFajr').value);

init();
