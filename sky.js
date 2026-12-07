// Sky colours for each moment of the day, tied to the actual prayer times.
const SKY = {
  night:   { top: '#060b1a', mid: '#0c1630', hor: '#16284a', star: 1 },
  fajr:    { top: '#0e1b42', mid: '#2b3f78', hor: '#cf8a70', star: 0.55 },
  sunrise: { top: '#27508f', mid: '#d98c85', hor: '#ffb561', star: 0 },
  morning: { top: '#2f78c4', mid: '#6db0e2', hor: '#c2e1f3', star: 0 },
  dhuhr:   { top: '#2a6cc0', mid: '#5ba6e8', hor: '#d3eafa', star: 0 },
  asr:     { top: '#3a70b4', mid: '#a7bfd2', hor: '#f3d397', star: 0 },
  maghrib: { top: '#3a3d86', mid: '#c2567b', hor: '#ff8b3d', star: 0.15 },
  isha:    { top: '#0e1736', mid: '#1c2b5c', hor: '#3a3f7a', star: 0.8 }
};

const hex2rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rgb2hex = a => '#' + a.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
const mix = (a, b, f) => { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(A.map((v, i) => v + (B[i] - v) * f)); };
const blend = (A, B, f) => ({ top: mix(A.top, B.top, f), mid: mix(A.mid, B.mid, f), hor: mix(A.hor, B.hor, f), star: A.star + (B.star - A.star) * f });

// t = today's prayer times (ms). Returns the blended sky, a caption, and where the sun and moon are (0 to 1 across the sky, or null).
function skyAt(now, t, nextSunrise, phase) {
  const M = 60000;
  const raw = [
    [t.Fajr - 60 * M, SKY.night, 'Deep night'],
    [t.Fajr, SKY.fajr, 'First light'],
    [t.Sunrise, SKY.sunrise, 'Sunrise'],
    [t.Sunrise + 90 * M, SKY.morning, 'Morning'],
    [t.Dhuhr, SKY.dhuhr, 'Midday'],
    [t.Asr, SKY.asr, 'Golden afternoon'],
    [t.Maghrib, SKY.maghrib, 'Sunset'],
    [t.Isha, SKY.isha, 'Twilight'],
    [t.Isha + 60 * M, SKY.night, 'Night']
  ];
  const seq = raw.filter((s, i) => i === 0 || s[0] > raw[i - 1][0]);
  let c = SKY.night, label = 'Night';
  if (now >= seq[0][0] && now < seq[seq.length - 1][0]) {
    for (let i = 0; i < seq.length - 1; i++) {
      if (now >= seq[i][0] && now < seq[i + 1][0]) {
        c = blend(seq[i][1], seq[i + 1][1], (now - seq[i][0]) / (seq[i + 1][0] - seq[i][0]));
        label = seq[i][2];
        break;
      }
    }
  }
  const sun = now >= t.Sunrise && now <= t.Maghrib ? (now - t.Sunrise) / (t.Maghrib - t.Sunrise) : null;
  // The moon rises about phase x 24h after sunrise (new moon with the sun, full moon at sunset) and stays up about 12.4h.
  let moon = null;
  if (phase !== undefined) {
    const DAY = 864e5, SPAN = 12.4 * 36e5, base = t.Sunrise + phase * DAY;
    for (const r of [base - DAY, base, base + DAY]) {
      if (now >= r && now <= r + SPAN) { moon = (now - r) / SPAN; break; }
    }
  }
  let twi = null;
  if (now >= t.Fajr && now < t.Sunrise) twi = { side: 'left', k: 0.15 + 0.85 * ((now - t.Fajr) / (t.Sunrise - t.Fajr)) };
  else if (now > t.Maghrib && now <= t.Isha) twi = { side: 'right', k: 1 - 0.85 * ((now - t.Maghrib) / (t.Isha - t.Maghrib)) };
  return { c, label, sun, moon, twi };
}
