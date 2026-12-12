import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { EMAIL_PATTERN, SUPABASE_KEY, SUPABASE_URL, VAPID_PUBLIC } from './config.js';

const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, storageKey: 'tsg-auth' } });
const $ = (id) => document.getElementById(id);
const BUCKET = 'tsg-media';
const COLORS = ['#e8743b', '#3e9b62', '#5b4bd6', '#2a74c4', '#c9435a', '#d9a62e', '#2a9d9d'];
const ONLINE_MS = 75000;
const MAX_REC_S = 60;
const PALETTES = [
  { id: 'green', name: 'Botqoq yashil', dark: ['#0a1712', '#132620', '#1f6b4f'], light: ['#cfe3d8', '#ffffff', '#2a9d6c'] },
  { id: 'gold', name: 'Tun va oltin', dark: ['#0e0e10', '#1b1b1e', '#a8822f'], light: ['#e8dcc0', '#ffffff', '#b8892a'] },
  { id: 'ocean', name: 'Okean', dark: ['#0b1424', '#18243a', '#3f8fe0'], light: ['#c9dbee', '#ffffff', '#2f7fd0'] },
  { id: 'silver', name: 'Kumush', dark: ['#141518', '#24272c', '#5a6270'], light: ['#d9dde3', '#ffffff', '#b9c1cc'] },
];
const THEME_BG = { green: ['#08130f', '#eef4f1'], gold: ['#0c0c0e', '#f6f2ea'], ocean: ['#0b1220', '#eef3f9'], silver: ['#121316', '#eef0f2'] };

const S = {
  me: null, chats: [], chat: null, msgs: [], urls: new Map(), mode: 'voice', isSignUp: false,
  rec: null, audio: null, listTimer: 0, theme: loadTheme(), hideText: localStorage.getItem('tsg-hide') === '1', pushOn: false,
};

