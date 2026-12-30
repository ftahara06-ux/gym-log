'use strict';
// メニューの自動作成（根拠は 要件定義書_筋トレ記録.md の「メニュー作成の根拠」にまとめてある）
//
// 考え方：種目に固定の点数を付けるのではなく、「いま足りない筋肉を、限られた時間でどれだけ鍛えられるか」を
// その都度計算し、一番効果の大きい種目から順に選ぶ。
//   点数 ＝ 筋肉ごとの伸びしろ × 種目の向き不向き ÷ かかる時間
// 伸びしろは、直近7日間の有効セット数（直接鍛えたら1、補助的に使ったら0.5）が少ないほど大きい。

// 筋肉ごとの重み（大きな筋肉・見た目や日常動作への影響が大きい筋肉ほど高い。実用上の判断）
const MUSCLE = {
  chest: 1, uchest: 0.25, lats: 0.7, mid: 0.7, erector: 0.15,
  quad: 1, rf: 0.2, ham: 0.7, glute: 0.6, gmed: 0.1, add: 0.1, calf: 0.3,
  fdelt: 0.25, sdelt: 0.6, rdelt: 0.4, bi: 0.55, tri: 0.45, trilong: 0.2, abs: 0.5, obl: 0.12,
};
const PART_MUSCLE = { chest: 'chest', back: 'mid', leg: 'quad', shoulder: 'sdelt', bi: 'bi', tri: 'tri', abs: 'abs' };

