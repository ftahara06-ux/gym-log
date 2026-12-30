'use strict';
// 種目のイラスト（100×100の枠に、関節の位置から人の形を描く）
// a＝始め、b＝終わりの姿勢。間の動きは計算で作る。青は主に効く部位、灰色は器具
//
// 姿勢の書き方（座標は [x, y]）
//  s 肩 / p 腰 / w 手 / f 足首 / w2・f2 反対側の手足 / e 肘 と ha 前腕の角度 / k 膝 と fa すねの角度
//  （角度は 0＝右、90＝下、-90＝上）　t つま先の向き / hd 頭の位置の調整
// 器具の書き方：['line',x1,y1,x2,y2] ['bench'] ['seat'] ['cable',x,y]（手とつなぐ） など
// hold（手に持つもの）：bar＝バーベル、db＝ダンベル、grip＝マシンの持ち手、lbar＝横長のバー

const LIE = { s: [32, 60], p: [60, 60], f: [77, 91] };
const INC = { s: [36, 42], p: [54, 63], f: [73, 91] };
const SEAT = { s: [40, 38], p: [42, 66], f: [61, 90] };
const STAND = { s: [48, 28], p: [47, 55], f: [47, 91] };
const BENT = { s: [59, 40], p: [35, 53], f: [42, 91] };
const FSEAT = { s: [50, 39], p: [50, 66], f: [11, 91] };
const FSTAND = { s: [50, 29], p: [50, 56], f: [8, 92] };
const FLAT = [['bench']];
const INCB = [['incline']];
const CHAIR = [['seat']];
const RAIL = (x) => ['line', x, 8, x, 93];
const COL = (x, y) => [['line', x, 6, x, 93], ['cable', x, y]];

