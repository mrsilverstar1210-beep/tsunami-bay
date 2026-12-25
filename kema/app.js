const $ = (id) => document.getElementById(id), B = document.body;
const BASE = '../';
/* link yo'q dasturlarda note ko'rsatiladi */
const APPS = [
  { id: 'gram', name: 'TsunamiGram', short: "O'zimizning messenjer. Faqat havola orqali.", long: "O'zimizning messenjer. Faqat havola orqali kiriladi, iPhone va Androidda ishlaydi.", list: ["Audio va video qo'ng'iroq", 'Guruh, kanal va botlar', 'Yashirin chatlar, 6 ta mavzu'], link: BASE + 'gram/', phones: ['g1', 'g2', 'g3'] },
  { id: 'kids', name: 'Tsunami Kids', short: "Bolalar uchun tanlangan videolar va o'yinlar.", long: "Bolalar faqat ota-ona tanlagan videolarni ko'radi. Har videodan oldin bitta o'yin.", list: ["Harf va raqam yozish o'yinlari", 'Kunlik vaqt va uxlash vaqti', "Ota-ona boshqa telefondan kanal qo'shadi"], link: BASE + 'kids/', wide: ['k1', 'k2', 'k3'] },
  { id: 'drive', name: 'Tsunami Drive', short: 'Neon shaharda erkin yurish va poyga.', long: "Brauzerda ochiladigan 3D shahar o'yini. O'yin ichidagi nomi Tsunami Bay.", list: ['Shaharda erkin yurish', 'Poyga va garaj', "Mashinadan tushib piyoda yurish"], link: BASE, wide: ['d1', 'd2', 'd3'] },
  { id: 'cut', name: 'Tsunami Cut', short: 'Telefonda video montaj.', long: "Brauzerning o'zida video montaj. Videolar telefoningizdan chiqmaydi.", list: ["Bo'lish, qirqish, tezlik va o'tishlar", 'Matn, musiqa va ovoz yozish', 'Filtr, effekt va avto montaj'], link: BASE + 'cut/', phones: ['c1', 'c2', 'c3'] },
  { id: 'panel', name: 'Tsunami 2.0', short: "Do'kon boshqaruvi: savdo, ombor, kassa.", long: "Do'konni bitta joydan boshqarish tizimi: savdo, ombor, kassa va xodimlar.", list: ['Har xodimga alohida ruxsat', "O'zbek va rus tilida", 'Almashtiriladigan mavzular'], note: "Sayti hozir to'xtatilgan" },
  { id: 'yhq', name: 'Tsunami YHQ', short: "Yo'l harakati qoidalari bo'yicha testlar.", long: "Haydovchilik guvohnomasi imtihoniga tayyorlanish uchun test ilovasi.", list: ['11 ta bilet va imtihon rejimi', "40 ta yo'l belgisi va qoidalar", "Xato qilingan savollar bo'limi"], link: BASE + 'yhq/', phones: ['y1', 'y2', 'y3'] },
  { id: 'launcher', name: 'Tsunami Launcher', short: 'Plitkali bosh ekran.', long: "Ilovalarni plitkalardan ochadigan bosh sahifa. iPhone bosh ekraniga ikonka qilib qo'ysa bo'ladi.", list: ['Plitkalar va ilovalar ro\'yxati', 'Tahrirlash rejimi', 'Soat, ob-havo va eslatma'], link: BASE + 'launcher/', phones: ['l1', 'l2', 'l3'] },
  { id: 'vpn', name: 'Tsunami VPN', short: 'Ulanish va tezlik tekshiruvi.', long: "IP manzil, davlat va internet tezligini tekshiradi. VPN ilovasining o'zi hali ishlab chiqilmoqda.", list: ['VPN yoqilganini tekshirish', 'Tezlik va javob vaqti'], link: BASE + 'vpn/' },
];
const N = APPS.length, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let cur = 0, busy = true, cam = { s: 1, x: 0, y: 0 }, W = 0, H = 0, tall = false;
const wait = (ms) => new Promise((r) => setTimeout(r, still ? Math.min(ms, 60) : ms));
const pimg = {}; const planet = (id) => pimg[id] || (pimg[id] = Object.assign(new Image(), { src: `img/p_${id}.webp` }));