// 種目ごとの性質 [難しさ, 準備の秒数, 向き不向き, 使う筋肉, 左右別々に行うか]
// 難しさ：1＝初心者でも安定して行える、2＝慣れが要る、3＝フォームの習得が必要（初心者には選ばない）
// 準備の秒数：移動と、重さやベンチの調整にかかる時間の目安
const STIM = {
  ch_machine: [1, 60, 1, { chest: 1, uchest: 0.5, tri: 0.5, fdelt: 0.5 }],
  ch_bench: [3, 120, 1.05, { chest: 1, uchest: 0.5, tri: 0.5, fdelt: 0.5 }],
  ch_incm: [1, 100, 1, { chest: 1, uchest: 1, tri: 0.5, fdelt: 0.5 }],
  ch_dbp: [2, 80, 1, { chest: 1, uchest: 0.5, tri: 0.5, fdelt: 0.5 }],
  ch_incdb: [2, 90, 1, { chest: 1, uchest: 1, tri: 0.5, fdelt: 0.5 }],
  ch_smith: [2, 120, 1, { chest: 1, uchest: 0.5, tri: 0.5, fdelt: 0.5 }],
  ch_smithinc: [2, 130, 1, { chest: 1, uchest: 1, tri: 0.5, fdelt: 0.5 }],
  ch_fly: [1, 60, 1, { chest: 1 }],
  ch_dbfly: [2, 80, 0.9, { chest: 1 }],
  ch_cable: [2, 80, 1, { chest: 1 }],
  ch_dip: [2, 60, 0.95, { chest: 1, tri: 0.5, fdelt: 0.5 }],

  bk_lat: [1, 60, 1, { lats: 1, mid: 0.5, bi: 0.5 }],
  bk_chin: [2, 60, 1, { lats: 1, mid: 0.5, bi: 0.5 }],
  bk_pull: [3, 60, 1.05, { lats: 1, mid: 0.5, bi: 0.5 }],
  bk_row: [1, 60, 1, { mid: 1, lats: 0.5, bi: 0.5, rdelt: 0.5 }],
  bk_tbar: [2, 110, 1.05, { mid: 1, lats: 0.5, bi: 0.5, rdelt: 0.5, erector: 0.5 }],
  bk_lowrow: [1, 100, 1, { mid: 1, lats: 0.5, bi: 0.5, rdelt: 0.5 }],
  bk_bent: [3, 120, 1, { mid: 1, lats: 0.5, bi: 0.5, rdelt: 0.5, erector: 0.5 }],
  bk_onehand: [2, 80, 1, { mid: 1, lats: 0.5, bi: 0.5, rdelt: 0.5 }, 1],
  bk_cable: [2, 80, 1, { lats: 1 }],
  bk_dead: [3, 150, 0.75, { erector: 1, glute: 1, ham: 0.5, quad: 0.5, mid: 0.5 }],
  bk_ext: [1, 60, 1, { erector: 1 }],
  bk_bench: [2, 60, 1, { erector: 1, glute: 0.5, ham: 0.5 }],

  lg_press: [1, 60, 1, { quad: 1, glute: 0.5, add: 0.5 }],
  lg_press2: [1, 130, 1, { quad: 1, glute: 0.5, add: 0.5 }],
  lg_squat: [3, 130, 1.05, { quad: 1, glute: 1, add: 1, erector: 0.5 }],
  lg_smith: [2, 120, 1, { quad: 1, glute: 1, add: 1 }],
  lg_goblet: [1, 75, 0.85, { quad: 1, glute: 0.5, add: 0.5 }],
  lg_bulg: [2, 90, 1, { quad: 1, glute: 1, add: 0.5, gmed: 0.5 }, 1],
  lg_lunge: [2, 75, 0.95, { quad: 1, glute: 1, add: 0.5, gmed: 0.5 }, 1],
  lg_rdl: [3, 120, 1, { ham: 1, glute: 1, erector: 0.5 }],
  lg_curl: [1, 60, 1, { ham: 1 }],
  lg_ext: [1, 60, 1, { quad: 1, rf: 1 }],
  lg_abd: [1, 60, 1, { gmed: 1, glute: 0.5 }],
  lg_add: [1, 60, 1, { add: 1 }],
  lg_calf: [1, 100, 1, { calf: 1 }],

  sh_press: [1, 60, 1, { fdelt: 1, sdelt: 0.5, tri: 0.5 }],
  sh_dbp: [2, 90, 1.05, { fdelt: 1, sdelt: 0.5, tri: 0.5 }],
  sh_smith: [2, 130, 1, { fdelt: 1, sdelt: 0.5, tri: 0.5 }],
  sh_side: [1, 60, 1, { sdelt: 1 }],
  sh_cside: [2, 80, 1, { sdelt: 1 }, 1],
  sh_rear: [1, 60, 1, { rdelt: 1 }],
  sh_dbrear: [2, 60, 0.95, { rdelt: 1 }],
  sh_face: [2, 80, 1, { rdelt: 1, mid: 0.5 }],
  sh_front: [1, 60, 0.8, { fdelt: 1 }],

  bi_machine: [1, 60, 1, { bi: 1 }],
  bi_ez: [2, 75, 1.05, { bi: 1 }],
  bi_db: [1, 60, 0.98, { bi: 1 }],
  bi_cable: [1, 80, 1, { bi: 1 }],
  bi_preacher: [2, 80, 1.03, { bi: 1 }],
  bi_incline: [2, 85, 1.03, { bi: 1 }],
  bi_hammer: [1, 60, 0.96, { bi: 1 }],

  tr_push: [1, 75, 1, { tri: 1, trilong: 0.5 }],
  tr_over: [1, 65, 1, { tri: 1, trilong: 1 }],
  tr_skull: [2, 90, 1, { tri: 1, trilong: 1 }],
  tr_narrow: [3, 120, 1, { tri: 1, chest: 0.5, fdelt: 0.5 }],
  tr_kick: [1, 60, 0.85, { tri: 1, trilong: 0.5 }],

  ab_crunch: [1, 60, 1, { abs: 1 }],
  ab_rot: [1, 60, 1, { obl: 1 }, 1],
  ab_situp: [1, 60, 0.95, { abs: 1 }],
  ab_leg: [2, 60, 1.03, { abs: 1 }],
  ab_plank: [1, 45, 0.9, { abs: 0.5, obl: 0.5 }],
  ab_cable: [2, 80, 1, { abs: 1 }],
};
const stimOf = (ex) => STIM[ex.id] || [1, 60, 1, { [PART_MUSCLE[ex.part]]: 1 }];

