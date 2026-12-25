const $ = (i) => document.getElementById(i), PX = 52, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), uid = () => Math.random().toString(36).slice(2, 9);
const IC = { x: 'M6 6l12 12M18 6L6 18', play: 'M8 5v14l11-7z', pause: 'M7 5h3v14H7zM14 5h3v14h-3z', undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3', ok: 'M5 12.5l5 5L20 7', cut: 'M12 4v16M8 8l-4 4 4 4M16 8l4 4-4 4', speed: 'M4 17a9 9 0 1 1 16 0M12 14l4-5', vol: 'M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M19 7a8 8 0 0 1 0 10', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', filter: 'M12 3a9 9 0 1 0 0 18M12 3v18M12 3a9 9 0 0 1 0 18M12 9h8M12 15h8', fx: 'M13 3L5 14h6l-1 7 8-11h-6z', trans: 'M4 6h7v12H4zM13 6h7v12h-7zM9 12h6', fit: 'M7 3v14h14M3 7h14v14', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', text: 'M5 6V4h14v2M12 4v16M9 20h6', music: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z', mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3', auto: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 16v4M17 18h4', edit: 'M4 20h4L20 8l-4-4L4 16z', flip: 'M12 3v18M9 7L3 18h6zM15 7l6 11h-6z', rot: 'M20 12a8 8 0 1 1-3-6M20 3v5h-5' };
const ic = (n) => `<svg class="i" viewBox="0 0 24 24"><path d="${IC[n]}"/></svg>`;
const S = { clips: [], texts: [], auds: [], ratio: '9:16', res: 720 }, media = {};
let T = 0, playing = false, sel = null, raf = 0, imgT0 = 0, curI = -1, ac = null, bus, rec = null, snap = null, hist = [], fut = [], quick = null;
const cv = $('cv'), g = cv.getContext('2d'), off = document.createElement('canvas'), og = off.getContext('2d');
const RAT = { '9:16': [9, 16], '16:9': [16, 9], '1:1': [1, 1], '4:5': [4, 5] };
const FIL = { yoq: 'Asl', iliq: 'Iliq', sovuq: 'Sovuq', oqqora: 'Oq-qora', kino: 'Kino', retro: 'Retro', yorqin: 'Yorqin', tun: 'Tun' };
const FX = { yoq: "Yo'q", rgb: 'RGB ajralish', shake: 'Silkinish', zoom: 'Zoom puls', flash: 'Chaqnash', vhs: 'VHS', vin: 'Vinyet' };
const TRN = { yoq: "Yo'q", fade: "So'nish", slide: 'Surilish', zoom: 'Zoom', black: 'Qora' };
const FONTS = { SG: 'Grotesk', Anton: 'Anton', Bebas: 'Bebas', Montser: 'Montserrat', Pacifico: 'Pacifico' };
const COL = ['#ffffff', '#ffd84d', '#ff6b6b', '#ff4f8b', '#8f6bff', '#3f8cff', '#8fd3ac', '#111111'];
const len = (c) => (c.out - c.in) / c.speed, total = () => S.clips.reduce((a, c) => a + len(c), 0), startOf = (i) => S.clips.slice(0, i).reduce((a, c) => a + len(c), 0);
const at = (t) => { let s = 0; for (let i = 0; i < S.clips.length; i++) { const l = len(S.clips[i]); if (t < s + l || i === S.clips.length - 1) return { i, c: S.clips[i], s, l, k: t - s }; s += l; } return null; };
const fmt = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function toast(t) { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => $('toast').classList.remove('on'), 2400); }
function busy(t, p, d = '') { $('busy').classList.toggle('on', t !== null); if (t === null) return; $('busy').querySelector('b').textContent = t; $('busy').querySelector('i').style.width = p * 100 + '%'; $('busy').querySelector('p').textContent = d; $('busy').querySelector('.pr').style.display = p < 0 ? 'none' : ''; }

/* ---------- tarix ---------- */
const plain = () => JSON.stringify({ clips: S.clips, texts: S.texts, auds: S.auds, ratio: S.ratio });
function save() { hist.push(plain()); if (hist.length > 60) hist.shift(); fut = []; btns(); }
function restore(s) { stop(); Object.assign(S, JSON.parse(s)); sel = null; size(); sync(); seek(Math.min(T, total())); }
$('undo').onclick = () => { if (hist.length) { fut.push(plain()); restore(hist.pop()); } }; $('redo').onclick = () => { if (fut.length) { hist.push(plain()); restore(fut.pop()); } };
function btns() { $('undo').disabled = !hist.length; $('redo').disabled = !fut.length; }

