if (typeof importScripts === 'function') importScripts('i18n.js', 'hijri.js', 'praytimes.js', 'cities.js', 'common.js'); // Chrome/Edge service worker; Firefox loads them from the manifest

const HAS_OFFSCREEN = !!chrome.offscreen;                      // Chrome plays audio in an offscreen page, Firefox in this page
const CHROME_ONLY = !!chrome.notifications.onButtonClicked;    // Firefox has no notification buttons or priority

function notify(id, title, message, extra) {
  chrome.notifications.create(id, { type: 'basic', iconUrl: 'icons/icon128.png', title, message, ...(CHROME_ONLY ? (extra || {}) : {}) });
}
const pname = (n, ms) => (n === 'Dhuhr' && new Date(ms).getDay() === 5 ? t('p.Jumuah') : t('p.' + n));
const leftText = ms => { const m = Math.max(0, Math.ceil(ms / 60000)); return m >= 60 ? t('left.hm', { h: Math.floor(m / 60), m: m % 60 }) : t('left.m', { m }); };

async function refresh() {
  const s = await getSettings();
  setLang(s.lang);
  try {
    const sc = await getSchedule(s);
    await maybeFire(sc, s);
    chrome.alarms.create('prayer', { when: sc.next.time });
    if (s.preMin > 0 && sc.next.time - s.preMin * 60000 > Date.now()) {
      chrome.alarms.create('pre', { when: sc.next.time - s.preMin * 60000 });
    }
    updateBadge(sc);
  } catch (e) {
    chrome.action.setBadgeText({ text: '!' });
    chrome.action.setBadgeBackgroundColor({ color: '#E5533D' });
    chrome.action.setTitle({ title: t('tip.err') });
    chrome.alarms.create('retry', { delayInMinutes: 5 });
  }
}

function updateBadge(sc) {
  const mins = Math.max(0, Math.ceil((sc.next.time - Date.now()) / 60000));
  const text = mins >= 60 ? `${Math.floor(mins / 60)}h${String(mins % 60).padStart(2, '0')}` : `${mins}m`;
  chrome.action.setBadgeText({ text });
  chrome.action.setBadgeBackgroundColor({ color: mins <= 15 ? '#E5533D' : '#EDA73B' });
  if (chrome.action.setBadgeTextColor) chrome.action.setBadgeTextColor({ color: '#0F1B2D' });
  chrome.action.setTitle({ title: t('tip', { name: pname(sc.next.name, sc.next.time), left: leftText(sc.next.time - Date.now()) }) });
}

async function once(id) {
  const { fired = [] } = await chrome.storage.local.get('fired');
  if (fired.includes(id)) return false;
  fired.push(id);
  await chrome.storage.local.set({ fired: fired.slice(-80) });
  return true;
}

async function maybeFire(sc, s) {
  setLang(s.lang);
  const now = Date.now();
  const alerts = s.alerts || {};
  const pre = (s.preMin || 0) * 60000;
  const city = cityLabel(s.city, s.country, s.lang);
  const ramadanOf = e => (e.tomorrow ? sc.tomorrow.hm : sc.today.hm) === 9;
  const inWindow = at => now >= at && now - at < 120000;

  // a few minutes before the prayer (Sehri in Ramadan)
  if (pre > 0) {
    const e = sc.events.filter(e => alerts[e.name] !== false && now < e.time && inWindow(e.time - pre)).pop();
    if (e && await once(`pre-${e.name}-${e.time}`)) {
      const sehri = ramadanOf(e) && e.name === 'Fajr';
      notify(`pre-${e.name}-${e.time}`,
        sehri ? t('notif.sehri', { n: s.preMin }) : t('notif.pre', { name: pname(e.name, e.time), n: s.preMin }),
        sehri ? t('notif.sehri.msg', { city }) : t('notif.pre.msg', { name: pname(e.name, e.time), city }), { priority: 1 });
    }
  }

  // jamaat reminder
  const rem = (s.jamaatRemind || 0) * 60000;
  if (rem > 0) {
    const list = [...PRAYERS.map(p => [p, sc.jamaat[p]]), ['Fajr', sc.jamaatTomorrow.Fajr]];
    for (const [p, j] of list) {
      if (!j || alerts[p] === false || now >= j || !inWindow(j - rem)) continue;
      if (await once(`jam-${p}-${j}`)) {
        notify(`jam-${p}-${j}`, t('notif.jamaat', { name: pname(p, j), n: s.jamaatRemind }), t('notif.jamaat.msg'), { priority: 1 });
      }
    }
  }

  // voluntary prayers
  for (const e of sc.naflEvents) {
    if (!(s.nafl || {})[e.name] || !inWindow(e.time)) continue;
    if (await once(`nafl-${e.name}-${Math.round(e.time / 60000)}`)) notify(`nafl-${e.name}-${e.time}`, t('notif.nafl.title'), t('notif.nafl.' + e.name));
  }

  // the prayer itself
  const due = sc.events.filter(e => e.time <= now && now - e.time < 120000).pop();
  if (!due || alerts[due.name] === false) return;
  if (!(await once(`${due.name}-${due.time}`))) return;
  const iftar = due.name === 'Maghrib' && sc.today.hm === 9;
  if (s.notify) {
    notify(`salah-${due.name}-${due.time}`,
      iftar ? t('notif.iftar') : t('notif.time', { name: pname(due.name, due.time) }),
      (iftar ? t('notif.msg.iftar', { city }) : t('notif.msg', { name: pname(due.name, due.time), city })) + (!CHROME_ONLY && s.azan ? t('notif.click') : ''),
      { priority: 2, buttons: s.azan ? [{ title: t('notif.stop') }] : [] });
  }
  if (s.azan) playAzan(s.volume, due.name).catch(() => {});
  if (s.breakWin) openBreak(due.name, due.time, s.city);
  if (s.muteTabs) muteAudible();

  // the evening before a Sunnah fast
  if (due.name === 'Isha' && s.fastRemind) {
    const tm = new Date(); tm.setDate(tm.getDate() + 1);
    const f = sunnahFast(tm, hijriOf(tm, s.hijriAdjust));
    if (f && await once(`fast-${dayKey(tm)}`)) notify(`fast-${dayKey(tm)}`, t('notif.fast.title'), t('fast.tom.' + f));
  }
}