/* ---------- helpers ---------- */
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function linkify(s) { return esc(s).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener" style="color:inherit;text-decoration:underline">$1</a>'); }
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 2600); }
function hhmm(d) { return new Date(d).toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit', hour12: false }); }
function dayLabel(d) {
  const x = new Date(d); const now = new Date();
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (x.toDateString() === now.toDateString()) return 'Bugun';
  if (x.toDateString() === y.toDateString()) return 'Kecha';
  return x.toLocaleDateString('uz-UZ', { day: 'numeric', month: 'long' });
}
function listTime(d) {
  const x = new Date(d); const now = new Date();
  if (x.toDateString() === now.toDateString()) return hhmm(d);
  if (now - x < 6 * 864e5) return ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Jum', 'Shan'][x.getDay()];
  return x.toLocaleDateString('uz-UZ', { day: '2-digit', month: '2-digit' });
}
function avatar(p, extra = '') {
  const letter = esc((p.name || p.username || '?').trim()[0]?.toUpperCase() || '?');
  const on = isOnline(p.last_seen) ? ' on' : '';
  return `<div class="av${on}" style="background:${COLORS[(p.color || 0) % COLORS.length]};${extra}">${letter}</div>`;
}
function isOnline(t) { return t && Date.now() - new Date(t).getTime() < ONLINE_MS; }
function statusText(p) {
  if (isOnline(p.last_seen)) return '<span class="on">onlayn</span>';
  if (!p.last_seen) return '';
  const d = new Date(p.last_seen);
  const same = d.toDateString() === new Date().toDateString();
  return `oxirgi marta ${same ? '' : dayLabel(d).toLowerCase() + ' '}${hhmm(d)}`;
}
function fmtSize(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
function fmtDur(s) { s = Math.round(s || 0); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
function show(id) { ['auth', 'home', 'chat'].forEach((x) => $(x).classList.toggle('hide', x !== id)); }

/* ---------- theme ---------- */
function loadTheme() {
  try { return { p: 'green', m: 'dark', fs: 16, ...JSON.parse(localStorage.getItem('tsg-theme') || '{}') }; } catch (e) { return { p: 'green', m: 'dark', fs: 16 }; }
}
function applyTheme() {
  const t = S.theme; const root = document.documentElement;
  root.dataset.p = t.p; root.dataset.m = t.m; root.style.setProperty('--fs', t.fs + 'px');
  document.querySelector('meta[name=theme-color]').content = THEME_BG[t.p][t.m === 'dark' ? 0 : 1];
  try { localStorage.setItem('tsg-theme', JSON.stringify(t)); } catch (e) { /* private mode */ }
}

/* ---------- auth ---------- */
function creds(username, pin) { return { email: EMAIL_PATTERN.replace('{u}', username), password: `tsg-${pin}-${username}` }; }
function setSignUp(v) {
  S.isSignUp = v;
  $('segIn').classList.toggle('on', !v); $('segUp').classList.toggle('on', v);
  $('fName').classList.toggle('hide', !v); $('lName').classList.toggle('hide', !v);
  $('authBtn').textContent = v ? "Ro'yxatdan o'tish" : 'Kirish';
  $('authErr').textContent = '';
}
async function submitAuth(e) {
  e.preventDefault();
  const username = $('fUser').value.trim().toLowerCase().replace(/^@/, '');
  const pin = $('fPin').value.trim(); const name = $('fName').value.trim();
  const err = $('authErr'); err.textContent = '';
  if (!/^[a-z0-9_]{3,24}$/.test(username)) { err.textContent = "Nom 3–24 ta lotin harf, raqam yoki _ bo'lsin"; return; }
  if (!/^\d{4,6}$/.test(pin)) { err.textContent = "PIN 4–6 ta raqam bo'lsin"; return; }
  if (S.isSignUp && !name) { err.textContent = 'Ismingizni yozing'; return; }
  $('authBtn').disabled = true;
  try {
    const c = creds(username, pin);
    if (S.isSignUp) {
      const { data, error } = await sb.auth.signUp({ ...c, options: { data: { app: 'tsg', username, name } } });
      if (error) throw new Error(/already|registered|Database error/i.test(error.message) ? 'already' : error.message);
      if (!data.session) throw new Error('confirm');
      $('fPin').value = ''; await start(); return;
    }
    const { error } = await sb.auth.signInWithPassword(c);
    if (error) throw error;
    $('fPin').value = '';
    await start();
  } catch (x) {
    const m = String(x?.message || x);
    if (m === 'already') err.textContent = 'Bu nom band, boshqasini tanlang';
    else if (m === 'confirm') err.textContent = 'Server hali sozlanmagan: email tasdiqlash yoqilgan';
    else if (/Invalid login/i.test(m)) err.textContent = "Nom yoki PIN noto'g'ri";
    else if (/rate|too many/i.test(m)) err.textContent = "Juda ko'p urinish. Birozdan keyin qayta urinib ko'ring";
    else err.textContent = "Xatolik: internetni tekshirib qayta urinib ko'ring";
  } finally { $('authBtn').disabled = false; }
}

async function start() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { show('auth'); return; }
  const { data: me, error } = await sb.from('tsg_profiles').select('*').eq('id', session.user.id).single();
  if (error || !me) { await sb.auth.signOut(); show('auth'); return; }
  S.me = me;
  S.pushOn = (await pushState().catch(() => ({ on: false }))).on;
  show('home'); renderSettings(); renderPushBanner();
  await loadChats();
  const want = new URLSearchParams(location.search).get('chat');
  if (want) { history.replaceState(null, '', location.pathname); openChat(want); }
  subscribe(); heartbeat();
  setInterval(heartbeat, 30000);
  setInterval(() => { renderChats(); if (S.chat) $('cStat').innerHTML = statusText(S.chat.peer); }, 30000);
}
async function heartbeat() {
  if (!S.me || document.hidden) return;
  await sb.from('tsg_profiles').update({ last_seen: new Date().toISOString() }).eq('id', S.me.id);
}

/* ---------- chat list ---------- */
async function loadChats() {
  const { data, error } = await sb.rpc('tsg_chat_list');
  if (error) { toast('Chatlarni yuklab bo\'lmadi'); return; }
  S.chats = data || []; renderChats();
}
function scheduleListReload() { clearTimeout(S.listTimer); S.listTimer = setTimeout(loadChats, 300); }
function renderChats() {
  const box = $('chats');
  const unread = S.chats.reduce((n, c) => n + Number(c.unread || 0), 0);
  document.title = unread ? `(${unread}) TsunamiGram` : 'TsunamiGram';
  if (!S.chats.length) { box.innerHTML = '<div class="empty">Hali chatlar yo\'q.<br>Yuqoridagi qidiruvga do\'stingizning foydalanuvchi nomini yozing.</div>'; return; }
  box.innerHTML = S.chats.map((c) => {
    const p = { name: c.name, username: c.username, color: c.color, last_seen: c.last_seen };
    const mine = c.last_sender === S.me.id ? '<span style="color:var(--ac)">Siz: </span>' : '';
    const badge = Number(c.unread) ? `<div class="badge">${c.unread}</div>` : '';
    return `<button class="row" data-chat="${c.id}">${avatar(p)}<div class="mid"><div class="t1">${esc(c.name)}<span>${c.last_text ? listTime(c.last_at) : ''}</span></div>`
      + `<div class="t2"><i>${mine}${esc(c.last_text || '@' + c.username)}</i>${badge}</div></div></button>`;
  }).join('');
}
async function search(q) {
  const box = $('found');
  q = q.trim().replace(/^@/, '').toLowerCase();
  if (q.length < 2) { box.innerHTML = ''; return; }
  const safe = q.replace(/[%,()*\\]/g, '');
  const { data } = await sb.from('tsg_profiles').select('id,username,name,color,last_seen')
    .or(`username.ilike.%${safe}%,name.ilike.%${safe}%`).neq('id', S.me.id).limit(20);
  if ($('q').value.trim().replace(/^@/, '').toLowerCase() !== q) return;
  box.innerHTML = '<div class="sec">Foydalanuvchilar</div>' + (data?.length ? data.map((p) =>
    `<button class="row" data-user="${p.id}">${avatar(p)}<div class="mid"><div class="t1">${esc(p.name)}</div><div class="t2"><i>@${esc(p.username)}</i></div></div></button>`).join('')
    : '<div class="empty" style="padding:20px">Hech kim topilmadi</div>');
  S.found = data || [];
}

/* ---------- chat ---------- */
async function openChatWith(userId) {
  const { data: id, error } = await sb.rpc('tsg_open_chat', { p_other: userId });
  if (error) { toast('Chatni ochib bo\'lmadi'); return; }
  $('q').value = ''; $('found').innerHTML = '';
  const p = S.found?.find((x) => x.id === userId);
  await openChat(id, p);
  scheduleListReload();
}
async function openChat(id, peer) {
  const c = S.chats.find((x) => x.id === id);
  peer = peer || (c && { id: c.other, name: c.name, username: c.username, color: c.color, last_seen: c.last_seen });
  if (!peer) return;
  S.chat = { id, peer }; S.msgs = [];
  $('cAv').outerHTML = avatar(peer, 'width:40px;height:40px;font-size:16px').replace('<div class="av', '<div id="cAv" class="av');
  $('cName').textContent = peer.name; $('cStat').innerHTML = statusText(peer);
  $('msgs').innerHTML = ''; show('chat');
  if (history.state?.chat !== id) history.pushState({ chat: id }, '');
  const { data } = await sb.from('tsg_messages').select('*').eq('chat_id', id).order('id', { ascending: false }).limit(300);
  if (S.chat?.id !== id) return;
  S.msgs = (data || []).reverse(); renderMsgs(true);
  markRead();
}
function closeChat() { S.chat = null; stopAudio(); show('home'); loadChats(); }
async function markRead() {
  if (!S.chat) return;
  if (!S.msgs.some((m) => m.sender !== S.me.id && !m.read_at)) return;
  await sb.rpc('tsg_mark_read', { p_chat: S.chat.id });
  const c = S.chats.find((x) => x.id === S.chat?.id); if (c) c.unread = 0;
}
function renderMsgs(scroll) {
  const box = $('msgs'); let last = ''; let html = '';
  for (const m of S.msgs) {
    const d = new Date(m.created_at).toDateString();
    if (d !== last) { html += `<div class="day">${dayLabel(m.created_at)}</div>`; last = d; }
    html += msgHtml(m);
  }
  box.innerHTML = html; hydrate(box);
  if (scroll) requestAnimationFrame(() => { box.scrollTop = box.scrollHeight; });
}
function appendMsg(m) {
  const box = $('msgs');
  const near = box.scrollHeight - box.scrollTop - box.clientHeight < 160 || m.sender === S.me.id;
  const prev = S.msgs[S.msgs.length - 2];
  if (!prev || new Date(prev.created_at).toDateString() !== new Date(m.created_at).toDateString()) box.insertAdjacentHTML('beforeend', `<div class="day">${dayLabel(m.created_at)}</div>`);
  box.insertAdjacentHTML('beforeend', msgHtml(m)); hydrate(box);
  if (near) requestAnimationFrame(() => { box.scrollTop = box.scrollHeight; });
}
function ticks(m) { return m.sender !== S.me.id ? '' : (m.pending ? ' 🕓' : (m.read_at ? ' ✓✓' : ' ✓')); }
function msgHtml(m) {
  const me = m.sender === S.me.id; const meta = `<span class="meta">${hhmm(m.created_at)}${ticks(m)}</span>`;
  const cls = `m${me ? ' me' : ''}${m.pending ? ' up' : ''}`; const k = `data-k="${m.id}"`;
  const mt = m.meta || {}; const path = esc(m.media_path || ''); const src = m.localUrl ? ` src="${m.localUrl}"` : '';
  switch (m.kind) {
    case 'photo': return `<div class="${cls} media" ${k}><img class="ph" data-path="${path}"${src} alt="" style="aspect-ratio:${mt.w || 4}/${mt.h || 3}">${meta}</div>`;
    case 'video': return `<div class="${cls} media" ${k}><video class="vd" data-path="${path}"${src} playsinline controls preload="metadata"></video>${meta}</div>`;
    case 'square': return `<div class="${cls} sq" ${k}><div class="sqwrap"><video class="sqv" data-path="${path}"${src} playsinline loop muted preload="metadata"></video><span class="dur">${fmtDur(mt.dur)}</span></div>${meta}</div>`;
    case 'voice': return `<div class="${cls}" ${k}><div class="voice" data-path="${path}" data-dur="${mt.dur || 0}"><button class="pl"><svg width="20" height="20"><use href="#i-play"/></svg></button><div><div class="wave">${waveBars(m.id)}</div><small>${fmtDur(mt.dur)}</small></div></div>${meta}</div>`;
    case 'file': return `<div class="${cls}" ${k}><div class="file" data-path="${path}" data-name="${esc(mt.name)}"><div class="fi"><svg width="22" height="22"><use href="#i-doc"/></svg></div><div><div class="fn">${esc(mt.name || 'Fayl')}</div><div class="fs">${fmtSize(mt.size || 0)}</div></div></div>${meta}</div>`;
    default: return `<div class="${cls}" ${k}>${linkify(m.body)}${meta}</div>`;
  }
}
function waveBars(seed) {
  let x = Math.abs(String(seed).split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7)) || 1; let s = '';
  for (let i = 0; i < 28; i++) { x = (x * 1103515245 + 12345) % 2147483648; s += `<i style="height:${20 + (x % 80)}%"></i>`; }
  return s;
}
async function mediaUrl(path) {
  if (!path) return '';
  const hit = S.urls.get(path); if (hit && hit.exp > Date.now()) return hit.url;
  const { data } = await sb.storage.from(BUCKET).createSignedUrl(path, 3600);
  if (data?.signedUrl) S.urls.set(path, { url: data.signedUrl, exp: Date.now() + 3500e3 });
  return data?.signedUrl || '';
}
function hydrate(root) {
  root.querySelectorAll('[data-path]:not([data-h])').forEach(async (el) => {
    el.dataset.h = '1';
    if ((el.tagName === 'IMG' || el.tagName === 'VIDEO') && !el.getAttribute('src') && el.dataset.path) { const u = await mediaUrl(el.dataset.path); el.src = el.tagName === 'VIDEO' ? u + '#t=0.1' : u; }
  });
}

/* ---------- send ---------- */
let tempId = 0;
async function sendMessage(kind, body, file, meta) {
  const chat = S.chat; if (!chat) return;
  const temp = { id: `t${++tempId}`, chat_id: chat.id, sender: S.me.id, kind, body, meta, created_at: new Date().toISOString(), pending: true, localUrl: file ? URL.createObjectURL(file) : '' };
  S.msgs.push(temp); appendMsg(temp);
  try {
    let media_path = null;
    if (file) {
      const ext = (meta?.name?.split('.').pop() || file.type.split('/')[1] || 'bin').replace(/[^a-z0-9]/gi, '').slice(0, 5) || 'bin';
      media_path = `${chat.id}/${crypto.randomUUID()}.${ext}`;
      const { error } = await sb.storage.from(BUCKET).upload(media_path, file, { contentType: file.type || 'application/octet-stream' });
      if (error) throw error;
      S.urls.set(media_path, { url: temp.localUrl, exp: Date.now() + 3500e3 });
    }
    const { data, error } = await sb.from('tsg_messages').insert({ chat_id: chat.id, kind, body, media_path, meta }).select().single();
    if (error) throw error;
    replaceTemp(temp, data);
  } catch (e) {
    toast('Yuborilmadi. Internetni tekshiring');
    S.msgs = S.msgs.filter((m) => m !== temp);
    $('msgs').querySelector(`[data-k="${temp.id}"]`)?.remove();
  }
}
function replaceTemp(temp, real) {
  const i = S.msgs.indexOf(temp);
  if (S.msgs.some((m) => m.id === real.id)) { if (i >= 0) S.msgs.splice(i, 1); $('msgs').querySelector(`[data-k="${temp.id}"]`)?.remove(); return; }
  real.localUrl = temp.localUrl;
  if (i >= 0) S.msgs[i] = real;
  const el = $('msgs').querySelector(`[data-k="${temp.id}"]`);
  if (el) { el.outerHTML = msgHtml(real); hydrate($('msgs')); }
}
function sendText() {
  const t = $('txt').value.trim(); if (!t) return;
  $('txt').value = ''; autoGrow(); updateSendBtn();
  sendMessage('text', t.slice(0, 4096));
}
async function sendFiles(files) {
  for (const f of files) {
    if (f.size > 50 * 1048576) { toast(`${f.name}: 50 MB dan katta`); continue; }
    if (f.type.startsWith('image/') && !/gif|svg/.test(f.type)) {
      const { blob, w, h } = await shrinkImage(f);
      sendMessage('photo', null, blob, { name: f.name.replace(/\.\w+$/, '.jpg'), size: blob.size, w, h });
    } else if (f.type.startsWith('video/')) {
      sendMessage('video', null, f, { name: f.name, size: f.size, mime: f.type });
    } else {
      sendMessage('file', null, f, { name: f.name, size: f.size, mime: f.type });
    }
  }
}
function shrinkImage(f) {
  return new Promise((res) => {
    const img = new Image(); const u = URL.createObjectURL(f);
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.width, img.height));
      const w = Math.round(img.width * k); const h = Math.round(img.height * k);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, w, h); URL.revokeObjectURL(u);
      c.toBlob((b) => res({ blob: b, w, h }), 'image/jpeg', 0.85);
    };
    img.onerror = () => res({ blob: f, w: 4, h: 3 });
    img.src = u;
  });
}