/* ---------- fayl qo'shish ---------- */
const ev = (el, n, ms = 9000) => new Promise((r, j) => { const t = setTimeout(() => j(new Error(n)), ms); el.addEventListener(n, () => { clearTimeout(t); r(); }, { once: true }); el.addEventListener('error', () => { clearTimeout(t); j(new Error('media')); }, { once: true }); });
const frame = (el) => new Promise((q) => { const t = setTimeout(q, 160); if (el.requestVideoFrameCallback) el.requestVideoFrameCallback(() => { clearTimeout(t); q(); }); });
async function load(f) {
  const url = URL.createObjectURL(f), id = uid();
  if (f.type.startsWith('image') || /\.(heic|jpe?g|png|webp|gif)$/i.test(f.name)) { const el = new Image(); el.src = url; await el.decode(); media[id] = { type: 'image', el, w: el.naturalWidth, h: el.naturalHeight, D: 60, th: [shot(el, el.naturalWidth, el.naturalHeight)], mv: [] }; return { id: uid(), m: id, in: 0, out: 3 }; }
  const el = document.createElement('video'); Object.assign(el, { playsInline: true, preload: 'auto', src: url }); el.setAttribute('playsinline', ''); el.setAttribute('webkit-playsinline', ''); el.muted = true; el.load();
  if (el.readyState < 1) await ev(el, 'loadedmetadata');
  if (!isFinite(el.duration)) { el.currentTime = 1e7; await ev(el, 'seeked').catch(() => {}); }
  const D = isFinite(el.duration) ? el.duration : el.currentTime, th = [], mv = [], n = clamp(Math.round(D / 1.5), 2, 14); let prev = null;
  try { await Promise.race([el.play(), new Promise((q) => setTimeout(q, 1500))]); await new Promise((q) => setTimeout(q, 120)); el.pause(); } catch (e) { /* iOS kadrni ijrodan keyin beradi */ }
  const s = document.createElement('canvas'); s.width = 32; s.height = 32; const sg = s.getContext('2d', { willReadFrequently: true });
  for (let i = 0; i < n; i++) { try { const p = ev(el, 'seeked', 4000); el.currentTime = Math.min(D - .05, (i + .5) * D / n); await p; await frame(el); th.push(shot(el, el.videoWidth, el.videoHeight)); sg.drawImage(el, 0, 0, 32, 32); const d = sg.getImageData(0, 0, 32, 32).data; let q = 0; if (prev) for (let k = 0; k < d.length; k += 4) q += Math.abs(d[k] - prev[k]) + Math.abs(d[k + 1] - prev[k + 1]); prev = d; mv.push(q); } catch (e) { /* shu kadrsiz davom */ } }
  el.muted = false; el.currentTime = 0; media[id] = { type: 'video', el, w: el.videoWidth, h: el.videoHeight, D, th, mv }; return { id: uid(), m: id, in: 0, out: D };
}
function shot(el, w, h) { const c = document.createElement('canvas'), k = 96 / Math.min(w, h); c.width = w * k; c.height = h * k; c.getContext('2d').drawImage(el, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .6); }
$('fv').onchange = async (e) => {
  const fs = [...e.target.files]; e.target.value = ''; if (!fs.length) return; const first = !S.clips.length; if (!first) save(); let bad = 0; const nw = [];
  for (let i = 0; i < fs.length; i++) { busy('Yuklanmoqda', i / fs.length, `${i + 1} / ${fs.length}`); try { nw.push({ ...(await load(fs[i])), speed: 1, vol: 1, fil: 'yoq', fx: 'yoq', trn: 'yoq', fit: 'fill', rot: 0, flip: false }); } catch (x) { bad++; } }
  busy(null); if (bad) toast(`${bad} ta fayl ochilmadi`); if (!nw.length) return;
  if (first) { const m = media[nw[0].m]; S.ratio = m.w > m.h * 1.1 ? '16:9' : m.w > m.h * .9 ? '1:1' : '9:16'; }
  const p = first ? 0 : (at(T)?.i ?? -1) + 1; S.clips.splice(p, 0, ...nw); $('home').hidden = true; $('ed').hidden = false; size(); sync(); seek(first ? 0 : startOf(p));
  if (quick) { const q = quick; quick = null; if (q === 'auto') auto(); else if (q === 'text') addText(); else if (q === 'music') $('hint').textContent = '"Musiqa"ni bosing'; else { sel = { k: 'clip', id: S.clips[0].id }; sync(); sheets.speed(); } }
};
$('new').onclick = $('add').onclick = () => { stop(); $('fv').click(); }; document.querySelectorAll('[data-q]').forEach((b) => { b.onclick = () => { quick = b.dataset.q; $('fv').click(); }; });
$('fa').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const a = await snd(URL.createObjectURL(f)); save(); S.auds = S.auds.filter((x) => x.voice); S.auds.push({ id: uid(), m: a, t0: 0, dur: 0, vol: .7, name: f.name.replace(/\.\w+$/, ''), loop: true }); sync(); toast("Musiqa qo'shildi"); } catch (x) { toast('Bu audio ochilmadi'); } };
async function snd(url) { const el = new Audio(); el.preload = 'auto'; el.src = url; el.load(); if (el.readyState < 1) await ev(el, 'loadedmetadata'); const id = uid(); media[id] = { type: 'audio', el, D: el.duration }; return id; }

