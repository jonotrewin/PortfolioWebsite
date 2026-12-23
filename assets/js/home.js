{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), range = (v, a, b) => clamp((v - a) / (b - a));
const io3 = (t) => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, out3 = (t) => 1 - (1 - t) ** 3, lerp = (a, b, t) => a + (b - a) * t;
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- sound: made in the browser, off until asked for ---------- */
let ac = null, sound = false, hum = null;
$('#snd').addEventListener('click', (e) => {
  sound = !sound;
  if (sound && !ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { sound = false; } }
  if (sound) { ac.resume(); if (!hum) { const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = 38; f.type = 'lowpass'; f.frequency.value = 90; g.gain.value = 0; o.connect(f).connect(g).connect(ac.destination); o.start(); hum = g; } }
  else if (hum) hum.gain.value = 0;
  e.currentTarget.textContent = sound ? 'Sound on' : 'Sound off'; e.currentTarget.setAttribute('aria-pressed', sound);
});
const blip = (f, d = .05, type = 'square', v = .035) => { if (!sound) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); };

/* ---------- the descent ----------
   Everything that moves is drawn on ONE canvas at a capped resolution, over a stack of plain stills.
   Nothing is drawn while nothing changes, and the resolution drops by itself if a device can't keep up. */
const dive = $('#top'), pin = $('#pin'), cv = $('#cv'), x = cv.getContext('2d'), sheet = $('#sheet'), fin = $('#fin'), src = $('#src');
const beats = $$('[data-a]', pin).map((el) => ({ el, a: +el.dataset.a, b: +el.dataset.b, scene: el.classList.contains('scene'), mid: el.classList.contains('mid'), zoom: 'zoom' in el.dataset, on: false }));
let W = 0, H = 0, D = 1, q0 = 1, tiles = [], T = 66, port = null, tile = null, topY = 0, span = 1, dirty = true;
const img = {}, load1 = (k, f) => { const i = new Image(); i.onload = () => { (self.createImageBitmap ? createImageBitmap(i) : Promise.resolve(i)).then((b) => { img[k] = b; dirty = true; }, () => { img[k] = i; dirty = true; }); }; i.src = `./assets/img/play/${f}.webp`; };
const res = () => { D = Math.min(devicePixelRatio || 1, W < 700 ? 1.5 : 1.25, 1500 / W) * q0; cv.width = Math.round(W * D); cv.height = Math.round(H * D); mkTile(); dirty = true; };
function mkTile() {
  T = W < 600 ? 44 : 66; tile = document.createElement('canvas'); tile.width = tile.height = Math.ceil(T * D);
  const c = tile.getContext('2d'); c.scale(tile.width / T, tile.width / T); c.fillStyle = '#fefff3'; c.fillRect(0, 0, T, T);
  const tri = (col, ...q) => { c.fillStyle = col; c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(q[2], q[3]); c.lineTo(q[4], q[5]); c.fill(); };
  tri('#2a2a2a', 0, 0, T / 2, 0, 0, T / 2); tri('#ffd10f', T, 0, T / 2, 0, T, T / 2); tri('#dd6666', 0, T, T / 2, T, 0, T / 2); tri('#dd66d5', T, T, T / 2, T, T, T / 2);
}
function size() {
  topY = dive.offsetTop; span = dive.offsetHeight - pin.offsetHeight;
  const w = pin.clientWidth, h = pin.clientHeight; if (w === W && h === H) return; W = w; H = h; res();
  const p = H > W; if (p !== port) { port = p; const k = p ? 'port' : 'land'; load1('red', 'fl-' + k); load1('green', 'fg-' + k); }
  tiles = []; const cx = W / 2, cy = H / 2, m = Math.hypot(cx, cy);
  for (let ty = 0; ty < H + T; ty += T) for (let tx = 0; tx < W + T; tx += T) { const d = Math.hypot(tx + T / 2 - cx, ty + T / 2 - cy) / m, r = Math.random(); tiles.push({ x: tx + T / 2, y: ty + T / 2, s: d * .55 + r * .17, vx: (tx - cx) * .5 + (r - .5) * 200, spin: (Math.random() - .5) * 9, r }); }
}
const mouse = { x: -999, y: -999, e: 0 };
pin.addEventListener('pointermove', (e) => { if (P < .1) { const r = pin.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; mouse.e = 1; } }, { passive: true });
function drawWall(q, t) {
  mouse.e *= .95;
  for (const a of tiles) {
    const k = range(q, a.s * .8, a.s * .8 + .42); if (k >= 1) continue;
    const near = mouse.e > .02 ? Math.max(0, 1 - Math.hypot(a.x - mouse.x, a.y - mouse.y) / 190) * mouse.e : 0;
    const sc = lerp(1, .16, k * k) * (t < 1800 ? out3(clamp((t - a.s * 1100) / 600)) : 1) * (1 - near * .3) * D, flip = Math.cos(near * 2.6 + k * a.spin * 1.3), rot = k * a.spin, co = Math.cos(rot) * sc, si = Math.sin(rot) * sc;
    x.setTransform(co * flip, si * flip, -si, co, (a.x - a.vx * k * .55) * D, (a.y + k * k * H * (.25 + a.r * .55)) * D);
    x.drawImage(tile, -T / 2 - .4, -T / 2 - .4, T + .8, T + .8);
  }
}
const B = Array.from({ length: 34 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() ** 2 * 9 + 2, s: Math.random() * .5 + .25, w: Math.random() * 6 }));
function drawBub(t, dt, v, a, green) {
  x.setTransform(D, 0, 0, D, 0, 0); x.globalAlpha = a; x.strokeStyle = green ? '#aaff96' : '#cde1eb'; x.lineWidth = 1.4; x.beginPath();
  for (const b of B) { b.y -= b.s * dt * .00016 * (.4 + b.r / 8) + v * b.s * .0011; b.y = ((b.y % 1.1) + 1.1) % 1.1; const X = b.x * W + Math.sin(t * .001 + b.w) * 12, Y = b.y * H * 1.05; x.moveTo(X + b.r, Y); x.arc(X, Y, b.r, 0, 7); }
  x.stroke(); x.globalAlpha = 1;
}
// one ring of flesh, s = scale by depth
function ring(im, s, o, rot) { if (!im || o <= .01) return; x.globalAlpha = Math.min(1, o); const c = Math.cos(rot) * D * s, n = Math.sin(rot) * D * s; x.setTransform(c, n, -n, c, W / 2 * D, H / 2 * D); x.drawImage(im, -W * .95, -H * .95, W * 1.9, H * 1.9); }
const RED = [1.3, 2, 2.8, 3.7, 4.7], GRN = [1.4, 2.2, 3.1, 4.1];
const show = (el, on, d = 'block') => { el.style.display = on ? d : 'none'; };
let P = 0, last = 0, t0 = 0, vis = true, raf = 0, slow = 0, seen = 0, idle = 0, sheetOn = true, finOn = false;
function frame(t) {
  raf = vis ? requestAnimationFrame(frame) : 0; t0 = t0 || t;
  const gap = t - last, dt = Math.min(50, gap); last = t; const el = t - t0;
  const goal = clamp((scrollY - topY) / span), before = P; P += (goal - P) * (1 - Math.exp(-dt / 70)); if (Math.abs(goal - P) < .0001) P = goal;
  const p = P, moving = p !== before, vel = (p - before) * 1000;
  // watch real frame times while scrolling; step the resolution down if needed
  if (moving && gap < 200) { seen++; slow += gap; if (seen === 40) { if (slow / 40 > 21 && q0 > .5) { q0 *= .75; res(); } seen = slow = 0; } }
  const wallOn = p < .1, water = (p > .035 && p < .2) || (p > .74 && p < .9) || p > .97, alive = moving || dirty || (wallOn && (el < 1900 || mouse.e > .02));
  if (!alive && !(water && ++idle % 2)) return; dirty = false;
  // --- canvas
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.clearRect(0, 0, cv.width, cv.height);
  if (p > .01 && p < .185) { const cam = lerp(-.3, 3.72, range(p, .015, .175) ** 1.1); for (let i = 3; i >= 0; i--) { const s = 1 / Math.max(.02, RED[i] - cam); ring(img.red, s, range(s, .3, .6) * (1 - range(s, 2, 3)), i % 2 ? 3.1 : .07); } }
  if (p > .16 && p < .69) ring(img.red, lerp(.9, 1.07, out3(range(p, .16, .2))), range(p, .16, .185) * (1 - range(p, .67, .69)), Math.PI);
  if (p > .74) { const cam = lerp(-.1, 3.03, range(p, .74, .86)); for (let i = 3; i >= 0; i--) { const s = 1 / Math.max(.02, GRN[i] - cam); ring(img.green, i === 3 ? Math.min(s, 1.07) : s, range(s, .3, .6) * (i === 3 ? 1 : 1 - range(s, 2, 3)) * range(p, .74, .77), i % 2 ? 3.14 : .07); } }
  const mo = range(p, .02, .04) * (1 - range(p, .15, .175)); 
  if (mo > 0 && img.man) { const k = range(p, .04, .175), s = lerp(1.02, .14, io3(k)) * Math.min(H * .74, W * .86) / 900, r = (-8 + k * 80 + Math.sin(t * .0006) * 4) * Math.PI / 180, c = Math.cos(r) * s * D, n = Math.sin(r) * s * D; x.globalAlpha = mo; x.setTransform(c, n, -n, c, (W / 2 + Math.sin(t * .0005) * 14 - 30 * (1 - k)) * D, (H / 2 + Math.cos(t * .0007) * 18) * D); x.drawImage(img.man, -450, -508, 900, 1017); }
  if (water) drawBub(t, moving ? dt : dt * 2, vel, p < .3 ? range(p, .035, .07) * (1 - range(p, .17, .2)) * .6 : .7, p > .5);
  x.globalAlpha = 1; if (wallOn) drawWall(range(p, .006, .1), el);
  if (!moving && !beats.some((b) => b.on === null) && p === before && !firstPass) return; firstPass = false;
  // --- the few page elements
  const sk = range(p, .008, .065); if (sk < 1 !== sheetOn) { sheetOn = sk < 1; sheet.style.visibility = sheetOn ? 'visible' : 'hidden'; }
  if (sheetOn) { sheet.style.transform = `translate(-50%, calc(-50% + ${(sk * sk * H * .25).toFixed(1)}px)) scale(${(1 - io3(sk) * .93).toFixed(3)}) rotate(${(sk * 26).toFixed(2)}deg)`; sheet.style.opacity = 1 - range(sk, .8, 1); }
  for (const b of beats) {
    const o = range(p, b.a, b.a + (b.zoom ? .03 : .013)) * (1 - range(p, b.b - (b.scene ? 0 : .01), b.b + (b.scene ? .013 : 0))), on = o > 0;
    if (on !== b.on) { b.on = on; show(b.el, on); } if (!on) continue;
    b.el.style.opacity = o.toFixed(3);
    if (b.scene) b.el.style.transform = `scale(${(b.zoom ? lerp(.4, 1, out3(range(p, b.a, b.a + .05))) : b.a < .2 ? lerp(.5, 1, out3(range(p, .15, .2))) : 1 + range(p, b.a, b.b) * .05).toFixed(4)})`;
    else b.el.style.transform = b.mid ? `scale(${lerp(.92, 1.06, range(p, b.a, b.b)).toFixed(4)})` : `translateY(${((1 - out3(range(p, b.a, b.a + .02))) * 36).toFixed(1)}px)`;
  }
  const done = p > .92; if (done !== fallj.d) { fallj.d = done; fallj.textContent = done ? 'Next: Fat Hobo' : 'Skip to the end'; fallj.dataset.go = done ? 'hobo' : 'fallend'; }
  src.style.opacity = range(p, .17, .19) * (1 - range(p, .385, .39)) + range(p, .685, .69) * (1 - range(p, .9, .905));
  const fo = range(p, .92, .95); if (fo > 0 !== finOn) { finOn = fo > 0; show(fin, finOn); } if (finOn) { fin.style.opacity = fo; fin.style.transform = `translateY(${(1 - out3(fo)) * 60}px)`; }
  if (hum && sound) hum.gain.setTargetAtTime(p > .68 && p < .84 ? .16 : p > .04 && p < .3 ? .05 : 0, ac.currentTime, .3);
}
let firstPass = true; const fallj = $('#fallj');
if (!reduced) {
  load1('man', 'man-s'); size(); addEventListener('resize', () => { size(); firstPass = true; dirty = true; }); addEventListener('load', size);
  new IntersectionObserver((e) => { vis = e[0].isIntersecting; if (vis && !raf) { last = performance.now(); firstPass = dirty = true; raf = requestAnimationFrame(frame); } if (!vis && hum) hum.gain.value = 0; }).observe(dive);
} else beats.sort((a, b) => a.a - b.a).forEach((b) => pin.append(b.el)), pin.prepend(sheet), pin.append(fin);