/* ---------- recording: voice & square video ---------- */
function pickMime(list) { return list.find((t) => window.MediaRecorder?.isTypeSupported?.(t)) || ''; }
async function startRec() {
  if (S.rec || !window.MediaRecorder) { if (!window.MediaRecorder) toast('Bu brauzer yozib olishni qo\'llamaydi'); return; }
  const isVideo = S.mode === 'square';
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia(isVideo
      ? { audio: true, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } } } : { audio: true });
  } catch (e) { toast(isVideo ? 'Kamera yoki mikrofonga ruxsat bering' : 'Mikrofonga ruxsat bering'); return; }
  let recStream = stream; let draw = 0; const vid = $('recVid');
  if (isVideo) {
    vid.srcObject = stream; await vid.play().catch(() => {});
    const size = 480; const c = document.createElement('canvas'); c.width = size; c.height = size; const g = c.getContext('2d');
    const loop = () => {
      const vw = vid.videoWidth || size; const vh = vid.videoHeight || size; const s = Math.min(vw, vh);
      g.save(); g.translate(size, 0); g.scale(-1, 1);
      g.drawImage(vid, (vw - s) / 2, (vh - s) / 2, s, s, 0, 0, size, size); g.restore();
      draw = requestAnimationFrame(loop);
    };
    loop();
    recStream = new MediaStream([...c.captureStream(30).getVideoTracks(), ...stream.getAudioTracks()]);
  }
  const mime = isVideo ? pickMime(['video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'])
    : pickMime(['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm']);
  const mr = new MediaRecorder(recStream, mime ? { mimeType: mime } : undefined);
  const chunks = []; mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const t0 = Date.now();
  S.rec = { mr, stream, chunks, t0, isVideo, draw, cancelled: false };
  $('recVid').classList.toggle('hide', !isVideo); $('recMic').classList.toggle('hide', isVideo);
  $('rec').classList.remove('hide');
  S.rec.timer = setInterval(() => {
    const s = (Date.now() - t0) / 1000; $('recTm').textContent = fmtDur(s);
    if (s >= MAX_REC_S) stopRec(true);
  }, 250);
  mr.onstop = () => finishRec();
  mr.start(500);
}
function stopRec(send) { if (!S.rec) return; S.rec.cancelled = !send; if (S.rec.mr.state !== 'inactive') S.rec.mr.stop(); }
function finishRec() {
  const r = S.rec; S.rec = null;
  clearInterval(r.timer); cancelAnimationFrame(r.draw);
  r.stream.getTracks().forEach((t) => t.stop()); $('recVid').srcObject = null;
  $('rec').classList.add('hide'); $('recTm').textContent = '0:00';
  const dur = (Date.now() - r.t0) / 1000;
  if (r.cancelled || dur < 0.8) return;
  const type = r.mr.mimeType || (r.isVideo ? 'video/webm' : 'audio/webm');
  const blob = new Blob(r.chunks, { type });
  const ext = type.includes('mp4') ? (r.isVideo ? 'mp4' : 'm4a') : 'webm';
  sendMessage(r.isVideo ? 'square' : 'voice', null, blob, { name: `${r.isVideo ? 'video' : 'ovoz'}.${ext}`, size: blob.size, mime: type, dur });
}