/* ---------- ovoz va ijro ---------- */
function audio() {
  if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); bus = ac.createGain(); bus.connect(ac.destination); } if (ac.state !== 'running') ac.resume();
  for (const m of Object.values(media)) if (m.el instanceof HTMLMediaElement && !m.gain) { m.gain = ac.createGain(); ac.createMediaElementSource(m.el).connect(m.gain).connect(bus); const p = m.el.play(); if (p) p.then(() => { if (!m.live) m.el.pause(); }).catch(() => {}); }
}
function enter(i, k) {
  const pc = S.clips[curI]; if (pc && media[pc.m].type === 'video' && S.clips[i]?.m !== pc.m) { media[pc.m].live = false; media[pc.m].el.pause(); }
  if (curI >= 0 && curI !== i && playing) { off.width = cv.width; off.height = cv.height; og.drawImage(cv, 0, 0); snap = off; } else snap = null; curI = i; const c = S.clips[i], m = media[c.m];
  if (m.type === 'video') { m.live = true; if (m.gain) m.gain.gain.value = c.vol; m.el.playbackRate = c.speed; const w = c.in + k * c.speed; if (Math.abs(m.el.currentTime - w) > .12) m.el.currentTime = w; m.el.play().catch(() => {}); } imgT0 = performance.now() / 1000 - k;
  const n = S.clips[i + 1]; if (n && n.m !== c.m && media[n.m].type === 'video') media[n.m].el.currentTime = n.in;
}
function play() { if (!S.clips.length) return; audio(); if (T >= total() - .05) T = 0; playing = true; $('play').innerHTML = ic('pause'); const a = at(T); curI = -1; enter(a.i, a.k); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); }
function stop() { playing = false; cancelAnimationFrame(raf); $('play').innerHTML = ic('play'); for (const m of Object.values(media)) if (m.el.pause) { m.live = false; m.el.pause(); } curI = -1; snap = null; }
function tick() {
  if (!playing) return; raf = requestAnimationFrame(tick); const c = S.clips[curI], m = media[c.m], s = startOf(curI), l = len(c); let k;
  if (m.type === 'video') { k = (m.el.currentTime - c.in) / c.speed; if (m.el.ended) k = l; } else k = performance.now() / 1000 - imgT0; k = Math.max(0, k);
  if (k >= l - .015) { if (curI + 1 < S.clips.length) { enter(curI + 1, 0); return; } T = total(); draw(); if (rec) return finish(); stop(); ui(); return; }
  T = s + k; auds(); draw(k, l); ui(); if (rec) busy('Eksport qilinmoqda', T / total(), "Ekranni o'chirmang va sahifadan chiqmang");
}
function auds() { for (const a of S.auds) { const m = media[a.m], e = m.el, on = T >= a.t0 && (a.loop || T < a.t0 + m.D); if (m.gain) m.gain.gain.value = a.vol * (a.loop ? clamp((total() - T) / 1.2, 0, 1) : 1); if (on && !m.live) { m.live = true; e.currentTime = (T - a.t0) % m.D; e.play().catch(() => {}); } else if (on && a.loop && e.ended) { e.currentTime = 0; e.play().catch(() => {}); } else if (!on && m.live) { m.live = false; e.pause(); } } }
let seekQ = 0; function seek(t) {
  T = clamp(t, 0, total()); const a = at(T); ui(); if (!a) { g.clearRect(0, 0, cv.width, cv.height); return; } const m = media[a.c.m]; if (m.type === 'image') return draw(a.k, a.l);
  const w = clamp(a.c.in + a.k * a.c.speed, 0, m.D - .03), id = ++seekQ; if (Math.abs(m.el.currentTime - w) < .02 && m.el.readyState > 1) return draw(a.k, a.l); m.el.currentTime = w; m.el.addEventListener('seeked', () => { if (id === seekQ && !playing) { draw(a.k, a.l); frame(m.el).then(() => { if (id === seekQ && !playing) draw(a.k, a.l); }); } }, { once: true });
}
$('play').onclick = () => (playing ? (stop(), seek(T)) : play());
document.addEventListener('visibilitychange', () => { if (document.hidden && playing) { if (rec) { rec.bad = true; finish(); } else stop(); } });