/* ---------- playable scenes: one small dialogue player, used by the tabs and by the cone ---------- */
const PITCH = { Sudsby: 130, Pigeon: 520, Zig: 330, Micheal: 210, Clyde: 330, Maurice: 150, 'Nicholas II': 95, '': 0 };
const stage = $('#stage'), tabs = $('#tabs'); let run = 0, fxRun = 0;
tabs.innerHTML = SCENES.map((s, i) => `<button role="tab" id="t${i}" aria-controls="stage" aria-selected="false"><b>${s.title}</b><span>${s.from}</span></button>`).join('');
$$('button', tabs).forEach((b, i) => { b.onclick = () => load(i); b.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key], n = (i + d + SCENES.length) % SCENES.length; if (d) { load(n); $('#t' + n).focus(); } }; });
function load(i) {
  const s = SCENES[i]; run++; fxRun++; $$('button', tabs).forEach((b, k) => { b.setAttribute('aria-selected', k === i); b.tabIndex = k === i ? 0 : -1; }); stage.setAttribute('aria-labelledby', 't' + i);
  const pr = PROJECTS[s.from]; $('#proj').innerHTML = `<div><h3>${s.from}</h3><p class="label">${pr.who}</p></div><div><p>${pr.text}</p><div class="row">${pr.links.map(([t, u]) => `<a class="btn btn--fill" href="${u}" target="_blank" rel="noopener">${t}</a>`).join('')}${pr.video ? `<button class="btn" data-video="${pr.video}" data-title="${s.from} trailer">Watch the trailer</button>` : ''}</div></div>`;
  stage.innerHTML = `<div class="stage__bg" style="background-image:url(./assets/img/play/${s.bg}.webp)"></div>${s.fx ? '<canvas aria-hidden="true"></canvas>' : ''}`;
  if (s.items) return scanner(s);
  if (s.clues) stage.insertAdjacentHTML('beforeend', `<ul class="clues" aria-label="Clues">${s.clues.map(() => '<li>?</li>').join('')}</ul>`);
  const me = run; play(s, stage, () => me === run, () => load(i)); if (s.fx && !reduced) fx(s.fx, $('canvas', stage));
}
function play(s, host, live, again) {
  $('.box', host)?.remove(); host.insertAdjacentHTML('beforeend', '<div class="box"><div class="opts"></div><span class="name"></span><button class="line"><span class="tx" aria-live="polite"></span><span class="nx"></span></button></div>');
  const mine = s.me || 'Zig', name = $('.name', host), tx = $('.tx', host), line = $('.line', host), opts = $('.opts', host), nx = $('.nx', host);
  let queue = [...s.script], parts = [], total = 0, tick = 0, waiting = false, prepT = 0;
  // *stage directions* become handwriting; the unspoken rest stays in place, invisible, so the box never jumps
  const paint = (n) => { let c = 0, h = ''; for (const [i, w] of parts) { const k = clamp(n - c, 0, w.length), a = esc(w.slice(0, k)), b = k < w.length ? `<span style="opacity:0">${esc(w.slice(k))}</span>` : ''; h += i ? `<i>${a}${b}</i>` : a + b; c += w.length; } tx.innerHTML = h; };
  const finish = () => { clearInterval(tick); tick = 0; paint(total); nx.hidden = waiting; };
  function type(who, text) {
    name.textContent = who; name.hidden = !who; name.toggleAttribute('data-z', who === mine); parts = text.split('*').map((w, i) => [i % 2, w]).filter((q) => q[1]); total = parts.reduce((n, q) => n + q[1].length, 0);
    clearInterval(tick); if (reduced) return finish(); let n = 0; nx.hidden = true; paint(0);
    tick = setInterval(() => { if (!live()) return clearInterval(tick); n += 2; if (n % 4 === 0 && PITCH[who]) blip(PITCH[who] * (.92 + Math.random() * .16)); if (n >= total) finish(); else paint(n); }, 32);
  }
  const cue = (c) => { if (c === 'shake') { if (reduced) return; host.classList.remove('shake'); void host.offsetWidth; host.classList.add('shake'); blip(70, .3, 'sawtooth', .08); } else if (c === 'nod') { const k = $('.c-cone', host); k.classList.remove('nod'); void k.offsetWidth; k.classList.add('nod'); } else if (c?.startsWith('look:')) lookAt(c.slice(5)); else if (c) { $('.c-' + c, host).classList.add('in'); blip(60, .4, 'sawtooth', .08); } };
  function next() {
    if (tick) return finish(); if (waiting) return; const n = queue.shift(); if (!n) return done(); if (!Array.isArray(n)) return ask(n);
    type(n[0], n[1]); cue(n[2]);
    if (queue[0]?.ask) { clearInterval(prepT); prepT = setInterval(() => { if (!live()) return clearInterval(prepT); if (!tick) { clearInterval(prepT); setTimeout(() => live() && !waiting && queue[0]?.ask && ask(queue.shift()), 300); } }, 80); }
  }
  function ask(n) {
    waiting = true; nx.hidden = true; opts.innerHTML = n.ask.map((o, k) => `<button style="--i:${k}"${o.used ? ' class="done"' : ''}>${esc(o.t)}</button>`).join('');
    $$('button', opts).forEach((b, k) => { b.onclick = () => {
      const o = n.ask[k]; o.used = true; waiting = false; opts.innerHTML = ''; blip(660, .08, 'triangle', .08);
      queue = [[mine, o.t.replace(/^\(Lie\) /, '')], ...o.then, ...(n.ask.some((q) => q.ok) && !o.ok ? [n] : []), ...queue]; line.focus({ preventScroll: true }); next();
      if (o.clue != null) { const li = $$('.clues li', host)[o.clue]; li.textContent = s.clues[o.clue]; li.className = 'on'; blip(880, .2, 'triangle', .1); }
    }; });
  }
  function done() { waiting = true; nx.hidden = true; opts.innerHTML = `<button style="--i:0">Play it again</button><a style="--i:1" href="${s.credit[1]}" target="_blank" rel="noopener">${s.credit[0]}</a>`; $('button', opts).onclick = () => { (function clr(q) { q.forEach((w) => w.ask?.forEach((o) => { o.used = false; clr(o.then); })); })(s.script); again(); }; }
  line.onclick = next; next();
}
const fhs = $('#fhstage'); let fr = 0, look = null, lookAt = () => {};
const cone = () => { const me = ++fr; look = null; $$('.in', fhs).forEach((e) => e.classList.remove('in')); play(CONE, fhs, () => me === fr, cone); };

