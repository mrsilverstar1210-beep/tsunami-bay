import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { EMAIL_PATTERN, SUPABASE_KEY, SUPABASE_URL, VAPID_PUBLIC } from './config.js';

const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, storageKey: 'tsg-auth' }, realtime: { heartbeatIntervalMs: 12000, timeout: 8000 } });
const $ = (id) => document.getElementById(id);
const BUCKET = 'tsg-media';
const COLORS = ['#e8743b', '#3e9b62', '#5b4bd6', '#2a74c4', '#c9435a', '#d9a62e', '#2a9d9d'];
const ONLINE_MS = 75000;
const MAX_REC_S = 60;
const PALETTES = [
  { id: 'green', name: 'Tabiat', dark: ['#0a1712', '#132620', '#1f6b4f'], light: ['#cfe3d8', '#ffffff', '#2a9d6c'] },
  { id: 'gold', name: 'Lyuks', dark: ['#0b0b0c', '#161411', '#c9a24a'], light: ['#f3ecdd', '#ffffff', '#c9a24a'] },
  { id: 'ocean', name: 'Shisha', dark: ['#0b2550', '#ffffff2a', '#5a8cff'], light: ['#cfe0ff', '#ffffffb0', '#5a8cff'] },
  { id: 'silver', name: 'Minimal', dark: ['#121316', '#121316', '#2c2f35'], light: ['#ffffff', '#ffffff', '#eeeef0'] },
  { id: 'neon', name: 'Neon', dark: ['#06060b', '#11111d', '#ff2bd6'], light: ['#06060b', '#11111d', '#ff2bd6'] },
  { id: 'mono', name: 'Mono', dark: ['#0c0c0c', '#1b1b1b', '#f2f2f2'], light: ['#ebebe8', '#f7f7f5', '#111111'] },
];
const THEME_BG = { green: ['#08130f', '#eef4f1'], gold: ['#0b0b0c', '#f7f2e8'], ocean: ['#061427', '#e9f1ff'], silver: ['#121316', '#f7f7f8'], neon: ['#06060b', '#06060b'], mono: ['#0c0c0c', '#ebebe8'] };

const S = {
  me: null, chats: [], chat: null, msgs: [], urls: new Map(), mode: 'voice', isSignUp: false,
  rec: null, audio: null, listTimer: 0, msgCache: new Map(), hiddenMode: false, hiddenUnlocked: false, reveal: false, reply: null, reacts: new Map(), typing: new Map(), theme: loadTheme(), hideText: localStorage.getItem('tsg-hide') === '1', pushOn: false,
};

/* ---------- helpers ---------- */
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function linkify(s) { return esc(s).replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)'"&])/g, '<a href="$1" class="lnk" target="_blank" rel="noopener">$1</a>'); }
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
  const g = p.kind && p.kind !== 'direct' ? ' grp' : '';
  const img = p.photo ? `<img class="avimg" data-path="${esc(p.photo)}" alt="">` : '';
  return `<div class="av${on}${g}" style="background:${COLORS[(p.color || 0) % COLORS.length]};${extra}">${letter}${img}</div>`;
}
const isGroupish = (c) => c && c.kind && c.kind !== 'direct';
const NAMECOL = ['#f4a261', '#a78bfa', '#f6c453', '#4fd1c5', '#f472b6', '#60a5fa', '#84cc16', '#fb7185'];
function savedAvatar(size = 52) {
  return `<div class="av saved" style="width:${size}px;height:${size}px"><svg width="${Math.round(size * 0.46)}" height="${Math.round(size * 0.46)}"><use href="#i-bookmark"/></svg></div>`;
}
function lic(id, cls = '') { return `<svg class="lic ${cls}"><use href="#l-${id}"/></svg>`; }
const PREVIEW_ICONS = [['📞 ', 'call'], ['🖼 ', 'image'], ['🎬 ', 'video'], ['⏺ ', 'round'], ['🎤 ', 'mic'], ['📎 ', 'clip']];
function previewHtml(t) {
  t = String(t ?? '');
  for (const [pre, ic] of PREVIEW_ICONS) if (t.startsWith(pre)) return `${lic(ic, 'tiny')}${esc(t.slice(pre.length))}`;
  return esc(t);
}
function chatTitle(c) { return c.alias || c.name; }
let DRAFTS = {}; try { DRAFTS = JSON.parse(localStorage.getItem('tsg-drafts') || '{}'); } catch (e) { DRAFTS = {}; }
let draftT = 0;
function saveDraft() {
  if (!S.chat || S.edit) return; const id = S.chat.id; const t = $('txt').value;
  if (t.trim()) DRAFTS[id] = t.slice(0, 4096); else delete DRAFTS[id];
  clearTimeout(draftT); draftT = setTimeout(() => { try { localStorage.setItem('tsg-drafts', JSON.stringify(DRAFTS)); } catch (e) { /* quota */ } }, 250);
}
function draftHtml(id) { const d = DRAFTS[id]; return d && S.chat?.id !== id ? `<span class="draft">Qoralama:</span> ${esc(d.replace(/\s+/g, ' ').slice(0, 80))}` : ''; }
function isRemoved(c) { return c.removed_at && new Date(c.last_at) <= new Date(c.removed_at); }
function isOnline(t) { return t && Date.now() - new Date(t).getTime() < ONLINE_MS; }
function statusText(p) {
  if (isOnline(p.last_seen)) return '<span class="on">onlayn</span>';
  if (!p.last_seen) return '';
  const d = new Date(p.last_seen);
  const same = d.toDateString() === new Date().toDateString();
  return `oxirgi marta ${same ? '' : dayLabel(d).toLowerCase() + ' '}${hhmm(d)}`;
}
function chatStatus() {
  if (!S.chat) return;
  const c = S.chats.find((x) => x.id === S.chat.id);
  if (S.chat.isSaved) { $('cStat').innerHTML = 'faqat siz ko\'rasiz'; return; }
  if (c?.i_blocked) { $('cStat').innerHTML = 'bloklangan'; return; }
  if (c?.is_bot || S.chat.peer?.is_bot) { $('cStat').innerHTML = 'bot'; return; }
  if (S.chat.kind !== 'direct') {
    const ty = [...S.gtyping.keys()].map((u) => S.members.get(u)?.name).filter(Boolean);
    if (ty.length) { $('cStat').innerHTML = `<span class="tyst">${esc(ty.slice(0, 2).join(', '))} yozmoqda<span class="tdots"><i></i><i></i><i></i></span></span>`; return; }
    const n = c?.members || S.chat.peer.subs || S.members.size;
    const on = [...S.members.values()].filter((m) => m.id !== S.me.id && isOnline(m.last_seen)).length;
    $('cStat').innerHTML = S.chat.kind === 'channel' ? fmtSubs(n) : `${n} a'zo${on ? ` · ${on} onlayn` : ''}`; return;
  }
  $('cStat').innerHTML = S.typing.has(S.chat.id) ? '<span class="tyst">yozmoqda<span class="tdots"><i></i><i></i><i></i></span></span>' : statusText(S.chat.peer);
}
function fmtSize(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
function fmtDur(s) { s = Math.round(s || 0); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SLIDE_MS = 300;
function show(id) {
  if (id === 'chat') { openChatScreen(); return; }
  if (id === 'home' && !$('chat').classList.contains('hide')) { closeChatScreen(); return; }
  ['auth', 'home', 'chat'].forEach((x) => $(x).classList.toggle('hide', x !== id));
  $(id).classList.remove('fadein'); void $(id).offsetWidth; $(id).classList.add('fadein');
}
function openChatScreen() {
  const c = $('chat'); clearTimeout(c.t);
  c.classList.remove('hide', 'in'); c.style.transform = '';
  $('home').classList.remove('hide');
  void c.offsetWidth;
  c.classList.add('in'); $('home').classList.add('behind');
}
function closeChatScreen() { if (S.reveal) setTimeout(armReveal, 0);
  const c = $('chat'); c.style.transform = ''; c.style.transition = '';
  c.classList.remove('in'); $('home').classList.remove('behind'); $('home').style.transform = '';
  clearTimeout(c.t); c.t = setTimeout(() => { c.classList.add('hide'); }, REDUCED ? 0 : SLIDE_MS);
}

/* ---------- theme ---------- */
function loadTheme() {
  try { return { p: 'green', m: 'dark', fs: 16, ...JSON.parse(localStorage.getItem('tsg-theme') || '{}') }; } catch (e) { return { p: 'green', m: 'dark', fs: 16 }; }
}
/* smooth theme switch: circle grows from the tapped point (View Transitions) */
function themeSwitch(fn, x, y) {
  const cx = x ?? innerWidth - 40; const cy = y ?? 40;
  if (!document.startViewTransition || REDUCED_T()) { fn(); return; }
  document.documentElement.classList.add('vt-theme');
  const t = document.startViewTransition(() => { fn(); });
  t.ready.then(() => {
    const r = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy));
    document.documentElement.animate({ clipPath: [`circle(0px at ${cx}px ${cy}px)`, `circle(${r}px at ${cx}px ${cy}px)`] },
      { duration: 700, easing: 'cubic-bezier(.65,0,.35,1)', pseudoElement: '::view-transition-new(root)' });
  }).catch(() => {});
  t.finished.finally(() => document.documentElement.classList.remove('vt-theme'));
}
function REDUCED_T() { return matchMedia('(prefers-reduced-motion: reduce)').matches; }
function softSwap(fn) {
  if (!document.startViewTransition || REDUCED_T()) { fn(); return; }
  document.documentElement.classList.add('vt-soft');
  const t = document.startViewTransition(() => { fn(); });
  t.finished.finally(() => document.documentElement.classList.remove('vt-soft'));
}
/* iPhone ilova rejimi: ba'zan sahifa ekran pastigacha yetmaydi — shunda pastki bo'shliqni qo'shmaymiz */
function fitBottom() {
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) && (navigator.standalone || matchMedia('(display-mode: standalone)').matches); const portrait = innerHeight > innerWidth;
  const short = ios && portrait ? screen.height - innerHeight : 0;
  document.documentElement.style.setProperty('--safe-b', short > 20 ? '0px' : 'env(safe-area-inset-bottom,0px)');
}
fitBottom(); addEventListener('resize', fitBottom); addEventListener('orientationchange', () => setTimeout(fitBottom, 300));
document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement || !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { scrollTo(0, 0); fitBottom(); } }, 80));
function applyTheme() {
  const t = S.theme; const root = document.documentElement;
  root.dataset.p = t.p; root.dataset.m = t.m; root.style.setProperty('--fs', t.fs + 'px');
  document.querySelector('meta[name=theme-color]').content = THEME_BG[t.p][t.m === 'dark' ? 0 : 1];
  try { localStorage.setItem('tsg-theme', JSON.stringify(t)); } catch (e) { /* private mode */ }
  if (typeof applyWall === 'function' && S.chat) applyWall();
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
  if (LOCK) { $('chats').innerHTML = ''; await lockScreen(); }
  S.pushOn = (await pushState().catch(() => ({ on: false }))).on;
  try { S.chats = JSON.parse(localStorage.getItem('tsg-chats') || '[]'); } catch (e) { S.chats = []; }
  show('home'); renderSettings(); renderPushBanner();
  if (S.chats.length) renderChats(); else $('chats').innerHTML = skeletonChats();
  await loadChats();
  const qs = new URLSearchParams(location.search);
  const want = qs.get('chat'); const go = qs.get('go'); const share = qs.get('share');
  if (want || go || share || qs.get('src') || qs.get('c') || qs.get('call')) history.replaceState(null, '', location.pathname);
  if (want) openChat(want);
  else if (go === 'saved') openSaved();
  else if (go === 'hidden') showReveal();
  else if (go === 'search') setTimeout(() => $('q').focus(), 300);
  if (share) openSharePicker();
  const callq = qs.get('call'); if (callq) openIncomingById(callq);
  const cu = qs.get('c');
  if (cu) { const { data: f } = await sb.rpc('tsg_find_channels', { q: cu }); const hit = (f || []).find((x) => x.cusername === cu.toLowerCase()); if (hit) openChannelPreview(hit.id); }
  subscribe(); heartbeat();
  setInterval(heartbeat, 30000);
  setInterval(() => { renderChats(); chatStatus(); }, 30000);
}
async function heartbeat() {
  if (!S.me || document.hidden) return;
  await sb.from('tsg_profiles').update({ last_seen: new Date().toISOString() }).eq('id', S.me.id);
}