/* ---------- ovoz (fayl yo'q, hammasi shu yerda yaratiladi) ---------- */
let ac = null, master = null, sound = true;
function audio() {
  if (ac) return; const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  ac = new C(); master = ac.createGain(); master.gain.value = sound ? 1 : 0; master.connect(ac.destination);
  for (const f of [48, 72.4]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, ac.currentTime); g.gain.linearRampToValueAtTime(.035, ac.currentTime + 3); o.connect(g).connect(master); o.start(); }
}
function beep(f, d = .09, v = .05, type = 'square', to = f, at = 0) {
  if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(master); o.start(t); o.stop(t + d);
}
function whoosh(d = 1.2, v = .22) {
  if (!ac) return; const n = ac.sampleRate * d, b = ac.createBuffer(1, n, ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime; s.buffer = b; f.type = 'bandpass'; f.Q.value = .8;
  f.frequency.setValueAtTime(140, t); f.frequency.exponentialRampToValueAtTime(1700, t + d * .55); f.frequency.exponentialRampToValueAtTime(110, t + d);
  g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(v, t + d * .5); g.gain.linearRampToValueAtTime(.001, t + d); s.connect(f).connect(g).connect(master); s.start();
}
$('snd').onclick = () => { sound = !sound; if (master) master.gain.value = sound ? 1 : 0; $('snd').textContent = 'Ovoz: ' + (sound ? 'yoniq' : "o'chiq"); $('snd').setAttribute('aria-pressed', sound); };

/* ---------- joylashuv: sahna 1600x900, ekranga moslanadi ---------- */
function setCam(c, ms = 0) { const st = $('stage'); st.style.transition = ms && !still ? `transform ${ms}ms cubic-bezier(.6,0,.3,1)` : 'none'; st.style.transform = `translate(${c.x}px,${c.y}px) scale(${c.s})`; }
function layout() {
  W = innerWidth; H = innerHeight; tall = W / H < 1.12; B.classList.toggle('tall', tall); B.classList.toggle('short', !tall && H < 560); let d;
  if (tall) {
    const s = Math.max(W / 720, (H * .56) / 760); cam = { s, x: W / 2 - 800 * s, y: -70 * s };
    const edge = Math.round(Math.min(690 * s, H - 300)); d = Math.min(62, (W - 44 - 42) / 4 * .8);
    $('fade').style.top = edge - 90 + 'px'; $('panel').style.top = edge + 6 + 'px';
    const space = H - edge; const tight = space < 380;
    $('dock').style.gridTemplateColumns = tight ? `repeat(8,var(--d))` : ''; if (tight) d = Math.min(46, (W - 24 - 56) / 8); $('dock').style.gap = tight ? '8px' : '';
    $('dock').style.top = 'auto'; $('dock').style.bottom = 'max(18px,env(safe-area-inset-bottom))';
    $('bot2').style.top = 452 * s - 70 * s - 62 + 'px'; $('wake2').style.top = edge + 40 + 'px';
  } else {
    let s = Math.max(W / 1600, H / 900); if (H < 560) s = Math.max(s, H / 500);
    const y = Math.min(0, Math.max(H - 900 * s, H / 2 - 372 * s)); cam = { s, x: W / 2 - 800 * s, y };
    d = Math.max(40, 62 * s); $('dock').style.gridTemplateColumns = ''; $('dock').style.gap = ''; $('wake2').style.top = H * .62 + 'px';
    $('dock').style.bottom = 'auto'; $('dock').style.top = Math.min(H - d - 14, 574 * s + y) + 'px';
  }
  $('dock').style.setProperty('--d', d + 'px');
  [...$('dock').children].forEach((b, k) => b.style.setProperty('--y', tall ? '0px' : (1 - Math.cos((k - 3.5) / 2.6)) * -9 * cam.s + 'px'));
  if (!B.classList.contains('detail')) setCam(cam); sizeStars();
}

/* ---------- kemaning derazasi ---------- */
const cv = $('sky'), g = cv.getContext('2d'), panes = new Path2D(['M75 114L355 134Q376 138 384 160L470 395Q474 412 456 413L175 419Q155 419 148 398L58 135Q54 114 75 114Z', 'M470 133H1130Q1150 134 1145 152L1068 392Q1060 414 1040 415H572Q550 415 540 394L458 152Q452 134 470 133Z', 'M1235 128L1520 114Q1544 114 1538 138L1462 395Q1455 417 1436 418L1142 412Q1124 410 1130 392L1208 148Q1214 130 1235 128Z'].join(''));
const S = Array.from({ length: 420 }, () => ({ a: Math.random() * 6.283, r: 20 + Math.sqrt(Math.random()) * 980, m: .4 + Math.random(), c: Math.random() < .14 ? '#ffd08a' : Math.random() < .5 ? '#ffffff' : '#a9f7ec' }));
let speed = 0, goal = 0, near = 0, nearGoal = 0, px = 0, py = 0, mx = 0, my = 0, shown = 0, last = 0;
function sky(t) {
  requestAnimationFrame(sky); const dt = Math.min(.05, (t - last) / 1000); last = t;
  if (document.hidden) return; if (B.classList.contains('detail')) return space(t);
  if (!B.classList.contains('awake')) return;
  speed += (goal - speed) * Math.min(1, dt * 5); near += (nearGoal - near) * Math.min(1, dt * (nearGoal ? 3 : 9)); px += (mx - px) * dt * 4; py += (my - py) * dt * 4;
  g.save(); g.clearRect(0, 0, 1600, 900); g.clip(panes);
  const bg = g.createRadialGradient(800, 270, 10, 800, 270, 860), k = Math.min(1, speed); bg.addColorStop(0, `rgb(${10 + 200 * k},${46 + 205 * k},${60 + 185 * k})`); bg.addColorStop(.06 + .05 * k, `rgb(${8 + 60 * k},${40 + 160 * k},${54 + 140 * k})`); bg.addColorStop(.4, '#07303c'); bg.addColorStop(1, '#020b12');
  g.fillStyle = bg; g.fillRect(0, 0, 1600, 900);
  if (k > .05) { g.lineWidth = 16; for (let i = 0; i < 7; i++) { const q = ((i / 7 + t / 1500) % 1) ** 2.2 * 900 + 20; g.strokeStyle = `rgba(150,255,240,${.17 * k * (1 - q / 950)})`; g.beginPath(); for (let j = 0; j <= 60; j++) { const a = j / 60 * 6.2832, w = q * (1 + .07 * Math.sin(5 * a + i) + .04 * Math.sin(8 * a - i)); g.lineTo(800 + w * 1.35 * Math.cos(a), 270 + w * .78 * Math.sin(a)); } g.stroke(); } }
  g.lineCap = 'round';
  for (const s of S) {
    s.r += dt * (3 + speed * (260 + s.r * 2.6)) * s.m; if (s.r > 1000) { s.r = 15 + Math.random() * (speed > .1 ? 130 : 900); s.a = Math.random() * 6.283; }
    const c = Math.cos(s.a) * 1.35, n = Math.sin(s.a) * .78, x = 800 + s.r * c - px * 12 * s.m, y = 270 + s.r * n - py * 7 * s.m, l = speed * (14 + s.r * .3) * s.m;
    g.strokeStyle = g.fillStyle = s.c; g.globalAlpha = .35 + .6 * Math.min(1, s.r / 300);
    if (l > 1.5) { g.lineWidth = 1 + s.r / 380; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l * c, y + l * n); g.stroke(); } else { g.beginPath(); g.arc(x, y, .7 + s.m * .8, 0, 6.283); g.fill(); }
  }
  g.globalAlpha = 1; const im = planet(APPS[shown].id);
  if (near > .01 && im.complete && im.naturalWidth) { const z = 560 * near ** 1.6 + 6; g.globalAlpha = Math.min(1, near * 3); g.save(); g.translate(1010 - px * 22, 270 + 200 * near - py * 12); g.rotate(t / 90000); g.drawImage(im, -z / 2, -z / 2, z, z); g.restore(); }
  g.restore();
}

