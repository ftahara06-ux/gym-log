'use strict';
const VER = '0.6.0'; // 更新したら sw.js の CACHE も同じ番号に上げる
const KEY = 'gymlog.v1';

// ---------- 共通 ----------
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clone = (o) => JSON.parse(JSON.stringify(o));
const pad = (n) => String(n).padStart(2, '0');
const dkey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const dlabel = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}（${'日月火水木金土'[d.getDay()]}）`; };
const daysAgo = (t) => Math.round((new Date(dkey(Date.now()) + 'T00:00') - new Date(dkey(t) + 'T00:00')) / 864e5);
const inDays = (t, n) => { const d = daysAgo(t); return d >= 0 && d < n; }; // 今日を含む直近 n 日か（未来の日付は含めない）
const agoText = (t) => { const n = daysAgo(t); return n <= 0 ? '今日' : n === 1 ? '昨日' : `${n}日前`; };
const round = (n) => Math.round(n * 100) / 100;

// ---------- データ ----------
const blank = () => ({
  v: 1,
  set: { goal: 'size', level: 'beg', freq: "low", rule: 2, time: 60, split: 'auto', parts: ['chest'], cardio: 0 },
  custom: [], ex: {}, menus: [], sessions: [], cur: null, draft: null,
  buf: null,           // 修正している過去の記録の写し（「完了」を押すまで元の記録は変えない）
  past: null,          // 追加している途中の過去の記録（完了するまで sessions に入れない）
  bk: 0, bkLater: 0,   // 最後にバックアップした日時、「あとで」を押した日時
});
// v0.4.0 で「週3回以上」を「週3回」と「週4回以上」に分けた。以前の設定は「週3回」として引き継ぐ
const newSet = (s) => ({ ...blank().set, ...s, freq: s && s.freq === "high" && s.rule !== 2 ? "mid" : (s && s.freq) || "low", rule: 2 });
let D = blank();
let storageBroken = false;
try {
  const raw = localStorage.getItem(KEY);
  if (raw) { const o = JSON.parse(raw); D = { ...blank(), ...o, set: newSet(o.set) }; }
} catch (e) { storageBroken = true; }
// v0.4.2 までは、過去の記録を追加する途中で離れると、完了したセットのない記録が残った。それを片付ける
if (!storageBroken) {
  const empty = D.sessions.filter((s) => !hasDone(s));
  if (empty.length) { D.past = D.past || empty.find((s) => s.items.length) || null; D.sessions = D.sessions.filter(hasDone); save(); }
}

function hasDone(s) { return s.items.some((i) => i.sets.some((x) => x.done)); }
function save() {
  if (storageBroken) return;
  try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { toast('保存できませんでした。端末の空き容量を確認してください'); }
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

const allEx = () => BASE_EX.concat(D.custom);
const exSet = (id) => D.ex[id] || {};
function getEx(id, name) {
  return allEx().find((e) => e.id === id)
    || { id, name: name || '削除した種目', part: 'chest', eq: '', kind: 'w', unit: 'rep', step: 2.5, tip: '', pat: id, gone: true };
}
// 重さの刻み。ダンベルは10kgを超えると2kg刻みになる前提
function stepOf(ex, w) {
  const s = exSet(ex.id).step;
  if (s) return s;
  if (ex.step === 1 && w >= 10) return 2;
  if (ex.step === 2 && w < 10) return 1;
  return ex.step || 2.5;
}
const unitOf = (ex) => (ex.unit === 'sec' ? '秒' : '回');
const doneSets = (it) => it.sets.filter((s) => s.done);

// この種目を行った記録（新しい順）
function logsOf(id, exceptId) {
  return D.sessions.filter((s) => s.id !== exceptId && s.items.some((i) => i.ex === id && doneSets(i).length))
    .sort((a, b) => b.start - a.start)
    .map((s) => { const its = s.items.filter((i) => i.ex === id); return { s, sets: its.flatMap(doneSets), plan: its.reduce((a, i) => a + (i.plan || 0), 0), lo: its[0].lo || 0, hi: its[0].hi || 0 }; });
}
// a が b より良い記録か。自重の種目は、加重の重さ→回数の順に比べる（重さと回数を混ぜて比べない）
function beats(ex, a, b) {
  if (ex.part === 'cardio') return (a.min || 0) > (b.min || 0);
  const aw = a.w || 0, bw = b.w || 0;
  if (ex.kind === 'assist') return aw < bw;
  if (aw !== bw) return aw > bw;
  return ex.kind === 'bw' && (a.r || 0) > (b.r || 0);
}
const bestOf = (ex, logs) => logs.flatMap((l) => l.sets).reduce((b, x) => (!b || beats(ex, x, b) ? x : b), null);
const bestText = (ex, logs) => {
  const b = bestOf(ex, logs);
  if (!b) return '記録なし';
  if (ex.part === 'cardio') return `最長 ${b.min || 0}分`;
  if (ex.kind === 'assist') return `補助の最小 ${b.w || 0}kg`;
  if (ex.kind === 'bw') return `最高 ${b.w ? `${b.w}kg×` : ''}${b.r}${unitOf(ex)}`;
  return `最高 ${b.w || 0}kg`;
};
const setText = (ex, s) => {
  if (ex.part === 'cardio') return `${s.min || 0}分${s.km ? ` ${s.km}km` : ''}`;
  const r = `${s.r}${unitOf(ex)}`;
  if (ex.kind === 'bw' && !s.w) return r;
  return `${ex.kind === 'assist' ? '補助' : ''}${s.w}kg×${r}`;
};

// 前回の記録から、今日の重さと回数の目安を出す
// 目的を変えて目標の回数が変わった時に、前回の記録から今日の重さを計算し直す
// 推定の最大重量（重さ×(1＋回数÷30)）を使い、安全のため5%軽くして、切り捨てる
function convert(ex, last, lo) {
  const top = last.sets.reduce((b, x) => { const e = (x.w || 0) * (1 + (x.r || 0) / 30); return !b || e > b.e ? { e, w: x.w || 0, r: x.r || 0 } : b; }, null);
  const raw = top.e / (1 + lo / 30) * 0.95; const st = stepOf(ex, raw);
  return { w: Math.max(0, round(Math.floor(raw / st + 1e-6) * st)), from: `${top.w}kg×${top.r}${unitOf(ex)}` };
}
function suggest(ex, lo, hi, before) {
  const last = logsOf(ex.id).find((l) => !before || l.s.start < before);
  if (!last) return { w: ex.kind === 'bw' ? 0 : null, r: lo, msg: ex.kind === 'bw' ? 'はじめての種目です' : 'はじめての種目です。余裕のある軽めの重さから始めましょう' };
  const as = ex.kind === 'assist';
  if (last.lo && (last.lo !== lo || last.hi !== hi)) {
    if (ex.kind === 'w') {
      const c = convert(ex, last, lo);
      return c.w > 0 ? { w: c.w, r: lo, msg: `目標の回数が変わったので、前回の${c.from}から計算した重さです。きつければ下げてください` } : { w: null, r: lo, msg: '目標の回数が変わりました。余裕のある軽めの重さから始めましょう' };
    }
    // 補助つきと自重の種目は体重が分からず計算できない。回数が増える時は楽な側にそろえる
    const rs = Math.min(...last.sets.map((s) => s.r || 0)); const ws0 = last.sets.map((s) => s.w || 0);
    if (rs < lo) return as ? { w: round(Math.max(...ws0) + stepOf(ex, 0) * 2), r: lo, msg: '目標の回数が増えたので、補助を増やしました。きつければさらに増やしてください' } : { w: 0, r: ex.unit === 'sec' ? lo : Math.max(1, Math.min(lo, rs + 1)), msg: '目標の回数が増えました。重りなしで、できる回数から始めましょう' };
  }
  const ok = last.sets.filter((s) => s.r >= lo);
  const ws = (ok.length ? ok : last.sets).map((s) => s.w || 0);
  // 目標の回数に届いたセットがあれば、その中で一番きつい重さ。なければ、一番楽な重さ
  // （補助つきの種目は、補助が小さいほどきつい）
  const w = (ok.length > 0) === as ? Math.min(...ws) : Math.max(...ws);
  const at = last.sets.filter((s) => (s.w || 0) === w);
  const minR = Math.min(...at.map((s) => s.r));
  const up = ex.unit === 'sec' ? 5 : 1;
  // 本番のセット：一番きつい重さに初めて達したところから後ろ。それより前はアップとみなし、回数を問わない
  const work = last.sets.slice(last.sets.findIndex((s) => (s.w || 0) === w));
  // 重くする条件：予定したセットを全部行い、本番が2セット以上（1セットの予定なら1）あり、
  // 本番の全セットで上限の回数に届き、最後まで重さを落としていない
  const full = (last.plan ? last.sets.length >= last.plan : last.sets.length >= 2) && (work.length >= 2 || last.plan === 1);
  const kept = (last.sets[last.sets.length - 1].w || 0) === w;
  if (full && kept && work.every((s) => s.r >= hi)) {
    if (ex.kind === 'bw' && w === 0) return { w, r: minR + up, msg: `前回 ${minR}${unitOf(ex)}をクリア。今日は${up}${unitOf(ex)}増やしましょう` };
    if (as && w === 0) return { w, r: minR + up, msg: '補助なしでクリア。回数を増やしましょう' };
    const st = stepOf(ex, w);
    const nw = as ? Math.max(0, round(w - st)) : round(w + st);
    return { w: nw, r: lo, msg: as ? `前回クリア。補助を ${nw}kg に減らしましょう` : `前回クリア。${nw}kg に上げましょう` };
  }
  const r = Math.min(hi, Math.max(lo, minR + up));
  return { w, r, msg: `${ok.length ? '前回と同じ重さで' : '前回は目標に届かなかったので、無理のない重さで'}、全セット${r}${unitOf(ex)}を目指しましょう` };
}

function toItem(m, before) {
  const ex = getEx(m.ex);
  if (ex.part === 'cardio') return { ex: ex.id, name: ex.name, lo: 0, hi: 0, rest: 0, msg: '', sets: [{ min: m.min || 20, km: null, done: false }] };
  const g = suggest(ex, m.lo, m.hi, before);
  return { ex: ex.id, name: ex.name, lo: m.lo, hi: m.hi, rest: m.rest, msg: g.msg, sets: Array.from({ length: m.n }, () => ({ w: g.w, r: g.r, done: false })) };
}
function startSession(name, items) {
  if (D.cur) { toast('トレーニング中の記録があります。先に終了してください'); go('today'); return; }
  if (D.buf) { editId = D.buf.id; toast('修正中の記録があります。先に「完了」か「修正をやめる」を押してください', 4500); go('today'); return; }
  D.cur = { id: uid(), start: Date.now(), end: null, name, items: items.map((i) => toItem(i)) };
  openIdx = 0; openSet = null; editId = null; save(); unlockAudio(); wake(); go('today');
}

// ---------- 画面の状態 ----------
let tab = 'today';
let openIdx = 0;      // 開いている種目
let editId = !D.cur && D.buf ? D.buf.id : null; // 修正中の過去の記録（開き直しても続きから）
let exPart = 'all';
let calMonth = null;
let openSet = null;   // 大きく開いているセット（null の時は、まだ終わっていない最初のセット）
let timer = (D.cur && D.cur.rest) || null; // { end, total, rung }。アプリを開き直しても続くように D.cur にも入れる
const S = () => (editId ? (D.past && D.past.id === editId ? D.past : D.buf && D.buf.id === editId ? D.buf : null) : D.cur);

function go(t) { if (t !== tab) query = ''; tab = t; closeSheet(); render(); window.scrollTo(0, 0); }
const onScroll = () => $("#bar").classList.toggle("show", window.scrollY > 48);
window.addEventListener("scroll", onScroll, { passive: true });
function render() {
  document.querySelectorAll('#tabs button').forEach((b) => {
    const on = b.dataset.tab === tab; b.classList.toggle('on', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  $('#main').innerHTML = (storageBroken ? '<p class="card pad red">保存データを読み込めませんでした。元のデータを守るため、いまの操作は保存されません。履歴タブからバックアップを復元してください。</p>' : '')
    + ({ today: vToday, menu: vMenu, ex: vEx, hist: vHist }[tab])();
  const h = $("#main h1"); $("#bar").textContent = h ? h.textContent : "";
  showPill($("#main")); applyFind($("#main")); onScroll();
}

// 開いた種目が、上のバーや下のタイマーに隠れていたら見える位置まで動かす
function showOpen() {
  const el = $('#main .item.open'); if (!el) return;
  const r = el.getBoundingClientRect(); const dock = document.body.classList.contains('resting') ? 150 : 90;
  if (r.top < 56 || r.bottom > window.innerHeight - dock) window.scrollTo({ top: Math.max(0, r.top + window.scrollY - 66), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
let toastT;
function toast(m, ms = 2800) { const t = $("#toast"); t.textContent = m; t.classList.remove("hidden"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add("hidden"), ms); }

// ---------- 休憩タイマー ----------
let ac = null; let lock = null;
function unlockAudio() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch (e) { /* 音が使えない端末 */ } }
function beep() {
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
  if (!ac || ac.state !== 'running') return;
  [0, 0.25, 0.5].forEach((t) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; o.connect(g); g.connect(ac.destination); g.gain.setValueAtTime(0.3, ac.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + t + 0.2); o.start(ac.currentTime + t); o.stop(ac.currentTime + t + 0.2); });
}
async function wake() { try { if (D.cur && navigator.wakeLock && document.visibilityState === 'visible') lock = await navigator.wakeLock.request('screen'); } catch (e) { /* 対応していない端末 */ } }
function unwake() { if (lock) { lock.release().catch(() => {}); lock = null; } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { wake(); resumeAudio(); tick(); } });
// 別のアプリから戻ると音が止められていることがあるので、戻った時と画面に触れた時に再開を試す
function resumeAudio() { if (ac && ac.state !== 'running') { try { ac.resume().catch(() => {}); } catch (e) { /* 再開できない端末 */ } } }
document.addEventListener('pointerdown', resumeAudio, { passive: true });
function keepRest() { if (D.cur) { if (timer) D.cur.rest = timer; else delete D.cur.rest; save(); } }
function startRest(sec) { if (sec > 0) { timer = { end: Date.now() + sec * 1000, total: sec * 1000 }; keepRest(); tick(); } }
function stopRest() { timer = null; keepRest(); tick(); }
// 時間が来ても表示は消さず、色を変えて過ぎた時間を出す（iPhone では音や振動が出ないことがあるため）
function tick() {
  if (timer && Date.now() - timer.end > 6e5) { timer = null; keepRest(); } // 10分過ぎたら片付ける
  const el = $('#rest');
  el.classList.toggle('hidden', !timer); document.body.classList.toggle('resting', !!timer);
  if (timer) {
    const ms = timer.end - Date.now(); const over = ms <= 0;
    if (over && !timer.rung) { timer.rung = true; keepRest(); if (ms > -5000) beep(); }
    const t = over ? Math.floor(-ms / 1000) : Math.ceil(ms / 1000);
    el.classList.toggle('over', over);
    $('#restL').textContent = over ? '休憩終了' : '休憩';
    $('#restT').textContent = `${over ? '+' : ''}${Math.floor(t / 60)}:${pad(t % 60)}`;
    $('#restS').textContent = over ? '閉じる' : 'スキップ';
    $('#restV').style.strokeDashoffset = over ? 0 : 100 * (1 - ms / timer.total);
  }
  const e = $('#elapsed'); if (e && D.cur) e.textContent = elapsed(D.cur);
}
setInterval(tick, 500);

// ---------- ファイル ----------
// 保存できたら true、途中でやめたら false を返す
async function outFile(name, text, type) {
  const f = new File([text], name, { type });
  if (/iPhone|iPad|Android/.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [f] })) {
    try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  return true;
}
// iPhone・iPad で、ホーム画面のアプリではなくSafariなどで開いているか
const inSafari = () => /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches;
// 前回のバックアップ（なければ最初の記録）から14日以上たち、その後の記録がある時に、経過日数を返す
function backupDue() {
  if (!D.sessions.length || (D.bkLater && daysAgo(D.bkLater) < 3)) return 0;
  const base = D.bk || Math.min(...D.sessions.map((s) => s.start));
  const n = daysAgo(base);
  return n >= 14 && D.sessions.some((s) => (s.end || s.start) >= base) ? n : 0;
}
function csv() {
  const q = (v) => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
  const rows = [['日付', 'メニュー', '部位', '種目', 'セット', '重さkg', '回数・秒', '時間（分）', '距離km', '備考']];
  D.sessions.slice().sort((a, b) => a.start - b.start).forEach((s) => s.items.forEach((i) => { const e = getEx(i.ex, i.name); doneSets(i).forEach((x, j) => rows.push([dkey(s.start), s.name, PARTS[e.part], e.name, j + 1, x.w, x.r, x.min, x.km, e.kind === 'assist' ? '重さは補助の値' : ''])); }));
  outFile(`筋トレ記録_${dkey(Date.now())}.csv`, '\ufeff' + rows.map((r) => r.map(q).join(',')).join('\r\n'), 'text/csv');
}
// 復元するファイルの中身を確かめ、決まった形に整える（壊れたファイルで動かなくなるのを防ぐ）
function cleanData(o) {
  if (!o || o.v !== 1 || !Array.isArray(o.sessions)) throw new Error('形式が違います');
  const num = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(+v) ? null : Math.max(0, +v));
  const str = (v, n = 100) => String(v ?? '').slice(0, n);
  const ses = (s) => ({ id: str(s.id) || uid(), start: num(s.start) || Date.now(), end: num(s.end), name: str(s.name), items: (s.items || []).map((i) => ({ ex: str(i.ex), name: str(i.name), lo: num(i.lo) || 0, hi: num(i.hi) || 0, rest: num(i.rest) || 0, ...(num(i.plan) ? { plan: num(i.plan) } : {}), msg: str(i.msg, 200), sets: (i.sets || []).map((x) => ('min' in x ? { min: num(x.min), km: num(x.km), done: !!x.done } : { w: num(x.w), r: num(x.r), done: !!x.done })) })) });
  const menu = (m) => ({ id: str(m.id) || uid(), name: str(m.name), items: (m.items || []).map((i) => ({ ex: str(i.ex), n: num(i.n) || 1, lo: num(i.lo) || 0, hi: num(i.hi) || 0, rest: num(i.rest) || 0, ...(i.min ? { min: num(i.min) } : {}) })) });
  const b = blank(); const st = newSet(o.set);
  const opt = (k, a) => (a.includes(st[k]) ? st[k] : b.set[k]);
  const ex = {};
  Object.entries(o.ex || {}).forEach(([k, v]) => { if (v && k !== '__proto__') ex[k] = { ...(v.memo ? { memo: str(v.memo) } : {}), ...(num(v.step) ? { step: num(v.step) } : {}), ...(v.hide ? { hide: true } : {}) }; });
  return {
    v: 1, ex,
    set: { goal: opt('goal', Object.keys(GOALS)), level: opt('level', ['beg', 'adv']), freq: opt("freq", ["low", "mid", "high"]), rule: 2, time: opt('time', [30, 45, 60, 90]), split: opt('split', ['auto', 'pick', ...Object.keys(SPLITS)]), cardio: opt('cardio', [0, 10, 20, 30]), parts: (Array.isArray(st.parts) ? st.parts : []).filter((p) => STRENGTH_PARTS.includes(p)) },
    custom: (o.custom || []).filter((c) => PARTS[c.part]).map((c) => mkCustom(str(c.id), str(c.name), c.part, str(c.eq), c.kind)),
    menus: (o.menus || []).map(menu), sessions: o.sessions.map(ses).filter(hasDone), cur: o.cur ? ses(o.cur) : null, past: o.past ? ses(o.past) : null, bk: num(o.bk) || 0, bkLater: 0, draft: o.draft ? menu(o.draft) : null,
  };
}
const mkCustom = (id, name, part, eq, kind) => ({ id, name, part, eq, pat: id, main: false, step: 2.5, tip: '', unit: 'rep', kind: ['w', 'bw', 'assist'].includes(kind) ? kind : 'w' });

// ---------- 操作 ----------
// チェックしていないセットを除く
// plan には予定していたセット数を残す（次回、重くするかどうかの判断に使う）
function trimSession(s) { s.items.forEach((i) => { i.plan = Math.max(i.plan || 0, i.sets.length); i.sets = doneSets(i); delete i.msg; }); s.items = s.items.filter((i) => i.sets.length); delete s.rest; }
const addTo = (id) => { const e = getEx(id); return { ex: id, ...scheme(e), ...(e.part === 'cardio' ? { min: 20 } : {}) }; };

const ACT = {
  close: () => { closeSheet(); render(); },
  // 「今日」から作る時は、条件の表示も「おまかせ」にそろえる（続けて「別の案」を押しても部位が変わらないように）
  quick: () => { D.set.split = 'auto'; D.draft = generate(false); save(); go('menu'); $('#draft').scrollIntoView(); },
  emptyStart: () => startSession('フリー', []),
  opt: (d) => { D.set[d.k] = /^\d+$/.test(d.v) ? +d.v : d.v; save(); render(); },
  part: (d) => { const p = D.set.parts; D.set.parts = p.includes(d.v) ? p.filter((x) => x !== d.v) : [...p, d.v]; save(); render(); },
  gen: () => makeDraft(false),
  regen: () => makeDraft(true),
  newDraft: () => { D.draft = { name: '自分のメニュー', items: [] }; save(); render(); $('#draft').scrollIntoView(); },
  startDraft: () => startSession(D.draft.name, D.draft.items),
  saveMenu: () => {
    const n = prompt('メニューの名前', D.draft.name); if (!n || !n.trim()) return;
    const name = n.trim().slice(0, 40); const old = D.menus.find((m) => m.name === name);
    if (old && !confirm(`「${name}」はすでにあります。上書きしますか？`)) return;
    D.draft.name = name;
    if (old) old.items = clone(D.draft.items); else D.menus.push({ id: uid(), name, items: clone(D.draft.items) });
    save(); render(); toast('保存しました');
  },
  loadMenu: (d) => { const m = D.menus.find((x) => x.id === d.id); D.draft = { name: m.name, items: clone(m.items) }; save(); go('menu'); $('#draft').scrollIntoView(); },
  delMenu: (d) => { const m = D.menus.find((x) => x.id === d.id); if (confirm(`「${m.name}」を削除しますか？`)) { D.menus = D.menus.filter((x) => x !== m); save(); render(); } },
  draftItem: (d) => shDraftItem(+d.i),
  dadj: (d) => {
    const m = D.draft.items[d.i]; const st = { n: 1, lo: 1, hi: 1, rest: 15, min: 5 }[d.f] * (getEx(m.ex).unit === 'sec' && 'lohi'.includes(d.f) ? 5 : 1);
    m[d.f] = Math.min({ n: 10, lo: 300, hi: 300, rest: 600, min: 180 }[d.f], Math.max({ n: 1, lo: 1, hi: 1, rest: 0, min: 5 }[d.f], m[d.f] + d.d * st));
    if (d.f === 'lo' && m.hi < m.lo) m.hi = m.lo;
    if (d.f === 'hi' && m.lo > m.hi) m.lo = m.hi;
    save(); shDraftItem(+d.i);
  },
  mv: (d) => { const a = D.draft.items; const i = +d.i, j = i + +d.d; [a[i], a[j]] = [a[j], a[i]]; save(); render(); shDraftItem(j); },
  drm: (d) => { D.draft.items.splice(d.i, 1); save(); closeSheet(); render(); },
  pickEx: (d) => { pickFor = { to: d.for }; pickPart = 'all'; query = ''; shPick(); },
  swap: (d) => { query = ''; pickFor = { to: d.for, swap: +d.i }; const a = d.for === 'draft' ? D.draft : S(); pickPart = getEx(a.items[d.i].ex).part; shPick(); },
  pickPart: (d) => { pickPart = d.v; shPick(); },
  picked: (d) => {
    const s = pickFor.to === 'draft' ? D.draft : S();
    const m = addTo(d.id); const it = pickFor.to === 'draft' ? m : toItem(m, editId ? s.start : null);
    if (pickFor.swap != null) s.items[pickFor.swap] = it; else s.items.push(it);
    if (pickFor.to === 'session') { openIdx = pickFor.swap ?? s.items.length - 1; openSet = null; }
    query = ''; save(); closeSheet(); render(); if (pickFor.to === 'session') showOpen();
  },
  toggle: (d) => { openIdx = openIdx === +d.i ? -1 : +d.i; openSet = null; render(); showOpen(); },
  selSet: (d) => { openSet = +d.j; render(); },
  adj: (d) => {
    const it = S().items[d.i]; const x = it.sets[d.j]; const ex = getEx(it.ex, it.name); const v = x[d.f] ?? 0;
    const st = d.f === 'w' ? stepOf(ex, +d.d < 0 ? v - 0.01 : v) : d.f === 'min' ? 1 : d.f === 'km' ? 0.1 : ex.unit === 'sec' ? 5 : 1;
    setVal(it, +d.j, d.f, Math.max(0, round(v + d.d * st))); save(); render();
  },
  check: (d) => {
    const s = S(); const it = s.items[d.i]; const x = it.sets[d.j]; const ex = getEx(it.ex, it.name);
    unlockAudio();
    if (x.done) { x.done = false; openSet = +d.j; save(); render(); return; }
    if (ex.part === 'cardio' ? !x.min : !x.r) return toast(ex.part === 'cardio' ? '時間を入れてください' : '回数を入れてください');
    if (ex.part !== 'cardio' && x.w == null) return toast('重さを入れてください');
    if (!editId) {
      const past = logsOf(it.ex);
      if (past.length && beats(ex, x, bestOf(ex, past.concat({ sets: doneSets(it) })))) toast(`自己ベスト更新！ ${setText(ex, x)}`, 4000);
    }
    x.done = true; openSet = null; const was = openIdx;
    if (it.sets.every((y) => y.done)) { const nx = s.items.findIndex((y) => y.sets.some((z) => !z.done)); if (nx >= 0) openIdx = nx; }
    if (!editId) { if (s.items.some((y) => y.sets.some((z) => !z.done))) startRest(it.rest); else stopRest(); }
    save(); render(); if (openIdx !== was) showOpen();
  },
  addSet: (d) => { const a = S().items[d.i].sets; const l = a[a.length - 1]; a.push(l ? { ...l, done: false } : { w: null, r: null, done: false }); openSet = null; save(); render(); },
  rmSet: (d) => { const a = S().items[d.i].sets; if (a.length <= 1) return toast('種目ごと外す時は「その他」から行ってください'); if (a[a.length - 1].done && !confirm('完了したセットを消しますか？')) return; a.pop(); const it = S().items[d.i]; if (it.plan > a.length) it.plan = a.length; openSet = null; save(); render(); },
  itemMenu: (d) => shItemMenu(+d.i),
  smv: (d) => { const a = S().items; const i = +d.i, j = i + +d.d; [a[i], a[j]] = [a[j], a[i]]; openIdx = j; openSet = null; save(); closeSheet(); render(); },
  sswap: (d) => { if (doneSets(S().items[d.i]).length && !confirm('この種目の完了したセットが消えます。入れ替えますか？')) return; ACT.swap({ for: 'session', i: d.i }); },
  srm: (d) => { if (doneSets(S().items[d.i]).length && !confirm('完了したセットも消えます。外しますか？')) return; S().items.splice(d.i, 1); openIdx = -1; openSet = null; save(); closeSheet(); render(); },
  finish: () => {
    const s = D.cur; const n = s.items.reduce((a, i) => a + doneSets(i).length, 0);
    if (!n) return toast('完了したセットがありません。やめる時は一番下のボタンを押してください');
    const left = s.items.some((i) => i.sets.some((x) => !x.done));
    if (!confirm(left ? '完了していないセットは記録に残りません。終了しますか？' : 'トレーニングを終了しますか？')) return;
    trimSession(s); s.end = Date.now(); D.sessions.push(s); D.cur = null; stopRest(); unwake(); save(); render(); window.scrollTo(0, 0);
    toast(`おつかれさまでした。${n}セットを記録しました`, 4000);
  },
  discard: () => { if (confirm('このトレーニングを記録せずにやめますか？ 入力した内容は消えます。')) { D.cur = null; stopRest(); unwake(); save(); render(); } },
  edit: (d) => {
    if (D.cur) return toast('トレーニング中です。終了してから修正してください', 4000);
    if (!(D.past && D.past.id === d.id)) { const s = D.sessions.find((x) => x.id === d.id); if (!s) return; D.buf = clone(s); save(); }
    editId = d.id; openIdx = -1; openSet = null; go('today');
  },
  cancelEdit: () => {
    const o = D.sessions.find((x) => D.buf && x.id === D.buf.id);
    if (JSON.stringify(o) !== JSON.stringify(D.buf) && !confirm('変更した内容を取り消して、元の記録に戻しますか？')) return;
    D.buf = null; editId = null; openIdx = 0; openSet = null; save(); go('hist');
  },
  endEdit: () => {
    const s = S(); const isNew = s === D.past;
    if (!hasDone(s)) {
      if (!confirm(isNew ? '完了したセットがないため、保存せずに閉じます。よろしいですか？' : '完了したセットがないため、この記録は削除されます。よろしいですか？')) return;
      D.sessions = D.sessions.filter((x) => x.id !== s.id);
    } else {
      if (s.items.some((i) => i.sets.some((x) => !x.done)) && !confirm('完了していないセットは消えます。よろしいですか？')) return;
      trimSession(s); if (isNew) D.sessions.push(s); else D.sessions = D.sessions.map((x) => (x.id === s.id ? s : x));
    }
    if (isNew) D.past = null; else D.buf = null;
    editId = null; openIdx = 0; openSet = null; save(); go('hist');
  },
  delSession: () => {
    const isNew = S() === D.past;
    if (!confirm(isNew ? '記録の追加をやめますか？ 入力した内容は消えます。' : 'この記録を削除しますか？ 元に戻せません。')) return;
    if (isNew) D.past = null; else { D.sessions = D.sessions.filter((x) => x.id !== editId); D.buf = null; }
    editId = null; openIdx = 0; openSet = null; save(); go('hist');
  },
  addPast: () => { 
    if (D.cur) return toast('トレーニング中です。終了してから追加してください', 4000);
    // 「完了」を押すまでは D.past に置き、回数やカレンダーに数えない
    if (!D.past) { const t = new Date(); t.setDate(t.getDate() - 1); t.setHours(12, 0, 0, 0); D.past = { id: uid(), start: +t, end: null, name: 'トレーニング', items: [] }; save(); }
    ACT.edit({ id: D.past.id });
  },
  showSession: (d) => shSession(d.id),
  day: (d) => {
    const n = new Date(); const [y, m] = calMonth || [n.getFullYear(), n.getMonth()]; const k = dkey(new Date(y, m, +d.d));
    const l = D.sessions.filter((s) => dkey(s.start) === k).sort((a, b) => a.start - b.start);
    if (l.length === 1) shSession(l[0].id); else if (l.length) shDay(l);
  },
  again: (d) => {
    const s = D.sessions.find((x) => x.id === d.id);
    D.draft = { name: s.name, items: s.items.filter((i) => !getEx(i.ex).gone).map((i) => { const b = addTo(i.ex); return getEx(i.ex).part === 'cardio' ? { ...b, min: i.sets[0].min || 20 } : { ...b, n: i.sets.length, lo: i.lo || b.lo, hi: i.hi || b.hi, rest: i.rest || b.rest }; }) };
    save(); go('menu'); $('#draft').scrollIntoView();
  },
  cal: (d) => { const n = new Date(); const [y, m] = calMonth || [n.getFullYear(), n.getMonth()]; const t = new Date(y, m + +d.d, 1); calMonth = [t.getFullYear(), t.getMonth()]; render(); },
  exPart: (d) => { exPart = d.v; render(); },
  exInfo: (d) => shEx(d.id),
  pt: (d) => { $("#tip").innerHTML = `${esc(d.v)}<small>${esc(d.t)}</small>`; },
  newEx: shNewEx,
  addEx: () => { const n = $('#nxName').value.trim(); if (!n) return toast('種目名を入れてください'); const p = $('#nxPart').value; D.custom.push(mkCustom('u_' + uid(), n, p, $('#nxEq').value.trim(), $('#nxKind').value)); exPart = p; save(); closeSheet(); render(); toast('追加しました'); },
  delEx: (d) => {
    const used = (a) => a && a.items.some((i) => i.ex === d.id);
    if (used(D.cur) || used(D.past) || used(D.buf) || D.sessions.some(used)) return toast('記録がある種目は削除できません。「メニューの自動作成に出さない」を使ってください', 4500);
    if (!confirm('この種目を削除しますか？')) return;
    D.custom = D.custom.filter((c) => c.id !== d.id); D.menus.concat(D.draft || []).forEach((m) => { m.items = m.items.filter((i) => i.ex !== d.id); }); delete D.ex[d.id]; save(); closeSheet(); render();
  },
  backup: async () => {
    if (!await outFile(`筋トレ記録_バックアップ_${dkey(Date.now())}.json`, JSON.stringify(D), 'application/json')) return;
    D.bk = Date.now(); D.bkLater = 0; save(); if (tab === 'today' || tab === 'hist') render(); toast('バックアップを作りました');
  },
  bkLater: () => { D.bkLater = Date.now(); save(); render(); },
  csv,
  restStop: stopRest,
  restAdd: () => { if (timer) { if (timer.end < Date.now()) startRest(30); else { timer.end += 30000; timer.total += 30000; keepRest(); tick(); } } },
};
function makeDraft(shuffle) {
  if (D.set.split === 'pick' && !D.set.parts.length) return toast('部位を1つ以上選んでください');
  D.draft = generate(shuffle); save(); render(); $('#draft').scrollIntoView({ behavior: 'smooth' });
}
// 値を変えたら、同じ値だった後ろの未完了セットにも反映する
function setVal(it, j, f, v) {
  const old = it.sets[j][f]; it.sets[j][f] = v;
  if (f === 'w') for (let k = j + 1; k < it.sets.length; k++) if (!it.sets[k].done && it.sets[k].w === old) it.sets[k].w = v;
}
function upEx(id, k, v) { const o = { ...exSet(id) }; if (v) o[k] = v; else delete o[k]; D.ex[id] = o; save(); }
const CH = {
  opt: (el) => ACT.opt({ k: el.dataset.k, v: el.value }),
  val: (el) => { const d = el.dataset; const v = el.value === '' ? null : Math.min(9999, Math.max(0, round(+el.value))); setVal(S().items[d.i], +d.j, d.f, d.f === 'r' && v != null ? Math.round(v) : v); save(); setTimeout(() => { if (!document.activeElement || document.activeElement.dataset.ch !== 'val') render(); }, 150); },
  sdate: (el) => { if (!el.value) return; if (el.value > dkey(Date.now())) { toast('未来の日付は選べません'); render(); return; } const s = S(); const o = new Date(s.start); const [y, m, d] = el.value.split('-').map(Number); const n = +new Date(y, m - 1, d, o.getHours(), o.getMinutes()); if (s.end) s.end += n - s.start; s.start = n; save(); render(); },
  sname: (el) => { S().name = el.value.trim() || 'トレーニング'; save(); },
  memo: (el) => upEx(el.dataset.id, 'memo', el.value.trim()),
  step: (el) => upEx(el.dataset.id, 'step', Math.max(0, +el.value) || null),
  hide: (el) => upEx(el.dataset.id, 'hide', el.checked),
  restore: async (el) => {
    const f = el.files[0]; el.value = ''; if (!f) return;
    try {
      const n = cleanData(JSON.parse(await f.text()));
      if (!confirm(`${n.sessions.length}件の記録が入ったバックアップです。いまのデータ（${D.sessions.length}件）をすべて置き換えますか？`)) return;
      D = n; if (!D.bk) D.bk = f.lastModified || Date.now(); storageBroken = false; editId = null; openSet = null; timer = null; tick(); save(); render(); toast('復元しました');
    } catch (e) { toast('このファイルは読み込めませんでした'); }
  },
};
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-tab]');
  if (t) { if (editId && t.dataset.tab !== 'today') toast('修正中の記録は「今日」のタブに残っています'); go(t.dataset.tab); return; }
  if (e.target.classList.contains('sheet-bg')) { ACT.close(); return; }
  const b = e.target.closest('[data-act]'); if (b && !b.disabled) ACT[b.dataset.act](b.dataset);
});
document.addEventListener('input', (e) => { if (e.target.dataset.in === 'find') { query = e.target.value; applyFind(e.target.closest('#sheetBody, #main')); } });

// シートを下へ引いて閉じる。上の見出し、または一番上まで戻した状態の中身から引ける
let pull = null;
$('#sheetBody').addEventListener('touchstart', (e) => {
  const t = e.touches[0];
  pull = e.touches.length === 1 && !e.target.closest('input, select, .pills, .chart') && ($('#sheetBody').scrollTop <= 0 || e.target.closest('.shtop')) ? { x: t.clientX, y: t.clientY, on: false, d: 0 } : null;
}, { passive: true });
$('#sheetBody').addEventListener('touchmove', (e) => {
  if (!pull) return;
  const dx = e.touches[0].clientX - pull.x, dy = e.touches[0].clientY - pull.y;
  if (!pull.on) { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; if (dy <= 0 || Math.abs(dx) > dy) { pull = null; return; } pull.on = true; }
  e.preventDefault(); pull.d = Math.max(0, dy);
  $('#sheetBody').style.transition = 'none'; $('#sheetBody').style.transform = `translateY(${pull.d}px)`;
}, { passive: false });
const endPull = () => {
  if (!pull) return;
  const far = pull.on && pull.d > 90; pull = null;
  $('#sheetBody').style.transition = ''; $('#sheetBody').style.transform = '';
  if (far) ACT.close();
};
$('#sheetBody').addEventListener('touchend', endPull);
$('#sheetBody').addEventListener('touchcancel', endPull);

document.addEventListener('change', (e) => { const k = e.target.dataset.ch; if (k) CH[k](e.target); });

render(); tick(); wake();
// 新しい版は、次にアプリを開いた時にまとめて切り替える（使っている途中で新旧のファイルが混ざらないように）
async function startWorker() {
  const sw = navigator.serviceWorker; const old = !!sw.controller;
  const reg = await sw.register('sw.js');
  if (!reg.waiting || !old) return;
  sw.addEventListener('controllerchange', () => location.reload(), { once: true });
  reg.waiting.postMessage('update');
}
if ('serviceWorker' in navigator && !['127.0.0.1', 'localhost'].includes(location.hostname)) startWorker().catch(() => {});