const FIGS = {
  std: { a: { ...STAND, w: [52, 56] } },
  // 胸
  ch_machine: { ...{ hold: 'grip' }, pr: CHAIR, a: { ...SEAT, w: [67, 44] }, b: { ...SEAT, w: [52, 47] } },
  ch_bench: { hold: 'bar', pr: [...FLAT, ['line', 14, 38, 14, 93], ['line', 14, 38, 18, 34]], a: { ...LIE, w: [35, 32] }, b: { ...LIE, w: [43, 50] } },
  ch_incm: { hold: 'grip', pr: [...INCB, ['lever', 20, 14]], a: { ...INC, w: [55, 22] }, b: { ...INC, w: [48, 36] } },
  ch_dbp: { hold: 'db', pr: FLAT, a: { ...LIE, w: [34, 32] }, b: { ...LIE, w: [42, 50] } },
  ch_incdb: { hold: 'db', pr: INCB, a: { ...INC, w: [44, 16] }, b: { ...INC, w: [49, 34] } },
  ch_smith: { hold: 'bar', pr: [...FLAT, RAIL(40)], a: { ...LIE, w: [40, 33] }, b: { ...LIE, w: [40, 50] } },
  ch_smithinc: { hold: 'bar', pr: [...INCB, RAIL(46)], a: { ...INC, w: [46, 16] }, b: { ...INC, w: [46, 32] } },
  ch_fly: { arc: "w", front: 1, ab: -1, hold: 'grip', pr: [['fback']], a: { ...FSEAT, w: [9, 45] }, b: { ...FSEAT, w: [35, 42] } },
  ch_dbfly: { arc: "w", ab: -1, front: 1, hold: 'db', pr: [['fbench']], a: { ...FSTAND, s: [50, 33], p: [50, 60], w: [35, 36] }, b: { ...FSTAND, s: [50, 33], p: [50, 60], w: [6, 40] } },
  ch_cable: { arc: "w", front: 1, ab: -1, hold: "grip", pr: [['line', 6, 6, 6, 93], ['line', 94, 6, 94, 93], ['fcable', 44, 12]], a: { ...FSTAND, w: [8, 41] }, b: { ...FSTAND, w: [34, 24] } },
  ch_dip: { kb: -1, pr: [['line', 54, 58, 54, 93], ['line', 46, 58, 66, 58], ['knee']], a: { s: [48, 31], p: [42, 57], f: [28, 78], w: [54, 57], t: [-7, 4] }, b: { s: [52, 44], p: [42, 69], f: [28, 89], w: [54, 57], t: [-7, 4] } },
  // 背中
  bk_lat: { front: 1, hold: 'lbar', pr: [['fseat'], ['fcable', 0, 4]], a: { ...FSEAT, w: [24, 36] }, b: { ...FSEAT, w: [22, 15] } },
  bk_chin: { pr: [['bar', 56, 12], ['line', 78, 6, 78, 93], ['line', 56, 12, 78, 12], ['knee', 78]], a: { s: [48, 23], p: [44, 50], f: [30, 72], w: [56, 12], t: [-7, 4] }, b: { s: [49, 39], p: [46, 66], f: [32, 88], w: [56, 12], t: [-7, 4] } },
  bk_pull: { pr: [['bar', 56, 12], ['line', 78, 6, 78, 93], ['line', 56, 12, 78, 12]], a: { s: [48, 23], p: [44, 50], f: [30, 72], w: [56, 12], t: [-7, 4] }, b: { s: [49, 39], p: [46, 66], f: [32, 88], w: [56, 12], t: [-7, 4] } },
  bk_row: { hold: 'grip', pr: [['stool'], ['pad', 53, 38, 53, 56], ['line', 55, 48, 66, 93]], a: { ...SEAT, w: [47, 51] }, b: { ...SEAT, w: [67, 44] } },
  bk_tbar: { hold: 'bar', pr: [['lever', 8, 91]], a: { ...BENT, w: [56, 55] }, b: { ...BENT, w: [62, 67] } },
  bk_lowrow: { hold: 'grip', pr: [['stool'], ['pad', 53, 38, 53, 56], ['lever', 84, 22], ['disc', 84, 40]], a: { ...SEAT, w: [46, 58] }, b: { ...SEAT, w: [64, 52] } },
  bk_bent: { hold: 'bar', a: { ...BENT, w: [50, 55] }, b: { ...BENT, w: [58, 68] } },
  bk_onehand: { hold: 'db', pr: [['line', 62, 72, 94, 72], ['line', 68, 72, 68, 93], ['line', 88, 72, 88, 93]], a: { ...BENT, w: [50, 54], w2: [74, 63] }, b: { ...BENT, w: [55, 67], w2: [74, 63] } },
  bk_cable: { arc: "w", hold: 'grip', pr: COL(88, 10), a: { s: [46, 31], p: [38, 57], f: [43, 92], w: [50, 59] }, b: { s: [46, 31], p: [38, 57], f: [43, 92], w: [72, 22] } },
  bk_dead: { hold: 'big', a: { s: [54, 46], p: [31, 62], f: [45, 91], w: [54, 74] }, b: { ...STAND, w: [52, 56] } },
  bk_ext: { pr: [['stool'], ['spad']], a: { s: [31, 44], p: [42, 67], f: [62, 90], w: [44, 53] }, b: { s: [55, 43], p: [42, 67], f: [62, 90], w: [60, 58] } },
  bk_bench: { pr: [['pad', 42, 66, 54, 60], ['line', 48, 64, 48, 93], ['line', 14, 88, 26, 93]], a: { s: [66, 36], p: [47, 57], f: [20, 84], w: [62, 48] }, b: { s: [70, 73], p: [47, 57], f: [20, 84], w: [60, 78] } },
  // 脚・お尻
  lg_press: { pr: [['line', 20, 34, 32, 74], ['line', 32, 74, 48, 74], ['line', 40, 74, 40, 93], ['plate', 0]], a: { s: [27, 44], p: [37, 69], f: [73, 60], w: [44, 66], t: [1, -9] }, b: { s: [27, 44], p: [37, 69], f: [58, 62], w: [44, 66], t: [1, -9] } },
  lg_press2: { pr: [['line', 14, 50, 38, 82], ['line', 38, 82, 48, 86], ['line', 52, 88, 94, 46], ['plate', 1]], a: { s: [23, 54], p: [42, 74], f: [68, 48], w: [42, 72], t: [-6, -7] }, b: { s: [23, 54], p: [42, 74], f: [57, 59], w: [42, 72], t: [-6, -7] } },
  lg_squat: { hold: 'back', a: { s: [51, 47], p: [32, 67], f: [46, 91], w: [54, 45] }, b: { ...STAND, w: [51, 27] } },
  lg_smith: { hold: 'back', pr: [RAIL(43)], a: { s: [46, 49], p: [35, 74], f: [58, 91], w: [49, 47] }, b: { s: [46, 28], p: [46, 55], f: [56, 91], w: [49, 27] } },
  lg_goblet: { hold: 'db', a: { s: [48, 46], p: [33, 69], f: [46, 91], w: [58, 56] }, b: { ...STAND, w: [58, 40] } },
  lg_bulg: { hold: 'db', pr: [['line', 6, 77, 30, 77], ['line', 11, 77, 11, 93], ['line', 25, 77, 25, 93]], a: { s: [51, 43], p: [45, 70], f: [58, 91], f2: [21, 74], w: [52, 70] }, b: { s: [50, 29], p: [47, 56], f: [58, 91], f2: [21, 74], w: [51, 56] } },
  lg_lunge: { hold: 'db', a: { s: [46, 43], p: [45, 70], f: [66, 91], f2: [18, 87], w: [47, 70] }, b: { s: [46, 32], p: [45, 59], f: [64, 91], f2: [24, 88], w: [47, 59] } },
  lg_rdl: { hold: 'bar', a: { ...BENT, w: [58, 68] }, b: { ...STAND, w: [52, 56] } },
  lg_curl: { pr: [['line', 14, 68, 68, 68], ['line', 24, 68, 24, 93], ['line', 60, 68, 60, 93], ['roller']], a: { s: [27, 61], p: [54, 62], k: [73, 63], fa: -110, w: [27, 76], t: [-7, -3] }, b: { s: [27, 61], p: [54, 62], k: [73, 63], fa: 0, w: [27, 76], t: [2, 7] } },
  lg_ext: { pr: [...CHAIR, ['roller']], a: { ...SEAT, k: [60, 68], fa: -4, w: [44, 64], t: [3, -7] }, b: { ...SEAT, k: [60, 68], fa: 92, w: [44, 64], t: [7, 2] } },
  lg_abd: { front: 1, pr: [['fback'], ['kpads', 1]], a: { ...FSEAT, f: [29, 90], w: [15, 64] }, b: { ...FSEAT, f: [8, 92], w: [15, 64] } },
  lg_add: { front: 1, pr: [['fback'], ['kpads', -1]], a: { ...FSEAT, f: [8, 92], w: [15, 64] }, b: { ...FSEAT, f: [29, 90], w: [15, 64] } },
  lg_calf: { hold: 'back', hl: 'shin', pr: [RAIL(45), ['line', 50, 93, 66, 93]], a: { s: [48, 22], p: [48, 49], f: [49, 84], w: [51, 21], t: [6, 7] }, b: { s: [48, 30], p: [48, 57], f: [48, 92], w: [51, 29], t: [8, 0] } },
  // 肩
  sh_press: { front: 1, hold: 'grip', pr: [['fback']], a: { ...FSEAT, w: [15, 13] }, b: { ...FSEAT, w: [20, 32] } },
  sh_dbp: { front: 1, hold: 'db', pr: [['fseat']], a: { ...FSEAT, w: [13, 13] }, b: { ...FSEAT, w: [21, 32] } },
  sh_smith: { front: 1, hold: 'lbar', pr: [['fseat'], ['line', 10, 6, 10, 93], ['line', 90, 6, 90, 93]], a: { ...FSEAT, w: [19, 13] }, b: { ...FSEAT, w: [19, 32] } },
  sh_side: { arc: "w", front: 1, hold: 'db', ab: -1, a: { ...FSTAND, w: [36, 28] }, b: { ...FSTAND, w: [17, 55] } },
  sh_cside: { arc: "w", front: 1, ab: -1, pr: [['line', 10, 6, 10, 93], ['cable', 10, 86]], a: { ...FSTAND, w: [36, 28], w2: [11, 52] }, b: { ...FSTAND, w: [14, 56], w2: [11, 52] } },
  sh_rear: { arc: "w", front: 1, ab: -1, hold: 'grip', pr: [['fseat'], ['cpad']], a: { ...FSEAT, w: [35, 40] }, b: { ...FSEAT, w: [6, 48] } },
  sh_dbrear: { arc: "w", ab: -1, front: 1, hold: 'db', a: { s: [50, 46], p: [50, 59], f: [9, 92], w: [35, 46], hd: [0, 8] }, b: { s: [50, 46], p: [50, 59], f: [9, 92], w: [8, 72], hd: [0, 8] } },
  sh_face: { ab: -1, pr: COL(92, 22), hold: 'grip', a: { ...STAND, e: [41, 33], ha: -12 }, b: { ...STAND, e: [62, 28], ha: -4 } },
  sh_front: { arc: "w", hold: 'db', a: { ...STAND, w: [76, 28] }, b: { ...STAND, w: [54, 55] } },
  // 腕
  bi_machine: { hold: 'grip', pr: [...CHAIR, ['pad', 38, 56, 50, 56]], a: { ...SEAT, e: [48, 50], ha: -45 }, b: { ...SEAT, e: [48, 50], ha: 45 } },
  bi_ez: { hold: 'ez', a: { ...STAND, e: [51, 41], ha: -36 }, b: { ...STAND, e: [51, 41], ha: 70 } },
  bi_db: { hold: 'db', a: { ...STAND, e: [51, 41], ha: -36 }, b: { ...STAND, e: [51, 41], ha: 70 } },
  bi_cable: { hold: 'grip', pr: COL(88, 88), a: { ...STAND, e: [51, 41], ha: -36 }, b: { ...STAND, e: [51, 41], ha: 70 } },
  bi_preacher: { hold: 'ez', pr: [['stool'], ['pad', 48, 46, 61, 60], ['line', 56, 55, 58, 93]], a: { ...SEAT, e: [51, 47], ha: -80 }, b: { ...SEAT, e: [51, 47], ha: 38 } },
  bi_incline: { hold: 'db', pr: INCB, a: { ...INC, e: [35, 56], ha: -40 }, b: { ...INC, e: [35, 56], ha: 85 } },
  bi_hammer: { hold: 'dbv', a: { ...STAND, e: [51, 41], ha: -36 }, b: { ...STAND, e: [51, 41], ha: 70 } },
  tr_push: { hold: 'grip', pr: COL(88, 10), a: { ...STAND, e: [49, 42], ha: 62 }, b: { ...STAND, e: [49, 42], ha: -30 } },
  tr_over: { hold: 'db', pr: CHAIR, a: { ...SEAT, e: [36, 25], ha: -88, hd: [6, 2] }, b: { ...SEAT, e: [36, 25], ha: 128, hd: [6, 2] } },
  tr_skull: { hold: 'ez', pr: FLAT, a: { ...LIE, e: [30, 46], ha: -85 }, b: { ...LIE, e: [30, 46], ha: -190 } },
  tr_narrow: { hold: 'bar', pr: [...FLAT, ['line', 14, 38, 14, 93], ['line', 14, 38, 18, 34]], a: { ...LIE, w: [35, 32] }, b: { ...LIE, w: [43, 50] } },
  tr_kick: { hold: 'db', pr: [['line', 62, 72, 94, 72], ['line', 68, 72, 68, 93], ['line', 88, 72, 88, 93]], a: { ...BENT, e: [47, 46], ha: 168, w2: [74, 63] }, b: { ...BENT, e: [47, 46], ha: 82, w2: [74, 63] } },
  // 腹
  ab_crunch: { hold: 'grip', pr: [['seat']], a: { s: [57, 46], p: [42, 67], f: [62, 90], w: [67, 38] }, b: { ...SEAT, w: [52, 30] } },
  ab_rot: { front: 1, pr: [['fseat'], ['turn'], ['cpad']], a: { ...FSEAT, w: [4, 52] }, b: { ...FSEAT, w: [4, 52] } },
  ab_situp: { pr: [['line', 12, 82, 62, 68], ['line', 22, 80, 22, 93], ['line', 56, 70, 56, 93], ['line', 70, 78, 82, 84]], a: { s: [48, 37], p: [54, 63], f: [77, 79], w: [58, 46] }, b: { s: [27, 71], p: [54, 63], f: [77, 79], w: [36, 60] } },
  ab_leg: { arc: "f", pr: [['line', 8, 69, 62, 69], ['line', 18, 69, 18, 93], ['line', 54, 69, 54, 93]], a: { s: [27, 62], p: [54, 62], f: [68, 27], w: [48, 66], t: [5, -5] }, b: { s: [27, 62], p: [54, 62], f: [91, 64], w: [48, 66], t: [3, -7] } },
  ab_plank: { floor: 92, a: { s: [70, 70], p: [43, 76], f: [7, 86], e: [70, 87], ha: 0, t: [0, 6] } },
  ab_cable: { pr: COL(90, 8), a: { s: [62, 59], p: [42, 69], k: [47, 88], fa: 180, w: [73, 62], t: [-7, 2] }, b: { s: [51, 43], p: [42, 69], k: [47, 88], fa: 180, w: [64, 34], t: [-7, 2] } },
  // 有酸素
  ca_tread: { pr: [['line', 10, 93, 84, 93], ['line', 80, 93, 86, 44], ['line', 86, 44, 76, 42]], a: { s: [47, 29], p: [43, 56], f: [66, 82], f2: [20, 82], w: [64, 40], w2: [36, 50] }, b: { s: [47, 29], p: [43, 56], f: [34, 88], f2: [56, 88], w: [46, 52], w2: [56, 48] } },
  ca_cross: { hold: 'pole', pr: [['line', 14, 93, 90, 93], ['disc', 80, 82]], a: { s: [44, 30], p: [42, 57], f: [58, 86], f2: [28, 88], w: [68, 40], w2: [56, 48] }, b: { s: [44, 30], p: [42, 57], f: [34, 90], f2: [54, 86], w: [58, 46], w2: [68, 40] } },
  ca_up: { pr: [['disc', 54, 80], ['line', 26, 60, 42, 60], ['line', 34, 60, 40, 93], ['line', 68, 46, 74, 93], ['line', 68, 46, 62, 44], ['line', 30, 93, 80, 93]], a: { s: [42, 34], p: [34, 58], f: [57, 73], f2: [50, 88], w: [64, 45] }, b: { s: [42, 34], p: [34, 58], f: [50, 88], f2: [57, 73], w: [64, 45] } },
  ca_rec: { pr: [['disc', 72, 74], ['line', 14, 42, 26, 78], ['line', 26, 78, 42, 78], ['line', 34, 78, 34, 93], ['line', 72, 66, 66, 38], ['line', 66, 38, 58, 40], ['line', 28, 93, 84, 93]], a: { s: [23, 46], p: [32, 72], f: [66, 66], f2: [60, 80], w: [48, 54], t: [3, -7] }, b: { s: [23, 46], p: [32, 72], f: [60, 80], f2: [66, 66], w: [48, 54], t: [3, -7] } },
};
const HL = { chest: 'torso', back: 'torso', leg: 'thigh', shoulder: 'delt', bi: 'arm', tri: 'arm', abs: 'torso', cardio: 'legs' };