/* ---------- playback ---------- */
function stopAudio() { if (S.audio) { S.audio.el.pause(); setPlayIcon(S.audio.btn, false); S.audio = null; } }
function setPlayIcon(btn, playing) { btn.innerHTML = `<svg width="20" height="20"><use href="#i-${playing ? 'pause' : 'play'}"/></svg>`; }
async function toggleVoice(box) {
  const btn = box.querySelector('.pl');
  if (S.audio?.box === box) { if (S.audio.el.paused) { S.audio.el.play(); setPlayIcon(btn, true); } else { S.audio.el.pause(); setPlayIcon(btn, false); } return; }
  stopAudio();
  const k = box.closest('[data-k]')?.dataset.k; const m = S.msgs.find((x) => String(x.id) === k);
  const el = new Audio(m?.localUrl || await mediaUrl(box.dataset.path));
  const bars = [...box.querySelectorAll('.wave i')];
  el.ontimeupdate = () => { const p = el.currentTime / (el.duration && isFinite(el.duration) ? el.duration : Number(box.dataset.dur) || 1); bars.forEach((b, i) => b.classList.toggle('p', i / bars.length < p)); };
  el.onended = () => { setPlayIcon(btn, false); bars.forEach((b) => b.classList.remove('p')); S.audio = null; };
  S.audio = { el, box, btn }; el.play().catch(() => toast('Ovozni ijro etib bo\'lmadi')); setPlayIcon(btn, true);
}
function toggleSquare(v) {
  if (!v.paused && !v.muted) { v.pause(); return; }
  document.querySelectorAll('.sqv').forEach((o) => { if (o !== v) { o.pause(); o.muted = true; } });
  if (v.muted) v.currentTime = 0;
  v.muted = false; v.play().catch(() => {});
}
async function openFile(el) {
  const url = await mediaUrl(el.dataset.path); if (!url) return;
  const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.download = el.dataset.name || ''; a.click();
}
function viewPhoto(img) { $('vBody').innerHTML = `<img src="${img.src}" alt="">`; $('viewer').classList.remove('hide'); }