/* ---------- dastur tanlash ---------- */
const box = (k, n) => `<div class="dev${n}" style="${k}"><img alt="" src="img/`;
function art(a) {
  if (tall) return a.phones ? box('left:640px;top:172px;width:150px;aspect-ratio:.587;transform:rotate(-7deg)', '') + a.phones[1] + '.webp"></div>' + box('left:812px;top:172px;width:150px;aspect-ratio:.587;transform:rotate(7deg)', '') + a.phones[2] + '.webp"></div>' + box('left:712px;top:150px;width:176px;aspect-ratio:.587', '') + a.phones[0] + '.webp"></div>'
    : a.wide ? box('left:612px;top:168px;width:376px;aspect-ratio:16/10', ' w') + a.wide[0] + '.webp"></div>' : `<img class="big" alt="" style="left:705px;top:172px;width:190px" src="img/i_${a.id}.webp">`;
  return a.phones ? box('left:975px;top:180px;width:150px;aspect-ratio:.587;transform:perspective(900px) rotateY(-24deg)', '') + a.phones[1] + '.webp"></div>' + box('left:850px;top:158px;width:178px;aspect-ratio:.587;transform:perspective(900px) rotateY(-14deg)', '') + a.phones[0] + '.webp"></div>'
    : a.wide ? box('left:836px;top:176px;width:270px;aspect-ratio:16/10;transform:perspective(900px) rotateY(-16deg)', ' w') + a.wide[0] + '.webp"></div>' : `<img class="big" alt="" style="left:872px;top:172px;width:180px;transform:perspective(900px) rotateY(-16deg)" src="img/i_${a.id}.webp">`;
}
function draw() {
  const a = APPS[cur]; for (const q of ['txt', 'panel']) { $(q).querySelector('h1').textContent = a.name; $(q).querySelector('p').textContent = a.short; }
  $('txt').querySelector('h1').style.fontSize = a.name.length > 13 ? '34px' : ''; $('art').innerHTML = art(a);
  [[0, N - 1], [1, 1]].forEach(([i, o]) => { const s = APPS[(cur + o) % N], e = $('side' + i); e.querySelector('img').src = `img/i_${s.id}.webp`; e.querySelector('b').textContent = s.name; e.querySelector('button').setAttribute('aria-label', s.name); planet(s.id); });
  [...$('dock').children].forEach((b, k) => { b.classList.toggle('on', k === cur); b.setAttribute('aria-current', k === cur); });
}
async function fly(i, ms = 850) {
  i = (i + N) % N; if (busy || (i === cur && ms === 850)) return; busy = true; cur = i;
  B.classList.add('jump'); goal = 1.25; nearGoal = 0; whoosh(ms / 1000 + .6); [...$('dock').children].forEach((b, k) => b.classList.toggle('on', k === cur));
  await wait(ms); shown = cur; draw(); goal = 0; nearGoal = 1; await wait(330); B.classList.remove('jump'); beep(520, .12, .03, 'sine', 780); busy = false;
}
$('dock').innerHTML = APPS.map((a) => `<button aria-label="${a.name}" title="${a.name}"><img alt="" src="img/i_${a.id}.webp"></button>`).join('');
[...$('dock').children].forEach((b, k) => { b.onclick = () => fly(k); });
$('side0').querySelector('button').onclick = () => fly(cur - 1); $('side1').querySelector('button').onclick = () => fly(cur + 1);