/* ---------- chat list ---------- */
function skeletonChats() {
  return Array.from({ length: 7 }, () => '<div class="row skelrow"><div class="av skel"></div><div class="mid"><div class="skl" style="width:45%"></div><div class="skl" style="width:75%;margin-top:8px"></div></div></div>').join('');
}
async function loadChats() {
  const { data, error } = await sb.rpc('tsg_chat_list');
  if (error) { toast('Chatlarni yuklab bo\'lmadi'); return; }
  S.chats = data || []; renderChats();
  try { localStorage.setItem('tsg-chats', JSON.stringify(S.chats.slice(0, 60))); } catch (e) { /* quota */ }
}
function scheduleListReload() { clearTimeout(S.listTimer); S.listTimer = setTimeout(loadChats, 300); }
function renderChats() {
  const box = $('chats');
  const visible = S.chats.filter((c) => c.other !== S.me.id && !isRemoved(c));
  const unread = visible.filter((c) => !c.hidden).reduce((n, c) => n + Number(c.unread || 0), 0);
  document.title = unread ? `(${unread}) TsunamiGram` : 'TsunamiGram';
  $('hidBar').classList.toggle('hide', !S.hiddenMode);
  document.body.classList.toggle('hidmode', S.hiddenMode);
  const saved = S.chats.find((c) => c.other === S.me.id);
  S.savedId = saved?.id || S.savedId;
  const list = visible.filter((c) => !!c.hidden === S.hiddenMode)
    .sort((a, b) => (b.pinned - a.pinned) || (new Date(b.last_at) - new Date(a.last_at)));
  const savedRow = S.hiddenMode ? '' : `<button class="row" data-saved="1">${savedAvatar()}<div class="mid"><div class="t1">Saqlanganlar<span>${saved?.last_text ? listTime(saved.last_at) : ''}</span></div>`
    + `<div class="t2"><i>${saved?.last_text ? previewHtml(saved.last_text) : 'Muhim xabar, rasm va fayllaringiz uchun'}</i></div></div></button>`;
  if (!list.length && !(S.reveal && !S.hiddenMode)) {
    box.innerHTML = savedRow + (S.hiddenMode ? '<div class="empty">Yashirin chatlar yo\'q.<br>Chatni bosib turib "Yashirish"ni tanlang.</div>'
      : '<div class="empty">Hali chatlar yo\'q.<br>Yuqoridagi qidiruvga do\'stingizning foydalanuvchi nomini yozing.</div>');
    return;
  }
  const rowHtml = (c, locked) => {
    const p = { name: chatTitle(c), username: c.username, color: c.color, last_seen: c.i_blocked ? null : c.last_seen, kind: c.kind, photo: c.photo };
    const mine = c.last_sender === S.me.id && c.kind !== 'channel' ? '<span style="color:var(--ac)">Siz: </span>'
      : (c.kind === 'group' && c.sender_name && c.last_text && !String(c.last_text).startsWith('⏱') ? `<span style="color:var(--tx)">${esc(c.sender_name)}: </span>` : '');
    const badge = Number(c.unread) ? `<div class="badge">${c.unread}</div>` : (c.pinned ? lic('pin', 'pinmark') : '');
    const sub = c.i_blocked ? `${lic('block', 'tiny')}Bloklangan` : (draftHtml(c.id) || `${mine}${c.last_text ? previewHtml(c.last_text) : '@' + esc(c.username)}`);
    const kic = c.kind === 'channel' ? lic('mega', 'kic') : c.kind === 'group' ? lic('users', 'kic') : c.is_bot ? lic('bot', 'kic') : '';
    return `<button class="row" data-chat="${c.id}"><div class="${locked ? 'lockav' : ''}">${avatar(p)}</div><div class="mid"><div class="t1"><b class="tn">${kic}${esc(chatTitle(c))}</b><span>${c.last_text ? listTime(c.last_at) : ''}</span></div>`
      + `<div class="t2"><i>${sub}</i>${badge}</div></div></button>`;
  };
  let hidSec = '';
  if (S.reveal && !S.hiddenMode) {
    const hl = visible.filter((c) => c.hidden).sort((a, b) => new Date(b.last_at) - new Date(a.last_at));
    hidSec = `<div class="hidsec${S.revealAnim ? ' opening' : ''}" id="hidSec"><div class="hidhd">${lic('unlock')}YASHIRIN · ${hl.length}<button class="hidx" id="hidClose">${lic('x')}Yopish</button></div>`
      + (hl.length ? hl.map((c) => rowHtml(c, true)).join('') : '<div class="hidempty">Yashirin chat yo\'q. Chatni bosib turib "Yashirish"ni tanlang.</div>') + '</div>';
    S.revealAnim = false;
  }
  if (!list.length && !hidSec) { /* handled below */ }
  box.innerHTML = hidSec + savedRow + list.map((c) => rowHtml(c, false)).join('');
  hydrate(box);
  for (const id of S.typing.keys()) typingChanged(id);
  return;
  box.innerHTML = savedRow + list.map((c) => {
    const p = { name: chatTitle(c), username: c.username, color: c.color, last_seen: c.i_blocked ? null : c.last_seen };
    const mine = c.last_sender === S.me.id ? '<span style="color:var(--ac)">Siz: </span>' : '';
    const badge = Number(c.unread) ? `<div class="badge">${c.unread}</div>` : (c.pinned ? lic('pin', 'pinmark') : '');
    const sub = c.i_blocked ? `${lic('block', 'tiny')}Bloklangan` : `${mine}${c.last_text ? previewHtml(c.last_text) : '@' + esc(c.username)}`;
    return `<button class="row" data-chat="${c.id}">${avatar(p)}<div class="mid"><div class="t1">${esc(chatTitle(c))}<span>${c.last_text ? listTime(c.last_at) : ''}</span></div>`
      + `<div class="t2"><i>${sub}</i>${badge}</div></div></button>`;
  }).join('');
}
async function search(q) {
  const box = $('found');
  q = q.trim().replace(/^@/, '').toLowerCase();
  if (q.length < 2) { box.innerHTML = ''; return; }
  const safe = q.replace(/[%,()*\\]/g, '');
  const { data } = await sb.from('tsg_profiles').select('id,username,name,color,is_bot')
    .or(`username.ilike.%${safe}%,name.ilike.%${safe}%`).neq('id', S.me.id).limit(20);
  if ($('q').value.trim().replace(/^@/, '').toLowerCase() !== q) return;
  box.innerHTML = '<div class="sec">Foydalanuvchilar</div>' + (data?.length ? data.map((p) =>
    `<button class="row" data-user="${p.id}">${avatar(p)}<div class="mid"><div class="t1"><b class="tn">${p.is_bot ? lic('bot', 'kic') : ''}${esc(p.name)}</b></div><div class="t2"><i>@${esc(p.username)}${p.is_bot ? ' · bot' : ''}</i></div></div></button>`).join('')
    : '<div class="empty" style="padding:20px">Hech kim topilmadi</div>');
  S.found = data || [];
  const { data: ch } = await sb.rpc('tsg_find_channels', { q });
  if ($('q').value.trim().replace(/^@/, '').toLowerCase() !== q || !ch?.length) return;
  box.insertAdjacentHTML('beforeend', '<div class="sec">Kanallar</div>' + ch.map((c) =>
    `<button class="row" data-channel="${c.id}">${avatar({ name: c.title, color: 3, kind: 'channel', photo: c.photo })}<div class="mid"><div class="t1"><b class="tn">${lic('mega', 'kic')}${esc(c.title)}</b></div><div class="t2"><i>@${esc(c.cusername)} · ${fmtSubs(c.subs)}</i></div></div></button>`).join(''));
  hydrate(box);
}
function fmtSubs(n) { n = Number(n) || 0; return `${n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1) + 'K' : n} obunachi`; }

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
  if (c?.hidden && !S.hiddenUnlocked) { if (!(await unlockHidden())) return; }
  peer = peer || (c && { id: c.other, name: c.name, username: c.username, color: c.color, last_seen: c.last_seen, kind: c.kind, photo: c.photo });
  if (!peer) return;
  const isSaved = peer.id === S.me.id;
  const kind = c?.kind || peer.kind || 'direct';
  S.chat = { id, peer, isSaved, kind, role: c?.role || peer.role || null, preview: !!peer.preview }; S.msgs = [];
  $('chat').dataset.kind = kind;
  $('cAv').outerHTML = (isSaved ? savedAvatar(40) : avatar(peer, 'width:40px;height:40px;font-size:16px')).replace('<div class="av', '<div id="cAv" class="av');
  hydrate($('chat').querySelector('.top'));
  S.members = new Map(); if (kind !== 'direct') loadMembers(id); groupTyping(kind === 'group' ? id : null);
  setChannelBar();
  const canCall = kind === 'direct' && !isSaved && !(c?.is_bot || peer.is_bot) && !!window.RTCPeerConnection;
  $('callA').classList.toggle('hide', !canCall); $('callV').classList.toggle('hide', !canCall);
  $('cName').textContent = isSaved ? 'Saqlanganlar' : (c ? chatTitle(c) : peer.name);
  $('blockbar').classList.toggle('hide', !c?.i_blocked); $('comp').classList.toggle('hide', !!c?.i_blocked || (kind === 'channel' && !['owner', 'admin'].includes(S.chat.role)));
  S.edit = null; setReply(null); chatStatus(); closeMsgSearch(); applyWall();
  $('txt').value = DRAFTS[id] || ''; autoGrow(); updateSendBtn();
  const cached = S.msgCache.get(id);
  if (cached) { S.msgs = cached.slice(); renderMsgs(true); } else $('msgs').innerHTML = skeletonMsgs();
  show('chat');
  if (history.state?.chat !== id) history.pushState({ chat: id }, '');
  let q = sb.from('tsg_messages').select('*').eq('chat_id', id);
  if (c?.removed_at) q = q.gt('created_at', c.removed_at);
  const [{ data }, { data: rx }] = await Promise.all([q.order('id', { ascending: false }).limit(300),
    sb.from('tsg_reactions').select('message_id,user_id,emoji').eq('chat_id', id)]);
  if (S.chat?.id !== id) return;
  let rxChanged = false;
  for (const r of rx || []) { const mm = S.reacts.get(r.message_id) || new Map(); if (mm.get(r.user_id) !== r.emoji) rxChanged = true; mm.set(r.user_id, r.emoji); S.reacts.set(r.message_id, mm); }
  const fresh = (data || []).reverse();
  const same = cached && cached.length === fresh.length && cached[cached.length - 1]?.id === fresh[fresh.length - 1]?.id
    && cached.every((m, i) => m.read_at === fresh[i].read_at);
  S.msgs = fresh; S.msgCache.set(id, fresh);
  if (!same || rxChanged) renderMsgs(!same);
  if (kind === 'channel') channelViews(id);
  setBotStart();
  if (!S.chat.preview) markRead();
}
function closeChat() { groupTyping(null); closeInfo(); cancelEdit(); closeChatMenu(); saveDraft(); closeMsgSearch(); sendTyping(true); setReply(null); if (S.chat) S.msgCache.set(S.chat.id, S.msgs.filter((m) => !m.pending)); S.chat = null; stopAudio(); show('home'); loadChats(); }
async function markRead() {
  if (!S.chat) return;
  if (!S.msgs.some((m) => m.sender !== S.me.id && !m.read_at)) return;
  await sb.rpc('tsg_mark_read', { p_chat: S.chat.id });
  const c = S.chats.find((x) => x.id === S.chat?.id); if (c) c.unread = 0;
}
function skeletonMsgs() {
  return [62, 40, 70, 48, 55, 36].map((w, i) => `<div class="m skel${i % 2 ? ' me' : ''}" style="width:${w}%"></div>`).join('');
}
function alive(m) { return !m.expires_at || new Date(m.expires_at).getTime() > Date.now(); }
const TTL_LBL = { 3600: '1 soat', 86400: '1 kun', 604800: '1 hafta' };
function nameOf(uid) { return uid === S.me.id ? 'Siz' : (S.members.get(uid)?.name || S.names?.get(uid) || 'A\'zo'); }
function sysText(m) {
  const who = m.sender === S.me.id ? 'Siz' : esc(senderName(m));
  const b = String(m.body || ''); const ch = S.chat?.kind === 'channel';
  if (b === 'create') return ch ? 'Kanal yaratildi' : `${who} guruhni yaratdi`;
  if (b === 'leave') return `${who} guruhdan chiqdi`;
  if (b.startsWith('add:')) return `${who} ${esc(nameOf(b.slice(4)))}ni qo'shdi`;
  if (b.startsWith('kick:')) return `${who} ${esc(nameOf(b.slice(5)))}ni chiqardi`;
  if (b.startsWith('title:')) return `${who} nomni «${esc(b.slice(6))}» ga o'zgartirdi`;
  const t = Number(String(m.body || '').split(':')[1]) || 0;
  return t ? `${who} o'chib ketadigan xabarlarni yoqdi: ${TTL_LBL[t] || ''}`.replace('Siz o\'chib ketadigan xabarlarni yoqdi', 'Siz o\'chib ketadigan xabarlarni yoqdingiz')
    : `${who} o'chib ketadigan xabarlarni o'chir${m.sender === S.me.id ? 'dingiz' : 'di'}`;
}
function sweepExpired() {
  if (!S.chat) return;
  for (const m of S.msgs) {
    if (alive(m)) continue;
    const el = $('msgs').querySelector(`[data-k="${m.id}"]`);
    if (el && !el.classList.contains('gone')) { el.classList.add('gone'); setTimeout(() => el.remove(), 400); }
  }
}
setInterval(sweepExpired, 10000);
function renderMsgs(scroll) {
  const box = $('msgs'); let last = ''; let html = '';
  let prevS = null;
  for (const m of S.msgs.filter(alive)) {
    const d = new Date(m.created_at).toDateString();
    if (d !== last) { html += `<div class="day">${dayLabel(m.created_at)}</div>`; last = d; prevS = null; }
    html += msgHtml(m, m.kind !== 'sys' && m.sender !== prevS); prevS = m.kind === 'sys' ? null : m.sender;
  }
  box.innerHTML = html; hydrate(box); typingBubble();
  if (scroll) requestAnimationFrame(() => { box.scrollTop = box.scrollHeight; });
}
function appendMsg(m) {
  if (!alive(m)) return;
  const box = $('msgs');
  const near = box.scrollHeight - box.scrollTop - box.clientHeight < 160 || m.sender === S.me.id;
  const prev = S.msgs[S.msgs.length - 2];
  if (!prev || new Date(prev.created_at).toDateString() !== new Date(m.created_at).toDateString()) box.insertAdjacentHTML('beforeend', `<div class="day">${dayLabel(m.created_at)}</div>`);
  $('tyB')?.remove();
  const pv = S.msgs.filter(alive); const pm = pv[pv.length - 2];
  box.insertAdjacentHTML('beforeend', msgHtml(m, !pm || pm.kind === 'sys' || pm.sender !== m.sender || new Date(pm.created_at).toDateString() !== new Date(m.created_at).toDateString())); hydrate(box);
  if (S.chat?.kind === 'channel' && m.sender !== S.me.id) sb.rpc('tsg_view_posts', { p_ids: [m.id] });
  box.lastElementChild?.classList.add('pop'); typingBubble();
  if (near) requestAnimationFrame(() => { box.scrollTo({ top: box.scrollHeight, behavior: REDUCED ? 'auto' : 'smooth' }); });
}
function ticks(m) { return m.sender !== S.me.id || S.chat?.isSaved ? '' : (m.pending ? ' <svg class="tk"><use href="#l-clock"/></svg>' : (m.read_at ? ' <svg class="tk"><use href="#l-ticks"/></svg>' : ' <svg class="tk"><use href="#l-tick"/></svg>')); }
function kbHtml(rows) {
  return `<div class="ikb">${rows.slice(0, 8).map((r) => `<div class="ikr">${(Array.isArray(r) ? r : [r]).slice(0, 4).map((b) => b && b.text
    ? `<button class="ikbtn" ${b.url ? `data-url="${esc(b.url)}"` : `data-cb="${esc(String(b.callback_data ?? b.text).slice(0, 64))}"`}>${esc(String(b.text).slice(0, 40))}${b.url ? lic('ext', 'tiny') : ''}</button>` : '').join('')}</div>`).join('')}</div>`;
}
function fmtViews(n) { n = Number(n) || 0; return n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'K' : String(n); }
function msgHtml(m, first) {
  let h = msgCore(m);
  if (m.kind === 'sys') return h;
  if (S.chat?.kind === 'group' && m.sender !== S.me.id && first) {
    const mb = S.members.get(m.sender) || { name: S.names?.get(m.sender) || 'A\'zo', color: 0 };
    const col = NAMECOL[(mb.color || 0) % NAMECOL.length];
    h = h.replace(/^(<div [^>]*>)/, `$1<div class="gav">${avatar({ name: mb.name, color: mb.color }, 'width:30px;height:30px;font-size:13px')}</div><b class="gname" style="color:${col}">${esc(mb.name)}</b>`).replace('class="m ', 'class="m gfirst ');
  }
  const q = m.reply_to ? quoteHtml(m.reply_to) : '';
  const rx = rxHtml(m.id);
  const kb = Array.isArray(m.meta?.kb) ? kbHtml(m.meta.kb) : '';
  if (kb) h = h.replace(/<\/div>$/, `${kb}</div>`);
  if (q) h = h.replace(/^(<div [^>]*>)/, `$1${q}`);
  if (rx) h = h.replace(/<\/div>$/, `${rx}</div>`);
  return h;
}
function kindLabel(m) {
  if (!m) return 'Xabar';
  if (m.kind === 'call') return `${lic('call', 'tiny')}Qo'ng'iroq`;
  const map = { photo: ['image', 'Rasm'], video: ['video', 'Video'], square: ['round', 'Video xabar'], voice: ['mic', 'Ovozli xabar'], file: ['clip', m.meta?.name || 'Fayl'] };
  if (map[m.kind]) return `${lic(map[m.kind][0], 'tiny')}${esc(map[m.kind][1])}`;
  return esc(String(m.body || '').slice(0, 90));
}
function senderName(m) { if (!m) return ''; if (m.sender === S.me.id) return 'Siz'; if (S.chat?.kind && S.chat.kind !== 'direct') return S.members.get(m.sender)?.name || S.names?.get(m.sender) || 'A\'zo'; const c = S.chats.find((x) => x.id === S.chat?.id); return c ? chatTitle(c) : (S.chat?.peer?.name || ''); }
function quoteHtml(id) {
  const o = S.msgs.find((x) => x.id === id);
  return `<div class="q" data-goto="${id}"><b>${esc(o ? senderName(o) : 'Javob')}</b><span>${o ? kindLabel(o) : 'Xabar'}</span></div>`;
}
const REACTS = ['❤️', '👍', '🔥', '😂', '😮', '🙏'];
function rxHtml(id) {
  const mm = S.reacts.get(id); if (!mm || !mm.size) return '';
  const cnt = new Map(); for (const e of mm.values()) cnt.set(e, (cnt.get(e) || 0) + 1);
  const mine = mm.get(S.me.id);
  return `<div class="rx">${[...cnt].sort((x, y) => REACTS.indexOf(x[0]) - REACTS.indexOf(y[0])).map(([e, n]) => `<button class="chip${e === mine ? ' mine' : ''}" data-rx="${e}">${e}${n > 1 ? `<span>${n}</span>` : ''}</button>`).join('')}</div>`;
}
function updateRx(id) {
  const el = $('msgs').querySelector(`[data-k="${id}"]`); if (!el) return;
  el.querySelector(':scope > .rx')?.remove();
  const h = rxHtml(id); if (h) { el.insertAdjacentHTML('beforeend', h); el.querySelector(':scope > .rx').classList.add('rxpop'); }
}
async function setReaction(m, emoji) {
  if (!m || m.pending) return;
  const mm = S.reacts.get(m.id) || new Map(); S.reacts.set(m.id, mm);
  const prev = mm.get(S.me.id);
  if (prev === emoji) mm.delete(S.me.id); else mm.set(S.me.id, emoji);
  updateRx(m.id); navigator.vibrate?.(8);
  const { error } = prev === emoji
    ? await sb.from('tsg_reactions').delete().eq('message_id', m.id).eq('user_id', S.me.id)
    : await sb.from('tsg_reactions').upsert({ message_id: m.id, user_id: S.me.id, chat_id: m.chat_id, emoji }, { onConflict: 'message_id,user_id' });
  if (error) { if (prev) mm.set(S.me.id, prev); else mm.delete(S.me.id); updateRx(m.id); toast('Reaksiya qo\'yilmadi'); }
}
function heartBurst(el) {
  if (REDUCED || !el) return;
  const r = el.getBoundingClientRect(); const h = document.createElement('div'); h.className = 'hburst';
  h.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.6 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/></svg>';
  h.style.left = (r.left + r.width / 2 - 36) + 'px'; h.style.top = (r.top + r.height / 2 - 36) + 'px';
  document.body.appendChild(h); setTimeout(() => h.remove(), 750);
}
/* reply */
function rerenderMsg(x) {
  const el = $('msgs').querySelector(`[data-k="${x.id}"]`); if (!el) return;
  el.outerHTML = msgHtml(x, el.classList.contains('gfirst')); hydrate($('msgs'));
  const n = $('msgs').querySelector(`[data-k="${x.id}"]`); n?.classList.add('flash');
}
function setEdit(m) {
  setReply(null); S.edit = m;
  const bar = $('rbar');
  bar.innerHTML = `${lic('pen')}<div class="bar"><b>Tahrirlash</b><span>${esc(String(m.body).slice(0, 90))}</span></div><button class="ib" id="rbarX">${lic('x')}</button>`;
  bar.classList.remove('hide', 'rin'); void bar.offsetWidth; bar.classList.add('rin');
  $('rbarX').onclick = cancelEdit;
  $('txt').value = m.body; autoGrow(); updateSendBtn(); $('txt').focus();
}
function cancelEdit() { if (!S.edit) return; S.edit = null; $('rbar').classList.add('hide'); $('txt').value = (S.chat && DRAFTS[S.chat.id]) || ''; autoGrow(); updateSendBtn(); }
async function doEdit() {
  const m = S.edit; const t = $('txt').value.trim(); if (!m || !t) return;
  S.edit = null; $('rbar').classList.add('hide'); $('txt').value = (DRAFTS[S.chat?.id]) || ''; autoGrow(); updateSendBtn();
  if (t === m.body) return;
  const old = { body: m.body, edited_at: m.edited_at };
  m.body = t.slice(0, 4096); m.edited_at = new Date().toISOString(); rerenderMsg(m);
  const { error } = await sb.rpc('tsg_edit_message', { p_id: m.id, p_body: m.body });
  if (error) { Object.assign(m, old); rerenderMsg(m); toast(/too old/.test(error.message) ? '48 soatdan eski xabarni tahrirlab bo\'lmaydi' : 'Tahrirlab bo\'lmadi'); }
}
function setReply(m) {
  if (m && S.edit) cancelEdit();
  S.reply = m || null;
  const bar = $('rbar');
  if (!m) { bar.classList.add('hide'); return; }
  bar.innerHTML = `${lic('reply')}<div class="bar"><b>${esc(senderName(m))}</b><span>${kindLabel(m)}</span></div><button class="ib" id="rbarX">${lic('x')}</button>`;
  bar.classList.remove('hide'); bar.classList.remove('rin'); void bar.offsetWidth; bar.classList.add('rin');
  $('rbarX').onclick = () => setReply(null);
  if (!('ontouchstart' in window)) $('txt').focus();
}
function gotoMsg(id) {
  const el = $('msgs').querySelector(`[data-k="${id}"]`); if (!el) { toast('Xabar topilmadi'); return; }
  el.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'center' });
  el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
}
/* typing */
const tyChans = new Map(); let tyLast = 0;
function tyChan(uid) {
  let ch = tyChans.get(uid);
  if (!ch) { ch = sb.channel('tsgt:' + uid, { config: { broadcast: { self: false } } }); ch.subscribe(); tyChans.set(uid, ch); }
  return ch;
}
function sendTyping(stop) {
  const ch = S.chat; if (!ch || ch.isSaved || ch.kind === 'channel') return;
  if (ch.kind === 'group') {
    if (!stop && Date.now() - tyLast < 2500) return; if (stop && !tyLast) return; tyLast = stop ? 0 : Date.now();
    S.gch?.send({ type: 'broadcast', event: 't', payload: { u: S.me.id, s: !!stop } }).catch(() => {}); return;
  }
  const c = S.chats.find((x) => x.id === ch.id); if (c?.i_blocked || c?.blocked_me) return;
  if (!stop && Date.now() - tyLast < 2500) return;
  if (stop && !tyLast) return;
  tyLast = stop ? 0 : Date.now();
  tyChan(ch.peer.id).send({ type: 'broadcast', event: 't', payload: { c: ch.id, u: S.me.id, s: !!stop } }).catch(() => {});
}
function onTyping({ payload: p }) {
  const c = S.chats.find((x) => x.id === p?.c); if (!c || c.other !== p.u || c.i_blocked) return;
  clearTimeout(S.typing.get(c.id));
  if (p.s) S.typing.delete(c.id); else S.typing.set(c.id, setTimeout(() => { S.typing.delete(c.id); typingChanged(c.id); }, 5500));
  typingChanged(c.id);
}
function typingChanged(chatId) {
  if (S.chat?.id === chatId) { chatStatus(); typingBubble(); }
  const row = $('chats').querySelector(`[data-chat="${chatId}"] .t2 i`);
  if (row) { if (S.typing.has(chatId)) { if (!row.dataset.orig) row.dataset.orig = row.innerHTML; row.innerHTML = '<span class="tyst">yozmoqda<span class="tdots"><i></i><i></i><i></i></span></span>'; } else if (row.dataset.orig) { row.innerHTML = row.dataset.orig; delete row.dataset.orig; } }
}
function typingBubble() {
  const box = $('msgs'); const on = S.chat && S.typing.has(S.chat.id); const ex = $('tyB');
  if (!on) { if (ex) { ex.classList.add('out'); setTimeout(() => ex.remove(), 180); } return; }
  if (ex) return;
  const near = box.scrollHeight - box.scrollTop - box.clientHeight < 160;
  box.insertAdjacentHTML('beforeend', '<div class="typing" id="tyB"><i></i><i></i><i></i></div>');
  if (near) box.scrollTo({ top: box.scrollHeight, behavior: REDUCED ? 'auto' : 'smooth' });
}
function msgCore(m) {
  if (m.kind === 'call') return callBubble(m);
  if (m.kind === 'sys') return `<div class="sysm" data-k="${m.id}">${lic(String(m.body || '').startsWith('ttl:') ? 'timer' : 'info', 'tiny')}${sysText(m)}</div>`;
  const me = m.sender === S.me.id && S.chat?.kind !== 'channel';
  const views = S.chat?.kind === 'channel' ? `<em class="vw">${lic('eye', 'mt')}${fmtViews(S.views?.get(m.id))}</em> ` : '';
  const meta = `<span class="meta">${views}${m.expires_at ? lic('timer', 'mt') : ''}${m.edited_at ? '<em>tahrirlangan</em> ' : ''}${hhmm(m.created_at)}${S.chat?.kind === 'channel' ? '' : ticks(m)}</span>`;
  const grp = S.chat?.kind === 'group' && !me;
  const cls = `m${me ? ' me' : ''}${m.pending ? ' up' : ''}${grp ? ' gm' : ''}${S.chat?.kind === 'channel' ? ' post' : ''}`; const k = `data-k="${m.id}"`;
  const mt = m.meta || {}; const path = esc(m.media_path || ''); const src = m.localUrl ? ` src="${m.localUrl}"` : '';
  if (mt.from && S.chat?.isSaved) return msgHtml({ ...m, meta: { ...mt, from: undefined } }).replace(/^(<div [^>]*>)/, `$1<div class="fwd">↪ ${esc(mt.from)}</div>`);
  switch (m.kind) {
    case 'photo': return `<div class="${cls} media" ${k}><img class="ph" data-path="${path}"${src} alt="" style="aspect-ratio:${mt.w || 4}/${mt.h || 3}">${m.body ? `<div class="capt">${linkify(m.body)}${meta}</div>` : meta}</div>`;
    case 'video': return `<div class="${cls} media" ${k}><div class="vwrap"><video class="vd" data-path="${path}"${src}${mt.poster ? ` poster="${esc(mt.poster)}"` : ''} playsinline preload="none" style="aspect-ratio:${mt.w || 16}/${mt.h || 9}"></video>${src ? '' : `<button class="vplay" aria-label="Ijro etish">${lic('play', 'vpl')}</button>`}</div>${meta}</div>`;
    case 'square': return `<div class="${cls} sq" ${k}><div class="sqwrap"><video class="sqv" data-path="${path}"${src}${mt.poster ? ` poster="${esc(mt.poster)}"` : ''} playsinline loop muted preload="none"></video>${src ? '' : `<span class="sqplay">${lic('play', 'vpl')}</span>`}<span class="dur">${fmtDur(mt.dur)}</span></div>${meta}</div>`;
    case 'voice': return `<div class="${cls}" ${k}><div class="voice" data-path="${path}" data-dur="${mt.dur || 0}"><button class="pl"><svg width="20" height="20"><use href="#i-play"/></svg></button><div><div class="wave">${waveBars(m.id)}</div><small>${fmtDur(mt.dur)}</small></div><button class="spd">${fmtSpd()}</button></div>${meta}</div>`;
    case 'file': return `<div class="${cls}" ${k}><div class="file" data-path="${path}" data-name="${esc(mt.name)}"><div class="fi"><svg width="22" height="22"><use href="#i-doc"/></svg></div><div><div class="fn">${esc(mt.name || 'Fayl')}</div><div class="fs">${fmtSize(mt.size || 0)}</div></div></div>${meta}</div>`;
    default: return `<div class="${cls}" ${k}>${linkify(m.body)}${meta}</div>`;
  }
}
function waveBars(seed) {
  let x = Math.abs(String(seed).split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7)) || 1; let s = '';
  for (let i = 0; i < 28; i++) { x = (x * 1103515245 + 12345) % 2147483648; s += `<i style="height:${20 + (x % 80)}%"></i>`; }
  return s;
}
try { const saved = JSON.parse(localStorage.getItem('tsg-urls') || '{}'); for (const [p, v] of Object.entries(saved)) if (v.exp > Date.now()) S.urls.set(p, v); } catch (e) { /* */ }
let urlSaveT = 0;
function saveUrls() { clearTimeout(urlSaveT); urlSaveT = setTimeout(() => { try { const o = {}; [...S.urls].slice(-400).forEach(([p, v]) => { if (!String(v.url).startsWith('blob:')) o[p] = v; }); localStorage.setItem('tsg-urls', JSON.stringify(o)); } catch (e) { /* */ } }, 800); }
async function mediaUrl(path) {
  if (!path) return '';
  const hit = S.urls.get(path); if (hit && hit.exp > Date.now()) return hit.url;
  const { data } = await sb.storage.from(BUCKET).createSignedUrl(path, 7 * 86400);
  if (data?.signedUrl) { S.urls.set(path, { url: data.signedUrl, exp: Date.now() + 6.5 * 86400e3 }); saveUrls(); }
  return data?.signedUrl || '';
}
/* videoni faqat bosilganda yuklaymiz (oldin har ochilganda butun fayl yuklanardi) */
async function ensureSrc(v) {
  if (!v.getAttribute('src') && v.dataset.path) { v.src = await mediaUrl(v.dataset.path); }
  v.parentElement?.querySelector('.vplay,.sqplay')?.remove();
}
async function playVideo(v) { await ensureSrc(v); v.controls = true; v.preload = 'auto'; v.play().catch(() => {}); }
function makePoster(src, size = 200) {
  return new Promise((res) => {
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto';
    const done = (u) => { res(u); v.removeAttribute('src'); v.load(); };
    const t = setTimeout(() => done(''), 4000);
    v.onloadeddata = () => { try { v.currentTime = Math.min(0.1, (v.duration || 1) / 2); } catch (e) { /* */ } };
    v.onseeked = () => { clearTimeout(t); try { const k = size / Math.max(v.videoWidth, v.videoHeight); const c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); done({ url: c.toDataURL('image/jpeg', 0.6), w: v.videoWidth, h: v.videoHeight }); } catch (e) { done(''); } };
    v.onerror = () => { clearTimeout(t); done(''); };
    v.src = typeof src === 'string' ? src : URL.createObjectURL(src);
  });
}
function hydrate(root) {
  root.querySelectorAll('[data-path]:not([data-h])').forEach(async (el) => {
    el.dataset.h = '1';
    if (el.tagName === 'IMG' && !el.getAttribute('src') && el.dataset.path) el.src = await mediaUrl(el.dataset.path);
  });
}