/* ---------- realtime ---------- */
function subscribe() {
  sb.channel('tsg-live')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'tsg_messages' }, ({ new: m }) => {
      if (S.chat?.id === m.chat_id) {
        if (!S.msgs.some((x) => x.id === m.id)) {
          const temp = m.sender === S.me.id && S.msgs.find((x) => x.pending && x.kind === m.kind && (x.body ?? null) === (m.body ?? null));
          if (!temp) { S.msgs.push(m); appendMsg(m); }
        }
        if (m.sender !== S.me.id && !document.hidden) markRead();
      }
      scheduleListReload();
    })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'tsg_messages' }, ({ new: m }) => {
      if (S.chat?.id !== m.chat_id) return;
      const x = S.msgs.find((y) => y.id === m.id); if (!x || x.read_at === m.read_at) return;
      x.read_at = m.read_at;
      const meta = $('msgs').querySelector(`[data-k="${m.id}"] .meta`); if (meta) meta.textContent = hhmm(x.created_at) + ticks(x);
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'tsg_chats' }, scheduleListReload)
    .subscribe();
}


/* ---------- notifications ---------- */
const IS_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
const IS_STANDALONE = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const PUSH_OK = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
function b64ToBytes(b) {
  const p = '='.repeat((4 - (b.length % 4)) % 4); const s = atob((b + p).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}
async function pushState() {
  if (!PUSH_OK) return { on: false, can: false };
  const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((r) => { setTimeout(r, 3000); })]);
  if (!reg) return { on: false, can: false };
  const sub = await reg.pushManager.getSubscription();
  return { on: Boolean(sub) && Notification.permission === 'granted', can: true, sub };
}
async function enablePush() {
  if (IS_IOS && !IS_STANDALONE) { toast("Avval Safari'da Ulashish → Uy ekraniga qo'shish, keyin ilovani ikonkadan oching"); return false; }
  if (!PUSH_OK) { toast('Bu brauzer bildirishnomalarni qo\'llamaydi'); return false; }
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') { toast('Bildirishnomaga ruxsat berilmadi. Telefon sozlamalaridan yoqing'); return false; }
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(VAPID_PUBLIC) });
    const j = sub.toJSON();
    const { error } = await sb.from('tsg_push_subs').upsert({ endpoint: j.endpoint, user_id: S.me.id, p256dh: j.keys.p256dh, auth: j.keys.auth, hide_text: S.hideText });
    if (error) throw error;
    toast('Bildirishnomalar yoqildi'); return true;
  } catch (e) { toast('Bildirishnomani yoqib bo\'lmadi'); return false; }
}
async function disablePush() {
  const { sub } = await pushState(); if (!sub) return;
  await sb.from('tsg_push_subs').delete().eq('endpoint', sub.endpoint);
  await sub.unsubscribe();
}
async function setHideText(v) {
  S.hideText = v; try { localStorage.setItem('tsg-hide', v ? '1' : ''); } catch (e) { /* private mode */ }
  const { sub } = await pushState(); if (sub) await sb.from('tsg_push_subs').update({ hide_text: v }).eq('endpoint', sub.endpoint);
}
async function renderPushBanner() {
  const el = $('pushBanner'); if (!el) return;
  const st = await pushState();
  const dismissed = localStorage.getItem('tsg-push-dismissed');
  el.classList.toggle('hide', st.on || dismissed === '1' || (!st.can && !IS_IOS));
}

