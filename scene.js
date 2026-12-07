// Procedural sky renderer: scattering glow, noise clouds, real moon phase, haze, hills, mosque and film grain.
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash2(x, y) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const sm = t => t * t * (3 - 2 * t);
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  const u = sm(xf), v = sm(yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, o) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < (o || 5); i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= 0.5; }
  return s;
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp3 = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
const rgba = (a, al) => `rgba(${a[0] | 0},${a[1] | 0},${a[2] | 0},${al})`;

function seedFor(ms) {
  const d = new Date(ms);
  return d.getFullYear() * 1000 + Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);
}
function moonPhase(ms) { // 0 = new moon, 0.5 = full moon
  const syn = 29.530588853, ref = Date.UTC(2000, 0, 6, 18, 14);
  return ((((ms - ref) / 864e5) % syn) + syn) % syn / syn;
}
function moonName(f) {
  if (f < 0.03 || f > 0.97) return 'new moon';
  if (f < 0.22) return 'waxing crescent';
  if (f < 0.28) return 'first quarter';
  if (f < 0.47) return 'waxing gibbous';
  if (f < 0.53) return 'full moon';
  if (f < 0.72) return 'waning gibbous';
  if (f < 0.78) return 'last quarter';
  return 'waning crescent';
}

function glowAt(ctx, x, y, r, col, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(0.3, rgba(col, a * 0.5));
  g.addColorStop(0.65, rgba(col, a * 0.14));
  g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

let _grain = null;
function grainTile() {
  if (_grain) return _grain;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d'), id = x.createImageData(128, 128), r = mulberry32(99);
  for (let i = 0; i < id.data.length; i += 4) { const v = r() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
  x.putImageData(id, 0, 0);
  return (_grain = c);
}

// The moon with its real phase for today's date, shaded as a lit sphere.
function moonSprite(rm, R, f) {
  const n = Math.max(8, Math.round(rm * 2 * R));
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const x = c.getContext('2d'), id = x.createImageData(n, n);
  const th = 2 * Math.PI * f, L = [Math.sin(th), 0, -Math.cos(th)];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const nx = ((i + 0.5) / n) * 2 - 1, ny = ((j + 0.5) / n) * 2 - 1, d2 = nx * nx + ny * ny;
    if (d2 > 1) continue;
    const z = Math.sqrt(1 - d2);
    const lit = smoothstep(-0.04, 0.1, nx * L[0] + ny * L[1] + z * L[2]);
    const maria = smoothstep(0.42, 0.6, fbm(nx * 2.4 + 5.3, ny * 2.4 + 1.7, 4));
    const k = (1 - 0.3 * maria) * (0.82 + 0.18 * z);
    const edge = Math.min(1, (1 - Math.sqrt(d2)) * n * 0.5);
    const o = (j * n + i) * 4;
    id.data[o] = 240 * k; id.data[o + 1] = 233 * k; id.data[o + 2] = 214 * k;
    id.data[o + 3] = edge * (0.07 + 0.93 * lit) * 255;
  }
  x.putImageData(id, 0, 0);
  return c;
}

function ridge(ctx, W, H, baseY, amp, freq, off, top, bot) {
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 3) ctx.lineTo(x, baseY - (4 + amp * fbm(x * freq + off, 3.7, 4)));
  ctx.lineTo(W, H);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, baseY - amp, 0, baseY + amp);
  g.addColorStop(0, top); g.addColorStop(1, bot);
  ctx.fillStyle = g;
  ctx.fill();
}