/* ---------- uyg'onish ---------- */
async function wake() {
  if (B.classList.contains('awake')) return; try { audio(); } catch (e) { /* ovozsiz ishlaydi */ }
  B.classList.remove('sleep'); B.classList.add('awake'); beep(70, .5, .16, 'sawtooth', 40); beep(160, .07, .05, 'square', 160, .5); beep(220, .07, .05, 'square', 220, 1); beep(330, .5, .05, 'triangle', 660, 1.2);
  await wait(1900); say("Xush kelibsiz, kapitan!"); await wait(1100); draw(); B.classList.add('live', 'jump'); busy = false; fly(0, 1700);
}
$('lever').onclick = $('wake2').onclick = wake;

/* ---------- dasturni ochish ---------- */
function show(a) {
  const D = (i, s, n, w) => `<div class="dev${w ? ' w' : ''}" style="--i:${i};${s}"><img alt="${a.name} ekrani" src="img/${n}.webp"></div>`;
  $('show').innerHTML = a.phones ? D(1, 'left:2%;top:11%;height:76%;aspect-ratio:.587;transform:perspective(1400px) rotateY(16deg)', a.phones[1]) + D(2, 'right:2%;top:11%;height:76%;aspect-ratio:.587;transform:perspective(1400px) rotateY(-16deg)', a.phones[2]) + D(0, 'left:50%;top:0;height:96%;aspect-ratio:.587;transform:translateX(-50%)', a.phones[0])
    : a.wide ? D(1, 'right:0;top:0;width:58%;aspect-ratio:16/10', a.wide[1], 1) + D(2, 'right:6%;bottom:0;width:54%;aspect-ratio:16/10', a.wide[2], 1) + D(0, 'left:0;top:22%;width:74%;aspect-ratio:16/10', a.wide[0], 1)
      : `<img class="big" alt="" style="--i:0;left:50%;top:50%;width:min(62%,54vh);transform:translate(-50%,-50%)" src="img/i_${a.id}.webp">`;
}
let opener = null;
async function open() {
  if (busy) return; busy = true; opener = document.activeElement; const a = APPS[cur];
  $('planet').src = `img/p_${a.id}.webp`; $('ic').src = `img/i_${a.id}.webp`; $('info').querySelector('h2').textContent = a.name; $('long').textContent = a.long;
  $('info').querySelector('ul').innerHTML = a.list.map((x) => `<li>${x}</li>`).join(''); const l = $('info').querySelector('a'); l.hidden = !a.link; l.style.display = a.link ? '' : 'none'; if (a.link) l.href = a.link; $('note').textContent = a.note || ''; $('note').hidden = !a.note; show(a);
  whoosh(1.1, .16); goal = .5; const s = Math.max(W / 560, H / 230); setCam({ s, x: W / 2 - 800 * s, y: H / 2 - 272 * s }, 950); $('say').classList.remove('on'); for (const q of ['dock', 'panel', 'bot2', 'fade']) $(q).style.visibility = 'hidden';
  await wait(640); $('app').scrollTop = 0; B.classList.add('detail'); $('app').setAttribute('aria-hidden', 'false'); goal = 0; await wait(400); $('back').focus({ preventScroll: true }); busy = false;
}
async function back() {
  if (busy || !B.classList.contains('detail')) return; busy = true; whoosh(.9, .12); B.classList.remove('detail'); $('app').setAttribute('aria-hidden', 'true'); setCam(cam, 900);
  await wait(700); for (const q of ['dock', 'panel', 'bot2', 'fade']) $(q).style.visibility = ''; opener?.focus?.({ preventScroll: true }); busy = false;
}
$('info').querySelector('a').addEventListener('click', () => { try { sessionStorage.setItem('kema', APPS[cur].id); } catch (e) { /* */ } });
$('open').onclick = $('open2').onclick = open; $('back').onclick = back;
const sc = $('stars'), sg = sc.getContext('2d'); let dots = [];
function sizeStars() { const r = Math.min(2, devicePixelRatio || 1); sc.width = W * r; sc.height = H * r; sg.setTransform(r, 0, 0, r, 0, 0); dots = Array.from({ length: Math.round(W * H / 4200) }, () => [Math.random() * W, Math.random() * H, .5 + Math.random() * 1.3, Math.random() * 6]); }
function space(t) { sg.clearRect(0, 0, W, H); sg.fillStyle = '#e9fffb'; for (const s of dots) { sg.globalAlpha = .45 + .4 * Math.sin(t / 900 + s[3]); sg.beginPath(); sg.arc((s[0] + t / 260 * s[2]) % W, s[1], s[2], 0, 6.283); sg.fill(); } }