/* ---------- saved messages ---------- */
async function savedChatId() {
  if (S.savedId) return S.savedId;
  const { data, error } = await sb.rpc('tsg_open_chat', { p_other: S.me.id });
  if (error) throw error;
  S.savedId = data; return data;
}
async function openSaved() {
  try { await openChat(await savedChatId(), { id: S.me.id, name: S.me.name, color: S.me.color }); } catch (e) { toast('Saqlanganlarni ochib bo\'lmadi'); }
}
async function saveToSaved(m) {
  try {
    const chatId = await savedChatId();
    const meta = { ...(m.meta || {}), from: S.chat?.isSaved ? undefined : (m.sender === S.me.id ? S.me.name : S.chat?.peer?.name) };
    const { error } = await sb.from('tsg_messages').insert({ chat_id: chatId, kind: m.kind, body: m.body, media_path: m.media_path, meta });
    if (error) throw error;
    toast('Saqlanganlarga qo\'shildi'); scheduleListReload();
  } catch (e) { toast('Saqlab bo\'lmadi'); }
}
function openSheet(m) {
  $('sheet').classList.remove('closing');
  const acts = [];
  if (!S.chat?.isSaved) acts.push(['save', lic('star') + 'Saqlanganlarga qo\'shish']);
  if (m.kind === 'text') acts.push(['copy', lic('copy') + 'Nusxa olish']);
  if (!acts.length) return;
  $('sheetBody').innerHTML = acts.map(([k, t]) => `<button data-act="${k}">${t}</button>`).join('') + '<button data-act="x" class="cancel">Bekor qilish</button>';
  S.sheetMsg = m; $('sheet').classList.remove('hide');
}
function closeSheet() { const sh = $('sheet'); sh.classList.add('closing'); S.sheetMsg = null; setTimeout(() => { sh.classList.add('hide'); sh.classList.remove('closing'); }, REDUCED ? 0 : 200); }

/* ---------- send ---------- */
let tempId = 0;
async function sendMessage(kind, body, file, meta) {
  const chat = S.chat; if (!chat) return;
  const reply_to = S.reply?.id || null; setReply(null); sendTyping(true);
  const temp = { id: `t${++tempId}`, chat_id: chat.id, sender: S.me.id, kind, body, meta, reply_to, created_at: new Date().toISOString(), pending: true, localUrl: file ? URL.createObjectURL(file) : '' };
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
    const { data, error } = await sb.from('tsg_messages').insert({ chat_id: chat.id, kind, body, media_path, meta, reply_to }).select().single();
    if (error) { if (/row-level security/i.test(error.message)) { toast('Yuborilmadi: bu foydalanuvchi xabarlarni cheklagan'); throw new Error('blocked-silent'); } throw error; }
    replaceTemp(temp, data);
  } catch (e) {
    if (e?.message !== 'blocked-silent') toast('Yuborilmadi. Internetni tekshiring');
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
  if (S.edit) { doEdit(); return; }
  const t = $('txt').value.trim(); if (!t) return;
  $('txt').value = ''; autoGrow(); updateSendBtn(); saveDraft();
  sendMessage('text', t.slice(0, 4096));
}
async function sendFiles(files) {
  for (const f of files) {
    if (f.size > 50 * 1048576) { toast(`${f.name}: 50 MB dan katta`); continue; }
    if (f.type.startsWith('image/') && !/gif|svg/.test(f.type)) {
      const { blob, w, h } = await shrinkImage(f);
      sendMessage('photo', null, blob, { name: f.name.replace(/\.\w+$/, '.jpg'), size: blob.size, w, h });
    } else if (f.type.startsWith('video/')) {
      const pv = await makePoster(f);
      sendMessage('video', null, f, { name: f.name, size: f.size, mime: f.type, ...(pv ? { poster: pv.url, w: pv.w, h: pv.h } : {}) });
    } else {
      sendMessage('file', null, f, { name: f.name, size: f.size, mime: f.type });
    }
  }
}
function shrinkImage(f, max = 1600) {
  return new Promise((res) => {
    const img = new Image(); const u = URL.createObjectURL(f);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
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
    loop(); S.recCanvas = c;
    recStream = new MediaStream([...c.captureStream(30).getVideoTracks(), ...stream.getAudioTracks()]);
  }
  const mime = isVideo ? pickMime(['video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'])
    : pickMime(['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm']);
  const mr = new MediaRecorder(recStream, { ...(mime ? { mimeType: mime } : {}), ...(isVideo ? { videoBitsPerSecond: 650000, audioBitsPerSecond: 64000 } : { audioBitsPerSecond: 48000 }) });
  const chunks = []; mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const t0 = Date.now();
  S.rec = { mr, stream, chunks, t0, isVideo, draw, cancelled: false, canvas: isVideo ? S.recCanvas : null };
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
  let poster = '';
  if (r.canvas) { try { const p = document.createElement('canvas'); p.width = 160; p.height = 160; p.getContext('2d').drawImage(r.canvas, 0, 0, 160, 160); poster = p.toDataURL('image/jpeg', 0.6); } catch (e) { /* */ } }
  r.stream.getTracks().forEach((t) => t.stop()); $('recVid').srcObject = null;
  $('rec').classList.add('closing'); setTimeout(() => { $('rec').classList.add('hide'); $('rec').classList.remove('closing'); }, REDUCED ? 0 : 180); $('recTm').textContent = '0:00';
  const dur = (Date.now() - r.t0) / 1000;
  if (r.cancelled || dur < 0.8) return;
  const type = r.mr.mimeType || (r.isVideo ? 'video/webm' : 'audio/webm');
  const blob = new Blob(r.chunks, { type });
  const ext = type.includes('mp4') ? (r.isVideo ? 'mp4' : 'm4a') : 'webm';
  sendMessage(r.isVideo ? 'square' : 'voice', null, blob, { name: `${r.isVideo ? 'video' : 'ovoz'}.${ext}`, size: blob.size, mime: type, dur, ...(poster ? { poster } : {}) });
}

/* ---------- playback ---------- */
function stopAudio() { if (S.audio) { S.audio.el.pause(); setPlayIcon(S.audio.btn, false); S.audio = null; } }
function setPlayIcon(btn, playing) { btn.innerHTML = `<svg width="20" height="20"><use href="#i-${playing ? 'pause' : 'play'}"/></svg>`; }
let VSPD = Number(localStorage.getItem('tsg-vspd')) || 1;
function fmtSpd() { return (VSPD === 1 ? '1' : String(VSPD)) + 'x'; }
function cycleSpeed() {
  VSPD = VSPD === 1 ? 1.5 : VSPD === 1.5 ? 2 : 1; try { localStorage.setItem('tsg-vspd', VSPD); } catch (e) { /* ignore */ }
  document.querySelectorAll('.voice .spd').forEach((b) => { b.textContent = fmtSpd(); b.classList.toggle('on', VSPD !== 1); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); });
  if (S.audio) S.audio.el.playbackRate = VSPD;
}
async function toggleVoice(box) {
  const btn = box.querySelector('.pl');
  if (S.audio?.box === box) { if (S.audio.el.paused) { S.audio.el.play(); setPlayIcon(btn, true); } else { S.audio.el.pause(); setPlayIcon(btn, false); } return; }
  stopAudio();
  const k = box.closest('[data-k]')?.dataset.k; const m = S.msgs.find((x) => String(x.id) === k);
  const el = new Audio(m?.localUrl || await mediaUrl(box.dataset.path));
  const bars = [...box.querySelectorAll('.wave i')];
  el.ontimeupdate = () => { const p = el.currentTime / (el.duration && isFinite(el.duration) ? el.duration : Number(box.dataset.dur) || 1); bars.forEach((b, i) => b.classList.toggle('p', i / bars.length < p)); };
  el.onended = () => { setPlayIcon(btn, false); bars.forEach((b) => b.classList.remove('p')); S.audio = null; };
  el.playbackRate = VSPD; el.preservesPitch = true;
  S.audio = { el, box, btn }; el.play().catch(() => toast('Ovozni ijro etib bo\'lmadi')); setPlayIcon(btn, true);
}
async function toggleSquare(v) {
  if (!v.paused && !v.muted) { v.pause(); return; }
  await ensureSrc(v);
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
let liveCh = null; let lastSync = 0;
/* ochiq chatdagi oxirgi xabardan keyingilarini olib keladi (realtime uzilib qolsa ham xabar yo'qolmaydi) */
async function fetchNew() {
  const chat = S.chat; if (!chat || chat.preview) return;
  const last = [...S.msgs].reverse().find((m) => !m.pending && typeof m.id === 'number');
  let q = sb.from('tsg_messages').select('*').eq('chat_id', chat.id).order('id', { ascending: true }).limit(100);
  if (last) q = q.gt('id', last.id);
  const { data } = await q; if (S.chat?.id !== chat.id || !data) return;
  let added = false;
  for (const m of data) {
    if (S.msgs.some((x) => x.id === m.id)) continue;
    const temp = m.sender === S.me.id && S.msgs.find((x) => x.pending && x.kind === m.kind && (x.body ?? null) === (m.body ?? null));
    if (temp) { replaceTemp(temp, m); continue; }
    S.msgs.push(m); appendMsg(m); added = true;
  }
  if (added && !document.hidden) markRead();
  lastSync = Date.now();
}
/* telefon uxlab qolib qaytganda ulanishni yangidan quramiz */
let rebuilding = false;
async function rebuild() {
  if (rebuilding || !S.me) return; rebuilding = true;
  try { await sb.removeAllChannels(); } catch (e) { /* */ }
  tyChans.clear(); S.gch = null;
  subscribe(); if (S.chat?.kind === 'group') groupTyping(S.chat.id);
  rebuilding = false;
}
function healthy() { return sb.realtime.isConnected?.() && liveCh?.state === 'joined'; }
function resync(force) {
  if (!S.me) return;
  if (force || !healthy()) rebuild();
  fetchNew(); scheduleListReload();
}
addEventListener('online', () => resync(true));
addEventListener('pageshow', (e) => { if (e.persisted) resync(true); });
let hidAt = 0;
document.addEventListener('visibilitychange', () => { if (document.hidden) { hidAt = Date.now(); return; } resync(Date.now() - hidAt > 3000); });
setInterval(() => {
  if (!S.me || document.hidden) return;
  if (!healthy()) { resync(false); return; }
  if (S.chat && Date.now() - lastSync > 6000) fetchNew();
}, 3000);
function subscribe() {
  liveCh = sb.channel('tsg-live')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'tsg_members' }, () => scheduleListReload())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'tsg_calls' }, ({ eventType, new: k }) => onCallRow(eventType, k))
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'tsg_messages' }, ({ new: m }) => {
      if (S.chat?.id !== m.chat_id && !S.chats.some((x) => x.id === m.chat_id) && m.sender !== S.me.id) { scheduleListReload(); return; }
      if (m.kind === 'sys' && S.chat?.id === m.chat_id && S.chat.kind !== 'direct' && /^(add|kick|leave|title)/.test(m.body || '')) { loadMembers(m.chat_id); scheduleListReload(); }
      if (m.kind === 'sys') { const cc = S.chats.find((x) => x.id === m.chat_id); if (cc) cc.ttl = Number(String(m.body).split(':')[1]) || 0; }
      if (m.sender !== S.me.id && S.typing.has(m.chat_id)) { clearTimeout(S.typing.get(m.chat_id)); S.typing.delete(m.chat_id); if (S.chat?.id === m.chat_id) { $('tyB')?.remove(); chatStatus(); } }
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
      const x = S.msgs.find((y) => y.id === m.id); if (!x) return;
      if (x.body !== m.body || x.edited_at !== m.edited_at) { x.body = m.body; x.edited_at = m.edited_at; x.read_at = m.read_at; rerenderMsg(x); return; }
      if (x.read_at === m.read_at) return;
      x.read_at = m.read_at;
      const meta = $('msgs').querySelector(`[data-k="${m.id}"] .meta`); if (meta) meta.outerHTML = msgCore(x).match(/<span class="meta">.*?<\/span>(?=<\/div>|$)/s)?.[0] || meta.outerHTML;
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'tsg_chats' }, scheduleListReload)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'tsg_reactions' }, ({ eventType, new: n, old: o }) => {
      if (eventType === 'DELETE') { const mm = S.reacts.get(o.message_id); if (mm && mm.has(o.user_id)) { mm.delete(o.user_id); updateRx(o.message_id); } return; }
      const mm = S.reacts.get(n.message_id) || new Map(); S.reacts.set(n.message_id, mm);
      if (mm.get(n.user_id) === n.emoji) return; mm.set(n.user_id, n.emoji);
      if (S.chat?.id === n.chat_id) updateRx(n.message_id);
    })
    .subscribe();
  sb.channel('tsgt:' + S.me.id).on('broadcast', { event: 't' }, onTyping).subscribe();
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

/* ---------- chat management ---------- */
async function setPref(c, patch) {
  Object.assign(c, patch);
  const { error } = await sb.from('tsg_chat_prefs').upsert({ user_id: S.me.id, chat_id: c.id, ...patch }, { onConflict: 'user_id,chat_id' });
  if (error) { toast('Saqlab bo\'lmadi'); loadChats(); return false; }
  try { localStorage.setItem('tsg-chats', JSON.stringify(S.chats.slice(0, 60))); } catch (e) { /* quota */ }
  return true;
}
function rowOf(id) { return $('chats').querySelector(`[data-chat="${id}"]`); }
function animateRowOut(id) {
  const r = rowOf(id); if (!r || REDUCED) { renderChats(); return; }
  r.style.height = r.offsetHeight + 'px'; r.classList.add('rowout');
  setTimeout(() => { r.classList.add('rowcollapse'); }, 260);
  setTimeout(renderChats, 520);
}
let pressTimer = 0; let pressRow = null; let pressXY = null;
function bindLongPress() {
  const box = $('chats');
  box.addEventListener('touchstart', (e) => {
    const r = e.target.closest('[data-chat]'); if (!r) return;
    pressRow = r; pressXY = [e.touches[0].clientX, e.touches[0].clientY]; r.classList.add('press');
    pressTimer = setTimeout(() => { pressTimer = 0; S.suppressClick = true; navigator.vibrate?.(12); openCtx(r); }, 450);
  }, { passive: true });
  box.addEventListener('touchmove', (e) => {
    if (!pressRow) return; const t = e.touches[0];
    if (Math.hypot(t.clientX - pressXY[0], t.clientY - pressXY[1]) > 10) { clearTimeout(pressTimer); pressRow.classList.remove('press'); pressRow = null; }
  }, { passive: true });
  ['touchend', 'touchcancel'].forEach((ev) => box.addEventListener(ev, () => { clearTimeout(pressTimer); pressRow?.classList.remove('press'); pressRow = null; }));
  box.addEventListener('contextmenu', (e) => { const r = e.target.closest('[data-chat]'); if (!r) return; e.preventDefault(); openCtx(r); });
}
function openCtx(row) {
  const c = S.chats.find((x) => x.id === row.dataset.chat); if (!c) return;
  row.classList.remove('press');
  const r = row.getBoundingClientRect();
  const lift = row.cloneNode(true); lift.className = 'row liftrow'; lift.removeAttribute('data-chat');
  lift.style.cssText = `left:${r.left + 6}px;top:${r.top}px;width:${r.width - 12}px`;
  document.body.appendChild(lift); row.style.visibility = 'hidden';
  $('dim').classList.remove('hide'); requestAnimationFrame(() => { $('dim').classList.add('on'); lift.classList.add('up'); });
  const acts = [
    ['rename', 'pen', 'Nomini o\'zgartirish'],
    [c.hidden ? 'unhide' : 'hide', c.hidden ? 'eye' : 'eyeoff', c.hidden ? 'Yashirishdan chiqarish' : 'Yashirish'],
    [c.pinned ? 'unpin' : 'pin', 'pin', c.pinned ? 'Qadashni bekor qilish' : 'Tepaga qadash'],
    ...(isGroupish(c) ? [['leave', 'back', c.kind === 'channel' ? 'Kanaldan chiqish' : 'Guruhdan chiqish']] : [[c.i_blocked ? 'unblock' : 'block', 'block', c.i_blocked ? 'Blokdan chiqarish' : 'Bloklash']]),
    ['remove', 'trash', 'Ro\'yxatdan o\'chirish', 'danger'],
  ];
  const m = $('cmenu');
  m.innerHTML = acts.map(([a, ic, t, cls], k) => `<button data-a="${a}" class="${cls || ''}" style="transition-delay:${50 + k * 30}ms">${lic(ic)}${t}</button>`).join('');
  m.classList.remove('hide', 'on'); m.style.visibility = 'hidden';
  const mh = m.offsetHeight; const below = r.bottom + 8 + mh < innerHeight - 20;
  m.style.left = Math.max(10, r.right - m.offsetWidth - 10) + 'px';
  m.style.top = (below ? r.bottom + 8 : r.top - mh - 8) + 'px';
  m.style.setProperty('--oy', below ? '0%' : '100%'); m.style.visibility = '';
  requestAnimationFrame(() => m.classList.add('on'));
  S.ctx = { c, row, lift };
}
function closeCtx(after) {
  const x = S.ctx; if (!x) return; S.ctx = null;
  const m = $('cmenu'); m.classList.add('closing'); m.classList.remove('on'); $('dim').classList.remove('on'); x.lift.classList.remove('up');
  setTimeout(() => { m.classList.add('hide'); m.classList.remove('closing'); $('dim').classList.add('hide'); x.lift.remove(); x.row.style.visibility = ''; after?.(); }, REDUCED ? 0 : 200);
}
async function ctxAction(a) {
  const { c } = S.ctx || {}; if (!c) return;
  closeCtx(async () => {
    if (a === 'rename') {
      const v = await askText('Nomini o\'zgartirish', `Bu nom faqat sizga ko'rinadi. Haqiqiy nomi: ${c.name} (@${c.username})`, c.alias || c.name);
      if (v === null) return;
      const alias = v.trim() && v.trim() !== c.name ? v.trim().slice(0, 40) : null;
      await setPref(c, { alias }); renderChats(); toast(alias ? 'Nom o\'zgartirildi' : 'Asl nom qaytarildi');
    } else if (a === 'hide') {
      if (!(await ensurePin())) return;
      if (await setPref(c, { hidden: true, pinned: false })) { animateRowOut(c.id); toast('Yashirin chatlarga o\'tkazildi'); }
    } else if (a === 'unhide') {
      if (await setPref(c, { hidden: false })) { animateRowOut(c.id); toast('Asosiy ro\'yxatga qaytarildi'); }
    } else if (a === 'pin' || a === 'unpin') {
      await setPref(c, { pinned: a === 'pin' }); renderChats();
    } else if (a === 'block') {
      if (!(await askConfirm('Bloklash', `${chatTitle(c)} sizga yoza olmaydi va onlayn holatingizni ko'rmaydi.`, 'Bloklash', true))) return;
      const { error } = await sb.from('tsg_blocks').insert({ blocker: S.me.id, blocked: c.other });
      if (error && !/duplicate/i.test(error.message)) { toast('Bloklab bo\'lmadi'); return; }
      c.i_blocked = true; renderChats(); toast('Bloklandi');
    } else if (a === 'leave') {
      leaveGroup(c.id, c.kind);
    } else if (a === 'unblock') {
      await unblock(c);
    } else if (a === 'remove') {
      if (!(await askConfirm('Ro\'yxatdan o\'chirish', 'Chat faqat sizning ro\'yxatingizdan olib tashlanadi. Xabar va fayllar serverda saqlanib qoladi. Shu odam yana yozsa, chat qaytib chiqadi.', 'O\'chirish', true))) return;
      if (await setPref(c, { removed_at: new Date().toISOString(), pinned: false })) animateRowOut(c.id);
    }
  });
}
async function unblock(c) {
  const { error } = await sb.from('tsg_blocks').delete().eq('blocker', S.me.id).eq('blocked', c.other);
  if (error) { toast('Bo\'lmadi'); return; }
  c.i_blocked = false; renderChats(); toast('Blokdan chiqarildi');
  if (S.chat?.id === c.id) { $('blockbar').classList.add('hide'); $('comp').classList.remove('hide'); chatStatus(); }
}
/* dialogs */
function openModal(html) { clearTimeout(S.modalT); $('dlg').innerHTML = html; $('modal').classList.remove('hide', 'closing'); }
function closeModal() { $('modal').classList.add('closing'); clearTimeout(S.modalT); S.modalT = setTimeout(() => { $('modal').classList.add('hide'); $('modal').classList.remove('closing'); }, REDUCED ? 0 : 180); }
function askText(title, sub, value) {
  return new Promise((res) => {
    openModal(`<h3>${esc(title)}</h3><p>${esc(sub)}</p><input class="inp" id="dlgIn" maxlength="40" value="${esc(value)}"><div class="acts"><button class="ghost" data-r="0">Bekor</button><button class="btn" data-r="1">Saqlash</button></div>`);
    const inp = $('dlgIn'); setTimeout(() => { inp.focus(); inp.select(); }, 60);
    inp.onkeydown = (e) => { if (e.key === 'Enter') { closeModal(); res(inp.value); } };
    $('dlg').onclick = (e) => { const b = e.target.closest('[data-r]'); if (!b) return; const v = inp.value; closeModal(); res(b.dataset.r === '1' ? v : null); };
  });
}
function askConfirm(title, sub, ok, danger) {
  return new Promise((res) => {
    openModal(`<h3>${esc(title)}</h3><p>${esc(sub)}</p><div class="acts"><button class="ghost" data-r="0">Bekor</button><button class="btn${danger ? ' dangerbtn' : ''}" data-r="1">${esc(ok)}</button></div>`);
    $('dlg').onclick = (e) => { const b = e.target.closest('[data-r]'); if (!b) return; closeModal(); res(b.dataset.r === '1'); };
  });
}
/* hidden chats PIN */
async function sha(t) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
async function pinHash(pin) { return sha(`tsg-hidden:${S.me.id}:${pin}`); }
async function getPinHash() {
  if (S.pinHash !== undefined) return S.pinHash;
  const { data } = await sb.from('tsg_user_secrets').select('hidden_pin').eq('user_id', S.me.id).maybeSingle();
  S.pinHash = data?.hidden_pin || null; return S.pinHash;
}
function pinPad(title, sub, opts = {}) {
  return new Promise((res) => {
    const pp = $('pinpad'); let v = ''; clearTimeout(pp.hideT);
    $('pinTitle').textContent = title; $('pinSub').textContent = sub;
    pp.classList.toggle('lockmode', !!opts.lock);
    $('pinForgot').classList.toggle('hide', !opts.lock);
    $('pinPad').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, opts.fp ? 'fp' : '', 0, 'del'].map((k) => k === '' ? '<span></span>' : `<button data-k="${k}"${k === 'fp' ? ' class="fpk"' : ''}>${k === 'del' ? lic('del') : k === 'fp' ? lic('finger') : k}</button>`).join('');
    const dots = () => { $('pinDots').innerHTML = [0, 1, 2, 3].map((i) => `<i class="${i < v.length ? 'f' : ''}"></i>`).join(''); };
    dots(); pp.classList.remove('hide', 'closing', 'shake');
    const done = (val) => { pp.classList.add('closing'); pp.hideT = setTimeout(() => { pp.classList.add('hide'); pp.classList.remove('closing'); }, REDUCED ? 0 : 200); res(val); };
    $('pinPad').onclick = (e) => {
      const b = e.target.closest('[data-k]'); if (!b) return; navigator.vibrate?.(6);
      if (b.dataset.k === 'fp') { opts.fp().then((ok) => { if (ok) done('__fp'); }); return; }
      if (b.dataset.k === 'del') v = v.slice(0, -1); else if (v.length < 4) v += b.dataset.k;
      dots(); if (v.length === 4) setTimeout(() => done(v), 120);
    };
    $('pinClose').onclick = () => done(null);
    $('pinForgot').onclick = () => done('__forgot');
    if (opts.fp && opts.autoFp) setTimeout(() => opts.fp().then((ok) => { if (ok) done('__fp'); }), 350);
    pp.shakeErr = () => { pp.classList.remove('shake'); void pp.offsetWidth; pp.classList.add('shake'); };
  });
}
async function ensurePin() {
  if (await getPinHash()) return true;
  const a = await pinPad('PIN-kod o\'rnating', 'Yashirin chatlar uchun 4 xonali PIN'); if (!a) return false;
  const b = await pinPad('PIN-kodni takrorlang', 'Xuddi shu 4 raqamni kiriting'); if (!b) return false;
  if (a !== b) { toast('PIN-kodlar mos kelmadi'); return false; }
  const h = await pinHash(a);
  const { error } = await sb.from('tsg_user_secrets').upsert({ user_id: S.me.id, hidden_pin: h });
  if (error) { toast('PIN saqlanmadi'); return false; }
  S.pinHash = h; S.hiddenUnlocked = true; toast('PIN-kod o\'rnatildi'); return true;
}
async function unlockHidden() {
  if (S.hiddenUnlocked) return true;
  const h = await getPinHash(); if (!h) return ensurePin();
  for (let i = 0; i < 3; i++) {
    const p = await pinPad('Yashirin chatlar', i ? 'PIN noto\'g\'ri, qayta kiriting' : 'PIN-kodni kiriting'); if (!p) return false;
    if (await pinHash(p) === h) { S.hiddenUnlocked = true; return true; }
  }
  toast('PIN noto\'g\'ri'); return false;
}
async function openHidden() {
  if (!(await unlockHidden())) return;
  S.hiddenMode = true; $('tbChats').click(); renderChats(); $('tabChats').classList.remove('fadein'); void $('tabChats').offsetWidth; $('tabChats').classList.add('fadein');
}
function closeHidden() { S.hiddenMode = false; S.hiddenUnlocked = false; renderChats(); }
async function changePin() {
  if (await getPinHash()) { if (!(await unlockHidden())) return; S.pinHash = null; S.hiddenUnlocked = false; }
  if (await ensurePin()) toast('PIN-kod yangilandi');
}