/* ---------- Fat Hobo: same recipe as the fall. One canvas, stills, nothing drawn while nothing moves. ---------- */
const hobo = $('#hobo'), fpin = $('#fhpin'), STOPS = BOARD.filter((b) => b[5]), S0 = .3, S1 = .87;
if (reduced) { cone(); $('#bl').remove(); $('#wake').remove(); STOPS.forEach((b) => { const p = document.createElement('p'); p.className = 'fline'; p.innerHTML = `<b>${b[4]}</b>${esc(b[5])}`; fhs.before(p); }); }
else {
  const c = $('#fcv'), g = c.getContext('2d'), pic = {}, bl = $('#bl'), wake = $('#wake'), slam = $('#slam'), sh = $('h2', slam), alley = $('#alley'), lu = $('#lu'), ll = $('#ll'), jump = $('#fhj');
  let w = 0, h = 0, d = 1, k0 = 1, top = 0, len = 1, p = 0, last = 0, raf = 0, on = false, dirty = true, stop = -1, started = false, n = 0, sum = 0, cam = null, st = {};
  const fit = () => { top = hobo.offsetTop; len = hobo.offsetHeight - fpin.offsetHeight; if (w !== fpin.clientWidth || h !== fpin.clientHeight) { w = fpin.clientWidth; h = fpin.clientHeight; d = Math.min(devicePixelRatio || 1, w < 700 ? 1.5 : 1.25, 1500 / w) * k0; c.width = w * d; c.height = h * d; } dirty = true; };
  const loadPics = () => { if (pic.asked) return; pic.asked = 1; BOARD.forEach(([k]) => { const i = new Image(); i.onload = () => (self.createImageBitmap ? createImageBitmap(i) : Promise.resolve(i)).then((b) => { pic[k] = b; dirty = true; }); i.src = `./assets/img/play/b-${k}.webp`; }); };
  const set = (el, key, v) => { if (st[key] !== v) { st[key] = v; el.style.display = v ? 'block' : 'none'; } };
  const zoom = () => Math.min(w * .8 / 450, h * .56 / 540), at = (b) => ({ x: b[1], y: b[2], z: zoom(), r: -b[3] * .6 });
  const wide = () => ({ x: 420, y: w < h ? 560 : 520, z: w < h ? h * .5 / 1500 : Math.max(w / 2900, h * .62 / 1500), r: 0 });
  const blend = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: a.z * (b.z / a.z) ** t, r: lerp(a.r, b.r, t) });
  lookAt = (k) => { const b = BOARD.find((q) => q[0] === k); look = { ...at(b), z: zoom() * .82, x: b[1] + (w < h ? 0 : 440), y: b[2] + (w < h ? 215 : 0) }; setTimeout(() => { look = null; }, 2600); };
  function path(q) { // where the camera is, and how much string is out
    const u = q * STOPS.length; if (u <= 0) return { c: at(STOPS[0]), s: 0 };
    const i = Math.min(STOPS.length - 1, Math.floor(u)), f = u - i, a = at(STOPS[i]);
    if (i === STOPS.length - 1 || f < .56) return { c: a, s: i, i };
    const t = io3((f - .56) / .44), m = blend(a, at(STOPS[i + 1]), t); m.z *= 1 - .42 * Math.sin(Math.PI * t); return { c: m, s: i + t, i: -1 };
  }
  function board(v, s) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#ffdf10'; g.fillRect(0, 0, c.width, c.height);
    const r = v.r * Math.PI / 180, co = Math.cos(r) * v.z * d, si = Math.sin(r) * v.z * d, ox = w / 2 * d, oy = h * (w < h ? .37 : .38) * d;
    g.setTransform(co, si, -si, co, ox - v.x * co + v.y * si, oy - v.x * si - v.y * co);
    g.fillStyle = '#f2cb00'; for (let y = -900; y < 1700; y += 260) for (let x = -1400; x < 2600; x += 260) { const o = (y / 260 & 1) * 130; g.beginPath(); g.moveTo(x + o, y - 70); g.lineTo(x + o + 70, y); g.lineTo(x + o, y + 70); g.lineTo(x + o - 70, y); g.fill(); }
    for (const [k, x, y, t] of BOARD) { const im = pic[k]; if (!im) continue; if (Math.hypot(x - v.x, y - v.y) * v.z > Math.hypot(w, h) * .5 + 420 * v.z) continue; g.save(); g.translate(x, y); g.rotate(t * Math.PI / 180); g.drawImage(im, -225, -270); g.restore(); }
    const pin = (b) => [b[1] + b[3] * 3.6, b[2] - 236]; g.lineCap = 'round'; g.lineWidth = 9; g.strokeStyle = '#d10d0d'; g.beginPath(); g.moveTo(...pin(STOPS[0]));
    for (let i = 1; i < STOPS.length && i - 1 < s; i++) { const a = pin(STOPS[i - 1]), b = pin(STOPS[i]), t = Math.min(1, s - i + 1), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 + 46, qx = lerp(a[0], mx, t), qy = lerp(a[1], my, t); g.quadraticCurveTo(qx, qy, lerp(qx, lerp(mx, b[0], t), t), lerp(qy, lerp(my, b[1], t), t)); }
    g.stroke(); for (const b of BOARD) { const a = pin(b); g.fillStyle = '#1c1b1a'; g.beginPath(); g.arc(a[0] + 3, a[1] + 4, 15, 0, 7); g.fill(); g.fillStyle = '#d10d0d'; g.beginPath(); g.arc(a[0], a[1], 14, 0, 7); g.fill(); g.fillStyle = '#ff8d8d'; g.beginPath(); g.arc(a[0] - 4, a[1] - 5, 4, 0, 7); g.fill(); }
  }
  const LID = [[0, 0], [.03, 0], [.05, .28], [.062, .05], [.085, .55], [.098, .12], [.125, 1.15], [1, 1.15]];
  function tick(t) {
    raf = on ? requestAnimationFrame(tick) : 0; const gap = t - last, dt = Math.min(50, gap); last = t;
    const goal = clamp((scrollY - top) / len), was = p; p += (goal - p) * (1 - Math.exp(-dt / 70)); if (Math.abs(goal - p) < .0001) p = goal; const move = p !== was;
    if (move && gap < 200) { n++; sum += gap; if (n === 40) { if (sum / 40 > 21 && k0 > .5) { k0 *= .75; w = 0; fit(); } n = sum = 0; } }
    // the camera glides towards its target, so the cone can also point it at a photo
    const q = range(p, S0, S1), end = io3(range(p, .885, .955)), way = path(q); let aim = p < S0 ? blend(at(STOPS[0]), wide(), 1 - out3(range(p, .235, S0))) : end > 0 ? blend(way.c, wide(), end) : way.c;
    if (end >= 1 && look) aim = look; const glide = end >= 1 && cam ? 1 - Math.exp(-dt / 170) : 1; const c2 = cam ? blend(cam, aim, glide) : aim, go = !cam || Math.abs(c2.x - cam.x) + Math.abs(c2.y - cam.y) > .3 || Math.abs(c2.z / cam.z - 1) > .0006; if (go) cam = c2;
    if (!move && !dirty && !go) return; dirty = false;
    set(alley, 'a', p < .185); set(lu, 'u', p < .13); set(ll, 'l', p < .13);
    if (p < .185) { let e = 0; for (let i = 1; i < LID.length; i++) if (p <= LID[i][0]) { e = lerp(LID[i - 1][1], LID[i][1], io3(range(p, LID[i - 1][0], LID[i][0]))); break; } lu.style.transform = `translateY(${-e * 100}%)`; ll.style.transform = `translateY(${e * 100}%)`; alley.style.transform = `scale(${(1.14 - range(p, .03, .16) * .12).toFixed(4)}) rotate(${((1 - out3(range(p, .03, .13))) * -5).toFixed(2)}deg)`; }
    set(wake, 'w', p > .004 && p < .06);
    const sl = range(p, .165, .185), out = range(p, .235, .285); set(slam, 's', sl > 0 && out < 1);
    if (st.s) { slam.style.opacity = sl < 1 ? Math.min(1, sl * 3) : 1; sh.style.transform = `scale(${lerp(3.4, 1, out3(sl)).toFixed(3)}) rotate(${((1 - sl) * -9).toFixed(2)}deg)`; slam.style.transform = `translateY(${(-out * out * 104).toFixed(2)}%)`; }
    if (p > .16) loadPics(); if (p > .23) board(cam, end > 0 ? STOPS.length : p < S0 ? 0 : way.s);
    const i = p >= S0 - .012 && p < .885 ? (p < S0 ? 0 : way.i ?? -1) : -1; if (i !== stop) { stop = i; set(bl, 'b', i >= 0); if (i >= 0) { bl.innerHTML = `<b>${STOPS[i][4]}</b>${esc(STOPS[i][5])}`; blip(PITCH[STOPS[i][4]] || 120 + i * 30, .12, 'square', .05); } }
    const talk = p > .955; if (talk !== st.t) { set(fhs, 't', talk); if (talk && !started) { started = true; cone(); } }
  }
  fit(); addEventListener('resize', fit); addEventListener('load', fit);
  new IntersectionObserver((e) => { on = e[0].isIntersecting; if (on && !raf) { fit(); loadPics(); last = performance.now(); raf = requestAnimationFrame(tick); } }, { rootMargin: '30% 0px' }).observe(hobo);
}