async function playAzan(volume, name) {
  if (!HAS_OFFSCREEN) return playAzanNow(volume, name);
  const ctxs = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] });
  if (!ctxs.length) {
    await chrome.offscreen.createDocument({
      url: 'offscreen.html',
      reasons: ['AUDIO_PLAYBACK'],
      justification: 'Play the azan at prayer time'
    });
  }
  return chrome.runtime.sendMessage({ target: 'offscreen', type: 'play', volume, name });
}

function openBreak(name, time, city) {
  const url = chrome.runtime.getURL(`break.html?name=${encodeURIComponent(name)}&time=${time}&city=${encodeURIComponent(city)}`);
  chrome.windows.create({ url, type: 'popup', width: 440, height: 620, focused: true });
}

async function muteAudible() {
  const tabs = await chrome.tabs.query({ audible: true });
  const ids = tabs.map(t => t.id);
  if (!ids.length) return;
  await Promise.all(ids.map(id => chrome.tabs.update(id, { muted: true }).catch(() => {})));
  await chrome.storage.local.set({ mutedTabs: ids });
  chrome.alarms.create('unmute', { delayInMinutes: 10 });
}
async function unmuteAll() {
  const { mutedTabs = [] } = await chrome.storage.local.get('mutedTabs');
  await Promise.all(mutedTabs.map(id => chrome.tabs.update(id, { muted: false }).catch(() => {})));
  await chrome.storage.local.set({ mutedTabs: [] });
}
const stopAzan = () => HAS_OFFSCREEN ? chrome.runtime.sendMessage({ target: 'offscreen', type: 'stop' }).catch(() => {}) : stopAzanNow();

const startTick = () => chrome.alarms.create('tick', { periodInMinutes: 1 });
chrome.runtime.onInstalled.addListener(async details => {
  startTick();
  if (details.reason === 'update') {
    // people who chose another city in an older version keep using the online service for it
    const st = await chrome.storage.sync.get(['city', 'lat', 'source']);
    if (st.city && st.city !== 'Gujrat' && st.lat === undefined && st.source === undefined) await chrome.storage.sync.set({ source: 'online' });
  }
  refresh();
});
chrome.runtime.onStartup.addListener(() => { startTick(); refresh(); });
chrome.alarms.onAlarm.addListener(async a => {
  if (a.name === 'unmute') return unmuteAll();
  if (a.name === 'snooze') {
    const { snooze } = await chrome.storage.local.get('snooze');
    if (snooze) openBreak(snooze.name, snooze.time, snooze.city);
    return;
  }
  refresh();
});
chrome.storage.onChanged.addListener((_c, area) => { if (area === 'sync') refresh(); });
if (chrome.notifications.onButtonClicked) chrome.notifications.onButtonClicked.addListener(() => stopAzan());
chrome.notifications.onClicked.addListener(() => stopAzan());
chrome.runtime.onMessage.addListener((m, _sender, send) => {
  if (m.type === 'break-prayed') {
    setPrayed(dayKey(new Date(m.time)), m.name, true).then(() => { unmuteAll(); stopAzan(); send({ ok: true }); });
    return true;
  }
  if (m.type === 'break-snooze') {
    chrome.storage.local.set({ snooze: { name: m.name, time: m.time, city: m.city } }).then(() => {
      chrome.alarms.create('snooze', { delayInMinutes: 10 });
      unmuteAll(); stopAzan(); send({ ok: true });
    });
    return true;
  }
  if (m.type === 'break-close') { unmuteAll(); stopAzan(); send({ ok: true }); return; }
  if (m.type === 'test-azan') {
    playAzan(m.volume).then(send).catch(e => send({ ok: false, error: String(e) }));
    return true;
  }
  if (m.type === 'stop-azan') {
    stopAzan();
    send({ ok: true });
  }
});
