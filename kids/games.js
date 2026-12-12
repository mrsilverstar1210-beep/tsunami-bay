// Tsunami Kids — ta'limiy o'yinlar: harf/raqam yozish, juftini ula, sanash, rang, harf, shakl.
// Hammasi oflayn ishlaydi; ovoz telefonning o'z nutq tizimidan (Native.speak yoki speechSynthesis).
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const rnd = (n) => Math.floor(Math.random() * n);
  const pick = (a) => a[rnd(a.length)];
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // ---------------- ovoz ----------------
  function say(t) {
    try { if (window.Native && Native.speak) { Native.speak(t); return; } } catch (e) {}
    try {
      const u = new SpeechSynthesisUtterance(t);
      const v = speechSynthesis.getVoices();
      u.voice = v.find((x) => /^uz/i.test(x.lang)) || v.find((x) => /^tr/i.test(x.lang)) || null;
      u.lang = u.voice ? u.voice.lang : "tr-TR"; u.rate = 0.9;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    } catch (e) {}
  }
  let ac = null;
  function tone(seq) {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      let t = ac.currentTime;
      seq.forEach(([f, d]) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = "triangle"; o.frequency.value = f; o.connect(g); g.connect(ac.destination);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.start(t); o.stop(t + d + 0.02); t += d * 0.85;
      });
    } catch (e) {}
  }
  const ding = () => tone([[880, 0.12], [1320, 0.18]]);
  const oops = () => tone([[330, 0.15], [262, 0.2]]);
  const fanfare = () => tone([[523, 0.12], [659, 0.12], [784, 0.12], [1046, 0.3]]);

  // ---------------- holat ----------------
  function St() { return S; } // index.html dagi umumiy holat
  function cfg() {
    const S = St();
    S.games = Object.assign({ before: true, age: 4, on: { trace: true, numbers: true, pairs: true, count: true, color: true, letter: true, shape: true } }, S.games || {});
    S.stars = S.stars || 0; S.trace = S.trace || {}; S.gstat = S.gstat || {};
    return S.games;
  }
  function weekKey() { const d = new Date(); const j = new Date(d.getFullYear(), 0, 1); return d.getFullYear() + "-w" + Math.ceil(((d - j) / 864e5 + j.getDay() + 1) / 7); }
  function stat(game, ok) {
    const S = St(); const w = weekKey();
    if (S.gstat.week !== w) S.gstat = { week: w, played: 0, right: 0, wrong: 0, by: {} };
    const g = S.gstat; g.by[game] = g.by[game] || { p: 0, r: 0, w: 0 };
    if (ok === "play") { g.played++; g.by[game].p++; } else if (ok) { g.right++; g.by[game].r++; } else { g.wrong++; g.by[game].w++; }
    window.save && save();
  }
  function addStar(n) { St().stars = (St().stars || 0) + (n || 1); window.save && save(); updStars(); }
  function updStars() { document.querySelectorAll(".gStars").forEach((e) => (e.textContent = "⭐ " + (St().stars || 0))); }

  // ---------------- alifbo va raqamlar ----------------
  // Har harf: chiziqlar ro'yxati, har chiziq 100×140 maydondagi nuqtalar (yozish tartibida).
  function L(x1, y1, x2, y2) { const n = Math.max(2, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 2.5)); const p = []; for (let i = 0; i <= n; i++) p.push([x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n]); return p; }
  function A(cx, cy, rx, ry, a0, a1) { const n = Math.max(4, Math.ceil(Math.abs(a1 - a0) / 4)); const p = []; for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; p.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return p; }
  const J = (...parts) => parts.reduce((a, b) => a.concat(a.length ? b.slice(1) : b), []);
  const G = {
    A: [L(50, 0, 6, 140), L(50, 0, 94, 140), L(25, 92, 75, 92)],
    B: [L(14, 0, 14, 140), J(L(14, 0, 52, 0), A(52, 34, 34, 34, -90, 90), L(52, 68, 14, 68)), J(L(14, 68, 56, 68), A(56, 104, 36, 36, -90, 90), L(56, 140, 14, 140))],
    D: [L(14, 0, 14, 140), J(L(14, 0, 40, 0), A(40, 70, 48, 70, -90, 90), L(40, 140, 14, 140))],
    E: [L(16, 0, 16, 140), L(16, 0, 84, 0), L(16, 70, 74, 70), L(16, 140, 84, 140)],
    F: [L(16, 0, 16, 140), L(16, 0, 84, 0), L(16, 70, 74, 70)],
    G: [A(55, 70, 44, 70, -35, -330), L(96, 82, 58, 82)],
    H: [L(14, 0, 14, 140), L(86, 0, 86, 140), L(14, 70, 86, 70)],
    I: [L(25, 0, 75, 0), L(50, 0, 50, 140), L(25, 140, 75, 140)],
    J: [J(L(72, 0, 72, 98), A(44, 98, 28, 42, 0, 180))],
    K: [L(16, 0, 16, 140), L(84, 0, 16, 82), L(40, 58, 88, 140)],
    L: [J(L(18, 0, 18, 140), L(18, 140, 84, 140))],
    M: [L(10, 140, 10, 0), J(L(10, 0, 50, 92), L(50, 92, 90, 0)), L(90, 0, 90, 140)],
    N: [L(15, 140, 15, 0), L(15, 0, 85, 140), L(85, 140, 85, 0)],
    O: [A(50, 70, 44, 70, -90, -450)],
    P: [L(16, 0, 16, 140), J(L(16, 0, 54, 0), A(54, 37, 36, 37, -90, 90), L(54, 74, 16, 74))],
    Q: [A(50, 70, 44, 70, -90, -450), L(62, 108, 96, 144)],
    R: [L(16, 0, 16, 140), J(L(16, 0, 54, 0), A(54, 37, 36, 37, -90, 90), L(54, 74, 16, 74)), L(46, 74, 88, 140)],
    S: [J(A(50, 35, 38, 35, -25, -270), A(50, 105, 40, 35, -90, 155))],
    T: [L(10, 0, 90, 0), L(50, 0, 50, 140)],
    U: [J(L(15, 0, 15, 95), A(50, 95, 35, 45, 180, 0), L(85, 95, 85, 0))],
    V: [J(L(8, 0, 50, 140), L(50, 140, 92, 0))],
    X: [L(14, 0, 86, 140), L(86, 0, 14, 140)],
    Y: [L(10, 0, 50, 70), J(L(90, 0, 50, 70), L(50, 70, 50, 140))],
    Z: [J(L(12, 0, 88, 0), L(88, 0, 12, 140), L(12, 140, 88, 140))],
    "ʻ": [L(16, 0, 8, 26)],
    "0": [A(50, 70, 38, 70, -90, -450)],
    "1": [J(L(24, 32, 58, 0), L(58, 0, 58, 140))],
    "2": [J(A(50, 40, 38, 40, -165, 25), L(84, 57, 12, 140), L(12, 140, 90, 140))],
    "3": [A(48, 35, 34, 35, -160, 90), A(48, 105, 38, 35, -90, 160)],
    "4": [J(L(62, 0, 10, 96), L(10, 96, 92, 96)), L(66, 40, 66, 140)],
    "5": [J(L(82, 0, 26, 0), L(26, 0, 20, 64)), A(50, 98, 38, 42, -140, 155)],
    "6": [J(A(56, 62, 40, 62, -70, -180), A(50, 100, 36, 40, 180, 540))],
    "7": [J(L(10, 0, 90, 0), L(90, 0, 36, 140))],
    "8": [A(50, 34, 30, 34, -90, 270), A(50, 104, 38, 36, -90, 270)],
    "9": [J(A(50, 44, 36, 44, 0, -360), L(86, 44, 72, 140))],
  };
  const ALPHA = ["A", "B", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P", "Q", "R", "S", "T", "U", "V", "X", "Y", "Z", "Oʻ", "Gʻ", "Sh", "Ch", "Ng"];
  const WORD = {
    A: ["Ayiq", "🐻"], B: ["Baliq", "🐟"], D: ["Daraxt", "🌳"], E: ["Eshik", "🚪"], F: ["Fil", "🐘"], G: ["Gul", "🌸"], H: ["Hasharot", "🐞"], I: ["It", "🐶"],
    J: ["Joʻja", "🐥"], K: ["Kitob", "📚"], L: ["Limon", "🍋"], M: ["Mushuk", "🐱"], N: ["Non", "🍞"], O: ["Olma", "🍎"], P: ["Poyezd", "🚂"], Q: ["Quyosh", "☀️"],
    R: ["Ruchka", "🖊️"], S: ["Sabzi", "🥕"], T: ["Tarvuz", "🍉"], U: ["Uy", "🏠"], V: ["Velosiped", "🚲"], X: ["Xoʻroz", "🐓"], Y: ["Yulduz", "⭐"], Z: ["Zebra", "🦓"],
    "Oʻ": ["Oʻrdak", "🦆"], "Gʻ": ["Gʻisht", "🧱"], Sh: ["Sher", "🦁"], Ch: ["Choynak", "🫖"], Ng: ["Tong", "🌅"],
  };
  const NUMW = ["nol", "bir", "ikki", "uch", "toʻrt", "besh", "olti", "yetti", "sakkiz", "toʻqqiz", "oʻn"];
  // a symbol (letter, digraph or number) as strokes laid out side by side
  function glyph(sym) {
    const parts = sym === "10" ? ["1", "0"] : sym.length > 1 && sym !== "10" ? (sym[1] === "ʻ" ? [sym[0], "ʻ"] : [sym[0], sym[1].toUpperCase()]) : [sym];
    const out = []; let x = 0;
    parts.forEach((ch) => {
      const g = G[ch] || G[ch.toUpperCase()]; if (!g) return;
      const w = ch === "ʻ" ? 26 : 100;
      g.forEach((s) => out.push(s.map(([a, b]) => [a + x, b])));
      x += w + 14;
    });
    return { strokes: out, w: x - 14, h: 140 };
  }

  // ---------------- ekran ----------------
  let mode = null;      // "quick" — videodan oldin; "full" — menyudan
  let onDone = null;    // quick: video boshlanishi
  let game = null;
  let full = { kind: null, list: [], i: 0 };
  function root() { return $("gameScr"); }
  function open(title, bg) {
    if (window.show) show("gameScr"); else root().classList.add("on");
    $("gTitle").textContent = title; // yengil dizayn: hamma o'yinlarda bitta och fon $("gArea").innerHTML = ""; $("gArea").onpointerdown = null;
    $("gNext").style.display = "none"; updStars();
  }
  function area() { return $("gArea"); }
  function success(text, after) {
    fanfare(); addStar(1); stat(game, true);
    const a = area();
    const b = document.createElement("div"); b.className = "gWin";
    b.innerHTML = `<div class="gWinIn"><div style="font-size:70px">🎉</div><div class="gWinT">Barakalla!</div><div class="gWinS">${text || ""} +1 ⭐</div></div>`;
    a.appendChild(b);
    for (let i = 0; i < 0; i++) { const c = document.createElement("i"); c.className = "gConf"; c.style.left = rnd(100) + "%"; c.style.background = pick(["#ff4d8d", "#ffcf3f", "#5b6cff", "#34c38f", "#ff9f1c"]); c.style.animationDelay = (Math.random() * 0.5) + "s"; b.appendChild(c); }
    say("Barakalla! " + (text || ""));
    setTimeout(() => {
      if (mode === "quick") { const cb = onDone; close(); cb && cb(); }
      else if (after) after();
    }, mode === "quick" ? 2200 : 1600);
  }
  function close() { mode = null; game = null; window.removeEventListener("resize", relayout); if (window.show) { show(full.back || "home"); window.renderHome && cur === "home" && renderHome(); } }
  let relayout = () => {};

  // ---------------- 1. yozish (harf / raqam) ----------------
  function traceGame(sym, opts) {
    game = opts.numbers ? "numbers" : "trace";
    stat(game, "play");
    open(opts.numbers ? "Raqam yozamiz" : "Harf yozamiz", opts.numbers ? "linear-gradient(180deg,#b9a7ff,#e7ddff)" : "linear-gradient(180deg,#7fd3ff,#cdefff)");
    const a = area();
    const word = opts.numbers ? null : WORD[sym];
    a.innerHTML = `<div class="gHill"></div><canvas id="gCv"></canvas>
      <div class="gSide"><button class="gSb" id="gSay">🔊</button><button class="gSb" id="gAgain">↺</button></div>
      <div class="gCard" id="gWord">${word ? `<div style="font-size:72px">${word[1]}</div><div class="gCardT"><span style="color:#ff4d8d">${sym}</span>${word[0].slice(sym.length)}</div>` : `<div class="gCountRow" id="gCount"><b class="gNum">${sym}</b></div><div class="gCardT" id="gNumW">${NUMW[+sym]}</div>`}</div>`;
    const cv = $("gCv"), ctx = cv.getContext("2d");
    const gl = glyph(sym);
    const strokes = gl.strokes;
    const done = strokes.map(() => false);
    let cur = 0, prog = 0, drawing = false, scale = 1, ox = 0, oy = 0, tol = 16, pulse = 0, hintT = 0, misses = 0;
    const age = cfg().age;
    tol = age <= 3 ? 22 : age >= 6 ? 13 : 17;
    const COLS = ["#f08aa8", "#7fa8ec", "#f5b66a", "#7fd0a0", "#b99af0", "#7cc9dc", "#f29a9a", "#a9d46f"];
    function layout() {
      const r = a.getBoundingClientRect();
      cv.width = r.width * devicePixelRatio; cv.height = r.height * devicePixelRatio; cv.style.width = r.width + "px"; cv.style.height = r.height + "px";
      const availW = r.width * 0.56, availH = r.height * 0.74;
      scale = Math.min(availW / (gl.w + 40), availH / 160);
      ox = r.width * 0.42 - gl.w * scale / 2; oy = r.height * 0.5 - 70 * scale + 10;
      draw();
    }
    relayout = layout; window.addEventListener("resize", layout);
    const P = ([x, y]) => [(ox + x * scale) * devicePixelRatio, (oy + y * scale) * devicePixelRatio];
    function path(pts, upto) { ctx.beginPath(); const n = upto == null ? pts.length : upto + 1; for (let i = 0; i < n; i++) { const [x, y] = P(pts[i]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } }
    function draw() {
      const d = devicePixelRatio; ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      // track
      ctx.strokeStyle = "#efece4"; ctx.lineWidth = tol * 2.2 * scale * d / 1.6;
      strokes.forEach((s) => { path(s); ctx.stroke(); });
      // finished strokes
      ctx.lineWidth = tol * 1.5 * scale * d / 1.6;
      strokes.forEach((s, i) => { if (done[i]) { ctx.strokeStyle = COLS[i % COLS.length]; path(s); ctx.stroke(); } });
      if (cur < strokes.length) {
        const s = strokes[cur];
        if (prog > 0) { ctx.strokeStyle = COLS[cur % COLS.length]; path(s, prog); ctx.stroke(); }
        // dotted guide for the rest
        ctx.strokeStyle = "#9aa6cf"; ctx.lineWidth = 5 * d; ctx.setLineDash([2 * d, 14 * d]);
        ctx.beginPath(); for (let i = prog; i < s.length; i++) { const [x, y] = P(s[i]); i === prog ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke(); ctx.setLineDash([]);
        // arrow at the end
        const e = P(s[s.length - 1]), e0 = P(s[Math.max(0, s.length - 5)]);
        const ang = Math.atan2(e[1] - e0[1], e[0] - e0[0]);
        ctx.fillStyle = "#9aa6cf"; ctx.beginPath();
        ctx.moveTo(e[0] + Math.cos(ang) * 14 * d, e[1] + Math.sin(ang) * 14 * d);
        ctx.lineTo(e[0] + Math.cos(ang + 2.5) * 14 * d, e[1] + Math.sin(ang + 2.5) * 14 * d);
        ctx.lineTo(e[0] + Math.cos(ang - 2.5) * 14 * d, e[1] + Math.sin(ang - 2.5) * 14 * d); ctx.fill();
        // start dot
        const st = P(s[prog]); const rr = 14 * d;
        ctx.fillStyle = "#6cc28a"; ctx.beginPath(); ctx.arc(st[0], st[1], rr, 0, 7); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.font = `900 ${15 * d}px Nunito,sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(String(cur + 1), st[0], st[1] + d);
        // hint: a little finger moving along the stroke
        if (hintT > 0) {
          const k = Math.min(s.length - 1, prog + Math.floor((1 - hintT) * (s.length - prog)));
          const h = P(s[k]); ctx.font = `${34 * d}px sans-serif`; ctx.fillText("👆", h[0] + 10 * d, h[1] + 22 * d);
        }
      }
    }
    let raf = 0;
    // planshetni qiynamaslik uchun: faqat barmoq qimirlaganda yoki yordam ko'rsatilganda chiziladi
    function tick() { if (hintT > 0) { hintT = Math.max(0, hintT - 0.012); draw(); raf = requestAnimationFrame(tick); } else draw(); }
    function toLocal(ev) { const r = cv.getBoundingClientRect(); return [(ev.clientX - r.left - ox) / scale, (ev.clientY - r.top - oy) / scale]; }
    const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
    cv.onpointerdown = (ev) => {
      if (cur >= strokes.length) return;
      const p = toLocal(ev), s = strokes[cur];
      if (dist(p, s[prog]) < tol * 1.6) { drawing = true; cv.setPointerCapture(ev.pointerId); }
      else { misses++; if (misses >= 2) { hintT = 1; misses = 0; say("Yashil nuqtadan boshla"); cancelAnimationFrame(raf); tick(); } }
    };
    cv.onpointermove = (ev) => {
      if (!drawing) return;
      const p = toLocal(ev), s = strokes[cur];
      let best = -1, bd = 1e9;
      for (let i = prog; i < Math.min(s.length, prog + 14); i++) { const dd = dist(p, s[i]); if (dd < bd) { bd = dd; best = i; } }
      if (best >= 0 && bd < tol) prog = best;
      else if (bd > tol * 2.2) { drawing = false; }
      if (prog >= s.length - 2) finishStroke(); else draw();
    };
    cv.onpointerup = () => { drawing = false; };
    function finishStroke() {
      drawing = false; done[cur] = true; cur++; prog = 0; ding(); draw();
      if (cur >= strokes.length) {
        cancelAnimationFrame(raf); draw();
        if (!opts.numbers) { const t = St().trace; t[sym] = Math.min(3, (t[sym] || 0) + 1); }
        const w = opts.numbers ? null : WORD[sym];
        if (opts.numbers) countAfter(+sym); else success(sym + " — " + w[0], () => nextFull());
      }
    }
    // numbers: after writing, tap the items to count them
    function countAfter(n) {
      const row = $("gCount"); if (!row || n === 0) { success(NUMW[n], () => nextFull()); return; }
      const item = pick(["🍎", "⭐", "🎈", "🐟", "🌸", "🍌", "🚗"]);
      let c = 0; say(NUMW[n] + ". Endi sanab ko'r");
      row.innerHTML = Array.from({ length: n }, (_, i) => `<button class="gItem" data-i="${i}">${item}</button>`).join("");
      row.querySelectorAll(".gItem").forEach((b) => b.onclick = () => {
        if (b.classList.contains("on")) return; b.classList.add("on"); c++; b.setAttribute("data-n", c); say(NUMW[c]); tone([[600 + c * 60, 0.12]]);
        $("gNumW").textContent = c + " — " + NUMW[c];
        if (c === n) setTimeout(() => success(n + " ta " + item, () => nextFull()), 600);
      });
    }
    $("gSay").onclick = () => say(opts.numbers ? NUMW[+sym] : sym + ". " + WORD[sym][0]);
    $("gAgain").onclick = () => { done.fill(false); cur = 0; prog = 0; cancelAnimationFrame(raf); tick(); };
    // for automatic tests: where each stroke is on the screen
    window.__traceDbg = () => { const r = cv.getBoundingClientRect(); return strokes.map((s) => s.map(([x, y]) => [r.left + ox + x * scale, r.top + oy + y * scale])); };
    layout(); tick();
    setTimeout(() => say(opts.numbers ? NUMW[+sym] + " raqamini yozamiz" : sym + " harfini yozamiz. " + WORD[sym][0]), 300);
  }

  // ---------------- 2. juftini ula ----------------
  const PAIRSETS = [
    { t: "Hayvonni uning ovqati bilan ula", p: [["🐰", "🥕"], ["🐒", "🍌"], ["🐶", "🦴"], ["🐱", "🐟"], ["🐝", "🌼"], ["🐿️", "🌰"], ["🐼", "🎋"], ["🐭", "🧀"]] },
    { t: "Onani bolasi bilan ula", p: [["🐔", "🐥"], ["🐄", "🐮"], ["🐸", "🐛"], ["🦋", "🐛"], ["🐕", "🐶"], ["🐈", "🐱"]].filter((x, i) => i !== 2 && i !== 3) },
    { t: "Raqamni shuncha narsa bilan ula", num: true },
    { t: "Harfni rasmi bilan ula", letters: true },
    { t: "Bir xil rasmlarni ula", same: true },
  ];
  function pairsGame() {
    game = "pairs"; stat(game, "play");
    open("Juftini ula!", "linear-gradient(160deg,#6ec6ff,#8b7bff)");
    const age = cfg().age; const n = age <= 3 ? 2 : age >= 6 ? 4 : 3;
    const set = pick(PAIRSETS);
    let pairs;
    if (set.num) { const ks = shuffle([1, 2, 3, 4, 5].slice(0, age <= 3 ? 3 : 5)).slice(0, n); const it = pick(["🍎", "⭐", "🎈", "🐟"]); pairs = ks.map((k) => [`<b class="gNum">${k}</b>`, `<span class="gSmall">${it.repeat(k)}</span>`]); }
    else if (set.letters) { pairs = shuffle(ALPHA.slice(0, 24)).slice(0, n).map((l) => [`<b class="gNum">${l}</b>`, WORD[l][1]]); }
    else if (set.same) { pairs = shuffle(["🚗", "🚀", "⚽", "🎈", "🍓", "🐢", "🌈", "🎁"]).slice(0, n).map((x) => [x, x]); }
    else pairs = shuffle(set.p).slice(0, n);
    const a = area();
    a.innerHTML = `<div class="gHint">${set.t}</div><svg id="gSvg" class="gSvg"></svg><div id="gL" class="gCol gColL"></div><div id="gR" class="gCol gColR"></div>`;
    const right = shuffle(pairs.map((p, i) => i));
    $("gL").innerHTML = pairs.map((p, i) => `<div class="gBall" data-i="${i}">${p[0]}</div>`).join("");
    $("gR").innerHTML = right.map((i) => `<div class="gBall" data-i="${i}">${pairs[i][1]}</div>`).join("");
    say(set.t);
    const svg = $("gSvg"); let matched = 0, drag = null, wrong = 0;
    function center(el) { const r = el.getBoundingClientRect(), ar = a.getBoundingClientRect(); return [r.left - ar.left + r.width / 2, r.top - ar.top + r.height / 2]; }
    function line(p, q, cls) { const l = document.createElementNS("http://www.w3.org/2000/svg", "path"); const mx = (p[0] + q[0]) / 2; l.setAttribute("d", `M${p[0]} ${p[1]} C ${mx} ${p[1]}, ${mx} ${q[1]}, ${q[0]} ${q[1]}`); l.setAttribute("class", cls); svg.appendChild(l); return l; }
    function setLine(l, p, q) { const mx = (p[0] + q[0]) / 2; l.setAttribute("d", `M${p[0]} ${p[1]} C ${mx} ${p[1]}, ${mx} ${q[1]}, ${q[0]} ${q[1]}`); }
    a.onpointerdown = (ev) => {
      const el = ev.target.closest(".gBall"); if (!el || el.classList.contains("done")) return;
      const side = el.parentElement.id; const p = center(el);
      drag = { el, side, i: +el.dataset.i, l: line(p, p, "gLine gLineDrag"), p };
      a.setPointerCapture(ev.pointerId); el.classList.add("hold");
    };
    a.onpointermove = (ev) => { if (!drag) return; const ar = a.getBoundingClientRect(); setLine(drag.l, drag.p, [ev.clientX - ar.left, ev.clientY - ar.top]); };
    a.onpointerup = (ev) => {
      if (!drag) return; const d = drag; drag = null; d.el.classList.remove("hold");
      const t = document.elementFromPoint(ev.clientX, ev.clientY); const el = t && t.closest(".gBall");
      if (el && el.parentElement.id !== d.side && !el.classList.contains("done")) {
        if (+el.dataset.i === d.i) {
          setLine(d.l, d.p, center(el)); d.l.setAttribute("class", "gLine gLineOk");
          d.el.classList.add("done"); el.classList.add("done"); matched++; ding();
          if (matched === pairs.length) setTimeout(() => success("", () => nextFull()), 400);
          return;
        }
        oops(); wrong++; stat(game, false); el.classList.add("shake"); setTimeout(() => el.classList.remove("shake"), 500);
        if (wrong >= 3) { // show the right partner
          const ok = $(d.side === "gL" ? "gR" : "gL").querySelector(`.gBall[data-i="${d.i}"]`); ok && ok.classList.add("glow"); setTimeout(() => ok && ok.classList.remove("glow"), 1800);
        }
      }
      d.l.remove();
    };
  }

  // ---------------- 3. sanab ko'r ----------------
  function countGame() {
    game = "count"; stat(game, "play");
    open("Sanab ko'r", "linear-gradient(160deg,#ffd36b,#ff9f6b)");
    const age = cfg().age; const max = age <= 3 ? 3 : age >= 6 ? 10 : 5;
    const n = 1 + rnd(max); const it = pick(["🍎", "🐤", "⭐", "🎈", "🐟", "🚗", "🌸", "🍓", "⚽"]);
    let opts = new Set([n]); while (opts.size < 3) opts.add(1 + rnd(Math.max(max, 4)));
    opts = shuffle([...opts]);
    const a = area();
    a.innerHTML = `<div class="gHint">Nechta? Barmoq bilan sanab, javobni bos</div><div class="gCountBig" id="gItems">${Array.from({ length: n }, () => `<button class="gItem">${it}</button>`).join("")}</div>
      <div class="gOpts">${opts.map((o) => `<button class="gOpt" data-v="${o}">${o}</button>`).join("")}</div>`;
    let c = 0;
    a.querySelectorAll(".gItem").forEach((b) => b.onclick = () => { if (b.classList.contains("on")) return; b.classList.add("on"); c++; b.setAttribute("data-n", c); say(NUMW[c]); tone([[600 + c * 50, 0.1]]); });
    a.querySelectorAll(".gOpt").forEach((b) => b.onclick = () => {
      if (+b.dataset.v === n) { b.classList.add("ok"); setTimeout(() => success(n + " ta", () => nextFull()), 300); }
      else { oops(); stat(game, false); b.classList.add("bad"); b.disabled = true; say("Yana sanab ko'r"); }
    });
    say("Nechta? Sanab ko'r");
  }

  // ---------------- 4. rangini top ----------------
  const COLORS = [["Qizil", "#ef4444"], ["Sariq", "#facc15"], ["Yashil", "#22c55e"], ["Koʻk", "#3b82f6"], ["Toʻq sariq", "#f97316"], ["Pushti", "#ec4899"], ["Binafsha", "#8b5cf6"], ["Jigarrang", "#92400e"], ["Qora", "#111827"], ["Oq", "#ffffff"]];
  function colorGame() {
    game = "color"; stat(game, "play");
    open("Rangini top", "linear-gradient(160deg,#7ee0b5,#4fb3ff)");
    const age = cfg().age; const k = age <= 3 ? 2 : age >= 6 ? 4 : 3;
    const pool = shuffle(COLORS.slice(0, age <= 3 ? 4 : 10)).slice(0, k); const ans = pick(pool);
    const shape = pick(["🎈", "●", "■"]);
    const a = area();
    a.innerHTML = `<div class="gHint gHintBig">${ans[0]} rangni top!</div><div class="gOpts gColorOpts">${pool.map((c) => `<button class="gColor" data-c="${c[0]}" style="--c:${c[1]}">${shape === "🎈" ? `<span class="balloon"></span>` : `<span class="${shape === "●" ? "dot" : "sq"}"></span>`}</button>`).join("")}</div>`;
    say(ans[0] + " rangni top");
    a.querySelectorAll(".gColor").forEach((b) => b.onclick = () => {
      if (b.dataset.c === ans[0]) { b.classList.add("ok"); setTimeout(() => success(ans[0] + "!", () => nextFull()), 300); }
      else { oops(); stat(game, false); b.classList.add("bad"); say("Bu " + b.dataset.c + ". " + ans[0] + " rangni top"); }
    });
  }

  // ---------------- 5. harfni top ----------------
  function letterGame() {
    game = "letter"; stat(game, "play");
    open("Harfni top", "linear-gradient(160deg,#ffb36b,#ff7aa8)");
    const age = cfg().age; const k = age >= 6 ? 4 : 3;
    const learned = ALPHA.filter((l) => St().trace[l]);
    const base = learned.length >= k ? learned : ALPHA.slice(0, 8);
    const pool = shuffle(base).slice(0, k); const ans = pick(pool);
    const a = area();
    a.innerHTML = `<div class="gHint gHintBig">${WORD[ans][1]} ${WORD[ans][0]} — qaysi harfdan boshlanadi?</div><div class="gOpts">${pool.map((l) => `<button class="gOpt gOptL" data-v="${l}">${l}</button>`).join("")}</div>`;
    say(WORD[ans][0] + ". Qaysi harfdan boshlanadi?");
    a.querySelectorAll(".gOpt").forEach((b) => b.onclick = () => {
      if (b.dataset.v === ans) { b.classList.add("ok"); setTimeout(() => success(ans + " — " + WORD[ans][0], () => nextFull()), 300); }
      else { oops(); stat(game, false); b.classList.add("bad"); b.disabled = true; say(b.dataset.v + ". Yana urinib ko'r"); }
    });
  }

  // ---------------- 6. shaklni joyla ----------------
  const SHAPES = [["Doira", "circle"], ["Kvadrat", "square"], ["Uchburchak", "tri"], ["Yulduz", "star"], ["Yurak", "heart"]];
  function shapeGame() {
    game = "shape"; stat(game, "play");
    open("Shaklni joyla", "linear-gradient(160deg,#a7f3d0,#60a5fa)");
    const age = cfg().age; const k = age <= 3 ? 2 : age >= 6 ? 4 : 3;
    const set = shuffle(SHAPES).slice(0, k); const cols = shuffle(["#ef4444", "#facc15", "#22c55e", "#3b82f6", "#ec4899"]);
    const holes = shuffle(set);
    const a = area();
    a.innerHTML = `<div class="gHint">Har shaklni o'z joyiga sur</div><div class="gHoles">${holes.map((s) => `<div class="gHole" data-s="${s[1]}"><span class="shp ${s[1]}" style="--c:#0003"></span></div>`).join("")}</div>
      <div class="gPieces">${set.map((s, i) => `<div class="gPiece" data-s="${s[1]}" data-n="${s[0]}"><span class="shp ${s[1]}" style="--c:${cols[i]}"></span></div>`).join("")}</div>`;
    say("Har shaklni o'z joyiga sur");
    let placed = 0, drag = null;
    a.querySelectorAll(".gPiece").forEach((p) => {
      p.onpointerdown = (ev) => { if (p.classList.contains("in")) return; const r = p.getBoundingClientRect(); drag = { p, dx: ev.clientX - r.left, dy: ev.clientY - r.top, x0: r.left, y0: r.top }; p.setPointerCapture(ev.pointerId); p.classList.add("hold"); say(p.dataset.n); };
      p.onpointermove = (ev) => { if (!drag || drag.p !== p) return; p.style.transform = `translate(${ev.clientX - drag.dx - drag.x0}px,${ev.clientY - drag.dy - drag.y0}px) scale(1.08)`; };
      p.onpointerup = (ev) => {
        if (!drag || drag.p !== p) return; drag = null; p.classList.remove("hold");
        p.style.visibility = "hidden"; const t = document.elementFromPoint(ev.clientX, ev.clientY); p.style.visibility = "";
        const h = t && t.closest(".gHole");
        if (h && h.dataset.s === p.dataset.s && !h.classList.contains("full")) {
          const hr = h.getBoundingClientRect(), pr0 = p.getBoundingClientRect();
          p.style.transform = ""; const pr = p.getBoundingClientRect();
          p.style.transform = `translate(${hr.left - pr.left + (hr.width - pr.width) / 2}px,${hr.top - pr.top + (hr.height - pr.height) / 2}px)`;
          p.classList.add("in"); h.classList.add("full"); placed++; ding(); say(p.dataset.n);
          if (placed === set.length) setTimeout(() => success("", () => nextFull()), 400);
        } else { p.style.transform = ""; if (h) { oops(); stat(game, false); } }
      };
    });
  }

  // ---------------- menyu va boshqaruv ----------------
  const GAMES = {
    trace: { t: "Harf yozish", i: "✍️", run: () => traceGame(nextLetter(), {}) },
    numbers: { t: "Raqam yozish", i: "🔢", run: () => traceGame(String(rnd(cfg().age <= 3 ? 4 : cfg().age >= 6 ? 11 : 6)), { numbers: true }) },
    pairs: { t: "Juftini ula", i: "🔗", run: pairsGame },
    count: { t: "Sanab ko'r", i: "🍎", run: countGame },
    color: { t: "Rangini top", i: "🎨", run: colorGame },
    letter: { t: "Harfni top", i: "🔤", run: letterGame },
    shape: { t: "Shaklni joyla", i: "🔺", run: shapeGame },
  };
  function nextLetter() { const t = St().trace; return ALPHA.find((l) => (t[l] || 0) < 1) || pick(ALPHA); }
  function enabled() { const on = cfg().on; return Object.keys(GAMES).filter((k) => on[k]); }

  function nextFull() {
    if (mode !== "full") return;
    if (full.kind === "trace" && full.letter) { const i = ALPHA.indexOf(full.letter); full.letter = ALPHA[(i + 1) % ALPHA.length]; traceGame(full.letter, {}); return; }
    GAMES[full.kind].run();
  }

  function menu() {
    mode = "full"; full = { back: "home" }; cfg();
    open("O'yinlar", "linear-gradient(160deg,#7ee0b5,#4fb3ff)");
    const on = enabled();
    const a = area();
    a.innerHTML = `<div class="gMenu">${on.map((k) => `<button class="gMenuB" data-k="${k}"><div class="gMenuI">${GAMES[k].i}</div><div class="gMenuT">${GAMES[k].t}</div></button>`).join("")}
      ${on.includes("trace") ? `<button class="gMenuB" data-k="alpha"><div class="gMenuI">🗺️</div><div class="gMenuT">Alifbo xaritasi</div></button>` : ""}</div>`;
    if (!on.length) a.innerHTML = `<div class="gHint gHintBig" style="top:40%">O'yinlar o'chirilgan.<br><small>Ota-ona sozlamalarida yoqing.</small></div>`;
    a.querySelectorAll(".gMenuB").forEach((b) => b.onclick = () => {
      const k = b.dataset.k; full.back = "gameScr";
      if (k === "alpha") return alphaMap();
      full.kind = k; full.letter = null; GAMES[k].run();
    });
    say("O'yin tanla");
  }
  function alphaMap() {
    mode = "full"; open("O'zbek alifbosi", "linear-gradient(160deg,#7ee0b5,#4fb3ff)");
    const t = St().trace;
    area().innerHTML = `<div class="gAlpha">${ALPHA.map((l) => `<button class="gCell${t[l] ? " has" : ""}" data-l="${l}">${l}<small>${"⭐".repeat(t[l] || 0) || "&nbsp;"}</small></button>`).join("")}</div>`;
    area().querySelectorAll(".gCell").forEach((b) => b.onclick = () => { full.kind = "trace"; full.letter = b.dataset.l; traceGame(b.dataset.l, {}); });
  }
  function back() {
    if (!mode) return false;
    // video oldidan o'yinni bola o'tkazib yubora olmaydi; ota-ona PIN bilan o'tkazadi
    if (mode === "quick") { if (window.askParent) askParent(() => { const cb = onDone; close(); cb && cb(); }); return true; }
    const onMenu = $("gTitle").textContent === "O'yinlar";
    if (onMenu) close(); else menu();
    return true;
  }

  // video boshlanishidan oldin bitta qisqa o'yin
  function beforeVideo(cb) {
    const c = cfg(); const on = enabled();
    if (!c.before || !on.length) { cb(); return; }
    mode = "quick"; onDone = cb; full = { back: "home" };
    const k = pick(on); GAMES[k].run();
    $("gTitle").textContent = "Avval o'ynaymiz! 🎬";
  }

  // ---------------- ota-ona sozlamalari ----------------
  function renderAdmin() {
    const box = $("gamesAdmin"); if (!box) return; const c = cfg(); const g = St().gstat || {};
    const pct = g.right + g.wrong ? Math.round(g.right * 100 / (g.right + g.wrong)) : 0;
    let hard = "—"; let worst = 1;
    Object.entries(g.by || {}).forEach(([k, v]) => { const tot = v.r + v.w; if (tot >= 3) { const r = v.r / tot; if (r < worst) { worst = r; hard = (GAMES[k] || {}).t || k; } } });
    box.innerHTML = `
      <div class="li">Har videodan oldin bitta o'yin <button class="sw${c.before ? " on" : ""}" onclick="Games.set('before',!Games.cfg().before,this)"></button></div>
      <div class="hint">Yoqilganda bola videoni tanlasa, avval qisqa o'yin chiqadi (o'tkazib bo'lmaydi), tugagach video o'zi boshlanadi. O'yinlar menyusi doim ochiq.</div>
      <h4 style="margin-top:14px">YOSH</h4>
      <div class="two">${[3, 4, 6].map((a) => `<button class="chip${c.age === a ? " on" : ""}" onclick="Games.set('age',${a})">${a === 3 ? "2–3 yosh" : a === 4 ? "4–5 yosh" : "6–7 yosh"}</button>`).join("")}</div>
      <h4 style="margin-top:14px">QAYSI O'YINLAR</h4>
      ${Object.keys(GAMES).map((k) => `<div class="li">${GAMES[k].i} ${GAMES[k].t} <button class="sw${c.on[k] ? " on" : ""}" onclick="Games.toggle('${k}',this)"></button></div>`).join("")}
      <h4 style="margin-top:14px">BU HAFTA</h4>
      <div class="li">O'ynalgan o'yinlar <b>${g.played || 0} ta</b></div>
      <div class="li">To'g'ri javoblar <b>${pct}%</b></div>
      <div class="li">Qiyin bo'layotgani <b>${hard}</b></div>
      <div class="li">Yig'ilgan yulduzlar <b>⭐ ${St().stars || 0}</b></div>
      <div class="li">O'rganilgan harflar <b>${Object.keys(St().trace || {}).length} / ${ALPHA.length}</b></div>`;
  }

  window.Games = {
    menu, beforeVideo, back, renderAdmin, cfg, glyph, ALPHA,
    set(k, v) { cfg()[k] = v; window.save && save(); renderAdmin(); },
    toggle(k, el) { const on = cfg().on; on[k] = !on[k]; window.save && save(); el.classList.toggle("on", on[k]); },
    active: () => !!mode,
    // used by tests
    _trace: (s) => { mode = "full"; full = { back: "home", kind: "trace", letter: s }; traceGame(s, {}); },
    _run: (k) => { mode = "full"; full = { back: "home", kind: k }; GAMES[k].run(); },
  };
})();