/* ---------- getting around ---------- */
const menu = $('#menu'), wipe = $('#wipe'), DEST = {
  top: () => 0, fall: () => dive.offsetTop + span * .2, fallend: () => reduced ? fin.getBoundingClientRect().top + scrollY - 90 : dive.offsetTop + span * .985, hobo: () => hobo.offsetTop + 2, cone: () => reduced ? fhs.getBoundingClientRect().top + scrollY - 70 : hobo.offsetTop + hobo.offsetHeight - fpin.offsetHeight - 2, hoboend: () => $('#hobo-end').offsetTop,
  play: () => $('#play').offsetTop, pages: () => $('#pages').offsetTop, work: () => $('#work').offsetTop, jams: () => $('#jams').offsetTop, contact: () => $('#contact').offsetTop };
function go(to) {
  const m = to.match(/^scene(\d)/), land = () => { if (m) load(+m[1]); const y = m ? (innerHeight < 520 ? stage : tabs).getBoundingClientRect().top + scrollY - 70 : DEST[to](); scrollTo({ top: y, behavior: 'instant' }); };
  if (menu.open) menu.close(); if (reduced) return land();
  wipe.classList.remove('go'); void wipe.offsetWidth; wipe.classList.add('go'); blip(180, .2, 'triangle', .08); setTimeout(land, 360);
}
document.addEventListener('click', (e) => { const a = e.target.closest('[data-go]'); if (a) { e.preventDefault(); go(a.dataset.go); } });
$('#mb').onclick = () => menu.showModal(); $('[data-menu]').onclick = () => menu.showModal();
const trailer = $('#trailer'), tv = $('#tv');
document.addEventListener('click', (e) => { const b = e.target.closest('[data-video]'); if (!b) return; tv.innerHTML = `<iframe src="${esc(b.dataset.video)}?autoplay=1" title="${esc(b.dataset.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`; trailer.showModal(); });
trailer.addEventListener('close', () => { tv.innerHTML = ''; });
$$('dialog').forEach((d) => { $('.x', d).onclick = () => d.close(); d.addEventListener('click', (e) => { if (e.target === d && d.id === 'reader') { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right) d.close(); } }); });
const where = $('#where'), AREAS = [['#top', 'Last Wail'], ['#hobo', 'Fat Hobo'], ['#play', 'Scenes'], ['#hobo-end', 'Fat Hobo'], ['#pages', 'Stories'], ['#work', 'More games'], ['#jams', 'Jam games'], ['#contact', 'Contact']];
const areaIO = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) where.textContent = AREAS.find((a) => a[0] === '#' + e.target.id)[1]; }), { rootMargin: '-50% 0px -50% 0px' });
AREAS.forEach((a) => areaIO.observe($(a[0])));