/* ---------- choynak-robot, kapitan, chiroqlar ---------- */
const LINES = ["Choy damlandi. Qayerga uchamiz?", 'Pastdagi belgilardan birini bosing.', "Men choynakman, lekin uchishni ham bilaman.", "To'lqin qancha katta bo'lsa, shuncha yaxshi.", 'Kurtkani bosing, kapitan bilan tanishasiz.', 'Shakar solaymi?'];
let li = 0, sayT = 0;
function say(t) { const b = $(tall ? 'bot2' : 'bot').getBoundingClientRect(), e = $('say'); e.textContent = t; e.style.left = Math.max(12, tall ? b.right - 6 : b.left - 60 * cam.s) + 'px'; e.style.top = Math.max(12, tall ? b.top + 34 : b.top - e.offsetHeight - 8) + 'px'; e.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => e.classList.remove('on'), 3400); }
for (const q of ['bot', 'bot2']) $(q).onclick = () => { if (!B.classList.contains('awake')) return wake(); $(q).classList.remove('hop'); void $(q).offsetWidth; $(q).classList.add('hop'); [900, 1300, 1050, 1600].forEach((f, i) => beep(f, .08, .035, 'sine', f * 1.25, i * .09)); say(LINES[li++ % LINES.length]); };
$('coat').onclick = () => { if (B.classList.contains('awake')) { beep(300, .1, .03); $('who').showModal(); } }; $('who').querySelector('button').onclick = () => $('who').close();
const MOODS = [null, '#ff3d1f', '#1fd8ff', '#a63dff']; let mi = 0;
$('lights').onclick = () => { if (!B.classList.contains('awake')) return wake(); mi = (mi + 1) % MOODS.length; $('mood').style.opacity = MOODS[mi] ? .75 : 0; if (MOODS[mi]) $('mood').style.background = MOODS[mi]; beep(240 + mi * 120, .07, .05); };