// 必ず入れる土台の動き。短い時間でも、全身の大きな筋肉を外さないため
const CORE = {
  full: [['squat', 'lunge'], ['flat', 'incline'], ['vertical', 'row']],
  upper: [['flat', 'incline'], ['vertical', 'row']],
  lower: [['squat', 'lunge'], ['hinge', 'curl']],
  push: [['flat', 'incline']],
  pull: [['vertical', 'row']],
  legs: [['squat', 'lunge'], ['hinge', 'curl']],
};
// 角度や足の置き方が違うだけで、動きが近いもの
const FAMILY = { flat: 'press', incline: 'press', dip: 'press', squat: 'knee', lunge: 'knee', crunch: 'abs', legraise: 'abs', plank: 'abs' };
const LEG_MUSCLE = ['quad', 'rf', 'ham', 'glute', 'gmed', 'add', 'calf'];
// 弱めたい組み合わせ：腰に負担の大きい種目どうし
const HEAVY_BACK = ['bk_dead', 'lg_rdl', 'bk_bent', 'lg_squat'];

// 目的が「高重量」の時に、4〜6回の重さで行う種目。姿勢が安定し、少しずつ重くできるものに限る
const HEAVY = ['ch_bench', 'ch_smith', 'ch_smithinc', 'ch_machine', 'ch_incm', 'lg_squat', 'lg_smith', 'lg_press', 'lg_press2', 'bk_dead', 'sh_press', 'sh_smith', 'tr_narrow'];
// ダンベルや、左右別々に行う種目。重すぎるとふらつきやすい
const isLight = (e) => !!stimOf(e)[4] || /ダンベル/.test(e.eq || '');

// 全身の日に、1つの部位から選ぶ種目数の上限。準備と休憩が短い種目の多い脚に偏るのを防ぐ
const DAY_CAP = 12; // 1回に、1つの筋肉へ入れる有効セット数の上限
const FULL_CAP = { leg: 2, chest: 2, back: 2, shoulder: 1, bi: 1, tri: 1, abs: 1 };
const FULL_CAP_LONG = { leg: 3, chest: 2, back: 3, shoulder: 2, bi: 1, tri: 1, abs: 1 }; // 90分の時

function lastTrained(part) {
  const l = D.sessions.filter((s) => s.items.some((i) => getEx(i.ex, i.name).part === part && doneSets(i).length));
  return l.length ? Math.max(...l.map((s) => s.start)) : 0;
}
// 週3回までは毎回全身、週4回以上は上半身と下半身を交互に。どちらも各部位を週2回以上鍛えられる
function autoSplit() {
  if (D.set.freq !== 'high') return 'full';
  const upper = Math.max(...['chest', 'back', 'shoulder'].map(lastTrained));
  return upper <= lastTrained('leg') ? 'upper' : 'lower';
}

// 直近7日間の有効セット数と、昨日・今日鍛えたばかりの筋肉
function recentLoad() {
  const vol = {}, fresh = {};
  D.sessions.forEach((s) => {
    const d = daysAgo(s.start);
    if (d < 0 || d > 6) return;
    s.items.forEach((i) => {
      const ex = getEx(i.ex, i.name);
      if (ex.part === 'cardio') return;
      const n = doneSets(i).length;
      Object.entries(stimOf(ex)[3]).forEach(([m, c]) => { vol[m] = (vol[m] || 0) + n * c; if (d <= 1) fresh[m] = (fresh[m] || 0) + n * c; });
    });
  });
  return { vol, fresh };
}

// 部位ごとの有効セット数（履歴の表示用。数え方はメニュー作成と同じ）
const MUSCLE_PART = {
  chest: 'chest', uchest: 'chest', lats: 'back', mid: 'back', erector: 'back', fdelt: 'shoulder', sdelt: 'shoulder', rdelt: 'shoulder',
  bi: 'bi', tri: 'tri', trilong: 'tri', abs: 'abs', obl: 'abs',
};
function partLoad(ex) {
  const o = {};
  Object.entries(stimOf(ex)[3]).forEach(([m, c]) => { const p = MUSCLE_PART[m] || 'leg'; o[p] = Math.max(o[p] || 0, c); });
  return o;
}