/* ---------- settings ---------- */
function renderSettings() {
  const t = S.theme; const dark = t.m === 'dark';
  $('tabSet').innerHTML = `
    <div class="prof">${avatar(S.me, 'width:84px;height:84px;font-size:32px')}<b>${esc(S.me.name)}</b><small>@${esc(S.me.username)}</small></div>
    <div class="sec">Mavzu</div>
    <div class="card"><div class="th">${PALETTES.map((p) => { const c = p[t.m]; return `<button class="tc${p.id === t.p ? ' on' : ''}" data-pal="${p.id}"><div class="mini" style="background:${c[0]}"><i style="background:${c[1]};width:70%"></i><i style="background:${c[2]};width:60%;align-self:flex-end"></i><i style="background:${c[1]};width:50%"></i><i style="background:${c[2]};width:45%;align-self:flex-end"></i></div><div class="tn">${p.name}${p.id === t.p ? ' ✓' : ''}</div></button>`; }).join('')}</div>
      <button class="it" id="darkSw"><div class="ic" style="background:#2a74c4"><svg><use href="#i-moon"/></svg></div><span>Tungi rejim</span><div class="sw${dark ? ' on' : ''}"></div></button>
    </div>
    <div class="sec">Bildirishnomalar</div>
    <div class="card"><button class="it" id="pushSw"><div class="ic" style="background:#e8743b"><svg><use href="#i-bell"/></svg></div><span>Bildirishnomalar</span><div class="sw${S.pushOn ? ' on' : ''}"></div></button>
      <button class="it" id="hideSw"><div class="ic" style="background:#5a6270"><svg><use href="#i-eye"/></svg></div><span>Matnni yashirish<br><em style="font-size:13px">Faqat "Yangi xabar" deb chiqadi</em></span><div class="sw${S.hideText ? ' on' : ''}"></div></button></div>
    <div class="sec">Matn o'lchami</div>
    <div class="card" style="padding-top:12px"><div class="sizes">${[14, 16, 18, 20].map((s) => `<button data-fs="${s}" class="${t.fs === s ? 'on' : ''}" style="font-size:${s}px">Aa</button>`).join('')}</div></div>
    <div class="card"><div class="it"><div class="ic" style="background:#5b4bd6"><svg><use href="#i-user"/></svg></div><span>Foydalanuvchi nomi</span><em>@${esc(S.me.username)}</em></div>
      <button class="it danger" id="logout"><div class="ic" style="background:#c9435a"><svg><use href="#i-out"/></svg></div><span>Chiqish</span></button></div>
    <div class="empty" style="padding:18px">TsunamiGram 1.0 · Tsunami</div>`;
}

