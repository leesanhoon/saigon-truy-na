'use strict';
// PROTOTYPE - NOT FOR PRODUCTION
// Question: Một game thế giới mở kiểu GTA, nhìn từ trên xuống, bối cảnh Sài Gòn, chơi trên web có vui không?
// Date: 2026-11-26
// core.js: tuning, random, screen, input (keys + touch) and sound.

// ---- Built to be checked ----------------------------------------------------------------
const params = new URLSearchParams(location.search);
const tune = new Proxy({}, { get: (_, k) => CONFIG[k].value }); // live: tune.x is CONFIG.x.value
const STEP = 1 / 60;            // simulation step in seconds; motion is per second, never per frame
const FONT = '"Segoe UI", Roboto, "Helvetica Neue", Arial, "DejaVu Sans", sans-serif';
const TITLE = 'Sài Gòn Truy Nã';
const clock = window.GAME_CLOCK || { now: () => performance.now() / 1000 }; // a check may inject one
const CHEAP = params.get('render') === 'cheap';
let seed = 1;
function rng() { // mulberry32; every gameplay random call reads this, never Math.random
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const events = [];
// a fixed hash for looks only (roof details, specks): never gameplay
function vhash(x, y) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const pick = arr => arr[Math.floor(rng() * arr.length)];
function angDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
function money(n) {
  const s = String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (n < 0 ? '-' : '') + s + ' đ';
}

// ---- Screen: the canvas fills the window; U scales the interface ------------------------
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let VW = 0, VH = 0, DPR = 1, U = 1;
function fit() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  VW = window.innerWidth; VH = window.innerHeight;
  canvas.width = Math.round(VW * DPR); canvas.height = Math.round(VH * DPR);
  canvas.style.width = VW + 'px'; canvas.style.height = VH + 'px';
  U = clamp(Math.min(VW / 1100, VH / 620), 0.8, 1.7);
}
addEventListener('resize', fit); fit();
function screenSpace() { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); }
function text(s, x, y, size, color, align = 'center', weight = 'bold') {
  size = Math.round(size);
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, size * 0.2); ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}
function textW(s, size, weight = 'bold') { ctx.font = `${weight} ${Math.round(size)}px ${FONT}`; return ctx.measureText(s).width; }
function wrap(s, maxW, size) {
  const out = []; let line = '';
  for (const w of s.split(' ')) {
    const t = line ? line + ' ' + w : w;
    if (textW(t, size, 'normal') > maxW && line) { out.push(line); line = w; } else line = t;
  }
  if (line) out.push(line);
  return out;
}
function rrect(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath(); g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function panel(x, y, w, h, alpha = 0.62) { ctx.fillStyle = `rgba(8,10,16,${alpha})`; rrect(ctx, x, y, w, h, 8 * U); ctx.fill(); }
function circle(g, x, y, r, fill, stroke, lw = 1) {
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}

// ---- Input: keys by position (event.code), OS key repeat ignored ------------------------
const down = new Set(), hit = new Set();
const pressed = code => hit.has(code);
const ACTIONS = {
  up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'],
  enter: ['KeyF', 'KeyE'], brake: ['Space'], sprint: ['ShiftLeft', 'ShiftRight'], horn: ['KeyH'],
  ok: ['Enter', 'NumpadEnter', 'Space'], pause: ['KeyP', 'Escape'],
};
const held = a => ACTIONS[a].some(c => down.has(c));
const tapped = a => ACTIONS[a].some(c => hit.has(c));
const stick = { x: 0, y: 0, m: 0 };
addEventListener('keydown', e => {
  startAudio();
  if (!e.repeat) { down.add(e.code); hit.add(e.code); }
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', e => down.delete(e.code));
addEventListener('blur', () => down.clear());
canvas.addEventListener('pointerdown', () => { startAudio(); if (scene !== 'play') hit.add('Enter'); });

// Touch: a stick on the left half, buttons on the right; shown on the first touch
const touchUI = document.getElementById('touch');
let touchOn = false;
function showTouch() { touchOn = true; }
addEventListener('touchstart', showTouch, { passive: true });
if (window.matchMedia && matchMedia('(pointer: coarse)').matches) touchOn = true;
const stickZone = document.getElementById('stickzone'), stickBase = document.getElementById('stickbase'), knob = document.getElementById('knob');
let stickId = null, sx0 = 0, sy0 = 0;
function moveStick(e) {
  let dx = (e.clientX - sx0) / 50, dy = (e.clientY - sy0) / 50;
  const m = Math.hypot(dx, dy);
  if (m > 1) { dx /= m; dy /= m; }
  stick.x = dx; stick.y = dy; stick.m = Math.min(1, m);
  knob.style.transform = `translate(${dx * 40}px, ${dy * 40}px)`;
}
stickZone.addEventListener('pointerdown', e => {
  e.preventDefault(); startAudio(); stickId = e.pointerId; stickZone.setPointerCapture(e.pointerId);
  sx0 = e.clientX; sy0 = e.clientY;
  stickBase.style.left = sx0 - 60 + 'px'; stickBase.style.top = sy0 - 60 + 'px'; stickBase.style.display = 'block';
  moveStick(e);
});
stickZone.addEventListener('pointermove', e => { if (e.pointerId === stickId) moveStick(e); });
const endStick = e => {
  if (e.pointerId !== stickId) return;
  stickId = null; stick.x = stick.y = stick.m = 0; stickBase.style.display = 'none'; knob.style.transform = '';
};
stickZone.addEventListener('pointerup', endStick); stickZone.addEventListener('pointercancel', endStick);
for (const b of document.querySelectorAll('#touch [data-code]')) {
  const code = b.dataset.code;
  const off = () => { down.delete(code); b.classList.remove('on'); };
  b.addEventListener('pointerdown', e => {
    e.preventDefault(); startAudio(); b.setPointerCapture(e.pointerId);
    down.add(code); hit.add(code); b.classList.add('on');
  });
  b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off);
  b.addEventListener('lostpointercapture', off);
}

// ---- Sound: started on first input; engine, siren and horn are held tones; M mutes -------
let audio = null, muted = false, sfxN = 0;
function startAudio() {
  if (!audio) {
    const ac = window.GAME_AUDIO || new (window.AudioContext || window.webkitAudioContext)();
    const out = ac.createGain(); out.gain.value = muted ? 0 : tune.volume; out.connect(ac.destination);
    const nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = vhash(i, 7) * 2 - 1;
    audio = { ac, out, noise: nb };
    const hold = (type, f) => {
      const o = ac.createOscillator(); o.type = type; o.frequency.value = f;
      const g = ac.createGain(); g.gain.value = 0; o.connect(g); o.start(); return { o, g };
    };
    const eng = hold('sawtooth', 60), lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 520; eng.g.connect(lp); lp.connect(out);
    const sir = hold('square', 700); sir.g.connect(out);
    const h1 = hold('square', 415), h2 = hold('square', 523); h1.g.connect(out); h2.g.connect(out);
    audio.eng = eng; audio.sir = sir; audio.horn = [h1, h2];
  }
  if (audio.ac.state === 'suspended') audio.ac.resume();
}
function setMuted(m) { muted = m; if (audio) audio.out.gain.setTargetAtTime(m ? 0 : tune.volume, audio.ac.currentTime, 0.02); }
addEventListener('tune', () => setMuted(muted));
function level(param, v, tc = 0.05) { if (audio) param.setTargetAtTime(v, audio.ac.currentTime, tc); }
function tone(freq, dur, type = 'square', vol = 0.2, delay = 0, slide = 0) {
  if (!audio || muted) return;
  const ac = audio.ac, t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.linearRampToValueAtTime(Math.max(20, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(audio.out); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.3, freq = 1200, delay = 0) {
  if (!audio || muted) return;
  const ac = audio.ac, t = ac.currentTime + delay, s = ac.createBufferSource();
  s.buffer = audio.noise;
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(audio.out);
  s.start(t, vhash(sfxN++, 3) * 0.4); s.stop(t + dur + 0.02);
}
const sfx = {
  crash: v => { noise(0.22, Math.min(0.55, v / 450), 900); tone(90, 0.12, 'square', Math.min(0.2, v / 1200)); },
  boom: () => { noise(1.3, 0.85, 420); tone(60, 0.9, 'sine', 0.6, 0, -35); },
  honk: () => { const f = 640 + vhash(sfxN++, 9) * 420; tone(f, 0.09, 'square', 0.07); tone(f, 0.09, 'square', 0.07, 0.13); },
  door: () => { noise(0.06, 0.25, 2500); tone(180, 0.05, 'square', 0.1, 0.04); },
  coin: () => { tone(1320, 0.06, 'square', 0.12); tone(1760, 0.1, 'square', 0.12, 0.06); },
  hurt: () => tone(140, 0.2, 'sawtooth', 0.25, 0, -60),
  ped: () => { tone(520, 0.08, 'triangle', 0.15, 0, 200); noise(0.08, 0.2, 1500); },
  star: () => [880, 660].forEach((f, i) => tone(f, 0.14, 'square', 0.16, i * 0.12)),
  lose: () => [784, 988, 784, 988].forEach((f, i) => tone(f, 0.1, 'square', 0.1, i * 0.1)),
  clear: () => [523, 659, 784].forEach((f, i) => tone(f, 0.12, 'triangle', 0.2, i * 0.09)),
  start: () => [392, 523, 659, 784].forEach((f, i) => tone(f, 0.1, 'square', 0.16, i * 0.08)),
  done: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.14, 'square', 0.17, i * 0.1)),
  fail: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.18, 'square', 0.17, i * 0.14)),
  check: () => { tone(988, 0.07, 'square', 0.16); tone(1319, 0.12, 'square', 0.16, 0.07); },
  alarm: () => { for (let i = 0; i < 6; i++) tone(i % 2 ? 1200 : 900, 0.12, 'square', 0.12, i * 0.13); },
  sting: () => [196, 185, 175, 165].forEach((f, i) => tone(f, 0.3, 'sawtooth', 0.18, i * 0.22)),
};