function scheme(ex) {
  if (ex.part === 'cardio') return { n: 1, lo: 0, hi: 0, rest: 0 };
  let [n, lo, hi, rest] = GOALS[D.set.goal][ex.main ? 'main' : 'sub'];
  if (D.set.goal === 'power' && ex.main) {
    if (isLight(ex)) [lo, hi, rest] = [8, 12, 120];
    else if (!HEAVY.includes(ex.id)) [lo, hi, rest] = [6, 8, 150];   // 引く種目など、反動が出やすいもの
    else if (D.set.level === 'beg') [lo, hi] = [6, 8];
  }
  if (ex.unit === 'sec') [lo, hi, rest] = [30, 60, 75];
  else if (ex.part === 'abs') [lo, hi, rest] = [12, 20, 75];
  return { n, lo, hi, rest };
}
function itemSec(it) {
  const ex = getEx(it.ex);
  if (ex.part === 'cardio') return (it.min || 10) * 60 + 60;
  const st = stimOf(ex);
  return it.n * ((st[4] ? 75 : 40) + it.rest) + st[1];
}
const menuMin = (items) => Math.round((items.reduce((a, i) => a + itemSec(i), 0) + 300) / 60);

function generate(shuffle) {
  const st = D.set;
  const split = st.split === 'auto' ? autoSplit() : st.split;
  const parts = split === 'pick' ? STRENGTH_PARTS.filter((p) => st.parts.includes(p)) : SPLITS[split].parts;
  const cardio = Math.min(st.cardio, Math.max(0, st.time - 20));
  let left = st.time * 60 - 300 - (cardio ? cardio * 60 + 60 : 0);
  const { vol, fresh } = recentLoad();
  const today = {};          // 今日のメニューで入る有効セット数
  const items = [];
  const luck = {};
  let restCap = 999;
  // デッドリフトは背中の種目だが、脚とお尻も大きく使うので、下半身の日にも候補に入れる
  // 翌日に脚を鍛えることが多い上半身の日には入れない。肩の後ろは引く動きなので、引く日の候補に加える
  const inParts = (e) => (e.id === 'bk_dead' && split === 'upper' ? false : parts.includes(e.part) || (e.id === 'bk_dead' && parts.includes('leg')) || (split === 'pull' && e.pat === 'rear'));
  // デッドリフトは回復に時間がかかるので、週1回くらいになるようにする
  const deadDone = D.sessions.some((s) => inDays(s.start, 7) && s.items.some((i) => i.ex === 'bk_dead' && doneSets(i).length));
  const cap = split === 'full' ? (st.time >= 90 ? FULL_CAP_LONG : FULL_CAP) : null;
  const countOf = (p) => items.filter((i) => getEx(i.ex).part === p).length;
  // 前回、背中を「上から引く」「前から引く」の片方だけにしていたら、今回はもう片方を優先する
  const backPats = (() => {
    const l = D.sessions.slice().sort((a, b) => b.start - a.start).map((s) => new Set(s.items.filter((i) => doneSets(i).length).map((i) => getEx(i.ex, i.name).pat).filter((p) => p === 'vertical' || p === 'row'))).find((x) => x.size);
    return l && l.size === 1 ? [...l][0] : '';
  })();
  // 直近7日間に、その部位の種目を一度も行っていない部位（二頭のように、背中の種目で間接的に使うだけの部位が後回しになり続けるのを防ぐ）
  const direct = new Set(D.sessions.filter((s) => inDays(s.start, 7)).flatMap((s) => s.items.filter((i) => doneSets(i).length).map((i) => getEx(i.ex, i.name).part)));
  let coreStage = true;
  const pool = allEx().filter((e) => inParts(e) && !exSet(e.id).hide && !(st.level === 'beg' && stimOf(e)[0] > 2));
  pool.forEach((e) => { luck[e.id] = shuffle ? 0.6 + Math.random() * 0.8 : 1; });
  const recent = new Set(D.sessions.filter((s) => inDays(s.start, 29)).flatMap((s) => s.items.map((i) => i.ex)));

  // n セット行った時の、筋肉ごとの伸びしろの合計。セット数が増えるほど、1セットの効果は小さくなる
  const gain = (e, n) => Object.entries(stimOf(e)[3]).reduce((a, [m, c]) => {
    const v = (vol[m] || 0) + (today[m] || 0);
    let g = MUSCLE[m] * Math.log((1 + v + c * n) / (1 + v));
    if (LEG_MUSCLE.includes(m) && !parts.includes('leg')) g *= 0.1;   // 脚を鍛えない日は、脚への効果を数えない
    if ((fresh[m] || 0) >= 3) g *= 0.5;                 // 昨日鍛えたばかりの筋肉は休ませる
    if ((today[m] || 0) + c * n > 9) g *= 0.3;           // 1回に詰め込みすぎない
    return a + g;
  }, 0);
  const fit = (e) => {
    const s = stimOf(e);
    let q = s[2] * luck[e.id];
    if (st.level === 'beg' && s[0] === 2) q *= 0.6;
    if (st.level === 'adv' && s[0] >= 2) q *= 1.12;      // フリーウエイトも使いたい人向けの調整
    if (st.goal === 'power') q *= !e.main ? 0.6 : isLight(e) ? 0.8 : s[0] === 3 ? 1.35 : 1.1;
    if (e.id === 'bk_dead' && deadDone) q *= 0.4;
    if (st.goal === 'power' && e.id === 'bk_dead') q *= 1.45;   // 重さを伸ばす目的では、スクワット・ベンチプレスと並ぶ主役
    if (st.goal === 'fit' && e.main) q *= 1.15;          // 一度に多くの筋肉を使える種目
    if (recent.has(e.id)) q *= 1.08;                     // 続けて行うと、重さの伸びを追いやすい
    if (items.some((i) => { const x = getEx(i.ex); return x.pat === e.pat && (x.part === e.part || e.pat === 'hinge'); })) q *= e.main ? 0.4 : 0.2;
    if (items.some((i) => { const x = getEx(i.ex); return x.pat !== e.pat && FAMILY[x.pat] && FAMILY[x.pat] === FAMILY[e.pat]; })) q *= 0.6;
    if (cap) q *= 0.75 ** countOf(e.part);               // 全身の日は、同じ部位が続くほど点数を下げる
    if (direct.size && !direct.has(parts.includes(e.part) || e.id !== 'bk_dead' ? e.part : 'leg')) q *= 1.3;
    if (coreStage && e.pat === backPats) q *= 0.7;
    if (split === 'push' && e.pat === 'rear') q *= 0.4;            // 肩の後ろは引く動き
    if (HEAVY_BACK.includes(e.id) && !(st.goal === 'power' && e.id === 'lg_squat')) q *= 0.6 ** items.filter((i) => HEAVY_BACK.includes(i.ex)).length;
    return q;
  };
  // 1回に、1つの筋肉へ入れる有効セット数の上限を超えるか（超えた分は、上乗せの効果が見えにくい）
  const over = (e, n) => Object.entries(stimOf(e)[3]).some(([m, c]) => c >= 1 && (today[m] || 0) + c * n > DAY_CAP);
  const best = (cand, n) => {
    let top = null;
    cand.forEach((e) => {
      if (items.some((i) => i.ex === e.id)) return;
      if (cap && countOf(e.part) >= cap[e.part]) return;
      const base = scheme(e);
      if (e.main) base.rest = Math.min(base.rest, restCap);
      for (let k = Math.min(n, base.n); k >= Math.min(2, base.n); k--) {
        if (over(e, k)) continue;
        const it = { ex: e.id, ...base, n: k };
        const sec = itemSec(it);
        if (sec > left) continue;
        const score = gain(e, k) * fit(e) / (sec / 60) ** 0.8;
        if (!top || score > top.score) top = { it, score, sec };
        break;                                          // 入る中で一番多いセット数を使う
      }
    });
    return top;
  };
  const put = (t) => {
    left -= t.sec; items.push(t.it);
    Object.entries(stimOf(getEx(t.it.ex))[3]).forEach(([m, c]) => { today[m] = (today[m] || 0) + c * t.it.n; });
  };

  // 1. 土台の動きを入れる。時間が足りない時は2セットにして、動きの種類を優先する
  const core = CORE[split] || [];
  const mainSec = 3 * (40 + GOALS[st.goal].main[3]) + 100;
  // 2セットずつでも入らない時は休憩を2分までにして、背中などの抜けを防ぐ
  if (core.length * (2 * (40 + GOALS[st.goal].main[3]) + 130) > left) restCap = 120;
  // それでも入らない短い日は、休憩をさらに短くする（高重量は休憩が大事なので2分のまま）
  if (st.goal !== 'power' && core.length * (2 * (40 + restCap) + 80) > left) restCap = Math.max(60, Math.floor(((left - core.length * 80) / (core.length * 2) - 40) / 15) * 15);
  const n0 = core.length * mainSec > left ? 2 : 9;
  // 全部は入らない時に同じ部位ばかり抜けないよう、伸びしろの大きい動きから入れる
  const wait = core.slice();
  while (wait.length) {
    const t = wait.map((pats, i) => ({ i, t: best(pool.filter((e) => pats.includes(e.pat)), n0) })).filter((x) => x.t).sort((a, b) => b.t.score - a.t.score)[0];
    if (!t) break;
    put(t.t); wait.splice(t.i, 1);
  }
  coreStage = false;
  // 2. 残りの時間で、効果の大きい種目から足す
  while (items.length < 9) { const t = best(pool, 9); if (!t) break; put(t); }
  // 3. 時間が余ったら、伸びしろの大きい種目からセットを足す（1種目4セットまで）
  for (;;) {
    const up = items.filter((i) => i.n < (st.goal === 'power' && getEx(i.ex).main ? 3 : 4) && !over(getEx(i.ex), 1) && itemSec({ ...i, n: i.n + 1 }) - itemSec(i) <= left)
      .map((i) => ({ i, g: gain(getEx(i.ex), 1) / (itemSec({ ...i, n: i.n + 1 }) - itemSec(i)) })).sort((a, b) => b.g - a.g)[0];
    if (!up) break;
    left -= itemSec({ ...up.i, n: up.i.n + 1 }) - itemSec(up.i);
    up.i.n++;
    Object.entries(stimOf(getEx(up.i.ex))[3]).forEach(([m, c]) => { today[m] = (today[m] || 0) + c; });
  }
  // 並び順：重い種目を先に、ふくらはぎ・内もも・外ももは同じ部位の中で後ろに、腹は最後に（先に行った種目ほど筋力が伸びやすい）
  const small = ['calf', 'abd', 'add'];
  const at = (e) => { const k = parts.indexOf(e.part); return k >= 0 ? k : e.id === 'bk_dead' && parts.includes('leg') ? parts.indexOf('leg') + 0.5 : parts.length; };
  const rank = (i) => { const e = getEx(i.ex); return (e.part === 'abs' ? 100 : 0) + (e.main ? 0 : 20) + at(e) + (small.includes(e.pat) ? 0.7 : 0); };
  items.sort((a, b) => rank(a) - rank(b));
  if (cardio) {
    const c = allEx().filter((e) => e.part === 'cardio' && !exSet(e.id).hide);
    const e = c[shuffle ? Math.floor(Math.random() * c.length) : 0];
    if (e) items.push({ ex: e.id, ...scheme(e), min: cardio });
  }
  const name = split === 'pick' ? parts.map((p) => PARTS[p].replace(/（.*/, '')).join('・') : SPLITS[split].name.replace(/（.*/, '');
  return { name, items, short: st.time - menuMin(items) >= 10 };
}