addEventListener('pointermove', (e) => {
  mx = e.clientX / W * 2 - 1; my = e.clientY / H * 2 - 1;
  for (const q of ['bot', 'bot2']) { const y = $(q).querySelector('.eye'), r = y.getBoundingClientRect(); if (!r.width) continue; const a = Math.atan2(e.clientY - r.top, e.clientX - r.left), k = $(q).offsetWidth * .022; y.style.transform = `translate(${Math.cos(a) * k}px,${Math.sin(a) * k}px)`; }
});
let sx = null, sy = 0; $('ship').addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
$('ship').addEventListener('touchend', (e) => { if (sx === null) return; const d = e.changedTouches[0].clientX - sx, v = e.changedTouches[0].clientY - sy; sx = null; if (Math.abs(d) > 45 && Math.abs(d) > Math.abs(v) * 1.4 && B.classList.contains('live')) fly(cur + (d < 0 ? 1 : -1)); });
let wh = 0; $('ship').addEventListener('wheel', (e) => { if (!B.classList.contains('live') || Date.now() - wh < 900) return; if (Math.abs(e.deltaY) + Math.abs(e.deltaX) < 12) return; wh = Date.now(); fly(cur + ((e.deltaY || e.deltaX) > 0 ? 1 : -1)); }, { passive: true });
addEventListener('keydown', (e) => {
  if ($('who').open) return; if (e.key === 'Escape') return back(); if (B.classList.contains('detail')) return;
  if (B.classList.contains('sleep')) { if (e.key === 'Enter' && document.activeElement === B) wake(); return; }
  if (e.key === 'ArrowRight') fly(cur + 1); if (e.key === 'ArrowLeft') fly(cur - 1);
});
addEventListener('resize', () => { layout(); if (B.classList.contains('live')) draw(); });
planet('gram'); layout(); requestAnimationFrame(sky);
/* dasturdan qaytganda kema uyg'oq turadi */
try { const k = APPS.findIndex((a) => a.id === sessionStorage.getItem('kema')); if (k >= 0) { cur = shown = k; B.classList.remove('sleep'); B.classList.add('awake', 'live'); near = nearGoal = 1; draw(); busy = false; addEventListener('pointerdown', () => { try { audio(); } catch (e) { /* */ } }, { once: true }); } } catch (e) { /* */ }