/* groups & channels */
S.gtyping = new Map(); S.names = new Map(); S.views = new Map();
async function loadMembers(id) {
  const { data } = await sb.rpc('tsg_members_of', { p_chat: id });
  if (S.chat?.id !== id) return;
  S.members = new Map((data || []).map((m) => [m.user_id, { id: m.user_id, name: m.name, username: m.username, color: m.color, last_seen: m.last_seen, role: m.role }]));
  const me = S.members.get(S.me.id); if (me) { S.chat.role = me.role; }
  const missing = new Set();
  for (const m of S.msgs) {
    if (!S.members.has(m.sender) && !S.names.has(m.sender) && m.sender !== S.me.id) missing.add(m.sender);
    const t = String(m.body || ''); if (m.kind === 'sys' && /^(add|kick):/.test(t)) { const u = t.split(':')[1]; if (!S.members.has(u) && !S.names.has(u)) missing.add(u); }
  }
  if (missing.size) { const { data: ps } = await sb.from('tsg_profiles').select('id,name').in('id', [...missing]); (ps || []).forEach((p) => S.names.set(p.id, p.name)); }
  if (S.chat?.id === id) { renderMsgs(false); chatStatus(); setChannelBar(); }
}
function groupTyping(id) {
  if (S.gch) { sb.removeChannel(S.gch); S.gch = null; } S.gtyping.clear();
  if (!id) return;
  S.gch = sb.channel('tsgc:' + id, { config: { broadcast: { self: false } } })
    .on('broadcast', { event: 't' }, ({ payload: p }) => {
      if (!p?.u || !S.members.has(p.u) || S.chat?.id !== id) return;
      clearTimeout(S.gtyping.get(p.u));
      if (p.s) S.gtyping.delete(p.u); else S.gtyping.set(p.u, setTimeout(() => { S.gtyping.delete(p.u); chatStatus(); }, 5500));
      chatStatus();
    }).subscribe();
}
async function channelViews(id) {
  const ids = S.msgs.filter((m) => m.kind !== 'sys' && m.sender !== S.me.id && !m.pending).map((m) => m.id).slice(-100);
  if (ids.length) await sb.rpc('tsg_view_posts', { p_ids: ids });
  const { data } = await sb.rpc('tsg_post_views', { p_chat: id });
  if (S.chat?.id !== id) return;
  S.views = new Map((data || []).map((r) => [r.message_id, r.n]));
  $('msgs').querySelectorAll('.m.post').forEach((el) => { const v = el.querySelector('.vw'); if (v) v.innerHTML = lic('eye', 'mt') + fmtViews(S.views.get(Number(el.dataset.k))); });
}
function setBotStart() {
  const c = S.chats.find((x) => x.id === S.chat?.id); const isBot = c?.is_bot || S.chat?.peer?.is_bot;
  const show = !!isBot && !S.msgs.some((m) => m.kind !== 'sys');
  $('botStart').classList.toggle('hide', !show);
  if (show) $('comp').classList.add('hide');
  else if (S.chat && !(S.chat.kind === 'channel' && !['owner', 'admin'].includes(S.chat.role)) && !c?.i_blocked) $('comp').classList.remove('hide');
}
function setChannelBar() {
  const bar = $('chbar'); const ch = S.chat;
  if (!ch || ch.kind !== 'channel' || ['owner', 'admin'].includes(ch.role)) { bar.classList.add('hide'); return; }
  bar.classList.remove('hide');
  bar.innerHTML = ch.preview || !ch.role ? '<button class="btn" id="chJoin">Obuna bo\'lish</button>' : `<button class="chsub" id="chLeave">${lic('tick')}Obunadasiz</button>`;
}
async function openChannelPreview(id) {
  const known = S.chats.find((x) => x.id === id); if (known) { openChat(id); return; }
  const { data } = await sb.rpc('tsg_channel_info', { p_chat: id }); const c = data?.[0];
  if (!c) { toast('Kanal topilmadi'); return; }
  await openChat(id, { id: null, name: c.title, username: c.cusername, color: 3, kind: 'channel', photo: c.photo, subs: c.subs, preview: true });
  $('comp').classList.add('hide');
}
async function joinChannel() {
  const id = S.chat?.id; const { error } = await sb.rpc('tsg_join', { p_chat: id });
  if (error) { toast('Obuna bo\'lib bo\'lmadi'); return; }
  S.chat.preview = false; S.chat.role = 'member'; setChannelBar(); toast('Obuna bo\'ldingiz'); await loadChats(); chatStatus();
}
async function leaveGroup(id, kind) {
  const ok = await askConfirm(kind === 'channel' ? 'Kanaldan chiqish' : 'Guruhdan chiqish', kind === 'channel' ? 'Obunani bekor qilasizmi?' : 'Guruhdan chiqsangiz, xabarlarni ko\'ra olmaysiz.', 'Chiqish', true);
  if (!ok) return false;
  const { error } = await sb.rpc('tsg_group_leave', { p_chat: id });
  if (error) { toast('Chiqib bo\'lmadi'); return false; }
  if (S.chat?.id === id) { closeInfo(); history.back(); }
  S.chats = S.chats.filter((x) => x.id !== id); renderChats(); toast(kind === 'channel' ? 'Obuna bekor qilindi' : 'Guruhdan chiqdingiz'); return true;
}
/* new group / channel */
function openNewMenu() {
  pickModal('Yangi', '', [['group', `${lic('users')}Yangi guruh`], ['channel', `${lic('mega')}Yangi kanal`], ['bot', `${lic('bot')}Bot Studio`]]).then((v) => {
    if (v === 'group') openCreate('group'); if (v === 'channel') openCreate('channel'); if (v === 'bot') { if (window.openBotStudio) window.openBotStudio(); else toast('Bot Studio tez orada'); }
  });
}
const CR = { kind: 'group', sel: new Map(), step: 1, photo: null };
function openCreate(kind) {
  Object.assign(CR, { kind, sel: new Map(), step: kind === 'group' ? 1 : 2, photo: null });
  renderCreate(); $('create').classList.remove('hide', 'closing');
}
function closeCreate() { $('create').classList.add('closing'); setTimeout(() => { $('create').classList.add('hide'); $('create').classList.remove('closing'); }, REDUCED ? 0 : 220); }
function contactList() {
  return S.chats.filter((c) => c.kind === 'direct' && c.other && c.other !== S.me.id && !c.i_blocked && !c.blocked_me)
    .map((c) => ({ id: c.other, name: c.name, username: c.username, color: c.color, last_seen: c.last_seen }));
}
function pickRows(list) {
  return list.map((p) => `<button class="row pk${CR.sel.has(p.id) ? ' on' : ''}" data-pick="${p.id}">${avatar(p)}<div class="mid"><div class="t1">${esc(p.name)}</div><div class="t2"><i>@${esc(p.username)}</i></div></div><span class="ck">${lic('tick')}</span></button>`).join('');
}
function renderCreate() {
  const box = $('createBox'); const g = CR.kind === 'group';
  if (CR.step === 1) {
    box.innerHTML = `<div class="crhd"><button class="ib" id="crX">${lic('x')}</button><b>${S.addTo ? 'A\'zo qo\'shish' : 'Yangi guruh'}</b><button class="crnext" id="crNext">${S.addTo ? 'Qo\'shish' : 'Keyingi'}</button></div>`
      + `<div class="chips" id="crChips">${[...CR.sel.values()].map((p) => `<span data-unpick="${p.id}">${esc(p.name)} ${lic('x')}</span>`).join('')}</div>`
      + `<label class="srch"><svg width="18" height="18"><use href="#i-search"/></svg><input id="crQ" placeholder="Ism yoki @foydalanuvchi" autocapitalize="off"></label>`
      + `<div class="sec">Kontaktlar</div><div id="crList">${pickRows(contactList().filter((p) => !S.addTo || !S.members.has(p.id)))}</div>`;
    $('crQ').oninput = async (e) => {
      const q = e.target.value.trim().replace(/^@/, '').toLowerCase().replace(/[%,()*\\\\]/g, '');
      if (q.length < 2) { $('crList').innerHTML = pickRows(contactList()); return; }
      const { data } = await sb.from('tsg_profiles').select('id,username,name,color,last_seen').or(`username.ilike.%${q}%,name.ilike.%${q}%`).neq('id', S.me.id).limit(20);
      CR.found = data || []; $('crList').innerHTML = pickRows(CR.found.filter((p) => !S.addTo || !S.members.has(p.id)));
    };
    return;
  }
  box.innerHTML = `<div class="crhd"><button class="ib" id="crBack">${lic(g ? 'back' : 'x')}</button><b>${g ? 'Yangi guruh' : 'Yangi kanal'}</b><button class="crnext" id="crMake">Yaratish</button></div>`
    + `<div class="crform"><button class="crph" id="crPh">${CR.photo ? `<img src="${URL.createObjectURL(CR.photo)}" alt="">` : lic('image')}</button>`
    + `<input class="inp" id="crTitle" maxlength="64" placeholder="${g ? 'Guruh nomi' : 'Kanal nomi'}" value="${esc(CR.title || '')}">`
    + `<textarea class="inp" id="crAbout" maxlength="255" rows="2" placeholder="Ta'rif (ixtiyoriy)">${esc(CR.about || '')}</textarea>`
    + (g ? '' : `<div class="crl">Ochiq havola (ixtiyoriy)</div><label class="cru"><span>@</span><input id="crUser" maxlength="32" placeholder="tsunami_mobile" autocapitalize="off" value="${esc(CR.user || '')}"></label><small class="crh">Havola bo'lsa, kanalni qidiruvdan topib obuna bo'lish mumkin. Bo'lmasa, faqat siz qo'shganlar ko'radi.</small>`)
    + (g ? `<div class="sec">${CR.sel.size} a'zo</div>${[...CR.sel.values()].map((p) => `<div class="row">${avatar(p)}<div class="mid"><div class="t1">${esc(p.name)}</div></div></div>`).join('')}` : '') + '</div>';
}
async function makeGroup() {
  const title = $('crTitle').value.trim(); if (!title) { toast('Nomini yozing'); $('crTitle').focus(); return; }
  const user = CR.kind === 'channel' ? ($('crUser').value.trim().toLowerCase().replace(/^@/, '')) : '';
  if (user && !/^[a-z0-9_]{4,32}$/.test(user)) { toast('Havola: 4–32 ta lotin harf, raqam yoki _'); return; }
  $('crMake').disabled = true;
  const { data: id, error } = await sb.rpc('tsg_create_group', { p_kind: CR.kind, p_title: title, p_members: [...CR.sel.keys()], p_username: user || null, p_about: $('crAbout').value.trim() || null });
  if (error) { $('crMake').disabled = false; toast(/unique|duplicate/i.test(error.message) ? 'Bu havola band, boshqasini yozing' : 'Yaratib bo\'lmadi'); return; }
  if (CR.photo) await setGroupPhoto(id, CR.photo, title);
  closeCreate(); await loadChats(); openChat(id);
}
async function setGroupPhoto(id, file, title) {
  const { blob } = await shrinkImage(file, 640);
  const path = `${id}/avatar-${Date.now()}.jpg`;
  const { error } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg' });
  if (error) { toast('Rasm yuklanmadi'); return; }
  await sb.rpc('tsg_group_update', { p_chat: id, p_title: title || null, p_about: null, p_photo: path, p_username: null });
}
/* group info */
async function openInfo() {
  const ch = S.chat; if (!ch || ch.kind === 'direct') return;
  const c = S.chats.find((x) => x.id === ch.id) || {};
  const { data: inf } = await sb.rpc('tsg_channel_info', { p_chat: ch.id }); const info = inf?.[0] || {};
  S.info = info;
  const adm = ['owner', 'admin'].includes(ch.role); const g = ch.kind === 'group';
  const mem = [...S.members.values()];
  $('infoBox').innerHTML = `<div class="crhd"><button class="ib" id="infX">${lic('back')}</button><b>${g ? 'Guruh' : 'Kanal'}</b>${adm ? '<button class="crnext" id="infEdit">Tahrirlash</button>' : '<span></span>'}</div>`
    + `<div class="infhead">${avatar({ name: info.title || ch.peer.name, color: c.color ?? 3, kind: ch.kind, photo: info.photo }, 'width:92px;height:92px;font-size:36px')}<b>${esc(info.title || ch.peer.name)}</b>`
    + `<small>${g ? `${info.subs || mem.length} a'zo · ${mem.filter((m) => isOnline(m.last_seen) || m.id === S.me.id).length} onlayn` : fmtSubs(info.subs)}</small>`
    + (info.about ? `<p>${linkify(info.about)}</p>` : '') + (info.cusername ? `<div class="inflink">${lic('link')}<span>tsunamigram/@${esc(info.cusername)}</span><button class="ib" id="infCopy">${lic('copy')}</button></div>` : '') + '</div>'
    + (adm && g ? `<button class="row infact" id="infAdd">${lic('plus')}<span>A'zo qo'shish</span></button>` : '')
    + `<div class="sec">${g ? 'A\'zolar' : 'Adminlar'}</div>`
    + mem.filter((m) => g || m.role !== 'member').map((m) => `<button class="row" data-mem="${m.id}">${avatar(m)}<div class="mid"><div class="t1">${esc(m.id === S.me.id ? m.name + ' (siz)' : m.name)}<span class="role">${m.role === 'owner' ? 'ega' : m.role === 'admin' ? 'admin' : ''}</span></div><div class="t2"><i>${m.id === S.me.id ? 'onlayn' : statusText(m)}</i></div></div></button>`).join('')
    + `<button class="row infact danger" id="infLeave">${lic('back')}<span>${g ? 'Guruhdan chiqish' : 'Kanaldan chiqish'}</span></button>`;
  hydrate($('infoBox'));
  $('info').classList.remove('hide', 'closing');
}
function closeInfo() { S.studio = false; S.profile = false; if ($('info').classList.contains('hide')) return; $('info').classList.add('closing'); setTimeout(() => { $('info').classList.add('hide'); $('info').classList.remove('closing'); }, REDUCED ? 0 : 220); }
async function memberAction(uid) {
  const ch = S.chat; const m = S.members.get(uid); if (!m || uid === S.me.id) return;
  const items = [['msg', `${lic('chat')}Xabar yozish`]];
  if (ch.role === 'owner') items.push(m.role === 'admin' ? ['demote', `${lic('users')}Adminlikdan olish`] : ['promote', `${lic('star')}Admin qilish`]);
  if (ch.role === 'owner' || (ch.role === 'admin' && m.role === 'member')) items.push(['kick', `${lic('trash')}${ch.kind === 'group' ? 'Guruhdan chiqarish' : 'Kanaldan chiqarish'}`, 'danger']);
  const v = await pickModal(m.name, '@' + m.username, items); if (!v) return;
  if (v === 'msg') { closeInfo(); openChatWith(uid); return; }
  if (v === 'promote' || v === 'demote') { const { error } = await sb.rpc('tsg_group_role', { p_chat: ch.id, p_user: uid, p_role: v === 'promote' ? 'admin' : 'member' }); if (error) toast('Bo\'lmadi'); }
  if (v === 'kick') { if (!(await askConfirm('Chiqarish', `${m.name} chiqarilsinmi?`, 'Chiqarish', true))) return; const { error } = await sb.rpc('tsg_group_remove', { p_chat: ch.id, p_user: uid }); if (error) toast('Bo\'lmadi'); }
  await loadMembers(ch.id); openInfo();
}
async function editInfo() {
  const ch = S.chat; const i = S.info || {};
  openModal(`<h3>Tahrirlash</h3><div class="edinfo"><button class="crph" id="eiPh">${lic('image')}</button><input class="inp" id="eiT" maxlength="64" value="${esc(i.title || '')}" placeholder="Nomi">`
    + `<textarea class="inp" id="eiA" rows="2" maxlength="255" placeholder="Ta'rif">${esc(i.about || '')}</textarea>`
    + (ch.kind === 'channel' ? `<label class="cru"><span>@</span><input id="eiU" maxlength="32" value="${esc(i.cusername || '')}" placeholder="ochiq havola"></label>` : '')
    + `</div><div class="acts"><button class="ghost" data-r="0">Bekor</button><button class="btn" data-r="1">Saqlash</button></div>`);
  let photo = null;
  $('eiPh').onclick = () => { $('grpIn').onchange = (e) => { photo = e.target.files[0]; e.target.value = ''; if (photo) $('eiPh').innerHTML = `<img src="${URL.createObjectURL(photo)}" alt="">`; }; $('grpIn').click(); };
  $('dlg').onclick = async (e) => {
    const b = e.target.closest('[data-r]'); if (!b) return;
    if (b.dataset.r === '0') { closeModal(); return; }
    const u = ch.kind === 'channel' ? $('eiU').value.trim().toLowerCase().replace(/^@/, '') : null;
    if (u && !/^[a-z0-9_]{4,32}$/.test(u)) { toast('Havola: 4–32 ta lotin harf, raqam yoki _'); return; }
    closeModal();
    let path = null;
    if (photo) { const { blob } = await shrinkImage(photo, 640); path = `${ch.id}/avatar-${Date.now()}.jpg`; const up = await sb.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg' }); if (up.error) { toast('Rasm yuklanmadi'); path = null; } }
    const { error } = await sb.rpc('tsg_group_update', { p_chat: ch.id, p_title: $('eiT').value.trim(), p_about: $('eiA').value.trim(), p_photo: path, p_username: u });
    if (error) { toast(/unique|duplicate/i.test(error.message) ? 'Bu havola band' : 'Saqlab bo\'lmadi'); return; }
    toast('Saqlandi'); await loadChats();
    const c = S.chats.find((x) => x.id === ch.id); if (c) { S.chat.peer = { ...S.chat.peer, name: c.name, photo: c.photo }; $('cName').textContent = chatTitle(c); $('cAv').outerHTML = avatar({ ...S.chat.peer, kind: c.kind }, 'width:40px;height:40px;font-size:16px').replace('<div class="av', '<div id="cAv" class="av'); hydrate($('chat').querySelector('.top')); }
    openInfo();
  };
}
function bindGroups() {
  $('create').onclick = async (e) => {
    if (e.target.closest('#crX')) { S.addTo = null; closeCreate(); return; }
    if (e.target.closest('#crBack')) { if (CR.kind === 'group') { CR.title = $('crTitle').value; CR.about = $('crAbout').value; CR.step = 1; renderCreate(); } else closeCreate(); return; }
    const pk = e.target.closest('[data-pick]');
    if (pk) {
      const id = pk.dataset.pick; const p = [...contactList(), ...(CR.found || [])].find((x) => x.id === id);
      if (CR.sel.has(id)) CR.sel.delete(id); else if (p) CR.sel.set(id, p);
      pk.classList.toggle('on', CR.sel.has(id));
      $('crChips').innerHTML = [...CR.sel.values()].map((x) => `<span data-unpick="${x.id}">${esc(x.name)} ${lic('x')}</span>`).join(''); return;
    }
    const up = e.target.closest('[data-unpick]'); if (up) { CR.sel.delete(up.dataset.unpick); renderCreate(); return; }
    if (e.target.closest('#crNext')) {
      if (S.addTo) {
        if (!CR.sel.size) { toast('Kamida bitta odam tanlang'); return; }
        const { error } = await sb.rpc('tsg_group_add', { p_chat: S.addTo, p_users: [...CR.sel.keys()] });
        S.addTo = null; closeCreate(); if (error) { toast('Qo\'shib bo\'lmadi'); return; }
        toast('Qo\'shildi'); await loadMembers(S.chat.id); openInfo(); return;
      }
      CR.step = 2; renderCreate(); setTimeout(() => $('crTitle')?.focus(), 80); return;
    }
    if (e.target.closest('#crPh')) { CR.title = $('crTitle').value; CR.about = $('crAbout').value; CR.user = $('crUser')?.value; $('grpIn').onchange = (ev) => { CR.photo = ev.target.files[0] || CR.photo; ev.target.value = ''; renderCreate(); }; $('grpIn').click(); return; }
    if (e.target.closest('#crMake')) makeGroup();
  };
  $('info').onclick = (e) => {
    if (S.profile) {
      if (e.target.closest('#prX')) { closeInfo(); return; }
      if (e.target.closest('#prMore')) { profileAction('rename'); return; }
      const pa = e.target.closest('[data-pa]'); if (pa) { profileAction(pa.dataset.pa); return; }
      const pm = e.target.closest('[data-pm]'); if (pm) { closeInfo(); setTimeout(() => { const el = $('msgs').querySelector(`[data-k="${pm.dataset.pm}"]`); el?.querySelector('img,video')?.click(); }, 260); }
      return;
    }
    if (e.target.closest('#infX')) { closeInfo(); return; }
    if (e.target.closest('#infEdit')) { editInfo(); return; }
    if (e.target.closest('#infAdd')) { S.addTo = S.chat.id; Object.assign(CR, { kind: 'group', sel: new Map(), step: 1 }); renderCreate(); $('create').classList.remove('hide', 'closing'); return; }
    if (e.target.closest('#infLeave')) { leaveGroup(S.chat.id, S.chat.kind); return; }
    if (e.target.closest('#infCopy')) { navigator.clipboard?.writeText(`${location.origin}${location.pathname}?c=${S.info?.cusername}`).then(() => toast('Havola nusxalandi')); return; }
    const m = e.target.closest('[data-mem]'); if (m) memberAction(m.dataset.mem);
  };
  $('chbar').onclick = (e) => { if (e.target.closest('#chJoin')) joinChannel(); if (e.target.closest('#chLeave')) leaveGroup(S.chat.id, 'channel'); };
  document.querySelector('#chat .chead').onclick = () => { if (S.chat?.kind !== 'direct') openInfo(); else openProfile(); };
  $('cAv').parentElement.addEventListener('click', (e) => { if (!e.target.closest('#cAv')) return; if (S.chat?.kind !== 'direct') openInfo(); else openProfile(); });
}

/* mini browser */
const NOFRAME = /(^|\.)(google\.[a-z.]+|gmail\.com|facebook\.com|instagram\.com|x\.com|twitter\.com|t\.me|telegram\.org|linkedin\.com|github\.com|whatsapp\.com|apple\.com|icloud\.com|microsoft\.com|live\.com|amazon\.[a-z.]+|paypal\.com|click\.uz|payme\.uz|uzum\.uz|my\.gov\.uz|reddit\.com|tiktok\.com|netflix\.com|spotify\.com|claude\.ai|openai\.com|chatgpt\.com|wikipedia\.org)$/i;
const BR = { depth: 0, fwd: 0, nav: '', url: '' };
function ytEmbed(u) {
  const m = u.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/i);
  return m ? `https://www.youtube.com/embed/${m[1]}?autoplay=1&playsinline=1&rel=0` : null;
}
function openExternal(u) { const a2 = document.createElement('a'); a2.href = u; a2.target = '_blank'; a2.rel = 'noopener'; a2.click(); }
function openBrowser(url) {
  let u; try { u = new URL(url); } catch (e) { return; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') { openExternal(url); return; }
  const yt = ytEmbed(url);
  if (!yt && (u.protocol === 'http:' || NOFRAME.test(u.hostname))) { openExternal(url); return; }
  BR.depth = 0; BR.fwd = 0; BR.nav = ''; BR.url = url; BR.loads = 0;
  $('brHost').innerHTML = `${u.protocol === 'https:' ? lic('lock', 'tiny') : ''}${esc(u.hostname.replace(/^www\./, ''))}`;
  $('brTitle').textContent = yt ? 'YouTube' : (u.pathname.length > 1 ? decodeURIComponent(u.pathname.split('/').filter(Boolean).pop() || u.hostname).replace(/[-_]/g, ' ').slice(0, 60) : u.hostname.replace(/^www\./, ''));
  $('brHint').classList.add('hide'); $('brProg').className = 'brprog run';
  newFrame(yt || url);
  $('browser').classList.remove('hide', 'closing'); brButtons();
  history.pushState({ ...(history.state || {}), br: 1 }, '');
  clearTimeout(BR.hintT); BR.hintT = setTimeout(() => $('brHint').classList.remove('hide'), 7000);
}
function closeBrowser(fromPop) {
  $('browser').classList.add('closing');
  setTimeout(() => { $('browser').classList.add('hide'); $('browser').classList.remove('closing'); $('brFrame')?.remove(); }, REDUCED ? 0 : 240);
  const back = BR.depth + (fromPop === true ? 0 : 1); BR.depth = 0; BR.fwd = 0; if (back > 0) { BR.ignore = 1; history.go(-back); }
}
function brButtons() { $('brBack').disabled = BR.depth <= 0; $('brFwd').disabled = BR.fwd <= 0; }
function newFrame(src) {
  $('brFrame')?.remove();
  const fr = document.createElement('iframe'); fr.id = 'brFrame'; fr.title = 'Sahifa'; fr.referrerPolicy = 'strict-origin-when-cross-origin';
  fr.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-presentation');
  fr.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media'; fr.allowFullscreen = true;
  fr.addEventListener('load', onFrameLoad); fr.src = src;
  $('brWrap').prepend(fr);
}
function onFrameLoad() {
  {
    if ($('browser').classList.contains('hide')) return;
    BR.loads++;
    if (BR.nav === 'back') { BR.depth--; BR.fwd++; } else if (BR.nav === 'fwd') { BR.depth++; BR.fwd--; } else if (BR.nav === 'reload') { /* same */ } else if (BR.loads > 1) { BR.depth++; BR.fwd = 0; }
    BR.nav = ''; $('brProg').className = 'brprog done'; brButtons();
    clearTimeout(BR.hintT); $('brHint').classList.add('hide');
  }
}
function bindBrowser() {
  $('brX').onclick = () => closeBrowser();
  $('brBack').onclick = () => { if (BR.depth > 0) { BR.nav = 'back'; $('brProg').className = 'brprog run'; history.back(); } };
  $('brFwd').onclick = () => { if (BR.fwd > 0) { BR.nav = 'fwd'; $('brProg').className = 'brprog run'; history.forward(); } };
  $('brReload').onclick = () => { const back = BR.depth; BR.depth = 0; BR.fwd = 0; BR.loads = 0; if (back > 0) { BR.ignore = 1; history.go(-back); } $('brProg').className = 'brprog run'; newFrame(ytEmbed(BR.url) || BR.url); brButtons(); };
  $('brExt').onclick = () => openExternal(BR.url);
  $('brHintGo').onclick = () => openExternal(BR.url);
  $('brShare').onclick = () => { if (navigator.share) navigator.share({ url: BR.url }).catch(() => {}); else navigator.clipboard?.writeText(BR.url).then(() => toast('Havola nusxalandi')); };
  document.addEventListener('click', (e) => {
    const l = e.target.closest('a.lnk'); if (!l) return;
    e.preventDefault(); e.stopPropagation(); openBrowser(l.href);
  }, true);
}

/* bot studio */
const BOT_API = `${SUPABASE_URL}/rest/v1/rpc/tsg_bot_api`;
function botDoc(token, chatHint) {
  const t = token || 'TOKEN';
  return `<div class="bdoc"><b>Bot API</b><p>Har qanday dasturdan (Python, Node.js, Apps Script…) shu manzilga POST so'rov yuboring:</p>`
    + `<pre>${esc(`POST ${BOT_API}
apikey: ${SUPABASE_KEY}
Content-Type: application/json

{"p_token": "${t}",
 "p_method": "sendMessage",
 "p_params": {"chat_id": "${chatHint || 'CHAT_ID'}",
   "text": "Salom!",
   "reply_markup": {"inline_keyboard":
     [[{"text": "Narxlar", "callback_data": "narx"}]]}}}`)}</pre>`
    + `<p>Usullar: <code>getMe</code>, <code>getUpdates</code> (offset bilan), <code>sendMessage</code>, <code>editMessageText</code>, <code>setWebhook</code> (https), <code>deleteWebhook</code>. Kelgan xabarlarning <code>chat.id</code> qiymati — javob yuboriladigan chat.</p></div>`;
}
async function openBotStudio() {
  const { data, error } = await sb.rpc('tsg_my_bots');
  if (error) { toast('Bot Studio ochilmadi'); return; }
  S.myBots = data || [];
  $('infoBox').innerHTML = `<div class="crhd"><button class="ib" id="bsX">${lic('back')}</button><b>Bot Studio</b><span></span></div>`
    + `<div class="bshero">${lic('bot')}<b>O'z botingizni yarating</b><small>Bot xabarlarga javob beradi, tugmalar ko'rsatadi, guruh va kanallarda ishlaydi.</small></div>`
    + `<button class="row infact" id="bsNew">${lic('plus')}<span>Yangi bot</span></button>`
    + (S.myBots.length ? '<div class="sec">Mening botlarim</div>' + S.myBots.map((b) => `<button class="row" data-bot="${b.id}">${avatar({ name: b.name, color: 2 })}<div class="mid"><div class="t1"><b class="tn">${lic('bot', 'kic')}${esc(b.name)}</b></div><div class="t2"><i>@${esc(b.username)}${b.webhook ? ' · webhook' : ''}</i></div></div></button>`).join('') : '')
    + botDoc();
  $('info').classList.remove('hide', 'closing'); S.studio = true;
}
window.openBotStudio = openBotStudio;
function newBotForm() {
  $('infoBox').innerHTML = `<div class="crhd"><button class="ib" id="bsBack">${lic('back')}</button><b>Yangi bot</b><button class="crnext" id="bsMake">Yaratish</button></div>`
    + `<div class="crform"><div class="crl">Bot nomi</div><input class="inp" id="bnName" maxlength="40" placeholder="Narx yordamchisi">`
    + `<div class="crl">Foydalanuvchi nomi (oxiri _bot)</div><label class="cru"><span>@</span><input id="bnUser" maxlength="24" placeholder="tsunami_narx_bot" autocapitalize="off"></label>`
    + `<div class="crl">Ta'rif</div><textarea class="inp" id="bnAbout" rows="2" maxlength="255" placeholder="Tovar narxini aytib beradi"></textarea></div>`;
  setTimeout(() => $('bnName').focus(), 80);
}
function showToken(b, token) {
  $('infoBox').innerHTML = `<div class="crhd"><button class="ib" id="bsBack">${lic('back')}</button><b>${esc(b.name)}</b><span></span></div>`
    + `<div class="crform"><div class="tokbox"><b>${lic('tick')} Tayyor — @${esc(b.username)}</b><small>Token (hech kimga bermang, faqat hozir ko'rsatiladi):</small><code id="tokTxt">${esc(token)}</code><button class="btn" id="tokCopy">${lic('copy')} Tokenni nusxalash</button></div>`
    + `<button class="btn ghostbtn" data-botchat="${b.id}">Bot bilan chatni ochish</button></div>` + botDoc(token);
}
async function botManage(id) {
  const b = S.myBots.find((x) => x.id === id); if (!b) return;
  const v = await pickModal(b.name, '@' + b.username, [['chat', `${lic('chat')}Bot bilan chat`], ['edit', `${lic('pen')}Nomi, ta'rif, webhook`], ['token', `${lic('lock')}Yangi token olish`], ['del', `${lic('trash')}Botni o'chirish`, 'danger']]);
  if (v === 'chat') { closeInfo(); openChatWith(b.id); }
  if (v === 'token') {
    if (!(await askConfirm('Yangi token', 'Eski token darhol ishlamay qoladi.', 'Yangilash'))) return;
    const { data, error } = await sb.rpc('tsg_bot_reset', { p_bot: id }); if (error) { toast('Bo\'lmadi'); return; } showToken(b, data);
  }
  if (v === 'edit') {
    openModal(`<h3>${esc(b.name)}</h3><div class="edinfo"><input class="inp" id="beN" maxlength="40" value="${esc(b.name)}"><textarea class="inp" id="beA" rows="2" maxlength="255" placeholder="Ta'rif">${esc(b.about || '')}</textarea><input class="inp" id="beW" placeholder="Webhook (https://…) — ixtiyoriy" value="${esc(b.webhook || '')}"></div><div class="acts"><button class="ghost" data-r="0">Bekor</button><button class="btn" data-r="1">Saqlash</button></div>`);
    $('dlg').onclick = async (e) => {
      const r = e.target.closest('[data-r]'); if (!r) return; if (r.dataset.r === '0') { closeModal(); return; }
      const w = $('beW').value.trim(); if (w && !/^https:\/\//.test(w)) { toast('Webhook https:// bilan boshlanishi kerak'); return; }
      closeModal(); const { error } = await sb.rpc('tsg_bot_edit', { p_bot: id, p_name: $('beN').value, p_about: $('beA').value, p_webhook: w });
      toast(error ? 'Saqlab bo\'lmadi' : 'Saqlandi'); openBotStudio();
    };
  }
  if (v === 'del') {
    if (!(await askConfirm('Botni o\'chirish', `@${b.username} o'chiriladi, token ishlamay qoladi. Eski xabarlar saqlanadi.`, 'O\'chirish', true))) return;
    const { error } = await sb.rpc('tsg_bot_delete', { p_bot: id }); toast(error ? 'Bo\'lmadi' : 'Bot o\'chirildi'); openBotStudio();
  }
}
function bindBots() {
  $('info').addEventListener('click', async (e) => {
    if (!S.studio) return;
    if (e.target.closest('#bsX')) { S.studio = false; closeInfo(); e.stopImmediatePropagation(); return; }
    if (e.target.closest('#bsBack')) { openBotStudio(); e.stopImmediatePropagation(); return; }
    if (e.target.closest('#bsNew')) { newBotForm(); return; }
    const bt = e.target.closest('[data-bot]'); if (bt) { botManage(bt.dataset.bot); return; }
    const bc = e.target.closest('[data-botchat]'); if (bc) { S.studio = false; closeInfo(); const { data: id } = await sb.rpc('tsg_open_chat', { p_other: bc.dataset.botchat }); await loadChats(); openChat(id); return; }
    if (e.target.closest('#tokCopy')) { navigator.clipboard?.writeText($('tokTxt').textContent).then(() => toast('Token nusxalandi')); return; }
    if (e.target.closest('#bsMake')) {
      const name = $('bnName').value.trim(); let u = $('bnUser').value.trim().toLowerCase().replace(/^@/, '');
      if (!name) { toast('Bot nomini yozing'); return; }
      if (!/^[a-z0-9_]{3,24}$/.test(u) || !u.endsWith('_bot')) { toast('Foydalanuvchi nomi: lotin harf/raqam, oxiri _bot'); return; }
      $('bsMake').disabled = true;
      const { data, error } = await sb.rpc('tsg_bot_create', { p_name: name, p_username: u, p_about: $('bnAbout').value.trim() || null });
      if (error) { $('bsMake').disabled = false; toast(/unique|duplicate/i.test(error.message) ? 'Bu nom band, boshqasini yozing' : /limit/.test(error.message) ? '20 tadan ortiq bot bo\'lmaydi' : 'Yaratib bo\'lmadi'); return; }
      S.myBots.unshift({ id: data.id, name, username: data.username }); showToken({ id: data.id, name, username: data.username }, data.token);
    }
  }, true);
  $('botStart').onclick = () => { $('botStart').classList.add('hide'); $('comp').classList.remove('hide'); sendMessage('text', '/start'); };
}

/* ===== user profile ===== */
async function openProfile() {
  const ch = S.chat; if (!ch || ch.kind !== 'direct' || ch.isSaved) return;
  const c = S.chats.find((x) => x.id === ch.id) || {};
  const uid = c.other || ch.peer.id;
  const { data: p } = await sb.from('tsg_profiles').select('id,name,username,color,last_seen,is_bot').eq('id', uid).maybeSingle();
  const prof = p || { name: ch.peer.name, username: ch.peer.username, color: ch.peer.color };
  const about = '';
  const media = S.msgs.filter((m) => alive(m) && (m.kind === 'photo' || m.kind === 'video') && m.media_path).slice(-30).reverse();
  const files = S.msgs.filter((m) => alive(m) && m.kind === 'file').length;
  const voices = S.msgs.filter((m) => alive(m) && (m.kind === 'voice' || m.kind === 'square')).length;
  const canCall = !prof.is_bot && !c.i_blocked && !!window.RTCPeerConnection;
  const st = prof.is_bot ? 'bot' : c.i_blocked ? 'bloklangan' : statusText({ ...prof, last_seen: c.last_seen ?? prof.last_seen });
  $('infoBox').innerHTML = `<div class="crhd"><button class="ib" id="prX">${lic('back')}</button><b>Profil</b><button class="ib" id="prMore">${lic('more')}</button></div>`
    + `<div class="infhead prof">${avatar({ ...prof, last_seen: c.i_blocked ? null : prof.last_seen }, 'width:104px;height:104px;font-size:42px')}`
    + `<b>${esc(chatTitle(c.id ? c : { name: prof.name }))}</b><small class="${!prof.is_bot && isOnline(prof.last_seen) && !c.i_blocked ? 'onl' : ''}">${st}</small></div>`
    + `<div class="pacts"><button data-pa="msg">${lic('chat')}<span>Xabar</span></button>`
    + (canCall ? `<button data-pa="call">${lic('call')}<span>Qo'ng'iroq</span></button><button data-pa="video">${lic('video')}<span>Video</span></button>` : '')
    + `<button data-pa="search">${lic('search')}<span>Qidirish</span></button></div>`
    + `<div class="card pcard"><button class="pit" data-pa="copy"><small>Foydalanuvchi nomi</small><b>@${esc(prof.username || '')}</b>${lic('copy')}</button>`
    + (c.alias ? `<div class="pit"><small>Asl ismi</small><b>${esc(prof.name)}</b></div>` : '')
    + (about ? `<div class="pit"><small>Ta'rif</small><b class="ab">${linkify(about)}</b></div>` : '') + '</div>'
    + `<div class="sec">Media va fayllar</div>`
    + (media.length ? `<div class="pgrid">${media.map((m) => `<button class="pgi" data-pm="${m.id}">${m.kind === 'video' ? `<span class="vbadge">${lic('video', 'tiny')}</span>${m.meta?.poster ? `<img src="${esc(m.meta.poster)}" alt="">` : '<i class="pvph"></i>'}` : `<img data-path="${esc(m.media_path)}" alt="">`}</button>`).join('')}</div>` : '<div class="pnone">Hali rasm yoki video yo\'q</div>')
    + `<div class="card pcard"><div class="pit row2">${lic('clip')}<span>Fayllar</span><em>${files}</em></div><div class="pit row2">${lic('mic')}<span>Ovozli va video xabarlar</span><em>${voices}</em></div></div>`
    + `<div class="card pcard"><button class="pit row2" data-pa="rename">${lic('pen')}<span>Nomini o'zgartirish</span></button>`
    + `<button class="pit row2" data-pa="wall">${lic('image')}<span>Chat foni</span></button>`
    + `<button class="pit row2" data-pa="${c.hidden ? 'unhide' : 'hide'}">${lic(c.hidden ? 'eye' : 'eyeoff')}<span>${c.hidden ? 'Yashirishdan chiqarish' : 'Yashirish'}</span></button>`
    + `<button class="pit row2 danger" data-pa="${c.i_blocked ? 'unblock' : 'block'}">${lic('block')}<span>${c.i_blocked ? 'Blokdan chiqarish' : 'Bloklash'}</span></button></div>`;
  hydrateProfile();
  $('info').classList.remove('hide', 'closing'); S.profile = true;
}
function hydrateProfile() { hydrate($('infoBox')); }
async function profileAction(a) {
  const c = S.chats.find((x) => x.id === S.chat?.id);
  if (a === 'msg') { closeInfo(); return; }
  if (a === 'call' || a === 'video') { closeInfo(); setTimeout(() => startCall(a === 'video'), 250); return; }
  if (a === 'search') { closeInfo(); setTimeout(openMsgSearch, 250); return; }
  if (a === 'copy') { const u = $('infoBox').querySelector('[data-pa="copy"] b')?.textContent; navigator.clipboard?.writeText(u || '').then(() => toast('Nusxalandi')); return; }
  if (a === 'wall') { closeInfo(); setTimeout(openWallPicker, 250); return; }
  if (!c) return;
  S.ctx = { c, row: document.createElement('div'), lift: document.createElement('div') };
  await ctxAction(a === 'unblock' ? 'unblock' : a);
  setTimeout(() => { if (S.chat) { const n = S.chats.find((x) => x.id === S.chat.id); if (n) $('cName').textContent = chatTitle(n); chatStatus(); openProfile(); } }, 700);
}

/* ===== calls ===== */
const CALL = { active: false };
let ICE = null;
async function iceServers() {
  if (ICE && Date.now() - ICE.at < 3600e3) return ICE.list;
  try {
    const { data, error } = await sb.functions.invoke('tsg-turn', { body: {} });
    if (error || !data?.iceServers) throw error || new Error('no ice');
    ICE = { at: Date.now(), list: data.iceServers }; return ICE.list;
  } catch (e) { return [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }]; }
}
function waitIce(pc, ms = 3500) {
  return new Promise((res) => {
    if (pc.iceGatheringState === 'complete') { res(); return; }
    const t = setTimeout(res, ms);
    pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } });
  });
}
/* tones */
let AC = null;
function tone(kind) {
  stopTone();
  try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); AC.resume?.(); } catch (e) { return; }
  const g = AC.createGain(); g.gain.value = 0; g.connect(AC.destination);
  const o1 = AC.createOscillator(); const o2 = AC.createOscillator();
  o1.frequency.value = kind === 'ring' ? 523 : 425; o2.frequency.value = kind === 'ring' ? 659 : 425;
  o1.connect(g); o2.connect(g); o1.start(); o2.start();
  const beat = () => {
    const t = AC.currentTime;
    if (kind === 'ring') { [0, 0.25, 0.5, 0.75].forEach((d, i) => { g.gain.setValueAtTime(0.12, t + d); g.gain.setValueAtTime(0, t + d + 0.18); o1.frequency.setValueAtTime(i % 2 ? 784 : 523, t + d); }); }
    else { g.gain.setValueAtTime(0.08, t); g.gain.setValueAtTime(0, t + 1); }
  };
  beat(); const iv = setInterval(beat, kind === 'ring' ? 2200 : 4000);
  if (kind === 'ring') { navigator.vibrate?.([500, 300, 500, 1000]); CALL.vib = setInterval(() => navigator.vibrate?.([500, 300, 500, 1000]), 2300); }
  CALL.tone = { o1, o2, g, iv };
}
function stopTone() {
  const t = CALL.tone; if (t) { clearInterval(t.iv); try { t.o1.stop(); t.o2.stop(); t.g.disconnect(); } catch (e) { /* ignore */ } CALL.tone = null; }
  clearInterval(CALL.vib); navigator.vibrate?.(0);
}
function callBubble(m) {
  const mt = m.meta || {}; const me = m.sender === S.me.id; const st = mt.status;
  const label = st === 'ended' ? `${me ? 'Chiquvchi' : 'Kiruvchi'}${mt.video ? ' video' : ''} qo'ng'iroq`
    : st === 'declined' ? (me ? 'Rad etildi' : 'Siz rad etdingiz') : st === 'busy' ? 'Band edi' : st === 'failed' ? 'Ulanmadi'
    : (me ? 'Javob berilmadi' : 'O\'tkazib yuborilgan qo\'ng\'iroq');
  const bad = st !== 'ended';
  return `<div class="m${me ? ' me' : ''} callm" data-k="${m.id}"><button class="callb" data-recall="${mt.video ? 1 : 0}"><span class="cic${bad ? ' bad' : ''}">${lic(mt.video ? 'video' : 'call')}</span><span class="ctx"><b>${label}</b><small>${lic(me ? 'arrowup' : 'arrowdown', 'tiny')}${hhmm(m.created_at)}${st === 'ended' && mt.dur ? ' · ' + fmtDur(mt.dur) : ''}</small></span></button></div>`;
}
function callUI(mode, k) {
  const el = $('call'); el.classList.remove('hide', 'closing'); el.dataset.mode = mode; el.classList.toggle('isvideo', !!CALL.video);
  const p = CALL.peer || {};
  $('callAv').innerHTML = avatar({ name: p.name, color: p.color, photo: p.photo }, 'width:120px;height:120px;font-size:46px');
  $('callName').textContent = p.name || 'TsunamiGram';
  $('callSt').textContent = k || '';
}
/* kamera: telefon sensori yotiq (16:9) — 1280x720 so'raymiz, telefon tik ushlanganda o'zi buradi; tik o'lcham so'ralsa iPhone kesib, 2x yaqinlashtiradi */
const CAMV = (facing) => ({ facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 }, resizeMode: 'none' });
/* suhbatdosh videosi: yo'nalish ekranga mos bo'lsa to'ldiradi, mos bo'lmasa to'liq ko'rsatadi; bosib almashtirish mumkin */
let RVFIT = null;
function fitRemote() {
  const v = $('rv'); if (!v || !v.videoWidth) return;
  const same = (v.videoWidth > v.videoHeight) === (innerWidth > innerHeight);
  v.style.objectFit = RVFIT || (same ? 'cover' : 'contain');
}
function setCallSt(t) { $('callSt').textContent = t; }
function closeCallUI(msg) {
  stopTone(); clearInterval(CALL.timer); clearTimeout(CALL.timeout);
  try { CALL.pc?.close(); } catch (e) { /* ignore */ }
  CALL.local?.getTracks().forEach((t) => t.stop());
  CALL.wake?.release?.().catch(() => {});
  if (msg) setCallSt(msg);
  const el = $('call');
  setTimeout(() => { el.classList.add('closing'); setTimeout(() => { el.classList.add('hide'); el.classList.remove('closing'); $('rv').srcObject = null; $('lv').srcObject = null; $('ra').srcObject = null; }, 260); }, msg ? 1200 : 0);
  Object.assign(CALL, { active: false, pc: null, local: null, id: null, incoming: null, connected: false });
}
async function getMedia(video, facing = 'user') {
  return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: video ? CAMV(facing) : false });
}
function makePc(list) {
  const pc = new RTCPeerConnection({ iceServers: list });
  pc.ontrack = (e) => {
    const s = e.streams[0]; $('ra').srcObject = s; if (CALL.video) $('rv').srcObject = s;
    $('ra').play?.().catch(() => {});
  };
  pc.onconnectionstatechange = () => {
    const st = pc.connectionState;
    if (st === 'connected' && !CALL.connected) {
      CALL.connected = true; stopTone(); CALL.t0 = Date.now(); clearTimeout(CALL.timeout);
      $('call').dataset.mode = 'live'; setCallSt('0:00');
      CALL.timer = setInterval(() => setCallSt(fmtDur((Date.now() - CALL.t0) / 1000)), 1000);
      navigator.wakeLock?.request('screen').then((w) => { CALL.wake = w; }).catch(() => {});
    }
    if (st === 'failed') { endCall('failed'); }
    if (st === 'disconnected') { clearTimeout(CALL.dropT); CALL.dropT = setTimeout(() => { if (pc.connectionState === 'disconnected') endCall('ended'); }, 9000); }
  };
  return pc;
}
function attachLocal() { if (CALL.video) { $('lv').srcObject = CALL.local; } }
async function startCall(video) {
  if (CALL.active || !S.chat || S.chat.kind !== 'direct') return;
  const c = S.chats.find((x) => x.id === S.chat.id); if (c?.i_blocked) { toast('Avval blokdan chiqaring'); return; }
  Object.assign(CALL, { active: true, video, role: 'caller', chat: S.chat.id, peer: { name: c ? chatTitle(c) : S.chat.peer.name, color: S.chat.peer.color }, connected: false });
  callUI('out', 'Ulanmoqda…');
  try { CALL.local = await getMedia(video); } catch (e) { closeCallUI(video ? 'Kamera yoki mikrofonga ruxsat berilmadi' : 'Mikrofonga ruxsat berilmadi'); return; }
  attachLocal();
  const pc = makePc(await iceServers()); CALL.pc = pc;
  CALL.local.getTracks().forEach((t) => pc.addTrack(t, CALL.local));
  await pc.setLocalDescription(await pc.createOffer()); await waitIce(pc);
  if (!CALL.active) return;
  const { data: id, error } = await sb.rpc('tsg_call_start', { p_chat: CALL.chat, p_video: video, p_offer: pc.localDescription.sdp });
  if (error) { closeCallUI('Qo\'ng\'iroq qilib bo\'lmadi'); return; }
  CALL.id = id; setCallSt('Jiringlamoqda…'); tone('back');
  CALL.timeout = setTimeout(() => endCall('missed', 'Javob bermadi'), 45000);
}
async function onCallRow(ev, k) {
  if (!k?.id) return;
  if (ev === 'INSERT' && k.callee === S.me.id && k.status === 'ringing') { showIncoming(k); return; }
  if (CALL.id !== k.id && CALL.incoming?.id !== k.id) return;
  if (ev === 'UPDATE' && k.status === 'answered' && CALL.role === 'caller' && k.answer && CALL.pc && !CALL.pc.currentRemoteDescription) {
    setCallSt('Ulanmoqda…'); stopTone();
    try { await CALL.pc.setRemoteDescription({ type: 'answer', sdp: k.answer }); } catch (e) { endCall('failed'); }
    return;
  }
  if (ev === 'UPDATE' && !['ringing', 'answered'].includes(k.status) && CALL.active) {
    const msg = { declined: 'Rad etildi', busy: 'Band', missed: CALL.role === 'callee' ? 'O\'tkazib yuborildi' : 'Javob bermadi', failed: 'Ulanmadi' }[k.status] || 'Qo\'ng\'iroq tugadi';
    closeCallUI(msg);
  }
}
async function openIncomingById(id) {
  const { data: k } = await sb.from('tsg_calls').select('*').eq('id', id).maybeSingle();
  if (!k || k.callee !== S.me.id) return;
  if (k.status !== 'ringing' || Date.now() - new Date(k.started_at).getTime() > 50000) { toast('Qo\'ng\'iroq tugagan'); openChat(k.chat_id); return; }
  showIncoming(k);
}
async function showIncoming(k) {
  if (CALL.active) { if (CALL.incoming?.id !== k.id && CALL.id !== k.id) sb.rpc('tsg_call_end', { p_id: k.id, p_status: 'busy' }); return; }
  if (!S.chats.some((x) => x.id === k.chat_id)) await loadChats();
  const c = S.chats.find((x) => x.id === k.chat_id);
  const secret = c?.hidden && !S.hiddenUnlocked;
  Object.assign(CALL, { active: true, video: k.video, role: 'callee', chat: k.chat_id, incoming: k, id: k.id, connected: false,
    peer: secret ? { name: 'TsunamiGram', color: 1 } : { name: c ? chatTitle(c) : 'TsunamiGram', color: c?.color, photo: c?.photo } });
  callUI('in', k.video ? 'Video qo\'ng\'iroq…' : 'Qo\'ng\'iroq…'); tone('ring');
  CALL.timeout = setTimeout(() => { if (!CALL.connected && CALL.incoming?.id === k.id) closeCallUI('O\'tkazib yuborildi'); }, Math.max(5000, 47000 - (Date.now() - new Date(k.started_at).getTime())));
}
async function acceptCall() {
  const k = CALL.incoming; if (!k) return;
  stopTone(); $('call').dataset.mode = 'out'; setCallSt('Ulanmoqda…');
  try { CALL.local = await getMedia(k.video); } catch (e) { await sb.rpc('tsg_call_end', { p_id: k.id, p_status: 'failed' }); closeCallUI('Mikrofonga ruxsat berilmadi'); return; }
  attachLocal();
  const pc = makePc(await iceServers()); CALL.pc = pc;
  CALL.local.getTracks().forEach((t) => pc.addTrack(t, CALL.local));
  try {
    await pc.setRemoteDescription({ type: 'offer', sdp: k.offer });
    await pc.setLocalDescription(await pc.createAnswer()); await waitIce(pc);
    const { error } = await sb.rpc('tsg_call_answer', { p_id: k.id, p_answer: pc.localDescription.sdp });
    if (error) throw error;
    clearTimeout(CALL.timeout); CALL.timeout = setTimeout(() => { if (!CALL.connected) endCall('failed'); }, 25000);
  } catch (e) { closeCallUI('Qo\'ng\'iroq tugagan'); }
}
async function endCall(status, msg) {
  const id = CALL.id; const st = status || (CALL.connected ? 'ended' : CALL.role === 'callee' ? 'declined' : 'missed');
  closeCallUI(msg || (st === 'declined' ? '' : 'Qo\'ng\'iroq tugadi'));
  if (id) await sb.rpc('tsg_call_end', { p_id: id, p_status: st });
}
async function flipCam() {
  if (!CALL.video || !CALL.local) return;
  CALL.facing = CALL.facing === 'environment' ? 'user' : 'environment';
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: CAMV(CALL.facing) });
    const nt = s.getVideoTracks()[0]; const old = CALL.local.getVideoTracks()[0];
    const sender = CALL.pc?.getSenders().find((x) => x.track?.kind === 'video'); await sender?.replaceTrack(nt);
    CALL.local.removeTrack(old); old.stop(); CALL.local.addTrack(nt); $('lv').srcObject = CALL.local; $('lv').classList.toggle('mirror', CALL.facing === 'user');
  } catch (e) { toast('Kamerani almashtirib bo\'lmadi'); }
}
function bindCalls() {
  $('rv').addEventListener('resize', fitRemote); $('rv').addEventListener('loadedmetadata', fitRemote); addEventListener('resize', fitRemote);
  $('rv').addEventListener('dblclick', () => { RVFIT = ($('rv').style.objectFit === 'cover') ? 'contain' : 'cover'; fitRemote(); });
  $('callA').onclick = () => startCall(false); $('callV').onclick = () => startCall(true);
  $('cAccept').onclick = acceptCall;
  $('cDecline').onclick = () => endCall('declined');
  $('cEnd').onclick = () => endCall();
  $('cMute').onclick = () => { const t = CALL.local?.getAudioTracks()[0]; if (!t) return; t.enabled = !t.enabled; $('cMute').classList.toggle('off', !t.enabled); };
  $('cCam').onclick = () => { const t = CALL.local?.getVideoTracks()[0]; if (!t) return; t.enabled = !t.enabled; $('cCam').classList.toggle('off', !t.enabled); $('lv').classList.toggle('hide', !t.enabled); };
  $('cFlip').onclick = flipCam;
  $('cSpk').onclick = async () => {
    const ra = $('ra'); CALL.spk = !CALL.spk; $('cSpk').classList.toggle('on', CALL.spk);
    ra.volume = CALL.spk ? 1 : 0.6;
    if (ra.setSinkId && navigator.mediaDevices?.enumerateDevices) {
      try { const outs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audiooutput'); const sp = outs.find((d) => /speaker|динамик/i.test(d.label)); if (sp) await ra.setSinkId(CALL.spk ? sp.deviceId : 'default'); } catch (e) { /* ignore */ }
    }
  };
  // draggable PiP
  const lv = $('lv'); let dg = null;
  lv.addEventListener('pointerdown', (e) => { dg = { x: e.clientX, y: e.clientY, r: lv.getBoundingClientRect() }; lv.setPointerCapture(e.pointerId); });
  lv.addEventListener('pointermove', (e) => { if (!dg) return; lv.style.left = Math.max(8, Math.min(innerWidth - dg.r.width - 8, dg.r.left + e.clientX - dg.x)) + 'px'; lv.style.top = Math.max(8, Math.min(innerHeight - dg.r.height - 8, dg.r.top + e.clientY - dg.y)) + 'px'; lv.style.right = 'auto'; });
  lv.addEventListener('pointerup', () => { dg = null; });
  $('msgs').addEventListener('click', (e) => { const r = e.target.closest('[data-recall]'); if (r) startCall(r.dataset.recall === '1'); });
}

/* chat menu: timer + wallpaper */
function openChatMenu() {
  if (!S.chat) return;
  const c = S.chats.find((x) => x.id === S.chat.id); const ttl = c?.ttl || 0;
  const m = $('chatMenu');
  const noTtl = S.chat.isSaved || c?.i_blocked || c?.blocked_me || (S.chat.kind === 'channel' && !['owner', 'admin'].includes(S.chat.role)) || S.chat.preview;
  m.innerHTML = (noTtl ? '' : `<div class="cmi">${lic('timer')}O'chib ketadigan xabarlar</div><div class="seg">${[[0, 'O\'chiq'], [3600, '1 soat'], [86400, '1 kun'], [604800, '1 hafta']].map(([v, l]) => `<button data-ttl="${v}" class="${v === ttl ? 'on' : ''}">${l}</button>`).join('')}</div>`)
    + `<button class="cmi${S.chat.isSaved ? '' : ' sep'}" data-cm="wall">${lic('image')}Chat foni</button>`;
  m.classList.remove('hide', 'on'); $('dim').classList.remove('hide');
  requestAnimationFrame(() => { m.classList.add('on'); $('dim').classList.add('on'); });
  S.cmenu = true;
}
function closeChatMenu() {
  if (!S.cmenu) return; S.cmenu = false;
  const m = $('chatMenu'); m.classList.remove('on'); $('dim').classList.remove('on');
  setTimeout(() => { m.classList.add('hide'); if (!S.ctx && !S.mmenu) $('dim').classList.add('hide'); }, REDUCED ? 0 : 180);
}
async function setTtl(v) {
  const c = S.chats.find((x) => x.id === S.chat?.id); if (!c || c.ttl === v) { closeChatMenu(); return; }
  closeChatMenu();
  const prev = c.ttl; c.ttl = v;
  const { error } = await sb.rpc('tsg_set_ttl', { p_chat: c.id, p_ttl: v });
  if (error) { c.ttl = prev; toast('O\'zgartirib bo\'lmadi'); return; }
  toast(v ? `Yangi xabarlar ${TTL_LBL[v]}dan keyin o'chib ketadi` : 'O\'chib ketadigan xabarlar o\'chirildi');
}
const WALL_PAL = {
  green: { dark: ['#0b1712', '#3ec28f', '#1d6b8a', '#e6c35a'], light: ['#eaf4ef', '#2f9e72', '#2a7fa8', '#c9a227'] },
  gold: { dark: ['#120e07', '#d8b25a', '#8a5a1d', '#f3e1a8'], light: ['#f7f0e1', '#b68b2c', '#8a5a1d', '#d8b25a'] },
  ocean: { dark: ['#071422', '#3fa9f5', '#8a5cf6', '#3ec2c2'], light: ['#e8f1fb', '#2f86d8', '#7a4fe0', '#2aa6a6'] },
  silver: { dark: ['#111214', '#c9ced6', '#6b7280', '#9aa4b2'], light: ['#f3f4f6', '#6b7280', '#9aa4b2', '#c9ced6'] },
  neon: { dark: ['#07060f', '#ff2bd6', '#2bf5ff', '#8a5cff'], light: ['#f3eeff', '#d61fb3', '#12b3c2', '#7a4fe0'] },
};
const AL = (h, x) => h + Math.round(Math.min(1, x) * 255).toString(16).padStart(2, '0');
const SVGU = (s) => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
const WALLS = [
  (g, a, b, c) => `radial-gradient(circle at 18% 22%,${AL(b, .55)},transparent 55%),radial-gradient(circle at 82% 72%,${AL(a, .45)},transparent 50%),${g}`,
  (g, a) => `linear-gradient(160deg,${AL(a, .3)},transparent 65%),${g}`,
  (g, a, b) => `linear-gradient(180deg,transparent 20%,${AL(b, .4)}),${g}`,
  (g, a) => `radial-gradient(${AL(a, .35)} 1.3px,transparent 1.9px) 0 0/22px 22px,${g}`,
  (g, a) => `linear-gradient(${AL(a, .12)} 1px,transparent 1px) 0 0/28px 28px,linear-gradient(90deg,${AL(a, .12)} 1px,transparent 1px) 0 0/28px 28px,${g}`,
  (g, a) => `repeating-linear-gradient(135deg,${AL(a, .08)} 0 14px,transparent 14px 28px),${g}`,
  (g, a) => `${SVGU(`<svg xmlns='http://www.w3.org/2000/svg' width='120' height='40'><path d='M0 20 Q15 5 30 20 T60 20 T90 20 T120 20' fill='none' stroke='${a}' stroke-opacity='.3' stroke-width='2'/></svg>`)} 0 0/120px 40px,${g}`,
  (g, a) => `repeating-radial-gradient(circle at 50% 115%,${AL(a, .12)} 0 2px,transparent 2px 26px),${g}`,
  (g, a, b, c) => `conic-gradient(from 210deg at 70% 30%,${AL(a, .32)},${AL(b, .26)},${AL(c, .2)},${AL(a, .32)}),${g}`,
  (g, a, b, c) => `radial-gradient(circle at 0 0,${AL(a, .45)},transparent 45%),radial-gradient(circle at 100% 100%,${AL(c, .38)},transparent 45%),${g}`,
  (g, a, b, c) => `radial-gradient(circle at 15% 85%,${AL(a, .4)},transparent 40%),radial-gradient(circle at 85% 15%,${AL(b, .45)},transparent 40%),radial-gradient(circle at 55% 50%,${AL(c, .22)},transparent 45%),${g}`,
  (g, a, b) => `repeating-linear-gradient(45deg,${AL(a, .1)} 0 1px,transparent 1px 13px),repeating-linear-gradient(-45deg,${AL(b, .1)} 0 1px,transparent 1px 13px),${g}`,
  (g, a) => `${SVGU(`<svg xmlns='http://www.w3.org/2000/svg' width='40' height='24'><path d='M0 18 L10 8 L20 18 L30 8 L40 18' fill='none' stroke='${a}' stroke-opacity='.22' stroke-width='2'/></svg>`)} 0 0/40px 24px,${g}`,
  (g, a, b) => `${SVGU(`<svg xmlns='http://www.w3.org/2000/svg' width='60' height='52'><path d='M30 4 L56 48 L4 48 Z' fill='${a}' fill-opacity='.07' stroke='${b}' stroke-opacity='.18'/></svg>`)} 0 0/60px 52px,${g}`,
  (g, a) => `radial-gradient(ellipse at 50% 40%,${AL(a, .22)},transparent 70%),${g}`,
];
let WALLSET = {}; try { WALLSET = JSON.parse(localStorage.getItem('tsg-wall') || '{}'); } catch (e) { WALLSET = {}; }
function wallCss(i) {
  const pal = WALL_PAL[S.theme.p] || WALL_PAL.green; const [g, a, b, c] = pal[S.theme.m === 'light' && S.theme.p !== 'neon' ? 'light' : 'dark'];
  return WALLS[i](g, a, b, c);
}
function applyWall() {
  const box = $('msgs'); const w = S.chat ? WALLSET[S.chat.id] : undefined;
  if (w === undefined || w === null) { box.style.background = ''; $('chat').classList.remove('haswall'); return; }
  if (w === 'img') {
    let d = null; try { d = localStorage.getItem('tsg-wallimg-' + S.chat.id); } catch (e) { d = null; }
    if (!d) { box.style.background = ''; $('chat').classList.remove('haswall'); return; }
    box.style.background = `url("${d}") center/cover no-repeat fixed`;
  } else box.style.background = wallCss(Number(w));
  $('chat').classList.add('haswall');
}
function setWall(v) {
  if (!S.chat) return;
  if (v === null) delete WALLSET[S.chat.id]; else WALLSET[S.chat.id] = v;
  try { localStorage.setItem('tsg-wall', JSON.stringify(WALLSET)); } catch (e) { /* quota */ }
  applyWall();
  $('wallBox').querySelectorAll('[data-w]').forEach((t) => t.classList.toggle('on', t.dataset.w === String(v)));
}
function openWallPicker() {
  const cur = S.chat ? WALLSET[S.chat.id] : undefined;
  $('wallBox').innerHTML = `<div class="shhd"><b>Chat foni</b><button class="ib" id="wallX">${lic('x')}</button></div><div class="wgrid">`
    + `<button class="wt def${cur === undefined ? ' on' : ''}" data-w="null"><span>Standart</span></button>`
    + WALLS.map((f, i) => `<button class="wt${String(cur) === String(i) ? ' on' : ''}" data-w="${i}" style='background:${wallCss(i)}'></button>`).join('')
    + `<button class="wt own${cur === 'img' ? ' on' : ''}" data-w="img">${lic('image')}<span>O'z rasmim</span></button></div>`;
  $('wall').classList.remove('hide');
}
function closeWall() { $('wall').classList.add('closing'); setTimeout(() => { $('wall').classList.add('hide'); $('wall').classList.remove('closing'); }, REDUCED ? 0 : 200); }
async function ownWall(f) {
  const { blob } = await shrinkImage(f, 1280);
  const d = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
  try { localStorage.setItem('tsg-wallimg-' + S.chat.id, d); } catch (e) { toast('Rasm juda katta, boshqasini tanlang'); return; }
  setWall('img');
}

/* app lock */
let LOCK = null; try { LOCK = JSON.parse(localStorage.getItem('tsg-lock') || 'null'); } catch (e) { LOCK = null; }
function saveLock() { try { if (LOCK) localStorage.setItem('tsg-lock', JSON.stringify(LOCK)); else localStorage.removeItem('tsg-lock'); } catch (e) { /* ignore */ } }
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));
async function lockHash(pin) { return sha(`tsg-lock:${LOCK?.s || ''}:${pin}`); }
async function bioAvailable() { try { return !!window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch (e) { return false; } }
async function bioCreate() {
  try {
    const cred = await navigator.credentials.create({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'TsunamiGram', id: location.hostname },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: S.me?.username || 'tsunami', displayName: S.me?.name || 'TsunamiGram' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, timeout: 60000,
    } });
    return cred ? b64(cred.rawId) : null;
  } catch (e) { return null; }
}
async function bioCheck() {
  if (!LOCK?.cred) return false;
  try {
    const r = await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: 'public-key', id: unb64(LOCK.cred) }], userVerification: 'required', timeout: 60000 } });
    return !!r;
  } catch (e) { return false; }
}
let locking = false;
async function lockScreen() {
  if (!LOCK || locking) return; locking = true; document.body.classList.add('locked');
  let first = true;
  for (;;) {
    const v = await pinPad('TsunamiGram', 'PIN-kodni kiriting', { lock: true, fp: LOCK.cred ? bioCheck : null, autoFp: first }); first = false;
    if (v === '__fp' || (v && v !== '__forgot' && await lockHash(v) === LOCK.h)) break;
    if (v === '__forgot') {
      if (await askConfirm('PIN-kodni unutdingizmi?', 'Hisobdan chiqasiz. Qayta kirganingizda yangi qulf o\'rnatasiz. Xabarlaringiz serverda saqlanadi.', 'Hisobdan chiqish', true)) {
        LOCK = null; saveLock(); await sb.auth.signOut(); location.reload(); return;
      }
      continue;
    }
    navigator.vibrate?.([30, 40, 30]); $('pinpad').shakeErr?.(); toast('PIN noto\'g\'ri');
  }
  locking = false; document.body.classList.remove('locked');
}
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (!LOCK) return;
  if (document.hidden) { hiddenAt = Date.now(); document.body.classList.add('shield'); return; }
  document.body.classList.remove('shield');
  if (hiddenAt && Date.now() - hiddenAt >= (LOCK.d || 0)) lockScreen();
});
const DELAYS = [[0, 'Darhol'], [60000, '1 daqiqa'], [300000, '5 daqiqa']];
function lockLabel() { return LOCK ? (DELAYS.find((x) => x[0] === LOCK.d)?.[1] || 'Yoqilgan') : 'O\'chiq'; }
function pickModal(title, sub, items) {
  return new Promise((res) => {
    openModal(`<h3>${esc(title)}</h3>${sub ? `<p>${esc(sub)}</p>` : ''}<div class="plist">${items.map(([v, l, cls]) => `<button class="pi ${cls || ''}" data-v="${v}">${l}</button>`).join('')}</div><div class="acts"><button class="ghost" data-v="__x">Yopish</button></div>`);
    $('dlg').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; closeModal(); res(b.dataset.v === '__x' ? null : b.dataset.v); };
  });
}
async function setupLockPin() {
  const p1 = await pinPad('Ilova qulfi', '4 xonali PIN-kod o\'rnating'); if (!p1) return false;
  const p2 = await pinPad('PIN-kodni takrorlang', 'Xuddi shu 4 raqamni kiriting'); if (!p2) return false;
  if (p1 !== p2) { toast('PIN-kodlar mos kelmadi'); return false; }
  const s = b64(crypto.getRandomValues(new Uint8Array(12)));
  LOCK = { ...(LOCK || { d: 60000 }), s }; LOCK.h = await lockHash(p1); saveLock(); return true;
}
async function lockSettings() {
  if (!LOCK) {
    if (!(await setupLockPin())) return;
    const d = await pickModal('Qachon qulflansin?', 'Ilovadan chiqqaningizdan keyin', DELAYS.map(([v, l]) => [v, l, v === 60000 ? 'on' : '']));
    LOCK.d = d === null ? 60000 : Number(d);
    if (await bioAvailable() && await askConfirm('Barmoq izi', 'Ilovani barmoq izi bilan ham ochaymi?', 'Yoqish')) {
      const id = await bioCreate(); if (id) LOCK.cred = id; else toast('Barmoq izi ulanmadi, PIN ishlaydi');
    }
    saveLock(); renderSettings(); toast('Ilova qulfi yoqildi'); return;
  }
  const v = await pinPad('Ilova qulfi', 'Joriy PIN-kodni kiriting', { fp: LOCK.cred ? bioCheck : null });
  if (!v) return;
  if (v !== '__fp' && await lockHash(v) !== LOCK.h) { toast('PIN noto\'g\'ri'); return; }
  const bio = await bioAvailable();
  const act = await pickModal('Ilova qulfi', 'Qachon qulflanishi: ' + lockLabel(), [
    ...DELAYS.map(([d, l]) => [`d:${d}`, l, d === LOCK.d ? 'on' : '']),
    ...(bio ? [[LOCK.cred ? 'bio-off' : 'bio-on', LOCK.cred ? 'Barmoq izini o\'chirish' : 'Barmoq izini yoqish']] : []),
    ['pin', 'PIN-kodni o\'zgartirish'], ['off', 'Qulfni o\'chirish', 'danger']]);
  if (!act) return;
  if (act.startsWith('d:')) { LOCK.d = Number(act.slice(2)); toast('Saqlandi'); }
  if (act === 'bio-on') { const id = await bioCreate(); if (id) { LOCK.cred = id; toast('Barmoq izi yoqildi'); } else toast('Barmoq izi ulanmadi'); }
  if (act === 'bio-off') { delete LOCK.cred; toast('Barmoq izi o\'chirildi'); }
  if (act === 'pin') { if (await setupLockPin()) toast('PIN-kod yangilandi'); }
  if (act === 'off') { LOCK = null; toast('Ilova qulfi o\'chirildi'); }
  saveLock(); renderSettings();
}