function scanner(s) {
  stage.insertAdjacentHTML('beforeend', `<div class="scan"><div class="items">${s.items.map(([n]) => `<button aria-pressed="false">${n}</button>`).join('')}</div><div class="read" aria-live="polite"><b>Item descriptions from Roadside Research</b>In-game text I edited and wrote. Scan something.</div></div><div class="beam"></div>`);
  const me = run, read = $('.read', stage), beam = $('.beam', stage);
  $$('.items button', stage).forEach((b, k) => b.onclick = () => { $$('.items button', stage).forEach((x) => x.setAttribute('aria-pressed', x === b)); beam.classList.remove('go'); void beam.offsetWidth; beam.classList.add('go'); blip(1200, .5, 'sine', .06); setTimeout(() => { if (me === run) read.innerHTML = `<b>${esc(s.items[k][0])}</b>${esc(s.items[k][1])}`; }, reduced ? 0 : 280); });
}
/* bath bubbles and drifting feathers; tap or hover pops and stirs them */
function fx(kind, c) {
  const me = fxRun, x = c.getContext('2d'), w = stage.clientWidth, h = stage.clientHeight, d = Math.min(1.25, devicePixelRatio || 1); c.width = w * d; c.height = h * d; x.scale(d, d);
  const N = kind === 'bubbles' ? 22 : 12, A = Array.from({ length: N }, () => ({ x: Math.random() * w, y: Math.random() * h, r: kind === 'bubbles' ? 8 + Math.random() ** 2 * 44 : 14 + Math.random() * 14, s: .25 + Math.random() * .6, p: Math.random() * 7 })), COL = ['#fefff3', '#ffd10f', '#dd66d5'];
  stage.onpointermove = (e) => { const r = stage.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top; for (const a of A) { const dx = a.x - mx, dy = a.y - my, q = Math.hypot(dx, dy); if (kind === 'bubbles' ? q < a.r : q < 80) { if (kind === 'bubbles') { a.pop = 1; blip(500 + 6000 / a.r, .06, 'sine', .05); } else { a.x += dx / q * 7; a.y += dy / q * 7; } } } };
  let on = true; new IntersectionObserver((e) => { on = e[0].isIntersecting; }).observe(stage);
  (function f(t) {
    if (me !== fxRun || !c.isConnected) return; requestAnimationFrame(f); if (!on) return; x.clearRect(0, 0, w, h);
    for (const a of A) {
      if (kind === 'bubbles') { a.y -= a.s; const X = a.x + Math.sin(t * .001 + a.p) * 14; if (a.pop) { a.pop += .14; x.globalAlpha = Math.max(0, 2 - a.pop); } x.beginPath(); x.arc(X, a.y, a.r * (a.pop ? .8 + a.pop * .25 : 1), 0, 7); x.fillStyle = 'rgba(255,255,255,.13)'; if (!a.pop) x.fill(); x.lineWidth = 2; x.strokeStyle = 'rgba(255,255,255,.75)'; x.stroke(); x.beginPath(); x.arc(X, a.y, a.r * .7, 3.6, 4.5); x.stroke(); x.globalAlpha = 1; if (a.y < -60 || a.pop > 2) { a.y = h + 50; a.x = Math.random() * w; a.pop = 0; } }
      else { a.y += a.s; a.x += Math.sin(t * .0012 + a.p) * .9; x.save(); x.translate(a.x, a.y); x.rotate(Math.sin(t * .001 + a.p) * 1.1 + 1); x.fillStyle = COL[a.r * 7 % 3 | 0]; x.beginPath(); x.moveTo(0, -a.r); x.quadraticCurveTo(a.r * .55, 0, 0, a.r); x.quadraticCurveTo(-a.r * .55, 0, 0, -a.r); x.fill(); x.strokeStyle = '#1c1b1a'; x.lineWidth = 1.4; x.beginPath(); x.moveTo(0, -a.r); x.lineTo(0, a.r * 1.35); x.stroke(); x.restore(); if (a.y > h + 40) { a.y = -40; a.x = Math.random() * w; } }
    }
  })(0);
}
load(0);