const fx = (n) => Math.round(n * 10) / 10;
// 2つの端と長さから、間の関節（肘・膝）の位置を求める。届かない時は端を引き寄せる
function joint(a, b, l1, l2, dir) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d0 = Math.hypot(dx, dy) || 0.01;
  const d = Math.max(Math.abs(l1 - l2) + 0.1, Math.min(d0, l1 + l2 - 0.05));
  const ux = dx / d0, uy = dy / d0, x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  return { j: [a[0] + ux * x - uy * h * dir, a[1] + uy * x + ux * h * dir], end: d0 > d ? [a[0] + ux * d, a[1] + uy * d] : b };
}
const polar = (o, deg, l) => [o[0] + Math.cos(deg * Math.PI / 180) * l, o[1] + Math.sin(deg * Math.PI / 180) * l];
function mix(a, b, t) {
  const o = {};
  Object.keys(a).forEach((k) => { o[k] = Array.isArray(a[k]) ? a[k].map((v, i) => v + ((b[k] || a[k])[i] - v) * t) : a[k] + ((b[k] ?? a[k]) - a[k]) * t; });
  return o;
}
// 腕や脚を伸ばしたまま回す種目は、付け根を中心に弧を描かせる（まっすぐ動かすと、途中で肘や膝が曲がるため）
function swing(g, t) {
  const q = mix(g.a, g.b, t);
  if (!g.arc) return q;
  const o = (z) => { const c = g.arc === "f" ? z.p : g.front ? [9, z.s[1]] : z.s; const v = z[g.arc]; return { a: Math.atan2(v[1] - c[1], v[0] - c[0]), r: Math.hypot(v[0] - c[0], v[1] - c[1]), c }; };
  const A = o(g.a), B = o({ ...g.a, ...g.b }), C = o(q), an = A.a + (B.a - A.a) * t, r = A.r + (B.r - A.r) * t;
  q[g.arc] = [C.c[0] + Math.cos(an) * r, C.c[1] + Math.sin(an) * r];
  return q;
}
// 姿勢から、描く線と点の位置を出す
function solve(g, q) {
  const ab = g.ab || 1, r = {};
  if (g.front) {
    const side = (m) => {
      const X = (x) => 50 + m * x;
      const sh = [X(9), q.s[1]], hp = [X(4.5), q.p[1]];
      const w = m < 0 && q.w2 ? q.w2 : q.w;
      const A = joint(sh, [X(w[0]), w[1]], 14, 14, m * (w === q.w2 ? -1 : ab));
      const seated = q.p[1] > 63;
      const L = joint(hp, [X(q.f[0]), q.f[1]], seated ? 11 : 18.5, seated ? 20 : 18.5, -m);
      return { sh, hp, e: A.j, w: A.end, k: L.j, f: L.end, t: [L.end[0] + m * 5, L.end[1] + 1] };
    };
    const R = side(1), Lf = side(-1);
    Object.assign(r, { R, L: Lf, w: R.w, e: R.e, k: R.k, f: R.f, s: q.s, p: q.p, head: [50 + (q.hd ? q.hd[0] : 0), q.s[1] - 13 + (q.hd ? q.hd[1] : 0)] });
    return r;
  }
  const arm = (w) => { const A = joint(q.s, w, 14, 14, ab); return [A.j, A.end]; };
  const leg = (f) => { const L = joint(q.p, f, 19, 19, g.kb || -1); return [L.j, L.end]; };
  if (q.e) { r.e = q.e; r.w = polar(q.e, q.ha, 14); } else [r.e, r.w] = arm(q.w);
  if (q.k) { r.k = q.k; r.f = polar(q.k, q.fa, 19); } else [r.k, r.f] = leg(q.f);
  if (q.w2) [r.e2, r.w2] = arm(q.w2);
  if (q.f2) [r.k2, r.f2] = leg(q.f2);
  const t = q.t || [8, 1];
  r.t = [r.f[0] + t[0], r.f[1] + t[1]];
  if (r.f2) r.t2 = [r.f2[0] + 7, r.f2[1] + 2];
  const d = Math.hypot(q.s[0] - q.p[0], q.s[1] - q.p[1]) || 1;
  r.head = [q.s[0] + (q.s[0] - q.p[0]) / d * 12.5 + (q.hd ? q.hd[0] : 0), q.s[1] + (q.s[1] - q.p[1]) / d * 12.5 + (q.hd ? q.hd[1] : 0)];
  r.s = q.s; r.p = q.p;
  return r;
}