// st = { w, h, c (sky colours), sun, moon (0..1 across the sky or null), twi, phase (moon), now, seed }
function renderScene(cv, st) {
  const W = st.w, H = st.h, R = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(W * R); cv.height = Math.round(H * R);
  const ctx = cv.getContext('2d');
  ctx.setTransform(R, 0, 0, R, 0, 0);
  const c = st.c, night = c.star, hz = H * 0.7, gy = H * 0.8, sf = Math.min(W / 340, H / 190), msf = sf * 1.12;
  const cover = 0.2 + 0.4 * mulberry32(st.seed)();
  const px = t => W * (0.09 + 0.82 * t) + W * 0.08 * Math.sin(Math.PI * t), py = t => hz - hz * 0.52 * Math.sin(Math.PI * t);
  const k = (1 - Math.cos(2 * Math.PI * st.phase)) / 2;
  const hasSun = st.sun !== null, hasMoon = st.moon !== null;
  const sx = hasSun ? px(st.sun) : 0, sy = hasSun ? py(st.sun) : 0;
  const low = hasSun ? 1 - Math.sin(Math.PI * st.sun) : 0;
  const sunCol = lerp3([255, 244, 208], [255, 138, 58], clamp(low * 1.4, 0, 1));
  const twiCol = st.twi ? (st.twi.side === 'left' ? [255, 160, 115] : [255, 112, 82]) : null;
  const dark = '#04070d';

  // 1. sky
  const g = ctx.createLinearGradient(0, 0, 0, hz + 4);
  g.addColorStop(0, c.top); g.addColorStop(0.55, c.mid); g.addColorStop(1, c.hor);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  // 2. scattering glow, and rays when the sun is low
  ctx.globalCompositeOperation = 'screen';
  if (hasSun) {
    glowAt(ctx, sx, sy, W * 0.85, sunCol, 0.16 + 0.3 * low);
    glowAt(ctx, sx, sy, 70 * sf, sunCol, 0.45);
    glowAt(ctx, sx, sy, 24 * sf, [255, 250, 235], 0.85);
  }
  if (st.twi) {
    const x = st.twi.side === 'left' ? W * 0.02 : W * 0.98;
    glowAt(ctx, x, hz, W * 0.9, twiCol, 0.3 * st.twi.k);
    glowAt(ctx, x, hz, W * 0.4, twiCol, 0.35 * st.twi.k);
  }
  const rayK = hasSun ? clamp((low - 0.3) / 0.7, 0, 1) : st.twi ? st.twi.k * 0.8 : 0;
  if (rayK > 0.02) {
    const ox = hasSun ? sx : st.twi.side === 'left' ? W * 0.02 : W * 0.98, oy = hasSun ? sy : hz, warm = hasSun ? sunCol : twiCol;
    const rr = mulberry32(st.seed + 7), len = W * 1.4;
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI * (0.04 + 0.92 * (i / 9)) + (rr() - 0.5) * 0.12, wd = 0.02 + rr() * 0.04;
      const rg = ctx.createRadialGradient(ox, oy, 0, ox, oy, len * 0.8);
      rg.addColorStop(0, rgba(warm, 0.1 * rayK)); rg.addColorStop(1, rgba(warm, 0));
      ctx.fillStyle = rg; ctx.beginPath(); ctx.moveTo(ox, oy);
      ctx.lineTo(ox + Math.cos(ang - wd) * len, oy + Math.sin(ang - wd) * len);
      ctx.lineTo(ox + Math.cos(ang + wd) * len, oy + Math.sin(ang + wd) * len);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.globalCompositeOperation = 'source-over';

  // 3. stars and the Milky Way
  if (night > 0.02) {
    const sr = mulberry32(12345), wash = 1 - 0.5 * k * (hasMoon ? 1 : 0);
    for (let i = 0; i < 150; i++) {
      const x = sr() * W, y = Math.pow(sr(), 0.8) * hz * 0.92, mag = Math.pow(sr(), 3.2), tint = sr();
      const a = night * wash * (1 - smoothstep(0.45, 1, y / hz)) * (0.25 + 0.75 * mag);
      if (a < 0.02) continue;
      const rr = (0.35 + mag) * Math.max(1, sf * 0.9);
      ctx.fillStyle = tint < 0.2 ? `rgba(190,210,255,${a})` : tint > 0.85 ? `rgba(255,225,190,${a})` : `rgba(255,255,255,${a})`;
      ctx.beginPath(); ctx.arc(x, y, rr, 0, 6.283); ctx.fill();
      if (mag > 0.55) { ctx.globalCompositeOperation = 'screen'; glowAt(ctx, x, y, rr * 5, [255, 255, 255], a * 0.35); ctx.globalCompositeOperation = 'source-over'; }
    }
    if (night > 0.85) {
      ctx.save(); ctx.translate(W * 0.55, hz * 0.3); ctx.rotate(-0.55);
      const mg = ctx.createLinearGradient(0, -26 * sf, 0, 26 * sf);
      mg.addColorStop(0, 'rgba(170,190,235,0)'); mg.addColorStop(0.5, `rgba(170,190,235,${0.1 * night * wash})`); mg.addColorStop(1, 'rgba(170,190,235,0)');
      ctx.fillStyle = mg; ctx.fillRect(-W, -26 * sf, W * 2, 52 * sf); ctx.restore();
    }
  }

  // 4. moon
  const mx = hasMoon ? px(st.moon) : 0, my = hasMoon ? py(st.moon) : 0, rm = Math.max(7, 8 * sf), vis = clamp(night * 1.3, 0.4, 1);
  if (hasMoon) {
    ctx.globalCompositeOperation = 'screen';
    glowAt(ctx, mx, my, rm * 7, [190, 210, 255], 0.22 * night * (0.3 + 0.7 * k));
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = vis;
    ctx.drawImage(moonSprite(rm, R, st.phase), mx - rm, my - rm, rm * 2, rm * 2);
    ctx.globalAlpha = 1;
  }

  // 5. sun disc
  if (hasSun) {
    const r = (5 + 3 * low) * sf, d = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 1.8);
    d.addColorStop(0, 'rgba(255,255,250,1)'); d.addColorStop(0.55, rgba(lerp3([255, 255, 240], sunCol, 0.5), 0.95)); d.addColorStop(1, rgba(sunCol, 0));
    ctx.fillStyle = d; ctx.beginPath(); ctx.arc(sx, sy, r * 1.8, 0, 6.283); ctx.fill();
  }

  // 6. clouds: layered noise with perspective, lit from the sun
  {
    const cw = Math.ceil(W / 2), ch = Math.ceil(hz / 2);
    const cc = document.createElement('canvas'); cc.width = cw; cc.height = ch;
    const cx2 = cc.getContext('2d'), img = cx2.createImageData(cw, ch);
    const drift = (st.now / 60000) * 0.004, th = 0.48 + (0.5 - cover) * 0.28;
    const lsx = hasSun ? sx : st.twi ? (st.twi.side === 'left' ? 0 : W) : W / 2, lsy = hasSun ? sy : hz;
    const warmCol = hasSun ? sunCol : st.twi ? twiCol : [255, 255, 255];
    const warmK = hasSun ? clamp(low * 1.2, 0, 1) : st.twi ? 0.15 + 0.8 * st.twi.k : 0;
    let lit = lerp3([255, 255, 255], warmCol, warmK);
    lit = lerp3(lit, [135, 150, 190], clamp(night * 1.2, 0, 1));
    const shadow = lerp3(hex2rgb(c.mid), [8, 12, 24], 0.5);
    const alphaMax = 0.95 - 0.5 * night;
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const X = x * 2, Y = y * 2, pyn = Y / hz;
      if (pyn > 0.995) continue;
      const z = Math.min(14, 1 / (1.04 - pyn * 0.98));
      const nx = ((X - W / 2) / W) * 2.6 * z + drift, ny = z * 1.7 + 3;
      const d = fbm(nx, ny, 5);
      let v = smoothstep(th - 0.07, th + 0.09, d);
      if (v <= 0.003) continue;
      v *= 1 - smoothstep(0.8, 0.995, pyn);
      const dx = lsx - X, dy = lsy - Y, len = Math.hypot(dx, dy) || 1;
      const d2 = fbm(nx + (dx / len) * 0.12, ny + (dy / len) * 0.12, 5);
      const l = clamp(0.55 + clamp((d - d2) * 4.2, -1, 1) * 0.6, 0, 1);
      const col = lerp3(shadow, lit, l), o = (y * cw + x) * 4;
      img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = v * alphaMax * 255;
    }
    cx2.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(cc, 0, 0, cw * 2, ch * 2);
  }

  // 7. a few birds in daylight
  if (hasSun && night < 0.35) {
    const br = mulberry32(st.seed + 99), nb = 3 + Math.floor(br() * 4);
    const bx = W * (0.15 + 0.7 * br()), by = hz * (0.42 + 0.28 * br());
    ctx.strokeStyle = 'rgba(10,14,24,0.6)'; ctx.lineWidth = 0.9 * sf; ctx.lineCap = 'round';
    for (let i = 0; i < nb; i++) {
      const x = bx + (br() - 0.5) * 60 * sf, y = by + (br() - 0.5) * 26 * sf, s = (2.2 + br() * 1.6) * sf;
      ctx.beginPath(); ctx.moveTo(x - s, y - s * 0.3); ctx.quadraticCurveTo(x - s * 0.4, y - s * 0.7, x, y); ctx.quadraticCurveTo(x + s * 0.4, y - s * 0.7, x + s, y - s * 0.3); ctx.stroke();
    }
  }

  // 8. horizon haze, hills, plaza
  const hzc = lerp3(hex2rgb(c.hor), [255, 255, 255], 0.18 * (1 - night));
  const hg = ctx.createLinearGradient(0, hz - H * 0.2, 0, hz + H * 0.04);
  hg.addColorStop(0, rgba(hzc, 0)); hg.addColorStop(1, rgba(hzc, 0.55 * (1 - night * 0.5)));
  ctx.fillStyle = hg; ctx.fillRect(0, hz - H * 0.2, W, H * 0.24);
  ridge(ctx, W, H, hz + 2, 20 * sf, 0.011, st.seed % 50, mix(c.hor, dark, 0.38), mix(c.hor, dark, 0.55));
  ridge(ctx, W, H, hz + H * 0.05, 14 * sf, 0.016, 17 + (st.seed % 31), mix(c.hor, dark, 0.62), mix(c.hor, dark, 0.78));
  const gc = mix(c.hor, dark, 0.86);
  ctx.fillStyle = gc; ctx.fillRect(0, gy - 8 * sf, W, 8 * sf + 1);

  // 9. mosque and trees; the side facing the light gets a warm rim
  const kk = hasSun ? clamp(low * 1.3, 0, 1) * 0.9 : st.twi ? st.twi.k : 0;
  let tint = gc, leftSide = true;
  if (hasSun) { tint = mix(gc, rgb2hex(sunCol), 0.34 * kk); leftSide = sx < W / 2; }
  else if (st.twi) { tint = mix(gc, rgb2hex(twiCol), 0.34 * kk); leftSide = st.twi.side === 'left'; }
  else if (hasMoon && night > 0.3) { tint = mix(gc, '#4a5f8c', 0.22 * k * vis); leftSide = st.moon < 0.5; }
  ctx.save();
  ctx.translate(W / 2 - 170 * msf, gy - 165 * msf);
  ctx.scale(msf, msf);
  if ('filter' in ctx) ctx.filter = 'blur(0.3px)';
  const mgr = ctx.createLinearGradient(0, 0, 340, 0);
  mgr.addColorStop(leftSide ? 0 : 1, tint); mgr.addColorStop(0.5, gc); mgr.addColorStop(leftSide ? 1 : 0, gc);
  ctx.fillStyle = mgr;
  const tree = (x, h) => {
    ctx.fillRect(x - 1.2, 165 - h * 0.55, 2.4, h * 0.55);
    [[0, -0.75, 0.3], [-0.22, -0.58, 0.24], [0.22, -0.58, 0.24], [-0.12, -0.9, 0.2], [0.14, -0.92, 0.2]].forEach(b => { ctx.beginPath(); ctx.arc(x + b[0] * h, 165 + b[1] * h, b[2] * h, 0, 6.283); ctx.fill(); });
  };
  tree(34, 34); tree(52, 26); tree(304, 32); tree(322, 24);
  ctx.fillRect(98, 160, 144, 5);
  ctx.fillRect(112, 138, 116, 23);
  for (let x = 112; x < 228; x += 8) ctx.fillRect(x + 1, 135, 5, 3);
  ctx.fillRect(140, 126, 60, 13);
  ctx.beginPath(); ctx.moveTo(131, 128); ctx.bezierCurveTo(124, 108, 148, 94, 170, 89); ctx.bezierCurveTo(192, 94, 216, 108, 209, 128); ctx.closePath(); ctx.fill();
  ctx.fillRect(169.2, 76, 1.6, 14);
  ctx.beginPath(); ctx.arc(170, 75, 1.8, 0, 6.283); ctx.fill();
  ctx.save(); ctx.translate(170, 69); ctx.rotate(-0.5);
  ctx.beginPath(); ctx.moveTo(1.99, -3.0); ctx.arc(0, 0, 3.6, -0.985, 0.985, true); ctx.arc(1.9, 0, 3, 1.54, -1.54, false); ctx.closePath(); ctx.fill();
  ctx.restore();
  [124, 216].forEach(cx => {
    ctx.fillRect(cx - 14, 146, 28, 15);
    ctx.beginPath(); ctx.moveTo(cx - 14, 147); ctx.bezierCurveTo(cx - 14, 128, cx + 14, 128, cx + 14, 147); ctx.closePath(); ctx.fill();
    ctx.fillRect(cx - 0.5, 130, 1, 7);
  });
  const minaret = m => {
    ctx.beginPath(); ctx.moveTo(m - 4.8, 165); ctx.lineTo(m + 4.8, 165); ctx.lineTo(m + 3.2, 100); ctx.lineTo(m - 3.2, 100); ctx.closePath(); ctx.fill();
    ctx.fillRect(m - 7, 118, 14, 3); ctx.fillRect(m - 6.4, 116, 12.8, 1.2); ctx.fillRect(m - 6, 98, 12, 3);
    ctx.fillRect(m - 3.6, 84, 7.2, 15);
    ctx.beginPath(); ctx.moveTo(m - 4.6, 84); ctx.bezierCurveTo(m - 5.2, 76, m - 1.2, 71, m, 64); ctx.bezierCurveTo(m + 1.2, 71, m + 5.2, 76, m + 4.6, 84); ctx.closePath(); ctx.fill();
    ctx.fillRect(m - 0.5, 56, 1, 9);
  };
  minaret(78); minaret(262);
  if ('filter' in ctx) ctx.filter = 'none';
  const lights = Math.min(1, night * 1.3);
  if (lights > 0.02) {
    ctx.shadowColor = 'rgba(255,190,90,0.9)'; ctx.shadowBlur = 6;
    ctx.fillStyle = `rgba(255,200,100,${lights})`;
    const arch = (x, y, w, h) => { ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + w / 2); ctx.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill(); };
    [136, 164, 192].forEach(x => arch(x, 143, 12, 18));
    [152, 168, 184].forEach(x => arch(x, 129, 5, 8));
    [78, 262].forEach(m => { ctx.fillRect(m - 0.8, 130, 1.6, 8); ctx.fillRect(m - 0.8, 106, 1.6, 7); });
    ctx.shadowBlur = 0;
  }
  ctx.restore();

  // 10. reflecting pool: the scene above, mirrored and rippled
  const wh = H - gy;
  const wg = ctx.createLinearGradient(0, gy, 0, H);
  wg.addColorStop(0, mix(c.hor, dark, 0.45)); wg.addColorStop(1, mix(c.mid, dark, 0.7));
  ctx.fillStyle = wg; ctx.fillRect(0, gy, W, wh);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const rows = Math.floor(wh * R), gyD = Math.round(gy * R);
  for (let r = 0; r < rows; r++) {
    const srcY = gyD - Math.round(r * 1.7) - 2;
    if (srcY < 0) break;
    const dx = (Math.sin(r * 0.35 + st.seed) * (0.25 + r * 0.012) + (vnoise(r * 0.2, st.seed % 97) - 0.5) * 0.8) * R;
    ctx.globalAlpha = 0.78 * (1 - 0.65 * (r / rows));
    ctx.drawImage(cv, 0, srcY, cv.width, 2, dx - 3 * R, gyD + r, cv.width + 6 * R, 1);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(0, gy, W, wh);
  // glitter of the sun or moon on the water
  if (hasSun || (hasMoon && night > 0.3)) {
    const gx = hasSun ? sx : mx, col = hasSun ? sunCol : [225, 232, 255], gr = mulberry32(st.seed + 31);
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 80; i++) {
      const r = gr() * wh, x = gx + (gr() - 0.5) * (8 + r * 1.4) * sf, w = (3 + gr() * 9) * sf;
      ctx.fillStyle = rgba(col, 0.5 * (1 - r / wh) * (hasSun ? 1 : vis * 0.7));
      ctx.fillRect(x, gy + r, w, 0.8);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // 11. film grain and vignette
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.05;
  ctx.fillStyle = ctx.createPattern(grainTile(), 'repeat'); ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.restore();
  const vg = ctx.createRadialGradient(W / 2, H * 0.55, H * 0.5, W / 2, H * 0.55, Math.hypot(W, H) * 0.6);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}