/* ---------- the rest of the work ---------- */
const PIC = './assets/img/', out = 'target="_blank" rel="noopener"';
$('#cards').innerHTML = REEL.map((r) => `<li><span class="fr${r.small ? ' sm memphis' : ''}"><img src="${PIC}${r.img[0]}" width="${r.img[1]}" height="${r.img[2]}" alt="${esc(r.title)} art" loading="lazy" decoding="async"></span><h3>${esc(r.title)}</h3><p class="label">${esc(r.who)}</p><p>${esc(r.text)}</p><a class="go" href="${r.link[1]}" ${out}>${r.link[0]}</a></li>`).join('');
$('#jam').innerHTML = JAMS.map((j) => `<li><a href="${j.url}" ${out}><img src="${PIC}${j.img}" alt="" loading="lazy" decoding="async"><div><h3>${esc(j.title)}</h3><p>${esc(j.text)}</p></div><b>${esc(j.tag)}</b></a></li>`).join('');

/* ---------- pages: a stack you can throw ---------- */
const deck = $('#deck'); let top = 0;
const rich = (t) => esc(t).replace(/\*(.+?)\*/g, '<em>$1</em>'), para = (t) => `<p>${rich(t).replace(/\n/g, '<br>')}</p>`;
deck.innerHTML = PAGES.map((p, i) => { let t = p.full.slice(...p.show); const z = t.length - 1; if (p.cut) t[z] = t[z].slice(0, t[z].indexOf(p.cut) + p.cut.length); return `<article class="pg poem"><span class="label">${p.kind}</span><h3>${p.title}</h3>${t.map(para).join('')}${p.cut || p.full.length > t.length ? `<button class="btn btn--fill" data-read="${i}">Read it all</button>` : ''}</article>`; }).join('');
const reader = $('#reader'); let cur = 0;
const read = (i) => { cur = i; const p = PAGES[i]; $('#rk').textContent = p.kind; $('#rt').textContent = p.title; $('#rb').innerHTML = p.full.map(para).join(''); $('#rn').textContent = `Next: ${PAGES[(i + 1) % PAGES.length].title}`; if (!reader.open) reader.showModal(); reader.scrollTop = 0; };
deck.addEventListener('click', (e) => { const b = e.target.closest('[data-read]'); if (b) read(+b.dataset.read); }); $('#rn').onclick = () => read((cur + 1) % PAGES.length);
const pg = $$('.pg', deck), TI = [-1.5, 2.6, -3.4, 4.4];
const lay = () => { pg.forEach((e, i) => { const k = (i - top + pg.length) % pg.length; e.style.zIndex = pg.length - k; e.style.transform = `translate(${k * 5}px, ${k * 9}px) rotate(${TI[k % 4]}deg)`; e.style.opacity = 1; e.toggleAttribute('inert', k > 0); }); $('#pc').textContent = `${top + 1} of ${pg.length}`; };
let busy = false;
const fling = (dir) => { if (busy) return; busy = true; const e = pg[top]; e.classList.remove('drag'); e.style.transform = `translate(${dir * (innerWidth * .7)}px, -40px) rotate(${dir * 30}deg)`; e.style.opacity = 0; blip(180, .12, 'triangle', .1); setTimeout(() => { e.style.transition = 'none'; top = (top + 1) % pg.length; lay(); void e.offsetWidth; e.style.transition = ''; busy = false; }, reduced ? 0 : 360); };
$('#pn').onclick = () => fling(1); lay();
let d0 = null; deck.addEventListener('pointerdown', (e) => { if (busy || e.target.closest('button')) return; d0 = { x: e.clientX, id: e.pointerId, dx: 0 }; });
addEventListener('pointermove', (e) => { if (!d0 || e.pointerId !== d0.id) return; d0.dx = e.clientX - d0.x; if (Math.abs(d0.dx) > 6) { pg[top].classList.add('drag'); pg[top].style.transform = `translate(${d0.dx}px, ${Math.abs(d0.dx) * -.06}px) rotate(${d0.dx * .05 + TI[0]}deg)`; } });
const drop = () => { if (!d0) return; const dx = d0.dx; d0 = null; pg[top].classList.remove('drag'); Math.abs(dx) > 70 ? fling(Math.sign(dx)) : lay(); };
addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
}