/* photo editor */
const ED = { cv: null, mode: '', color: '#ff5d7a', undo: [], file: null, res: null, crop: null };
const ED_COLORS = ['#ffffff', '#ff5d7a', '#ffd34d', '#3ec28f', '#3f8cff', '#000000'];
function edSnap() { const c = document.createElement('canvas'); c.width = ED.cv.width; c.height = ED.cv.height; c.getContext('2d').drawImage(ED.cv, 0, 0); ED.undo.push(c); if (ED.undo.length > 10) ED.undo.shift(); $('edUndo').disabled = false; }
function edRestore(c) { ED.cv.width = c.width; ED.cv.height = c.height; ED.cv.getContext('2d').drawImage(c, 0, 0); }
function openEditor(file) {
  return new Promise((res) => {
    const img = new Image(); const u = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(u);
      const sc = Math.min(1, 2048 / Math.max(img.width, img.height));
      const cv = $('edC'); cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      Object.assign(ED, { cv, mode: '', undo: [], file, res, crop: null });
      $('edUndo').disabled = true; $('edCap').value = '';
      $('edColors').innerHTML = ED_COLORS.map((c) => `<button data-c="${c}" style="background:${c}" class="${c === ED.color ? 'on' : ''}"></button>`).join('');
      edMode(''); $('imged').classList.remove('hide', 'closing');
    };
    img.onerror = () => { URL.revokeObjectURL(u); res(null); };
    img.src = u;
  });
}
function closeEditor(val) { $('imged').classList.add('closing'); setTimeout(() => { $('imged').classList.add('hide'); $('imged').classList.remove('closing'); }, REDUCED ? 0 : 200); const r = ED.res; ED.res = null; r?.(val); }
function edMode(m) {
  ED.mode = ED.mode === m && m !== 'crop' ? '' : m;
  document.querySelectorAll('#edTools [data-t]').forEach((b) => b.classList.toggle('on', b.dataset.t === ED.mode));
  $('edColors').classList.toggle('hide', !['draw', 'text'].includes(ED.mode));
  $('edTitle').textContent = { crop: 'Qirqish', draw: 'Chizish', text: 'Matn' }[ED.mode] || 'Tahrirlash';
  $('edApply').classList.toggle('hide', ED.mode !== 'crop'); $('edUndo').classList.toggle('hide', ED.mode === 'crop');
  const cr = $('edCrop');
  if (ED.mode === 'crop') { ED.crop = { x: 0.05, y: 0.05, w: 0.9, h: 0.9 }; cr.classList.remove('hide'); edCropDraw(); } else cr.classList.add('hide');
}
function edBox() { const r = ED.cv.getBoundingClientRect(); const s = $('edStage').getBoundingClientRect(); return { l: r.left - s.left, t: r.top - s.top, w: r.width, h: r.height }; }
function edCropDraw() { const b = edBox(); const c = ED.crop; Object.assign($('edCrop').style, { left: b.l + c.x * b.w + 'px', top: b.t + c.y * b.h + 'px', width: c.w * b.w + 'px', height: c.h * b.h + 'px' }); }
function edApplyCrop() {
  const c = ED.crop; const W = ED.cv.width; const H = ED.cv.height;
  const x = Math.round(c.x * W); const y = Math.round(c.y * H); const w = Math.max(16, Math.round(c.w * W)); const h = Math.max(16, Math.round(c.h * H));
  edSnap(); const t = document.createElement('canvas'); t.width = w; t.height = h; t.getContext('2d').drawImage(ED.cv, x, y, w, h, 0, 0, w, h); edRestore(t); edMode('');
}
function edRotate() {
  edSnap(); const t = document.createElement('canvas'); t.width = ED.cv.height; t.height = ED.cv.width;
  const x = t.getContext('2d'); x.translate(t.width, 0); x.rotate(Math.PI / 2); x.drawImage(ED.cv, 0, 0); edRestore(t);
}
function edPt(e) { const r = ED.cv.getBoundingClientRect(); return [(e.clientX - r.left) * ED.cv.width / r.width, (e.clientY - r.top) * ED.cv.height / r.height]; }
function bindEditor() {
  const cv = $('edC'); let drawing = false; let lastP = null;
  cv.addEventListener('pointerdown', async (e) => {
    if (ED.mode === 'draw') { drawing = true; edSnap(); lastP = edPt(e); cv.setPointerCapture(e.pointerId); }
    else if (ED.mode === 'text') {
      const p = edPt(e); const t = await askText('Matn', 'Rasm ustiga yoziladi', ''); if (!t?.trim()) return;
      edSnap(); const x = ED.cv.getContext('2d'); const fs = Math.round(Math.max(ED.cv.width, ED.cv.height) / 16);
      x.font = `800 ${fs}px Nunito, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.lineWidth = fs / 7; x.strokeStyle = ED.color === '#000000' ? '#ffffff' : 'rgba(0,0,0,.55)'; x.strokeText(t.trim(), p[0], p[1]);
      x.fillStyle = ED.color; x.fillText(t.trim(), p[0], p[1]);
    }
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drawing) return; const p = edPt(e); const x = ED.cv.getContext('2d');
    x.strokeStyle = ED.color; x.lineWidth = Math.max(4, Math.max(ED.cv.width, ED.cv.height) / 110); x.lineCap = 'round'; x.lineJoin = 'round';
    x.beginPath(); x.moveTo(lastP[0], lastP[1]); x.lineTo(p[0], p[1]); x.stroke(); lastP = p;
  });
  ['pointerup', 'pointercancel'].forEach((ev) => cv.addEventListener(ev, () => { drawing = false; }));
  // crop drag
  let drag = null;
  $('edCrop').addEventListener('pointerdown', (e) => { e.preventDefault(); drag = { h: e.target.dataset.h || 'move', x: e.clientX, y: e.clientY, c: { ...ED.crop } }; $('edCrop').setPointerCapture(e.pointerId); });
  $('edCrop').addEventListener('pointermove', (e) => {
    if (!drag) return; const b = edBox(); const dx = (e.clientX - drag.x) / b.w; const dy = (e.clientY - drag.y) / b.h; const c = { ...drag.c }; const MIN = 0.08;
    if (drag.h === 'move') { c.x = Math.min(1 - c.w, Math.max(0, c.x + dx)); c.y = Math.min(1 - c.h, Math.max(0, c.y + dy)); }
    else {
      if (drag.h.includes('w')) { const nx = Math.min(c.x + c.w - MIN, Math.max(0, c.x + dx)); c.w += c.x - nx; c.x = nx; }
      if (drag.h.includes('e')) c.w = Math.min(1 - c.x, Math.max(MIN, c.w + dx));
      if (drag.h.includes('n')) { const ny = Math.min(c.y + c.h - MIN, Math.max(0, c.y + dy)); c.h += c.y - ny; c.y = ny; }
      if (drag.h.includes('s')) c.h = Math.min(1 - c.y, Math.max(MIN, c.h + dy));
    }
    ED.crop = c; edCropDraw();
  });
  ['pointerup', 'pointercancel'].forEach((ev) => $('edCrop').addEventListener(ev, () => { drag = null; }));
  $('edTools').onclick = (e) => { const b = e.target.closest('[data-t]'); if (!b) return; if (b.dataset.t === 'rot') { edRotate(); if (ED.mode === 'crop') edCropDraw(); } else edMode(b.dataset.t); };
  $('edColors').onclick = (e) => { const b = e.target.closest('[data-c]'); if (!b) return; ED.color = b.dataset.c; $('edColors').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); };
  $('edUndo').onclick = () => { const c = ED.undo.pop(); if (c) edRestore(c); $('edUndo').disabled = !ED.undo.length; };
  $('edApply').onclick = edApplyCrop;
  $('edX').onclick = () => closeEditor(null);
  $('edSend').onclick = () => {
    if (ED.mode === 'crop') edApplyCrop();
    ED.cv.toBlob((b) => { if (!b) { closeEditor(null); return; } const name = (ED.file.name || 'rasm').replace(/\.\w+$/, '') + '.jpg'; closeEditor({ file: new File([b], name, { type: 'image/jpeg' }), caption: $('edCap').value.trim() }); }, 'image/jpeg', 0.92);
  };
  window.addEventListener('resize', () => { if (ED.mode === 'crop') edCropDraw(); });
}
async function sendEdited(file) {
  const r = await openEditor(file); if (!r) return;
  const { blob, w, h } = await shrinkImage(r.file);
  sendMessage('photo', r.caption ? r.caption.slice(0, 1024) : null, blob, { name: r.file.name, size: blob.size, w, h });
}

/* share from other apps */
async function readShared() {
  const c = await caches.open('tsg-share'); const keys = await c.keys(); const files = []; let text = '';
  for (const k of keys) {
    const r = await c.match(k);
    if (k.url.endsWith('/__text')) text = await r.text();
    else { const b = await r.blob(); files.push(new File([b], decodeURIComponent(r.headers.get('x-name') || 'fayl'), { type: b.type || r.headers.get('content-type') || '' })); }
    await c.delete(k);
  }
  return { files, text: text.trim() };
}
async function openSharePicker() {
  let sh; try { sh = await readShared(); } catch (e) { sh = { files: [], text: '' }; }
  if (!sh.files.length && !sh.text) return;
  S.share = sh;
  const n = sh.files.length;
  const all = (p) => sh.files.every((f) => f.type.startsWith(p));
  const what = n ? `${n} ta ${all('image/') ? 'rasm' : all('video/') ? 'video' : 'fayl'}` : 'Matn';
  const list = S.chats.filter((c) => c.other !== S.me.id && !isRemoved(c) && !c.hidden && !c.i_blocked && (c.kind !== 'channel' || ['owner', 'admin'].includes(c.role))).sort((a, b) => new Date(b.last_at) - new Date(a.last_at));
  const thumbs = sh.files.slice(0, 4).map((f) => f.type.startsWith('image/') ? `<img src="${URL.createObjectURL(f)}" alt="">` : `<span>${lic(f.type.startsWith('video/') ? 'video' : 'clip')}</span>`).join('');
  $('shareBox').innerHTML = `<div class="shhd"><b>Kimga yuborish?</b><button class="ib" id="shX">${lic('x')}</button></div>`
    + `<div class="shwhat">${thumbs}<em>${esc(what)}${sh.text ? ' · ' + esc(sh.text.slice(0, 60)) : ''}</em></div>`
    + `<div class="shlist"><button class="row" data-share="saved">${savedAvatar()}<div class="mid"><div class="t1">Saqlanganlar</div></div></button>`
    + list.map((c) => `<button class="row" data-share="${c.id}">${avatar({ name: chatTitle(c), username: c.username, color: c.color, kind: c.kind, photo: c.photo })}<div class="mid"><div class="t1">${esc(chatTitle(c))}</div><div class="t2"><i>${c.kind === 'direct' ? '@' + esc(c.username) : c.kind === 'group' ? c.members + ' a\'zo' : 'kanal'}</i></div></div></button>`).join('') + '</div>';
  hydrate($('shareBox'));
  $('share').classList.remove('hide');
}
function closeShare() { $('share').classList.add('closing'); setTimeout(() => { $('share').classList.add('hide'); $('share').classList.remove('closing'); }, REDUCED ? 0 : 200); S.share = null; }
async function shareTo(target) {
  const sh = S.share; if (!sh) return; closeShare();
  if (target === 'saved') await openSaved(); else await openChat(target);
  if (!S.chat) return;
  if (sh.files.length) await sendFiles(sh.files);
  if (sh.text) sendMessage('text', sh.text.slice(0, 4096));
  toast('Yuborildi');
}

/* in-chat search */
let msT = 0; let msRes = []; let msIdx = -1;
function openMsgSearch() {
  if (!S.chat) return;
  $('chat').classList.add('searching'); $('msq').value = ''; $('msRes').innerHTML = ''; $('msCnt').textContent = '';
  msRes = []; msIdx = -1; setTimeout(() => $('msq').focus(), 60);
}
function closeMsgSearch() {
  $('chat').classList.remove('searching'); $('msRes').classList.add('hide'); msRes = []; clearTimeout(msT);
  $('msgs').querySelectorAll('.m.hit').forEach((x) => x.classList.remove('hit'));
}
function hl(text, q) {
  const t = String(text || ''); const i = t.toLowerCase().indexOf(q.toLowerCase()); if (i < 0) return esc(t.slice(0, 90));
  const s = Math.max(0, i - 30); return (s ? '…' : '') + esc(t.slice(s, i)) + '<mark>' + esc(t.slice(i, i + q.length)) + '</mark>' + esc(t.slice(i + q.length, i + q.length + 60));
}
async function runMsgSearch() {
  const q = $('msq').value.trim(); const box = $('msRes');
  if (q.length < 2) { box.classList.add('hide'); $('msCnt').textContent = ''; msRes = []; return; }
  const chat = S.chat; if (!chat) return;
  const safe = q.replace(/[%_\\]/g, (c) => '\\' + c);
  let qq = sb.from('tsg_messages').select('id,sender,body,created_at,kind,meta').eq('chat_id', chat.id).or(`body.ilike.%${safe}%,meta->>name.ilike.%${safe}%`);
  const c = S.chats.find((x) => x.id === chat.id); if (c?.removed_at) qq = qq.gt('created_at', c.removed_at);
  const { data, error } = await qq.order('id', { ascending: false }).limit(60);
  if (S.chat?.id !== chat.id || $('msq').value.trim() !== q) return;
  if (error) { box.innerHTML = '<div class="msempty">Qidirib bo\'lmadi</div>'; box.classList.remove('hide'); return; }
  msRes = data || []; msIdx = -1;
  $('msCnt').textContent = msRes.length ? `${msRes.length}${msRes.length === 60 ? '+' : ''} ta` : '';
  box.innerHTML = msRes.length ? msRes.map((m, i) => `<button class="msr" data-i="${i}"><b>${esc(m.sender === S.me.id ? 'Siz' : senderName(m))}<span>${listTime(m.created_at)}</span></b><small>${hl(m.kind === 'file' ? m.meta?.name : m.body, q)}</small></button>`).join('')
    : '<div class="msempty">Hech narsa topilmadi</div>';
  box.classList.remove('hide');
}
async function gotoResult(i) {
  const m = msRes[i]; if (!m) return; msIdx = i;
  $('msRes').classList.add('hide'); $('msq').blur();
  $('msCnt').textContent = `${i + 1} / ${msRes.length}`;
  if (!$('msgs').querySelector(`[data-k="${m.id}"]`)) {
    const { data } = await sb.from('tsg_messages').select('*').eq('chat_id', S.chat.id).gte('id', m.id).order('id', { ascending: true }).limit(2000);
    if (data?.length) { const newer = S.msgs.filter((x) => x.pending); S.msgs = data.concat(newer); renderMsgs(false); }
  }
  $('msgs').querySelectorAll('.m.hit').forEach((x) => x.classList.remove('hit'));
  const el = $('msgs').querySelector(`[data-k="${m.id}"]`); if (el) el.classList.add('hit');
  gotoMsg(m.id);
}

/* hidden chats: pull down to reveal */
let revealT = 0;
function armReveal() { clearTimeout(revealT); if (S.reveal) revealT = setTimeout(() => { if (!S.chat) hideReveal(); }, 60000); }
async function showReveal() {
  if (!(await unlockHidden())) return;
  S.reveal = true; S.revealAnim = !REDUCED; navigator.vibrate?.(15); renderChats(); armReveal();
}
function hideReveal() {
  if (!S.reveal) return; clearTimeout(revealT);
  const sec = $('hidSec');
  const done = () => { S.reveal = false; S.hiddenUnlocked = false; renderChats(); };
  if (!sec || REDUCED) { done(); return; }
  sec.style.height = sec.offsetHeight + 'px'; void sec.offsetHeight; sec.classList.add('closing'); sec.style.height = '0px';
  setTimeout(done, 300);
}
function bindPull() {
  const el = $('tabChats'); const pz = $('pullz'); const ring = $('pring'); const txt = $('ptxt');
  const NEED = 110; let y0 = null; let h = 0; let upY = null;
  el.addEventListener('touchstart', (e) => {
    if (S.hiddenMode || S.ctx) return;
    upY = S.reveal && e.target.closest('#hidSec') ? e.touches[0].clientY : null;
    y0 = el.scrollTop <= 0 ? e.touches[0].clientY : null; h = 0; pz.style.transition = 'none';
  }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    const y = e.touches[0].clientY;
    if (upY !== null && upY - y > 70) { upY = null; y0 = null; hideReveal(); return; }
    if (y0 === null || S.reveal) return;
    const dy = y - y0; if (dy <= 0 || el.scrollTop > 0) { h = 0; pz.style.height = '0px'; return; }
    h = Math.min(170, dy * 0.55); pz.style.height = h + 'px';
    const pr = Math.min(1, h / NEED);
    ring.style.setProperty('--p', (pr * 100).toFixed(1) + '%'); ring.classList.toggle('full', pr >= 1);
    pz.style.opacity = Math.min(1, h / 50);
    if (pr >= 1 && !pz.dataset.full) { pz.dataset.full = '1'; navigator.vibrate?.(10); txt.textContent = 'Qo\'yib yuboring'; }
    if (pr < 1 && pz.dataset.full) { delete pz.dataset.full; txt.textContent = 'Yashirin chatlar uchun torting'; }
  }, { passive: true });
  const end = () => {
    if (y0 === null) return; y0 = null;
    const go = h >= NEED; pz.style.transition = 'height .3s cubic-bezier(.2,.9,.3,1), opacity .2s'; pz.style.height = '0px'; pz.style.opacity = 0;
    delete pz.dataset.full; ring.classList.remove('full'); txt.textContent = 'Yashirin chatlar uchun torting';
    if (go) setTimeout(showReveal, 120);
  };
  el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
  el.addEventListener('click', (e) => { if (S.reveal) armReveal(); if (e.target.closest('#hidClose')) { e.stopPropagation(); hideReveal(); } }, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { S.reveal = false; S.hiddenUnlocked = false; clearTimeout(revealT); renderChats(); } });
}

/* ---------- settings ---------- */
function renderSettings() {
  const t = S.theme; const dark = t.m === 'dark';
  $('tabSet').innerHTML = `
    <div class="prof">${avatar(S.me, 'width:84px;height:84px;font-size:32px')}<b>${esc(S.me.name)}</b><small>@${esc(S.me.username)}</small></div>
    <div class="sec">Mavzu</div>
    <div class="card"><div class="th">${PALETTES.map((p) => { const c = p[t.m]; return `<button class="tc${p.id === t.p ? ' on' : ''}" data-pal="${p.id}"><div class="mini" style="background:${c[0]}"><i style="background:${c[1]};width:70%"></i><i style="background:${c[2]};width:60%;align-self:flex-end"></i><i style="background:${c[1]};width:50%"></i><i style="background:${c[2]};width:45%;align-self:flex-end"></i></div><div class="tn">${p.name}${p.id === t.p ? ' ✓' : ''}</div></button>`; }).join('')}</div>
      <button class="it${t.p === 'neon' ? ' hide' : ''}" id="darkSw"><div class="ic" style="background:#2a74c4"><svg><use href="#i-moon"/></svg></div><span>Tungi rejim</span><div class="sw${dark ? ' on' : ''}"></div></button>
    </div>
    <div class="sec">Maxfiylik</div>
    <div class="card"><button class="it" id="hidOpen"><div class="ic" style="background:#3a4a5c"><svg class="lic"><use href="#l-lock"/></svg></div><span>Yashirin chatlar</span><em>›</em></button>
      <button class="it" id="hidPinChange"><div class="ic" style="background:#3a4a5c"><svg class="lic"><use href="#l-pen"/></svg></div><span>Yashirin chatlar PIN-kodi</span><em>›</em></button>
      <button class="it" id="lockSet"><div class="ic" style="background:#2f8f6a"><svg class="lic"><use href="#l-finger"/></svg></div><span>Ilova qulfi</span><em>${lockLabel()} ›</em></button></div>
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
  const was = $('sendBtn').dataset.mode; const now = $('txt').value.trim() ? 'send' : S.mode;
  if (was && was !== now) { $('sendBtn').classList.remove('morph'); void $('sendBtn').offsetWidth; $('sendBtn').classList.add('morph'); }
  $('sendBtn').dataset.mode = now;
  const has = $('txt').value.trim().length > 0;
  $('sendBtn').innerHTML = S.edit && has ? '<svg class="lic" style="stroke-width:2.4"><use href="#l-tick"/></svg>' : `<svg><use href="#i-${has ? 'send' : (S.mode === 'square' ? 'cam' : 'mic')}"/></svg>`;
  $('modeBtn').classList.toggle('hide', has);
  $('modeBtn').innerHTML = `<svg><use href="#i-${S.mode === 'square' ? 'mic' : 'cam'}"/></svg>`;
}

$('segIn').onclick = () => setSignUp(false);
$('segUp').onclick = () => setSignUp(true);
$('authForm').onsubmit = submitAuth;
$('fUser').oninput = (e) => { e.target.value = e.target.value.toLowerCase().replace(/[^a-z0-9_@]/g, ''); };
$('fPin').oninput = (e) => { e.target.value = e.target.value.replace(/\D/g, ''); };
$('tbChats').onclick = () => softSwap(() => { $('tabChats').classList.remove('hide'); $('tabChats').classList.remove('fadein'); void $('tabChats').offsetWidth; $('tabChats').classList.add('fadein'); $('tabSet').classList.add('hide'); $('tbChats').classList.add('on'); $('tbSet').classList.remove('on'); });
$('tbSet').onclick = () => softSwap(() => { $('tabSet').classList.remove('hide'); $('tabSet').classList.remove('fadein'); void $('tabSet').offsetWidth; $('tabSet').classList.add('fadein'); $('tabChats').classList.add('hide'); $('tbSet').classList.add('on'); $('tbChats').classList.remove('on'); });
let qTimer = 0; $('q').oninput = (e) => { clearTimeout(qTimer); qTimer = setTimeout(() => search(e.target.value), 250); };
$('home').addEventListener('click', (e) => {
  if (S.suppressClick) { S.suppressClick = false; return; }
  if (e.target.closest('[data-saved]')) { openSaved(); return; }
  const chat = e.target.closest('[data-chat]'); if (chat) { openChat(chat.dataset.chat); return; }
  const user = e.target.closest('[data-user]'); if (user) { openChatWith(user.dataset.user); return; }
  const chn = e.target.closest('[data-channel]'); if (chn) { $('q').value = ''; $('found').innerHTML = ''; openChannelPreview(chn.dataset.channel); return; }
  if (e.target.closest('#fab')) { openNewMenu(); return; }
  const pal = e.target.closest('[data-pal]'); if (pal) { if (pal.dataset.pal === S.theme.p) return; const r = pal.getBoundingClientRect(); themeSwitch(() => { S.theme.p = pal.dataset.pal; applyTheme(); renderSettings(); }, r.left + r.width / 2, r.top + r.height / 2); return; }
  const fs = e.target.closest('[data-fs]'); if (fs) { S.theme.fs = Number(fs.dataset.fs); applyTheme(); renderSettings(); return; }
  if (e.target.closest('#darkSw')) { const b = e.target.closest('#darkSw').querySelector('.sw').getBoundingClientRect(); themeSwitch(() => { S.theme.m = S.theme.m === 'dark' ? 'light' : 'dark'; applyTheme(); renderSettings(); }, b.left + b.width / 2, b.top + b.height / 2); return; }
  if (e.target.closest('#hidOpen')) { openHidden(); return; }
  if (e.target.closest('#hidPinChange')) { changePin(); return; }
  if (e.target.closest('#lockSet')) { lockSettings(); return; }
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
(function swipeBack() {
  const c = $('chat'); const h = $('home'); let x0 = -1; let y0 = 0; let dx = 0; let active = false;
  c.addEventListener('touchstart', (e) => { const t = e.touches[0]; if (t.clientX > 28) return; x0 = t.clientX; y0 = t.clientY; dx = 0; active = false; }, { passive: true });
  c.addEventListener('touchmove', (e) => {
    if (x0 < 0) return; const t = e.touches[0]; dx = Math.max(0, t.clientX - x0);
    if (!active && (Math.abs(t.clientY - y0) > 20 && dx < 20)) { x0 = -1; return; }
    if (dx > 8) active = true; if (!active) return;
    c.style.transition = 'none'; h.style.transition = 'none';
    c.style.transform = `translateX(${dx}px)`; h.style.transform = `translateX(${-22 + dx / innerWidth * 22}%)`;
  }, { passive: true });
  c.addEventListener('touchend', () => {
    if (x0 < 0) return; x0 = -1; c.style.transition = ''; h.style.transition = '';
    if (active && dx > innerWidth * 0.33) history.back(); else { c.style.transform = ''; h.style.transform = ''; }
    active = false;
  });
})();
window.addEventListener('popstate', () => {
  if (BR.ignore) { BR.ignore--; return; }
  if (!$('browser').classList.contains('hide') && !$('browser').classList.contains('closing')) { if (history.state?.br) return; BR.depth = 0; BR.fwd = 0; closeBrowser(true); return; }
  if (S.chat) closeChat();
});
$('txt').oninput = () => { autoGrow(); updateSendBtn(); saveDraft(); if ($('txt').value.trim()) sendTyping(false); };
$('txt').onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) { e.preventDefault(); sendText(); } };
$('sendBtn').onclick = () => { if ($('txt').value.trim()) sendText(); else startRec(); };
$('modeBtn').onclick = () => { S.mode = S.mode === 'voice' ? 'square' : 'voice'; updateSendBtn(); toast(S.mode === 'square' ? 'Video xabar rejimi' : 'Ovozli xabar rejimi'); };
$('recCancel').onclick = () => stopRec(false);
$('recSend').onclick = () => stopRec(true);
$('attach').onclick = () => $('fileIn').click();
$('fileIn').onchange = (e) => {
  const fs = [...e.target.files]; e.target.value = '';
  if (fs.length === 1 && fs[0].type.startsWith('image/') && !/gif|svg/.test(fs[0].type)) sendEdited(fs[0]); else sendFiles(fs);
};
$('msgs').addEventListener('click', (e) => {
  const qq = e.target.closest('.q[data-goto]'); if (qq) { gotoMsg(Number(qq.dataset.goto)); return; }
  const chip = e.target.closest('.chip[data-rx]'); if (chip) { setReaction(msgOf(chip), chip.dataset.rx); return; }
  const ik = e.target.closest('.ikbtn');
  if (ik) {
    if (ik.dataset.url) { openBrowser(ik.dataset.url); return; }
    const m = msgOf(ik); if (!m) return;
    ik.classList.add('busy'); navigator.vibrate?.(8);
    sb.rpc('tsg_bot_callback', { p_message: m.id, p_data: ik.dataset.cb }).then(({ error }) => { ik.classList.remove('busy'); if (error) toast('Bot javob bermadi'); });
    return;
  }
  if (e.target.closest('.voice .spd')) { cycleSpeed(); return; }
  const v = e.target.closest('.voice'); if (v) { toggleVoice(v); return; }
  const sq = e.target.closest('.sqwrap')?.querySelector('.sqv'); if (sq) { toggleSquare(sq); return; }
  const vw = e.target.closest('.vwrap'); if (vw) { const vv = vw.querySelector('video'); if (!vv.getAttribute('src') || vv.paused && !vv.controls) { e.preventDefault(); playVideo(vv); } return; }
  const f = e.target.closest('.file'); if (f) { openFile(f); return; }
  const img = e.target.closest('img.ph'); if (img) viewPhoto(img);
});
let pressT = 0;
function msgOf(el) { const k = el?.closest('[data-k]')?.dataset.k; return S.msgs.find((x) => String(x.id) === k && !x.pending); }
$('msgs').addEventListener('contextmenu', (e) => { const m = msgOf(e.target); if (m) { e.preventDefault(); openMsgMenu(m); } });
$('msgs').addEventListener('dblclick', (e) => { if ('ontouchstart' in window) return; const m = msgOf(e.target); if (m && !e.target.closest('.chip,.q,.voice,.file,video')) { setReaction(m, '❤️'); heartBurst(e.target.closest('[data-k]')); } });
let sw = null; let lastTap = { id: null, t: 0 };
$('msgs').addEventListener('touchstart', (e) => {
  const m = msgOf(e.target); if (!m || m.kind === 'sys') return;
  const el = e.target.closest('[data-k]'); const t = e.touches[0];
  sw = { m, el, x: t.clientX, y: t.clientY, dx: 0, lock: null, moved: false, ui: !!e.target.closest('.chip,.q,.voice,.file,video,img,a') };
  pressT = setTimeout(() => { pressT = 0; if (!sw?.moved) { sw = null; openMsgMenu(m); } }, 450);
}, { passive: true });
$('msgs').addEventListener('touchmove', (e) => {
  if (!sw) return; const t = e.touches[0]; const dx = t.clientX - sw.x; const dy = t.clientY - sw.y;
  if (Math.abs(dx) > 8 || Math.abs(dy) > 8) { sw.moved = true; clearTimeout(pressT); }
  if (sw.lock === null && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) sw.lock = Math.abs(dx) > Math.abs(dy) * 1.3 && dx < 0 && !S.chat?.isSaved ? 'x' : 'y';
  if (sw.lock !== 'x') return;
  sw.dx = Math.max(-90, Math.min(0, dx));
  sw.el.style.transition = 'none'; sw.el.style.transform = `translateX(${sw.dx}px)`;
  let ar = $('swArr'); if (!ar) { $('msgs').insertAdjacentHTML('beforeend', `<div id="swArr" class="swarr">${lic('reply')}</div>`); ar = $('swArr'); }
  const r = sw.el.getBoundingClientRect(); const box = $('msgs').getBoundingClientRect();
  ar.style.top = (r.top - box.top + $('msgs').scrollTop + r.height / 2 - 17) + 'px';
  const p = Math.min(1, -sw.dx / 60); ar.style.opacity = p; ar.style.transform = `scale(${0.5 + p * 0.5})`;
  if (p >= 1 && !sw.full) { sw.full = true; navigator.vibrate?.(10); ar.classList.add('full'); } else if (p < 1 && sw.full) { sw.full = false; ar.classList.remove('full'); }
}, { passive: true });
const swEnd = () => {
  clearTimeout(pressT);
  if (!sw) return; const s = sw; sw = null;
  if (s.lock === 'x') {
    s.el.style.transition = 'transform .25s cubic-bezier(.2,.9,.3,1.2)'; s.el.style.transform = '';
    const ar = $('swArr'); if (ar) { ar.style.opacity = 0; setTimeout(() => ar.remove(), 200); }
    if (s.full) setReply(s.m);
    return;
  }
  if (!s.moved && !s.ui) {
    const now = Date.now();
    if (lastTap.id === s.m.id && now - lastTap.t < 320) { lastTap = { id: null, t: 0 }; setReaction(s.m, '❤️'); heartBurst(s.el); } else lastTap = { id: s.m.id, t: now };
  }
};
$('msgs').addEventListener('touchend', swEnd); $('msgs').addEventListener('touchcancel', swEnd);
/* message long-press menu */
function openMsgMenu(m) {
  if (m.kind === 'sys') return;
  const el = $('msgs').querySelector(`[data-k="${m.id}"]`); if (!el) return;
  navigator.vibrate?.(12);
  const r = el.getBoundingClientRect(); const me = m.sender === S.me.id;
  const lift = el.cloneNode(true); lift.classList.add('mlift'); lift.removeAttribute('data-k');
  const top = Math.max(90, Math.min(r.top, innerHeight - 240 - Math.min(r.height, 260)));
  lift.style.cssText = `left:${r.left}px;top:${top}px;width:${r.width}px;max-height:260px;overflow:hidden`;
  const mm = S.reacts.get(m.id); const mine = mm?.get(S.me.id);
  const pk = document.createElement('div'); pk.className = 'rpick';
  pk.innerHTML = REACTS.map((e, i) => `<button data-e="${e}" class="${e === mine ? 'on' : ''}" style="transition-delay:${i * 25}ms">${e}</button>`).join('');
  const acts = [];
  if (!S.chat?.isSaved) acts.push(['reply', 'reply', 'Javob berish']);
  if (!S.chat?.isSaved) acts.push(['save', 'star', 'Saqlanganlarga qo\'shish']);
  if (m.kind === 'text') acts.push(['copy', 'copy', 'Nusxa olish']);
  if (me && m.kind === 'text' && !m.pending && Date.now() - new Date(m.created_at).getTime() < 48 * 3600e3) acts.push(['edit', 'pen', 'Tahrirlash']);
  const mn = $('cmenu'); mn.innerHTML = acts.map(([a, ic, t], k) => `<button data-ma="${a}" style="transition-delay:${50 + k * 30}ms">${lic(ic)}${t}</button>`).join('');
  document.body.append(lift, pk); el.style.visibility = 'hidden';
  $('dim').classList.remove('hide'); requestAnimationFrame(() => { $('dim').classList.add('on'); lift.classList.add('up'); });
  const lh = lift.offsetHeight;
  pk.style.top = (top - 58) + 'px';
  if (me) pk.style.right = Math.max(8, innerWidth - r.right) + 'px'; else pk.style.left = Math.max(8, r.left) + 'px';
  mn.classList.remove('hide', 'on'); mn.style.visibility = 'hidden';
  if (me) { mn.style.left = ''; mn.style.right = Math.max(8, innerWidth - r.right) + 'px'; } else { mn.style.right = ''; mn.style.left = Math.max(8, r.left) + 'px'; }
  mn.style.left = me ? Math.max(8, r.right - mn.offsetWidth) + 'px' : Math.max(8, r.left) + 'px'; mn.style.right = '';
  mn.style.top = (top + lh + 8) + 'px'; mn.style.setProperty('--oy', '0%'); mn.style.transformOrigin = `${me ? '100%' : '0%'} 0%`; mn.style.visibility = '';
  if (!acts.length) mn.classList.add('hide');
  requestAnimationFrame(() => { mn.classList.add('on'); pk.classList.add('on'); });
  S.mmenu = { m, el, lift, pk };
}
function closeMsgMenu(after) {
  const x = S.mmenu; if (!x) return; S.mmenu = null;
  const mn = $('cmenu'); mn.classList.add('closing'); mn.classList.remove('on'); x.pk.classList.remove('on'); $('dim').classList.remove('on'); x.lift.classList.remove('up');
  setTimeout(() => { mn.classList.add('hide'); mn.classList.remove('closing'); mn.style.transformOrigin = ''; $('dim').classList.add('hide'); x.lift.remove(); x.pk.remove(); x.el.style.visibility = ''; after?.(); }, REDUCED ? 0 : 190);
}
document.addEventListener('click', (e) => {
  if (!S.mmenu) return;
  const em = e.target.closest('.rpick [data-e]'); const ma = e.target.closest('#cmenu [data-ma]');
  if (!em && !ma && !e.target.closest('#dim')) return;
  e.stopPropagation(); const { m } = S.mmenu;
  closeMsgMenu(() => {
    if (em) setReaction(m, em.dataset.e);
    if (ma?.dataset.ma === 'reply') setReply(m);
    if (ma?.dataset.ma === 'edit') setEdit(m);
    if (ma?.dataset.ma === 'save') saveToSaved(m);
    if (ma?.dataset.ma === 'copy') navigator.clipboard?.writeText(m.body || '').then(() => toast('Nusxa olindi')).catch(() => {});
  });
}, true);
$('sheet').onclick = (e) => {
  const act = e.target.closest('[data-act]')?.dataset.act; const m = S.sheetMsg;
  if (act === 'save' && m) saveToSaved(m);
  if (act === 'copy' && m) navigator.clipboard?.writeText(m.body || '').then(() => toast('Nusxa olindi')).catch(() => {});
  closeSheet();
};
$('vClose').onclick = () => { $('viewer').classList.add('closing'); setTimeout(() => { $('viewer').classList.add('hide'); $('viewer').classList.remove('closing'); $('vBody').innerHTML = ''; }, REDUCED ? 0 : 180); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) { heartbeat(); loadChats(); markRead(); navigator.clearAppBadge?.().catch(() => {}); } });
navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data?.openChat && S.me) openChat(e.data.openChat); });
sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') show('auth'); });