// 1つの種目の絵。live を付けると動く絵になる
function figSvg(id, part, live) {
  const key = FIGS[id] ? id : 'std';
  const g = FIGS[key];
  const hl = g.hl || HL[part] || '';
  const still = !live || !g.b || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const N = 10;
  const ease = (x) => (1 - Math.cos(Math.PI * x)) / 2;
  const fr = still ? [solve(g, g.a)] : Array.from({ length: N + 1 }, (_, i) => solve(g, swing(g, ease(i / N))));
  // 始め→終わり→始め の順に往復させる
  const seq = still ? fr : [...fr, ...fr.slice(0, -1).reverse()];
  const an = (attr, f) => (still ? '' : `<animate attributeName="${attr}" dur="${part === 'cardio' ? 1.2 : 3}s" repeatCount="indefinite" values="${seq.map(f).join(';')}"/>`);
  const pt = (p) => `${fx(p[0])},${fx(p[1])}`;
  const poly = (cls, f) => { const v = (r) => f(r).map(pt).join(' '); return `<polyline class="${cls}" points="${v(fr[0])}">${an('points', v)}</polyline>`; };
  const circ = (cls, f, rad) => `<circle class="${cls}" cx="${fx(f(fr[0])[0])}" cy="${fx(f(fr[0])[1])}" r="${rad}">${an('cx', (r) => fx(f(r)[0]))}${an('cy', (r) => fx(f(r)[1]))}</circle>`;
  const ln = (x1, y1, x2, y2, cls = 'q') => `<line class="${cls}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  const add = (p, x, y) => [p[0] + x, p[1] + y];
  const flip = (p) => [100 - p[0], p[1]];

  // 器具（体の後ろ）
  const PROP = {
    line: (a) => ln(...a),
    pad: (a) => ln(...a, 'q pd'),
    bench: () => ln(16, 69, 64, 69, 'q pd') + ln(24, 71, 24, 93) + ln(56, 71, 56, 93),
    incline: () => ln(26, 41, 49, 70, 'q pd') + ln(50, 71, 64, 71, 'q pd') + ln(38, 58, 30, 93) + ln(56, 73, 56, 93),
    seat: () => ln(32, 36, 34, 70, 'q pd') + ln(36, 74, 54, 74, 'q pd') + ln(44, 76, 44, 93),
    stool: () => ln(34, 75, 54, 75, 'q pd') + ln(44, 77, 44, 93),
    fseat: () => ln(36, 72, 64, 72, 'q pd') + ln(50, 74, 50, 93),
    fback: () => `<rect class="q" x="38" y="22" width="24" height="46" rx="6"/>` + ln(36, 72, 64, 72, 'q pd') + ln(50, 74, 50, 93),
    fbench: () => `<rect class="q" x="38" y="12" width="24" height="58" rx="6"/>`,
    cable: (a) => poly('c', (r) => [a, r.w]) + `<circle class="q" cx="${a[0]}" cy="${a[1]}" r="3"/>`,
    fcable: ([x, y]) => (x ? poly('c', (r) => [[50 + x, y], r.w]) + poly('c', (r) => [[50 - x, y], flip(r.w)]) : poly('c', (r) => [[50, y], [50, r.w[1]]]) + ln(40, y, 60, y)),
    lever: (a) => poly('q', (r) => [a, r.w]),
    disc: ([x, y]) => `<circle class="q" cx="${x}" cy="${y}" r="11"/><circle class="q" cx="${x}" cy="${y}" r="2"/>`,
    bar: ([x, y]) => `<circle class="qf" cx="${x}" cy="${y}" r="3.5"/>`,
    knee: ([x]) => poly('q pd', (r) => [add(r.k, -6, 5), add(r.k, 7, 5)]) + (x ? poly('q', (r) => [add(r.k, 7, 5), [x, r.k[1] + 5]]) : ''),
    spad: () => poly('q pd', (r) => [add(r.s, -8, -4), add(r.s, -6, 7)]),
    plate: ([slope]) => poly('q pd', (r) => (slope ? [add(r.f, 11, 6), add(r.f, -8, -13)] : [add(r.f, 4, 8), add(r.f, 6, -16)])) + (slope ? circ('q', (r) => add(r.f, 13, -10), 9) : ''),
    roller: () => circ('qf', (r) => add(r.f, 0, 0), 5),
    kpads: ([d]) => poly('q pd', (r) => [add(r.R.k, 5 * d, -7), add(r.R.k, 5 * d, 7)]) + poly('q pd', (r) => [add(r.L.k, -5 * d, -7), add(r.L.k, -5 * d, 7)]),
    cpad: () => '',
    turn: () => '<path class="mv" d="M24 30a28 9 0 0 0 52 0M76 30l1 8M76 30l-8 3"/>',
  };
  const props = (g.pr || []).map(([k, ...a]) => PROP[k](a)).join('');

  // 手に持つもの
  const each = (f) => f((r) => r.w) + (g.front && !fr[0].R.solo && !g.a.w2 ? f((r) => flip(r.w)) : '');
  const HOLD = {
    bar: () => circ('wt', (r) => r.w, 9) + circ('wc', (r) => r.w, 2.5),
    big: () => circ('wt', (r) => r.w, 14) + circ('wc', (r) => r.w, 2.5),
    ez: () => circ('wt', (r) => r.w, 6.5) + circ('wc', (r) => r.w, 2),
    back: () => circ('wt', (r) => add(r.s, -4, -1), 9) + circ('wc', (r) => add(r.s, -4, -1), 2.5),
    db: () => each((w) => poly('dr', (r) => [add(w(r), -6, 0), add(w(r), 6, 0)]) + poly('dw', (r) => [add(w(r), -6, -3.5), add(w(r), -6, 3.5)]) + poly('dw', (r) => [add(w(r), 6, -3.5), add(w(r), 6, 3.5)])),
    dbv: () => { const ax = (r, k, m) => { const dx = r.w[0] - r.e[0], dy = r.w[1] - r.e[1], l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l; return [r.w[0] + nx * k + dx / l * m, r.w[1] + ny * k + dy / l * m]; }; return poly('dr', (r) => [ax(r, -7, 0), ax(r, 7, 0)]) + poly('dw', (r) => [ax(r, -7, -3.5), ax(r, -7, 3.5)]) + poly('dw', (r) => [ax(r, 7, -3.5), ax(r, 7, 3.5)]); },
    grip: () => each((w) => poly('dr', (r) => [add(w(r), 0, -5), add(w(r), 0, 5)])),
    lbar: () => poly('dr', (r) => [add(r.w, 8, 0), add(flip(r.w), -8, 0)]),
    pole: () => poly('q', (r) => [add(r.w, 2, -8), [74, 88]]) + poly('q', (r) => [add(r.w2, 2, -8), [70, 88]]),
  };
  const hold = g.hold ? HOLD[g.hold]() : '';

  // 体
  const on = (k) => (hl === k || (hl === 'legs' && (k === 'thigh' || k === 'shin')) ? ' on' : '');
  let body = '';
  if (g.front) {
    const limb = (S) => poly(`b${on('shin')}`, (r) => [r[S].k, r[S].f, r[S].t]) + poly(`b${on('thigh')}`, (r) => [r[S].hp, r[S].k]);
    const arm = (S) => poly("ol", (r) => [r[S].sh, r[S].e, r[S].w]) + poly("b", (r) => [r[S].e, r[S].w]) + poly(`b${on('arm')}`, (r) => [r[S].sh, r[S].e]);
    body = limb('L') + limb('R') + poly(`tr${on('torso')}`, (r) => [r.L.sh, r.R.sh, r.R.hp, r.L.hp, r.L.sh]) + arm('L') + arm('R')
      + (hl === 'delt' ? circ('dl', (r) => r.L.sh, 5) + circ('dl', (r) => r.R.sh, 5) : '') + circ('hd', (r) => r.head, 7.5);
  } else {
    const far = (fr[0].f2 ? poly('b far', (r) => [r.p, r.k2, r.f2, r.t2]) : '') + (fr[0].w2 ? poly('b far', (r) => [r.s, r.e2, r.w2]) : '');
    body = far + poly(`b${on('shin')}`, (r) => [r.k, r.f, r.t]) + poly(`b${on('thigh')}`, (r) => [r.p, r.k])
      + poly(`b tk${on('torso')}`, (r) => [r.s, r.p]) + circ('hd', (r) => r.head, 7.5);
    body += poly("ol", (r) => [r.s, r.e, r.w]) + poly("b am", (r) => [r.s, r.e, r.w]) + (hl === 'arm' ? poly('b on', (r) => [r.s, r.e]) : '') + (hl === 'delt' ? circ('dl', (r) => r.s, 5.5) : '');
  }
  const fy = g.floor || 95.5;
  const front = (g.pr || []).some((x) => x[0] === 'cpad') ? '<rect class="cp" x="42" y="44" width="16" height="16" rx="4"/>' : '';
  return `<svg class="fig" viewBox="0 0 100 100" aria-hidden="true">${ln(4, fy, 96, fy, 'fl')}${props}${g.hold === 'pole' || g.hold === 'back' ? hold : ''}${body}${front}${g.hold !== 'pole' && g.hold !== 'back' ? hold : ''}</svg>`;
}
const figCache = {};
const figIcon = (ex) => `<span class="fi">${figCache[ex.id + ex.part] || (figCache[ex.id + ex.part] = figSvg(ex.id, ex.part, false))}</span>`;