/* ---------- UI wiring ---------- */
function autoGrow() { const t = $('txt'); t.style.height = 'auto'; t.style.height = Math.min(120, t.scrollHeight) + 'px'; }
function updateSendBtn() {
  const has = $('txt').value.trim().length > 0;
  $('sendBtn').innerHTML = `<svg><use href="#i-${has ? 'send' : (S.mode === 'square' ? 'cam' : 'mic')}"/></svg>`;
  $('modeBtn').classList.toggle('hide', has);
  $('modeBtn').innerHTML = `<svg><use href="#i-${S.mode === 'square' ? 'mic' : 'cam'}"/></svg>`;
}

$('segIn').onclick = () => setSignUp(false);
$('segUp').onclick = () => setSignUp(true);
$('authForm').onsubmit = submitAuth;
$('fUser').oninput = (e) => { e.target.value = e.target.value.toLowerCase().replace(/[^a-z0-9_@]/g, ''); };
$('fPin').oninput = (e) => { e.target.value = e.target.value.replace(/\D/g, ''); };
$('tbChats').onclick = () => { $('tabChats').classList.remove('hide'); $('tabSet').classList.add('hide'); $('tbChats').classList.add('on'); $('tbSet').classList.remove('on'); };
$('tbSet').onclick = () => { $('tabSet').classList.remove('hide'); $('tabChats').classList.add('hide'); $('tbSet').classList.add('on'); $('tbChats').classList.remove('on'); };
let qTimer = 0; $('q').oninput = (e) => { clearTimeout(qTimer); qTimer = setTimeout(() => search(e.target.value), 250); };
$('home').addEventListener('click', (e) => {
  const chat = e.target.closest('[data-chat]'); if (chat) { openChat(chat.dataset.chat); return; }
  const user = e.target.closest('[data-user]'); if (user) { openChatWith(user.dataset.user); return; }
  const pal = e.target.closest('[data-pal]'); if (pal) { S.theme.p = pal.dataset.pal; applyTheme(); renderSettings(); return; }
  const fs = e.target.closest('[data-fs]'); if (fs) { S.theme.fs = Number(fs.dataset.fs); applyTheme(); renderSettings(); return; }
  if (e.target.closest('#darkSw')) { S.theme.m = S.theme.m === 'dark' ? 'light' : 'dark'; applyTheme(); renderSettings(); return; }
  if (e.target.closest('#pushSw')) {
    (async () => { if (S.pushOn) { await disablePush(); S.pushOn = false; } else S.pushOn = await enablePush(); renderSettings(); renderPushBanner(); })();
    return;
  }
  if (e.target.closest('#hideSw')) { setHideText(!S.hideText).then(renderSettings); renderSettings(); return; }
  if (e.target.closest('#pushOn')) { enablePush().then((ok) => { S.pushOn = ok; renderSettings(); renderPushBanner(); }); return; }
  if (e.target.closest('#pushX')) { localStorage.setItem('tsg-push-dismissed', '1'); renderPushBanner(); return; }
  if (e.target.closest('#logout')) { if (confirm('TsunamiGram\'dan chiqasizmi?')) disablePush().finally(() => sb.auth.signOut().then(() => location.reload())); }
});
$('back').onclick = () => history.back();
window.addEventListener('popstate', () => { if (S.chat) closeChat(); });
$('txt').oninput = () => { autoGrow(); updateSendBtn(); };
$('txt').onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) { e.preventDefault(); sendText(); } };
$('sendBtn').onclick = () => { if ($('txt').value.trim()) sendText(); else startRec(); };
$('modeBtn').onclick = () => { S.mode = S.mode === 'voice' ? 'square' : 'voice'; updateSendBtn(); toast(S.mode === 'square' ? 'Video xabar rejimi' : 'Ovozli xabar rejimi'); };
$('recCancel').onclick = () => stopRec(false);
$('recSend').onclick = () => stopRec(true);
$('attach').onclick = () => $('fileIn').click();
$('fileIn').onchange = (e) => { sendFiles([...e.target.files]); e.target.value = ''; };
$('msgs').addEventListener('click', (e) => {
  const v = e.target.closest('.voice'); if (v) { toggleVoice(v); return; }
  const sq = e.target.closest('.sqv'); if (sq) { toggleSquare(sq); return; }
  const f = e.target.closest('.file'); if (f) { openFile(f); return; }
  const img = e.target.closest('img.ph'); if (img) viewPhoto(img);
});
$('vClose').onclick = () => { $('viewer').classList.add('hide'); $('vBody').innerHTML = ''; };
document.addEventListener('visibilitychange', () => { if (!document.hidden) { heartbeat(); loadChats(); markRead(); navigator.clearAppBadge?.().catch(() => {}); } });
navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data?.openChat && S.me) openChat(e.data.openChat); });
sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') show('auth'); });

applyTheme(); updateSendBtn();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
start();