/* ---------- chizish ---------- */
function size() { const [a, b] = RAT[S.ratio], r = S.res; cv.width = Math.round((a >= b ? r * a / b : r) / 2) * 2; cv.height = Math.round((a >= b ? r : r * b / a) / 2) * 2; $('ratio').textContent = S.ratio; $('res').textContent = S.res + 'p'; }
function pic(ctx, c, m, W, H, z = 1, dx = 0, dy = 0) { const r = c.rot % 180 !== 0, w = r ? m.h : m.w, h = r ? m.w : m.h, k = (c.fit === 'fill' ? Math.max(W / w, H / h) : Math.min(W / w, H / h)) * z; ctx.save(); ctx.translate(W / 2 + dx, H / 2 + dy); ctx.rotate(c.rot * Math.PI / 180); if (c.flip) ctx.scale(-1, 1); try { ctx.drawImage(m.el, -m.w * k / 2, -m.h * k / 2, m.w * k, m.h * k); } catch (e) { /* kadr hali tayyor emas */ } ctx.restore(); }
function wash(mode, col, a = 1) { g.globalCompositeOperation = mode; g.globalAlpha = a; g.fillStyle = col; g.fillRect(0, 0, cv.width, cv.height); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
function draw(k, l) {
  const a = at(T); if (!a) return; k = k ?? a.k; l = l ?? a.l; const c = a.c, m = media[c.m], W = cv.width, H = cv.height, u = W / 720; let z = 1, dx = 0, dy = 0;
  if (c.fx === 'shake') { dx = Math.sin(T * 47) * 11 * u; dy = Math.cos(T * 39) * 9 * u; z = 1.04; } if (c.fx === 'zoom') z = 1 + .1 * Math.pow(Math.max(0, 1 - (T * 2 % 1) * 2), 2);
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  if (c.fit !== 'fill') { g.globalAlpha = .35; pic(g, { ...c, fit: 'fill' }, m, W, H, 1.15); g.globalAlpha = 1; wash('source-over', '#000', .35); }
  if (c.fx === 'rgb' || c.fx === 'vhs') { const s = (c.fx === 'rgb' ? 9 + 5 * Math.sin(T * 9) : 5) * u; pic(g, c, m, W, H, 1.02); g.globalAlpha = .5; g.globalCompositeOperation = 'lighten'; pic(g, c, m, W, H, 1.02, s); g.globalCompositeOperation = 'darken'; pic(g, c, m, W, H, 1.02, -s); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; const q = g.createLinearGradient(0, 0, W, 0); q.addColorStop(0, '#ff004c'); q.addColorStop(1, '#00e1ff'); wash('soft-light', q, .55); } else pic(g, c, m, W, H, z, dx, dy);
  const f = c.fil; if (f === 'iliq') wash('soft-light', '#ff9a3d', .55); if (f === 'sovuq') wash('soft-light', '#2f8fff', .55); if (f === 'oqqora') { wash('saturation', '#808080'); wash('soft-light', '#777', .5); } if (f === 'kino') { wash('soft-light', '#0c6d78', .6); wash('overlay', '#ff9b5a', .16); const b = H * .07; g.fillStyle = '#000'; g.fillRect(0, 0, W, b); g.fillRect(0, H - b, W, b); } if (f === 'retro') { wash('saturation', '#8a7a60', .45); wash('multiply', '#ffe2b0', .75); } if (f === 'yorqin') { wash('overlay', '#ffffff', .16); wash('saturation', '#ff0000', .22); } if (f === 'tun') { wash('multiply', '#4a68b8', .75); }
  if (c.fx === 'flash') { const q = T * 1.6 % 1; if (q < .16) wash('source-over', '#fff', (1 - q / .16) * .85); }
  if (c.fx === 'vhs') { g.fillStyle = '#0003'; for (let y = 0; y < H; y += 6 * u) g.fillRect(0, y, W, 2 * u); g.fillStyle = '#ffffff22'; g.fillRect(0, (T * 170 * u) % H, W, 26 * u); g.fillStyle = '#fff'; g.font = `${30 * u}px Bebas`; g.textAlign = 'left'; g.fillText('PLAY  ' + fmt(T), 34 * u, 56 * u); }
  if (c.fx === 'vin') { const q = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .65); q.addColorStop(0, '#0000'); q.addColorStop(1, '#000d'); g.fillStyle = q; g.fillRect(0, 0, W, H); }
  if (c.trn !== 'yoq' && k < .45 && a.i > 0) { const p = k / .45, e = 1 - (1 - p) ** 3; if (c.trn === 'black') wash('source-over', '#000', 1 - p); else if (snap) { g.save(); if (c.trn === 'fade') { g.globalAlpha = 1 - p; g.drawImage(snap, 0, 0); } if (c.trn === 'slide') g.drawImage(snap, -W * e, 0); if (c.trn === 'zoom') { g.globalAlpha = 1 - p; const q = 1 + e * .7; g.translate(W / 2, H / 2); g.scale(q, q); g.drawImage(snap, -W / 2, -H / 2); } g.restore(); } }
  for (const t of S.texts) if (T >= t.t0 - .001 && T <= t.t0 + t.dur) word(t, W, H, u);
}
function word(t, W, H, u) {
  const k = T - t.t0, r = t.dur - k; let a = 1, z = 1, y = 0, s = t.text; const p = clamp(k / .4, 0, 1), e = 1 - (1 - p) ** 3; if (!rec && !playing) { a = 1; } else { if (t.an === 'fade') a = Math.min(p, clamp(r / .3, 0, 1)); if (t.an === 'pop') z = p < 1 ? .3 + .7 * (1 + 1.7 * (p - 1) ** 3 + .7 * (p - 1) ** 2) : 1; if (t.an === 'up') { y = (1 - e) * 90 * u; a = p; } if (t.an === 'type') s = t.text.slice(0, Math.ceil(k * 14)); }
  g.save(); g.globalAlpha = a; g.translate(t.x * W, t.y * H + y); g.scale(z, z); const f = t.size * u; g.font = `${t.font === 'SG' || t.font === 'Montser' ? 700 : 400} ${f}px ${t.font}, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const max = W * .9, ln = []; for (const q of s.split('\n')) { let c = ''; for (const w of q.split(' ')) { if (c && g.measureText(c + ' ' + w).width > max) { ln.push(c); c = w; } else c = c ? c + ' ' + w : w; } ln.push(c); } const lh = f * 1.16; t.box = [Math.max(...ln.map((q) => g.measureText(q).width)) / W, lh * ln.length / H];
  ln.forEach((q, i) => { const yy = (i - (ln.length - 1) / 2) * lh, w = g.measureText(q).width; if (t.st === 'fon' && q) { g.fillStyle = t.col === '#111111' ? '#fff' : '#000c'; g.beginPath(); const x = -w / 2 - f * .3; if (g.roundRect) g.roundRect(x, yy - lh / 2, w + f * .6, lh, f * .18); else g.rect(x, yy - lh / 2, w + f * .6, lh); g.fill(); } if (t.st === 'kontur') { g.lineJoin = 'round'; g.lineWidth = f * .16; g.strokeStyle = t.col === '#111111' ? '#fff' : '#000'; g.strokeText(q, 0, yy); } if (t.st === 'soya') { g.shadowColor = '#000c'; g.shadowBlur = f * .25; g.shadowOffsetY = f * .06; } if (t.st === 'neon') { g.shadowColor = t.col; g.shadowBlur = f * .5; } g.fillStyle = t.col; g.fillText(q, 0, yy); if (t.st === 'neon') { g.fillStyle = '#fff'; g.globalAlpha = a * .7; g.fillText(q, 0, yy); g.globalAlpha = a; } g.shadowColor = '#0000'; });
  if (sel?.k === 'text' && sel.id === t.id && !rec && !playing) { g.strokeStyle = '#8fd3ac'; g.lineWidth = 2 * u; g.setLineDash([9 * u, 7 * u]); g.strokeRect(-t.box[0] * W / 2 - 14 * u, -t.box[1] * H / 2 - 8 * u, t.box[0] * W + 28 * u, t.box[1] * H + 16 * u); }
  g.restore();
}

/* ---------- vaqt chizig'i ---------- */
function ui() { $('tm').textContent = fmt(T) + ' / ' + fmt(total()); $('track').style.transform = `translateX(${-T * PX}px)`; }
function sync() {
  const n = total(); $('track').style.width = n * PX + 'px'; let r = ''; for (let i = 0; i <= n; i += 2) r += `<span style="left:${i * PX}px">${fmt(i)}</span>`; $('ruler').innerHTML = r;
  $('rowV').innerHTML = S.clips.map((c) => { const m = media[c.m], w = len(c) * PX, on = sel?.k === 'clip' && sel.id === c.id, q = Math.max(1, Math.round(w / 48)); let th = ''; for (let j = 0; j < q; j++) { const t = (c.in + (j + .5) / q * (c.out - c.in)) / m.D; th += `<i style="background-image:url(${m.th[m.type === 'image' ? 0 : clamp(Math.floor(t * m.th.length), 0, m.th.length - 1)] || ''})"></i>`; } return `<div class="cl${on ? ' on' : ''}" data-c="${c.id}" style="width:${w}px"><div class="th">${th}</div><em>${len(c).toFixed(1)}s${c.speed !== 1 ? ' · ' + c.speed + 'x' : ''}</em>${on ? '<div class="hd l" data-h="l">‹</div><div class="hd r" data-h="r">›</div>' : ''}</div>`; }).join('');
  const chip = (o, k, w, cls, t) => { const d = document.createElement('div'); d.className = `chip ${cls}${sel?.k === k && sel.id === o.id ? ' on' : ''}`; d.dataset[k] = o.id; d.style.cssText = `left:${o.t0 * PX}px;width:${Math.max(24, w * PX)}px`; d.textContent = t; return d; };
  $('rowT').replaceChildren(...S.texts.map((t) => chip(t, 'text', t.dur, '', t.text))); $('rowA').replaceChildren(...S.auds.map((a) => chip(a, 'aud', a.loop ? n : media[a.m].D, a.voice ? 'v' : 'a', a.name))); bar(); btns(); ui();
}
const tl = $('tl'); let dr = null;
tl.addEventListener('pointerdown', (e) => { if (e.target.id === 'add') return; const h = e.target.dataset?.h; if (playing) stop(); dr = { x: e.clientX, T, h, el: e.target, mv: false }; if (h) { const c = S.clips.find((q) => q.id === sel.id); dr.c = c; dr.a = c.in; dr.b = c.out; save(); } const ch = e.target.dataset?.text; if (ch) { const t = S.texts.find((q) => q.id === ch); dr.t = t; dr.t0 = t.t0; } try { tl.setPointerCapture(e.pointerId); } catch (x) { /* */ } });
tl.addEventListener('pointermove', (e) => { if (!dr) return; const d = (e.clientX - dr.x) / PX; if (Math.abs(e.clientX - dr.x) > 6) dr.mv = true; if (!dr.mv) return;
  if (dr.h) { const c = dr.c, m = media[c.m], v = d * c.speed, i = S.clips.indexOf(c); if (dr.h === 'l') c.in = clamp(dr.a + v, m.type === 'image' ? c.out - 60 : 0, c.out - .2); else c.out = clamp(dr.b + v, c.in + .2, m.type === 'image' ? c.in + 60 : m.D); sync(); seek(dr.h === 'l' ? startOf(i) : startOf(i) + len(c) - .04); return; }
  if (dr.t && sel?.id === dr.t.id) { if (!dr.sv) { save(); dr.sv = 1; } dr.t.t0 = clamp(dr.t0 + d, 0, Math.max(0, total() - .3)); sync(); return; } seek(dr.T - d); });
const up = () => { if (!dr) return; const o = dr; dr = null; if (o.h && !o.mv) hist.pop(); if (o.mv || o.h) { sync(); return; } const c = o.el.closest?.('[data-c]')?.dataset.c, t = o.el.dataset?.text, a = o.el.dataset?.aud; const nx = c ? { k: 'clip', id: c } : t ? { k: 'text', id: t } : a ? { k: 'aud', id: a } : null; sel = nx && sel?.id === nx.id ? null : nx; close(); sync(); if (c && sel) { const i = S.clips.findIndex((q) => q.id === c), s = startOf(i); if (T < s || T > s + len(S.clips[i])) seek(s + .01); } draw(); };
tl.addEventListener('pointerup', up); tl.addEventListener('pointercancel', up);
let td = null; cv.addEventListener('pointerdown', (e) => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; const t = [...S.texts].reverse().find((q) => T >= q.t0 && T <= q.t0 + q.dur && q.box && Math.abs(x - q.x) < q.box[0] / 2 + .05 && Math.abs(y - q.y) < q.box[1] / 2 + .04); if (t) { if (playing) stop(); sel = { k: 'text', id: t.id }; save(); td = { t, x, y, a: t.x, b: t.y, r }; cv.setPointerCapture(e.pointerId); sync(); draw(); } else if (sel?.k === 'text') { sel = null; close(); sync(); draw(); } });
cv.addEventListener('pointermove', (e) => { if (!td) return; td.mv = true; td.t.x = clamp(td.a + (e.clientX - td.r.left) / td.r.width - td.x, 0, 1); td.t.y = clamp(td.b + (e.clientY - td.r.top) / td.r.height - td.y, 0, 1); if (Math.abs(td.t.x - .5) < .02) td.t.x = .5; draw(); }); cv.addEventListener('pointerup', () => { if (td && !td.mv) { hist.pop(); btns(); } td = null; });

/* ---------- amallar va oynalar ---------- */
const clip = () => (sel?.k === 'clip' && S.clips.find((c) => c.id === sel.id)) || at(T)?.c, ord = () => S.clips.indexOf(clip());
function split() { const a = at(T); if (!a || a.k < .15 || a.l - a.k < .15) return toast("Chiziqni klip o'rtasiga olib keling"); save(); const c = a.c, p = c.in + a.k * c.speed, n = { ...c, id: uid(), in: p, trn: 'yoq' }; c.out = p; S.clips.splice(a.i + 1, 0, n); sel = { k: 'clip', id: n.id }; sync(); toast("Bo'lindi"); }
function del() { save(); if (sel?.k === 'text') S.texts = S.texts.filter((t) => t.id !== sel.id); else if (sel?.k === 'aud') S.auds = S.auds.filter((t) => t.id !== sel.id); else { if (S.clips.length < 2) { hist.pop(); return toast('Kamida bitta klip qolishi kerak'); } S.clips.splice(ord(), 1); } sel = null; close(); sync(); seek(T); }
function move(d) { const i = ord(), j = i + d; if (j < 0 || j >= S.clips.length) return; save(); const [c] = S.clips.splice(i, 1); S.clips.splice(j, 0, c); sel = { k: 'clip', id: c.id }; sync(); seek(startOf(j) + .01); }
function auto() { save(); let n = 0; for (const c of S.clips) { const m = media[c.m]; if (m.type !== 'video' || m.D < 4.5 || m.mv.length < 3) continue; const st = m.D / m.mv.length; let b = 1; for (let i = 1; i < m.mv.length; i++) if (m.mv[i] > m.mv[b]) b = i; c.in = clamp(b * st - 1.2, 0, m.D - 3.2); c.out = c.in + 3.2; n++; } S.clips.forEach((c, i) => { if (i) c.trn = ['fade', 'zoom', 'slide'][i % 3]; }); sel = null; sync(); seek(0); toast(n ? `${n} ta videodan eng harakatli joyi olindi` : 'Videolar allaqachon qisqa'); }
function addText() { stop(); save(); const t = { id: uid(), text: 'Matningiz', t0: T, dur: Math.max(1, Math.min(3, total() - T)), x: .5, y: .3, size: 74, col: '#ffffff', font: 'Anton', st: 'soya', an: 'pop' }; if (T > total() - .5) t.t0 = Math.max(0, total() - 3); S.texts.push(t); sel = { k: 'text', id: t.id }; sync(); seek(Math.max(t.t0, T - 0)); sheets.text(); }
let vr = null; async function voice() { if (vr) { vr.stop(); return; } let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { return toast('Mikrofonga ruxsat berilmadi'); } const r = new MediaRecorder(st), ch = [], t0 = T; r.ondataavailable = (e) => e.data.size && ch.push(e.data); r.onstop = async () => { st.getTracks().forEach((q) => q.stop()); vr = null; stop(); bar(); try { const m = await snd(URL.createObjectURL(new Blob(ch, { type: r.mimeType }))); const d = (performance.now() - r.t) / 1000; if (!isFinite(media[m].D)) media[m].D = d; save(); S.auds.push({ id: uid(), m, t0, vol: 1, name: 'Ovozim', voice: true }); sync(); toast("Ovoz qo'shildi"); } catch (e) { toast('Yozib bo\'lmadi'); } }; r.start(); r.t = performance.now(); vr = r; if (ac) bus.gain.value = 0; play(); bus.gain.value = 0; const w = setInterval(() => { if (!vr) { clearInterval(w); bus.gain.value = 1; } else if (!playing) r.stop(); }, 200); bar(); toast('Yozilmoqda, tugatish uchun yana bosing'); }
function bar() {
  const B = (i, t, f) => { const b = document.createElement('button'); b.innerHTML = ic(i) + `<span>${t}</span>`; b.onclick = f; return b; }, back = () => { const b = document.createElement('button'); b.className = 'back'; b.innerHTML = ic('left'); b.setAttribute('aria-label', 'Orqaga'); b.onclick = () => { sel = null; close(); sync(); draw(); }; return b; }; let L;
  if (sel?.k === 'clip') L = [back(), B('cut', "Bo'lish", split), B('speed', 'Tezlik', () => sheets.speed()), B('vol', 'Ovoz', () => sheets.vol()), B('filter', 'Filtr', () => sheets.fil()), B('fx', 'Effekt', () => sheets.fx()), B('trans', "O'tish", () => sheets.trn()), B('fit', "O'lcham", () => sheets.fit()), B('left', 'Oldinga', () => move(-1)), B('right', 'Orqaga', () => move(1)), B('copy', 'Nusxa', () => { save(); const i = ord(); S.clips.splice(i + 1, 0, { ...S.clips[i], id: uid() }); sync(); }), B('trash', "O'chirish", del)];
  else if (sel?.k === 'text') L = [back(), B('edit', 'Tahrir', () => sheets.text()), B('copy', 'Nusxa', () => { save(); const t = S.texts.find((q) => q.id === sel.id); S.texts.push({ ...t, id: uid(), y: Math.min(.95, t.y + .1) }); sync(); draw(); }), B('trash', "O'chirish", del)];
  else if (sel?.k === 'aud') L = [back(), B('vol', 'Balandlik', () => sheets.avol()), B('trash', "O'chirish", del)];
  else L = [B('cut', "Bo'lish", split), B('text', 'Matn', addText), B('music', 'Musiqa', () => { stop(); $('fa').click(); }), B('mic', vr ? "To'xtatish" : 'Ovoz yozish', voice), B('filter', 'Filtr', () => sheets.fil()), B('fx', 'Effekt', () => sheets.fx()), B('trans', "O'tish", () => sheets.trn()), B('speed', 'Tezlik', () => sheets.speed()), B('auto', 'Avto montaj', auto)];
  $('bar').replaceChildren(...L);
}
function sheet(t, ...els) { stop(); $('sheet').querySelector('b').textContent = t; $('body').replaceChildren(...els); $('sheet').classList.add('on'); $('sheet').scrollTop = 0; }
function close() { $('sheet').classList.remove('on'); if (document.activeElement?.blur) document.activeElement.blur(); }
const chips = (o, v, f, all) => { const d = document.createElement('div'); d.className = 'ch'; for (const [k, t] of Object.entries(o)) { const b = document.createElement('button'); b.textContent = t; if (String(k) === String(v)) b.className = 'on'; b.onclick = () => { save(); f(k); d.querySelectorAll('.on').forEach((q) => q.classList.remove('on')); b.classList.add('on'); sync(); seek(T); }; d.append(b); } return d; };
const sl = (t, v, a, b, s, f, fm = (x) => x) => { const l = document.createElement('label'); l.className = 'sl'; l.innerHTML = `<span>${t}</span><input type="range" min="${a}" max="${b}" step="${s}"><output>${fm(v)}</output>`; const i = l.querySelector('input'); i.value = v; let sv = false; i.oninput = () => { if (!sv) { save(); sv = true; } f(+i.value); l.querySelector('output').textContent = fm(+i.value); sync(); seek(T); }; i.onchange = () => { sv = false; }; return l; };
const allBtn = (k) => { const b = document.createElement('button'); b.className = 'big d'; b.textContent = "Hamma klipga qo'llash"; b.onclick = () => { save(); const v = clip()[k]; S.clips.forEach((c) => { c[k] = v; }); sync(); seek(T); toast('Hamma klipga qo\'llandi'); }; return b; };
const sheets = {
  speed() { const c = clip(); sheet('Tezlik', chips({ .25: '0.25x', .5: '0.5x', 1: '1x', 1.5: '1.5x', 2: '2x', 3: '3x', 4: '4x' }, c.speed, (v) => { c.speed = +v; }), allBtn('speed')); },
  vol() { const c = clip(); sheet('Klip ovozi', sl('Balandlik', c.vol, 0, 1, .05, (v) => { c.vol = v; }, (x) => Math.round(x * 100) + '%'), allBtn('vol')); },
  avol() { const a = S.auds.find((q) => q.id === sel.id); sheet(a.name, sl('Balandlik', a.vol, 0, 1, .05, (v) => { a.vol = v; }, (x) => Math.round(x * 100) + '%'), ...(a.voice ? [sl('Boshlanishi', a.t0, 0, Math.max(.1, total()), .1, (v) => { a.t0 = v; }, (x) => x.toFixed(1) + 's')] : [])); },
  fil() { const c = clip(); sheet('Filtr', chips(FIL, c.fil, (v) => { c.fil = v; }), allBtn('fil')); }, fx() { const c = clip(); sheet('Effekt', chips(FX, c.fx, (v) => { c.fx = v; }), allBtn('fx')); },
  trn() { const c = clip(); if (S.clips.indexOf(c) === 0 && S.clips.length > 1) toast("O'tish 2-klipdan boshlab ko'rinadi"); sheet("O'tish (klip boshida)", chips(TRN, c.trn, (v) => { c.trn = v; }), allBtn('trn')); },
  fit() { const c = clip(); sheet("O'lcham", chips({ fill: "To'ldirish", fit: "To'liq ko'rsatish" }, c.fit, (v) => { c.fit = v; }), chips({ 0: '0°', 90: '90°', 180: '180°', 270: '270°' }, c.rot, (v) => { c.rot = +v; }), chips({ false: 'Oddiy', true: "Ko'zgu" }, c.flip, (v) => { c.flip = v === 'true'; }), allBtn('fit')); },
  text() { const t = S.texts.find((q) => q.id === sel?.id); if (!t) return; const i = document.createElement('input'); i.type = 'text'; i.value = t.text; i.setAttribute('aria-label', 'Matn'); i.enterKeyHint = 'done'; i.onfocus = () => { save(); if (t.text === 'Matningiz') i.select(); }; i.oninput = () => { t.text = i.value || ' '; sync(); draw(); }; i.onkeydown = (e) => e.key === 'Enter' && i.blur();
    const col = document.createElement('div'); col.className = 'ch'; COL.forEach((c) => { const b = document.createElement('button'); b.className = 'sw' + (c === t.col ? ' on' : ''); b.style.background = c; b.setAttribute('aria-label', c); b.onclick = () => { save(); t.col = c; col.querySelectorAll('.on').forEach((q) => q.classList.remove('on')); b.classList.add('on'); draw(); }; col.append(b); });
    sheet('Matn', i, chips(FONTS, t.font, (v) => { t.font = v; document.fonts.load(`40px ${v}`).then(() => draw()); }), chips({ soya: 'Soya', kontur: 'Kontur', fon: 'Fonli', neon: 'Neon', oddiy: 'Oddiy' }, t.st, (v) => { t.st = v; }), col, chips({ pop: 'Sakrash', up: 'Pastdan', fade: "So'nish", type: 'Yozilish', yoq: 'Harakatsiz' }, t.an, (v) => { t.an = v; }), sl("O'lchami", t.size, 28, 190, 2, (v) => { t.size = v; }), sl('Davomiyligi', t.dur, .5, Math.max(1, total()), .1, (v) => { t.dur = v; }, (x) => x.toFixed(1) + 's')); },
};
$('sheet').querySelector('.ok').onclick = close;
$('ratio').onclick = () => sheet('Kadr nisbati', chips(Object.fromEntries(Object.keys(RAT).map((k) => [k, k])), S.ratio, (v) => { S.ratio = v; size(); }));
$('res').onclick = () => sheet('Sifat', chips({ 720: '720p (tez)', 1080: '1080p' }, S.res, (v) => { S.res = +v; size(); }));
$('close').onclick = () => { stop(); sheet('Loyihani yopasizmi?', Object.assign(document.createElement('button'), { className: 'big', textContent: 'Yopish', onclick: () => { close(); for (const k of Object.keys(media)) { URL.revokeObjectURL(media[k].el.src); delete media[k]; } Object.assign(S, { clips: [], texts: [], auds: [] }); hist = []; fut = []; T = 0; sel = null; $('ed').hidden = true; $('home').hidden = false; } }), Object.assign(document.createElement('button'), { className: 'big d', textContent: 'Davom etish', onclick: close })); };

/* ---------- eksport ---------- */
$('exp').onclick = () => {
  if (!cv.captureStream || !window.MediaRecorder) return toast('Bu brauzer eksportni qo\'llamaydi. iOS 15 yoki yangisi kerak'); stop(); close(); sel = null; sync(); audio();
  const dest = ac.createMediaStreamDestination(); bus.connect(dest); bus.disconnect(ac.destination); const st = cv.captureStream(30); dest.stream.getAudioTracks().forEach((t) => st.addTrack(t));
  const mime = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m)), ch = []; const r = new MediaRecorder(st, { mimeType: mime, videoBitsPerSecond: S.res > 720 ? 12e6 : 6e6, audioBitsPerSecond: 160000 });
  rec = { r, dest }; navigator.wakeLock?.request('screen').then((w) => { if (rec) rec.w = w; else w.release(); }).catch(() => {}); r.ondataavailable = (e) => e.data.size && ch.push(e.data);
  r.onstop = () => { const bad = rec.bad; rec.w?.release(); bus.disconnect(dest); bus.connect(ac.destination); rec = null; stop(); seek(0); if (bad) { busy(null); return toast('Eksport uzildi. Qaytadan boshlang va ekranda qoling'); } done(new Blob(ch, { type: mime.split(';')[0] })); };
  T = 0; busy('Eksport qilinmoqda', 0, "Ekranni o'chirmang va sahifadan chiqmang"); const a = at(0); seek(0); setTimeout(() => { r.start(500); play(); }, 350);
};
function finish() { if (!rec) return; playing = false; cancelAnimationFrame(raf); setTimeout(() => rec && rec.r.state !== 'inactive' && rec.r.stop(), 150); }
function done(b) {
  const ext = b.type.includes('mp4') ? 'mp4' : 'webm', name = `tsunami-cut-${Date.now()}.${ext}`, f = new File([b], name, { type: b.type }), u = URL.createObjectURL(b); busy('Video tayyor', -1, `${(b.size / 1048576).toFixed(1)} MB`); const box = $('busy').querySelector('.row2'); const v = document.createElement('video'); Object.assign(v, { src: u, controls: true, playsInline: true }); v.setAttribute('playsinline', '');
  const s = document.createElement('button'); s.className = 'big'; const can = navigator.canShare?.({ files: [f] }); s.textContent = can ? 'Saqlash yoki ulashish' : 'Yuklab olish'; s.onclick = async () => { if (can) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } } const a = document.createElement('a'); a.href = u; a.download = name; a.click(); };
  const c = document.createElement('button'); c.className = 'big d'; c.textContent = 'Montajga qaytish'; c.onclick = () => { busy(null); box.replaceChildren(); URL.revokeObjectURL(u); }; box.replaceChildren(v, s, c);
}
$('close').innerHTML = ic('x'); $('undo').innerHTML = ic('undo'); $('redo').innerHTML = ic('redo'); $('play').innerHTML = ic('play'); $('sheet').querySelector('.ok').innerHTML = ic('ok');
const h = new Date().getHours(); $('hi').textContent = h < 5 ? 'Xayrli tun!' : h < 11 ? 'Xayrli tong!' : h < 18 ? 'Xayrli kun!' : 'Xayrli kech!';
for (const f of Object.keys(FONTS)) document.fonts.load(`700 40px ${f}`);
