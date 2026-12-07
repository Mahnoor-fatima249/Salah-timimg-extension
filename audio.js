// Shared azan playback. Chrome/Edge: loaded by offscreen.html. Firefox: loaded with the background page. Also used by the options page for previews.
const TONE_IDS = ['chime', 'bell', 'rise'];
const TONE_NAMES = { chime: 'Soft chime', bell: 'Bell', rise: 'Rising notes' };
let currentAudio = null;

function stopAzanNow() {
  if (currentAudio) { currentAudio.pause(); currentAudio = null; }
}

async function tryPlay(src, volume) {
  try {
    currentAudio = new Audio(src);
    currentAudio.volume = volume;
    await currentAudio.play();
    return true;
  } catch (e) { currentAudio = null; return false; }
}

async function playAzanNow(volume, name) {
  stopAzanNow();
  const s = await chrome.storage.sync.get({ azanDefault: '', azanFajr: 'same' });
  const { azanLib = [], azanData, azanName } = await chrome.storage.local.get(['azanLib', 'azanData', 'azanName']);

  let id = s.azanDefault;
  if (name === 'Fajr' && s.azanFajr !== 'same') id = s.azanFajr;
  if (TONE_IDS.includes(id)) { playTone(id, volume); return { ok: true, source: 'tone', name: TONE_NAMES[id] }; }

  const item = azanLib.find(a => a.id === id) || azanLib.find(a => a.id === s.azanDefault) || azanLib[0];
  if (item && await tryPlay(item.data, volume)) return { ok: true, source: 'file', name: item.name };
  if (azanData && await tryPlay(azanData, volume)) return { ok: true, source: 'file', name: azanName };
  if (await tryPlay(chrome.runtime.getURL('audio/azan.mp3'), volume)) return { ok: true, source: 'file', name: 'azan.mp3' };

  playTone('chime', volume);
  return { ok: true, source: 'tone', name: TONE_NAMES.chime };
}

// Built-in tones (synthesised, no voice).
function playTone(kind, volume) {
  const ctx = new AudioContext();
  ctx.resume();
  const note = (f, start, dur, type, gain, partials) => {
    partials.forEach((m, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.value = f * m;
      const t = ctx.currentTime + start;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime((gain * volume) / (i + 1), t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + dur + 0.1);
    });
  };
  if (kind === 'bell') {
    note(440, 0, 3.2, 'sine', 0.4, [1, 2.76, 5.4, 8.93]);
    note(440, 1.8, 3.2, 'sine', 0.3, [1, 2.76, 5.4]);
  } else if (kind === 'rise') {
    [392, 440, 523.25, 587.33, 659.25].forEach((f, i) => note(f, i * 0.45, 1.6, 'triangle', 0.3, [1]));
  } else {
    [523.25, 659.25, 783.99].forEach((f, i) => note(f, i * 0.6, 1.4, 'sine', 0.35, [1]));
  }
}