$('cmenu').onclick = (e) => { const b = e.target.closest('[data-a]'); if (b && S.ctx) ctxAction(b.dataset.a); };
$('dim').onclick = () => { if (S.cmenu) { closeChatMenu(); return; } if (!S.mmenu) closeCtx(); };
$('hidBack').onclick = closeHidden;
$('unblockBtn').onclick = () => { const c = S.chats.find((x) => x.id === S.chat?.id); if (c) unblock(c); };
bindLongPress(); bindPull();
$('themeBtn').onclick = (e) => { if (S.theme.p === 'neon') return; const r = $('themeBtn').getBoundingClientRect(); themeSwitch(() => { S.theme.m = S.theme.m === 'dark' ? 'light' : 'dark'; applyTheme(); if (!$('tabSet').classList.contains('hide')) renderSettings(); }, r.left + r.width / 2, r.top + r.height / 2); };
bindEditor(); bindGroups(); bindBrowser(); bindBots(); bindCalls();
$('cMore').onclick = openChatMenu;
$('chatMenu').onclick = (e) => { const t = e.target.closest('[data-ttl]'); if (t) { setTtl(Number(t.dataset.ttl)); return; } if (e.target.closest('[data-cm="wall"]')) { closeChatMenu(); setTimeout(openWallPicker, 120); } };
$('wall').onclick = (e) => { if (e.target.closest('#wallX') || e.target.id === 'wall') { closeWall(); return; } const t = e.target.closest('[data-w]'); if (!t) return; const v = t.dataset.w; if (v === 'img') { $('wallIn').click(); return; } setWall(v === 'null' ? null : Number(v)); };
$('wallIn').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) ownWall(f); };
$('msBtn').onclick = openMsgSearch; $('msClose').onclick = closeMsgSearch;
$('msq').oninput = () => { clearTimeout(msT); msT = setTimeout(runMsgSearch, 300); };
$('msq').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); if (msRes.length) gotoResult(0); } };
$('msq').onfocus = () => { if (msRes.length) $('msRes').classList.remove('hide'); };
$('msRes').onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) gotoResult(Number(b.dataset.i)); };
$('msUp').onclick = () => { if (msRes.length) gotoResult(Math.min(msRes.length - 1, msIdx + 1)); };
$('msDown').onclick = () => { if (msRes.length) gotoResult(Math.max(0, msIdx - 1)); };
$('share').onclick = (e) => { if (e.target.closest('#shX') || e.target.id === 'share') { closeShare(); return; } const r = e.target.closest('[data-share]'); if (r) shareTo(r.dataset.share); };
navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data?.share) openSharePicker(); if (e.data?.openCall) openIncomingById(e.data.openCall); });
(function secretOpen() {
  let t = 0; const els = [document.querySelector('#home .brand'), document.querySelector('#home .bigttl')];
  els.forEach((el) => {
    if (!el) return;
    const start = () => { t = setTimeout(() => { navigator.vibrate?.(20); openHidden(); }, 2000); };
    const stop = () => clearTimeout(t);
    el.addEventListener('touchstart', start, { passive: true }); el.addEventListener('touchend', stop); el.addEventListener('touchmove', stop, { passive: true });
    el.addEventListener('mousedown', start); el.addEventListener('mouseup', stop); el.addEventListener('mouseleave', stop);
  });
})();
applyTheme(); updateSendBtn();
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => { r.update().catch(() => {}); document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); }); }).catch(() => {});
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloaded || CALL.active || S.chat) return; reloaded = true; location.reload(); });
}
start();
