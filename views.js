'use strict';
// 画面の表示（データの処理と操作は app.js）

// ---------- 部品 ----------
const shortPart = (p) => PARTS[p].replace(/（.*/, '');
const CHEV = '<svg class="chev" viewBox="0 0 8 14" aria-hidden="true"><path d="M1 1l6 6-6 6"/></svg>';
const TICK = '<svg class="tick" viewBox="0 0 16 13" aria-hidden="true"><path d="M1.5 7l4.5 4.5L14.5 1.5"/></svg>';
const group = (title, body, foot) => `<section class="grp">${title ? `<h2>${title}</h2>` : ''}<div class="card">${body}</div>${foot ? `<p class="foot">${foot}</p>` : ''}</section>`;
// 一覧の1行。attrs は data-act など
const cell = (attrs, title, sub, right, chev = true, icon = "") => `<button class="cell" ${attrs}>${icon}<span class="ct"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span>${right ? `<em>${right}</em>` : ''}${chev ? CHEV : ''}</button>`;
const picker = (label, key, opts) => `<label class="cell"><span class="ct">${label}</span><select data-ch="opt" data-k="${key}">${opts.map(([v, l]) => `<option value="${v}" ${String(D.set[key]) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select><svg class="updown" viewBox="0 0 10 16" aria-hidden="true"><path d="M1.5 6L5 2.5 8.5 6M1.5 10L5 13.5 8.5 10"/></svg></label>`;
const segment = (label, key, opts) => `<div class="cell col"><span class="ct">${label}</span><div class="seg" role="group" aria-label="${label}">${opts.map(([v, l]) => `<button class="${D.set[key] === v ? 'on' : ''}" data-act="opt" data-k="${key}" data-v="${v}" aria-pressed="${D.set[key] === v}">${l}</button>`).join('')}</div></div>`;
const partFilter = (act, cur) => `<div class="pills">${[['all', 'すべて'], ...Object.keys(PARTS).map((k) => [k, shortPart(k)])].map(([k, l]) => `<button class="${cur === k ? 'on' : ''}" data-act="${act}" data-v="${k}" aria-pressed="${cur === k}">${l}</button>`).join('')}</div>`;
// 種目名と設備名が同じ時は、設備名を省く
const eqOf = (e) => (e.eq === e.name ? "" : esc(e.eq));
// 長い種目名は、言葉の切れ目で折り返す（1文字だけ次の行に落ちるのを防ぐ）
const nameOf = (e) => esc(e.name).replace(/(インクライン|オーバーヘッド|ライイング|ストレートアーム|ブルガリアン|ルーマニアン|シーテッド|ワンハンド|プリーチャー|アブドミナル|トーソー|リカンベント|アップライト|スミス|ダンベル|ケーブル|バーベル|ショルダー|ナロー)(?=.)/g, '$1<wbr>');
const sub2 = (...a) => a.filter(Boolean).join("・");
// 種目の検索。ひらがなで入れても見つかるように、カタカナにそろえて比べる
const kana = (s) => String(s).normalize('NFKC').toLowerCase().replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 96)).replace(/[\s・]/g, '');
const findKey = (e) => kana(`${e.name}${e.eq}${PARTS[e.part]}`);
let query = '';
const finder = () => `<label class="find"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"/><path d="M13 13l4.5 4.5"/></svg><input type="search" data-in="find" value="${esc(query)}" placeholder="種目・器具で検索" aria-label="種目を検索" enterkeyhint="search"></label>`;
function applyFind(root) {
  const q = kana(query); let hit = 0;
  root.querySelectorAll('.grp').forEach((g) => { const c = g.querySelectorAll('[data-n]'); if (!c.length) return; let n = 0; c.forEach((x) => { const ok = x.dataset.n.includes(q); x.classList.toggle('hidden', !ok); if (ok) n++; }); g.classList.toggle('hidden', !n); hit += n; });
  const no = root.querySelector('.nohit'); if (no) no.classList.toggle('hidden', hit > 0);
}
const NOHIT = '<p class="empty nohit hidden">見つかりませんでした</p>';
const menuCells = () => D.menus.map((m) => cell(`data-act="loadMenu" data-id="${esc(m.id)}"`, esc(m.name), `${m.items.length}種目・約${menuMin(m.items)}分`)).join('');

// ---------- 今日 ----------
function vToday() {
  const s = S();
  if (s) return vWork(s);
  const now = new Date();
  const due = backupDue();
  const wk = D.sessions.filter((x) => inDays(x.start, 7));
  const sets = wk.reduce((a, x) => a + x.items.filter((i) => getEx(i.ex, i.name).part !== 'cardio').reduce((c, i) => c + doneSets(i).length, 0), 0);
  const last = D.sessions.slice().sort((a, b) => b.start - a.start)[0];
  const hit = new Set(wk.map((x) => dkey(x.start)));
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(now); d.setDate(d.getDate() - 6 + i); return d; });
  const k = autoSplit();
  return `<p class="eyebrow">${now.getMonth() + 1}月${now.getDate()}日 ${'日月火水木金土'[now.getDay()]}曜日</p><h1>今日</h1>
  ${inSafari() ? '<section class="card pad note"><b>ホーム画面に追加してから使ってください</b><p class="mut">Safariのままだと、しばらく使わない時に記録が消えることがあります。共有ボタンの「ホーム画面に追加」から追加できます。ここで付けた記録は、追加したアプリには引き継がれません。</p></section>' : ''}
  ${due ? `<section class="card pad note"><b>${D.bk ? `最後のバックアップから${due}日たっています` : 'まだバックアップがありません'}</b><p class="mut">記録はこの端末の中だけにあります。「ファイル」などに保存しておくと安心です。</p><div class="pair"><button class="btn tint" data-act="backup">バックアップ</button><button class="btn plain" data-act="bkLater">あとで</button></div></section>` : ''}
  <section class="card hero">
    <p class="mut">おすすめ</p>
    <p class="lead">${SPLITS[k].name.replace(/（.*/, '')}のトレーニング</p>
    <p class="mut">${D.set.time}分・${GOALS[D.set.goal].name}${D.set.cardio ? `・有酸素${D.set.cardio}分` : ''}</p>
    <button class="btn fill" data-act="quick">メニューを作る</button>
    <button class="btn tint" data-act="emptyStart">メニューなしで始める</button>
  </section>
  ${group('直近7日間', `<div class="pad"><div class="week">${days.map((d, i) => { const on = hit.has(dkey(d)); return `<div class="${on ? 'on' : ''} ${i === 6 ? 'now' : ''}" role="img" aria-label="${d.getMonth() + 1}月${d.getDate()}日 ${on ? 'トレーニングした日' : '記録なし'}"><small>${'日月火水木金土'[d.getDay()]}</small><span>${on ? TICK : d.getDate()}</span></div>`; }).join('')}</div>
    <div class="stats"><div><b>${wk.length}</b>回</div><div><b>${sets}</b>セット</div></div></div>`, last ? `前回は${dlabel(last.start)}の${esc(last.name)}（${agoText(last.start)}）` : 'まだ記録がありません。まずはメニューを作ってみましょう。')}
  ${D.menus.length ? group('保存したメニュー', menuCells()) : ''}`;
}

function vWork(s) {
  const ed = !!editId;
  const total = s.items.reduce((a, i) => a + i.sets.length, 0);
  const done = s.items.reduce((a, i) => a + doneSets(i).length, 0);
  return `<div class="wtop"><div><p class="eyebrow">${ed ? (s === D.past ? '過去の記録を追加中' : '過去の記録を修正中') : `<span id="elapsed">${elapsed(s)}</span>経過`}</p><h1>${esc(s.name)}</h1></div><button class="cap" data-act="${ed ? 'endEdit' : 'finish'}">${ed ? '完了' : '終了'}</button></div>
  <div class="prog" role="img" aria-label="${total}セット中${done}セット完了"><i style="width:${total ? done / total * 100 : 0}%"></i></div><p class="mut progt">${done} / ${total}セット</p>
  ${ed ? group('', `<label class="cell"><span class="ct">日付</span><input type="date" data-ch="sdate" value="${dkey(s.start)}" max="${dkey(Date.now())}"></label><label class="cell"><span class="ct">名前</span><input data-ch="sname" value="${esc(s.name)}" maxlength="40"></label>`) : ''}
  ${s.items.map((it, i) => vItem(it, i, s)).join('') || '<p class="empty">「種目を追加」から、行う種目を選んでください。</p>'}
  <div class="card grp"><button class="cell act" data-act="pickEx" data-for="session">種目を追加</button></div>
  ${ed ? '' : '<button class="btn fill last" data-act="finish">トレーニングを終了して保存</button>'}
  ${ed && s !== D.past ? '<div class="card grp"><button class="cell act" data-act="cancelEdit">修正をやめる（元の記録に戻す）</button></div>' : ''}
  <div class="card grp"><button class="cell act red" data-act="${ed ? `delSession">${s === D.past ? '追加をやめる' : 'この記録を削除'}` : 'discard">記録せずにやめる'}</button></div>`;
}
const elapsed = (s) => { const m = Math.max(0, Math.floor((Date.now() - s.start) / 60000)); return m >= 60 ? `${Math.floor(m / 60)}時間${m % 60}分` : `${m}分`; };

function vItem(it, i, s) {
  const ex = getEx(it.ex, it.name);
  const dn = doneSets(it).length;
  const all = dn === it.sets.length && dn > 0;
  const open = i === openIdx;
  const cardio = ex.part === 'cardio';
  const C = 2 * Math.PI * 15;
  const ring = `<span class="ring ${all ? 'on' : ''}"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15"/><circle class="v" cx="18" cy="18" r="15" stroke-dasharray="${C * dn / (it.sets.length || 1)} ${C}"/></svg>${all ? TICK : `<small>${dn}/${it.sets.length}</small>`}</span>`;
  const sub = cardio ? '有酸素' : `${it.sets.length}セット・${it.lo}〜${it.hi}${unitOf(ex)}・休憩${it.rest}秒`;
  const head = `<button class="cell ihead" data-act="toggle" data-i="${i}" aria-expanded="${open}">${figIcon(ex)}<span class="ct"><b>${nameOf(ex)}</b><small>${sub}</small></span>${ring}</button>`;
  if (!open) return `<section class="card item">${head}</section>`;
  const last = logsOf(it.ex, s.id).find((l) => l.s.start < s.start);
  const memo = exSet(it.ex).memo;
  const labels = cardio ? ['分', 'km'] : [ex.kind === 'assist' ? '補助kg' : ex.kind === 'bw' ? '加重kg' : 'kg', unitOf(ex)];
  // いま行うセットだけを大きく表示し、ほかのセットは1行にまとめる（ジムで片手でも押し間違えにくいように）
  const big = openSet ?? it.sets.findIndex((x) => !x.done);
  const f1 = cardio ? 'min' : 'w', f2 = cardio ? 'km' : 'r';
  const fld = (f, v, j, lab, unit) => `<div class="fld"><button data-act="adj" data-i="${i}" data-j="${j}" data-f="${f}" data-d="-1" aria-label="${lab}を減らす">−</button><label><input type="number" inputmode="decimal" min="0" step="any" value="${v ?? ''}" placeholder="–" data-ch="val" data-i="${i}" data-j="${j}" data-f="${f}" aria-label="${j + 1}セット目の${lab}"><small>${unit}</small></label><button data-act="adj" data-i="${i}" data-j="${j}" data-f="${f}" data-d="1" aria-label="${lab}を増やす">+</button></div>`;
  const text = (x) => (cardio ? setText(ex, x) : `${ex.kind === 'bw' && !x.w ? '' : `${ex.kind === 'assist' ? '補助' : ''}${x.w ?? '–'}kg × `}${x.r ?? '–'}${unitOf(ex)}`);
  const row = (x, j) => (j === big
    ? `<div class="sbig"><p class="mut">${cardio ? '記録' : `${j + 1}セット目`}</p>${fld(f1, x[f1], j, cardio ? '時間' : '重さ', labels[0])}${fld(f2, x[f2], j, cardio ? '距離' : labels[1] + '数', labels[1])}<button class="btn ${x.done ? 'tint' : 'fill'}" data-act="check" data-i="${i}" data-j="${j}">${x.done ? '完了を取り消す' : cardio ? '完了' : 'セット完了'}</button></div>`
    : `<div class="srow ${x.done ? 'done' : ''}"><button class="ssum" data-act="selSet" data-j="${j}" aria-label="${j + 1}セット目を開く"><span class="no">${j + 1}</span><b>${text(x)}</b></button><button class="ck ${x.done ? 'on' : ''}" data-act="check" data-i="${i}" data-j="${j}" aria-pressed="${x.done}" aria-label="${j + 1}セット目を完了"><span>${TICK}</span></button></div>`);
  return `<section class="card item open">${head}<div class="ibody">
    ${it.msg ? `<p class="hint">${esc(it.msg)}</p>` : ''}
    <p class="mut">${last ? `前回 ${dlabel(last.s.start)}　${last.sets.map((x) => setText(ex, x)).join('、')}` : '前回の記録はありません'}</p>
    ${memo ? `<p class="mut">メモ　${esc(memo)}</p>` : ''}
    <div class="sets">${it.sets.map(row).join('')}</div>
    <div class="tools"><button data-act="addSet" data-i="${i}">セットを追加</button><button data-act="rmSet" data-i="${i}">減らす</button><button data-act="exInfo" data-id="${esc(it.ex)}">やり方</button><button data-act="itemMenu" data-i="${i}">その他</button></div>
  </div></section>`;
}

// ---------- メニュー ----------
function vMenu() {
  const st = D.set;
  const foot = st.split === 'auto' ? `今日は「${SPLITS[autoSplit()].name}」になります。` : st.split === 'pick' ? '' : `鍛える部位：${SPLITS[st.split].parts.map(shortPart).filter((x, i, a) => a.indexOf(x) === i).join('・')}`;
  return `<h1>メニュー</h1>
  ${group('', picker('部位', 'split', [['auto', 'おまかせ'], ["full", "全身"], ["upper", "上半身"], ["lower", "下半身"], ['push', '押す日'], ['pull', '引く日'], ['legs', '脚の日'], ['pick', '自分で選ぶ']])
    + (st.split === 'pick' ? STRENGTH_PARTS.map((p) => `<button class="cell ind" data-act="part" data-v="${p}" aria-pressed="${st.parts.includes(p)}"><span class="ct">${PARTS[p]}</span>${st.parts.includes(p) ? TICK : ''}</button>`).join('') : '')
    + picker('目的', 'goal', Object.entries(GOALS).map(([k, g]) => [k, g.name])), [GOALS[st.goal].note, foot].filter(Boolean).join("<br>"))}
  ${group('', segment('時間', 'time', [[30, '30分'], [45, '45分'], [60, '60分'], [90, '90分']]) + segment('有酸素', 'cardio', [[0, 'なし'], [10, '10分'], [20, '20分'], [30, '30分']]), st.cardio > st.time - 20 ? `筋トレの時間を残すため、有酸素は${st.time - 20}分にします。` : '')}
  ${group('', picker('経験', 'level', [['beg', '初心者（マシン中心）'], ['adv', '慣れている（フリーも使う）']]) + picker('ジムに行く回数', 'freq', [["low", "週2回以下"], ["mid", "週3回"], ["high", "週4回以上"]]))}
  <button class="btn fill" data-act="gen">メニューを作る</button>
  <button class="btn plain" data-act="newDraft">自分で一から組む</button>
  ${D.draft ? vDraft(D.draft) : ''}
  ${D.menus.length ? group('保存したメニュー', D.menus.map((m) => `<div class="cell two"><button class="cell" data-act="loadMenu" data-id="${esc(m.id)}"><span class="ct"><b>${esc(m.name)}</b><small>${m.items.length}種目・約${menuMin(m.items)}分</small></span></button><button class="txt red" data-act="delMenu" data-id="${esc(m.id)}">削除</button></div>`).join('')) : ''}`;
}
function vDraft(d) {
  const no = d.items.length ? '' : 'disabled';
  return `<div id="draft"><div class="dhead"><div><h2>${esc(d.name)}</h2><span class="mut">${d.items.length}種目・約${menuMin(d.items)}分</span></div><button class="cap" data-act="startDraft" ${no}>始める</button></div>
    <div class="card">${d.items.map((m, i) => { const e = getEx(m.ex); return cell(`data-act="draftItem" data-i="${i}"`, nameOf(e), `<strong>${e.part === 'cardio' ? `${m.min}分` : `${m.n} × ${m.lo}〜${m.hi}${unitOf(e)}`}</strong>　${shortPart(e.part)}`, "", true, figIcon(e)); }).join('')}<button class="cell act" data-act="pickEx" data-for="draft">種目を追加</button></div>
    ${d.short ? '<p class="foot">1回にこれ以上増やしても効果が小さいため、選んだ時間より短めにしています。</p>' : ''}
    <p class="foot">各セットは、あと2〜3回できそうなところで終えるのが目安です。時間には、最初の準備5分と休憩を含みます。種目を押すと変更できます。</p>
    <button class="btn fill" data-act="startDraft" ${no}>このメニューで始める</button>
    <div class="pair"><button class="btn tint" data-act="regen">別の案</button><button class="btn tint" data-act="saveMenu" ${no}>保存</button></div></div>`;
}

// ---------- 種目 ----------
function vEx() {
  return `<h1>種目</h1>${finder()}${partFilter('exPart', exPart)}${NOHIT}
  ${Object.entries(PARTS).filter(([k]) => exPart === 'all' || exPart === k).map(([k, v]) => group(v, allEx().filter((e) => e.part === k).map((e) => { const l = logsOf(e.id); return cell(`data-act="exInfo" data-id="${esc(e.id)}" data-n="${esc(findKey(e))}"`, nameOf(e), sub2(eqOf(e), exSet(e.id).hide && "自動作成に出さない"), l.length ? bestText(e, l) : '', true, figIcon(e)); }).join(''))).join('')}
  <div class="card grp"><button class="cell act" data-act="newEx">種目を自分で追加</button></div>
  <p class="foot">JOYFIT24 LITE 苫小牧柳町の設備でできる種目です。</p>`;
}
function chart(ex, logs) {
  const ls = logs.slice(0, 20).reverse();
  // 自重の種目は、加重した日が一度でもあれば加重の重さ、なければ回数の推移を出す
  const bw = ex.kind === 'bw' && !ls.some((l) => l.sets.some((x) => x.w > 0));
  const pts = ls.map((l) => { const b = bestOf(ex, [l]); return { t: l.s.start, v: (ex.part === 'cardio' ? b.min : bw ? b.r : b.w) || 0, txt: ex.kind === 'bw' ? setText(ex, b) : '' }; });
  if (pts.length < 2) return '';
  const unit = ex.part === 'cardio' ? '分' : bw ? unitOf(ex) : 'kg';
  pts.forEach((p) => { p.txt = p.txt || `${p.v}${unit}`; });
  const W = 330, H = 160, L = 8, R = 40, T = 16, B = 26;
  let lo = Math.min(...pts.map((p) => p.v)), hi = Math.max(...pts.map((p) => p.v));
  if (hi === lo) { hi += 5; lo = Math.max(0, lo - 5); }
  const x = (i) => L + (W - L - R) * i / (pts.length - 1);
  const y = (v) => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
  const ttl = ex.kind === 'assist' ? '補助の重さ（小さいほど上達）' : ex.part === 'cardio' ? '時間' : bw ? `最高${unitOf(ex)}数` : ex.kind === 'bw' ? '加重の重さ' : '最大重量';
  const md = (t) => dlabel(t).replace(/（.*/, '');
  const now = pts[pts.length - 1];
  return `<section class="grp"><div class="card pad"><p class="mut">${ttl}</p><p class="big" id="tip">${now.txt}<small>${dlabel(now.t)}</small></p><svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${ttl}。最初${pts[0].v}${unit}、最新${now.v}${unit}">
    ${[lo, hi].map((v) => `<line x1="${L}" x2="${W - R + 6}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${W - R + 12}" y="${y(v) + 4}">${round(v)}</text>`).join('')}
    <text x="${L}" y="${H - 5}">${md(pts[0].t)}</text><text x="${W - R}" y="${H - 5}" text-anchor="end">${md(now.t)}</text>
    <polyline points="${pts.map((p, i) => `${x(i)},${y(p.v)}`).join(' ')}" class="line"/>
    ${pts.map((p, i) => `<g data-act="pt" data-v="${p.txt}" data-t="${dlabel(p.t)}"><circle cx="${x(i)}" cy="${y(p.v)}" r="4.5" class="dot"/><circle cx="${x(i)}" cy="${y(p.v)}" r="16" class="hit"/></g>`).join('')}</svg></div><p class="foot">点を押すと、その日の値が出ます。</p></section>`;
}
function shEx(id) {
  const e = getEx(id); const st = exSet(id); const logs = logsOf(id);
  sheet(e.name, `<p class="mut lead2">${sub2(PARTS[e.part], eqOf(e))}</p>
    <div class="figbox">${figSvg(e.id, e.part, true)}<p><i></i>${e.part === "cardio" ? "主に使う部位" : `主に効く部位：${PARTS[e.part]}`}</p></div>
    ${e.tip ? group('やり方のコツ', `<p class="pad">${esc(e.tip)}</p>`) : ''}
    ${chart(e, logs)}
    ${group('設定', `<label class="cell"><span class="ct">メモ</span><input data-ch="memo" data-id="${esc(id)}" value="${esc(st.memo)}" maxlength="100" placeholder="シート4番など"></label>
    ${e.part === 'cardio' ? '' : `<label class="cell"><span class="ct">重さの刻み（kg）</span><input type="number" inputmode="decimal" min="0.25" step="any" data-ch="step" data-id="${esc(id)}" value="${st.step ?? ''}" placeholder="${e.step}"></label>`}
    <label class="cell"><span class="ct">自動作成に出さない</span><input type="checkbox" role="switch" class="sw" data-ch="hide" data-id="${esc(id)}" ${st.hide ? 'checked' : ''}></label>`)}
    ${group('これまでの記録', logs.length ? logs.slice(0, 20).map((l) => `<div class="cell log"><b>${dlabel(l.s.start)}</b><span>${l.sets.map((x) => setText(e, x)).join('、')}</span></div>`).join('') : '<p class="pad mut">まだ記録がありません</p>', logs.length ? bestText(e, logs) : '')}
    ${D.custom.some((c) => c.id === id) ? `<div class="card grp"><button class="cell act red" data-act="delEx" data-id="${esc(id)}">この種目を削除</button></div>` : ''}`);
}
function shNewEx() {
  sheet('種目を追加', group('', `<label class="cell"><span class="ct">種目名</span><input id="nxName" maxlength="40" placeholder="必須"></label><label class="cell"><span class="ct">使う設備</span><input id="nxEq" maxlength="40" placeholder="任意"></label>
    <label class="cell"><span class="ct">部位</span><select id="nxPart">${Object.entries(PARTS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
    <label class="cell"><span class="ct">記録</span><select id="nxKind"><option value="w">重さ</option><option value="bw">自分の体重</option><option value="assist">補助の重さ</option></select></label>`) + '<button class="btn fill" data-act="addEx">追加</button>', 'キャンセル');
}

// ---------- 履歴 ----------
function vHist() {
  const now = new Date();
  const [yy, mm] = calMonth || [now.getFullYear(), now.getMonth()];
  const first = new Date(yy, mm, 1);
  const n = new Date(yy, mm + 1, 0).getDate();
  const list = D.sessions.filter((s) => { const d = new Date(s.start); return d.getFullYear() === yy && d.getMonth() === mm; }).sort((a, b) => b.start - a.start);
  const days = new Set(list.map((s) => new Date(s.start).getDate()));
  const isNow = yy === now.getFullYear() && mm === now.getMonth();
  const wk = {};
  D.sessions.filter((s) => inDays(s.start, 7)).forEach((s) => s.items.forEach((i) => { const e = getEx(i.ex, i.name); if (e.part !== 'cardio') Object.entries(partLoad(e)).forEach(([p, c]) => { wk[p] = (wk[p] || 0) + doneSets(i).length * c; }); }));
  const mx = Math.max(10, ...STRENGTH_PARTS.map((p) => wk[p] || 0));
  return `<h1>履歴</h1>
  <section class="card pad"><div class="calh"><b>${yy}年${mm + 1}月</b><span><button data-act="cal" data-d="-1" aria-label="前の月" class="prev">${CHEV}</button><button data-act="cal" data-d="1" aria-label="次の月" ${isNow ? 'disabled' : ''}>${CHEV}</button></span></div>
    <div class="cal">${[...'日月火水木金土'].map((d) => `<span class="dow">${d}</span>`).join('')}${'<span></span>'.repeat(first.getDay())}${Array.from({ length: n }, (_, i) => (days.has(i + 1) ? `<button class="on" data-act="day" data-d="${i + 1}" aria-label="${mm + 1}月${i + 1}日の記録を開く">${i + 1}</button>` : `<span class="${isNow && now.getDate() === i + 1 ? 'today' : ''}">${i + 1}</span>`)).join('')}</div></section>
  ${`<div class="oneline">${group(`${mm + 1}月の記録（${days.size}日）`, list.map((s) => cell(`data-act="showSession" data-id="${esc(s.id)}"`, esc(s.name), s.items.map((i) => esc(getEx(i.ex, i.name).name)).join('、'), dlabel(s.start))).join('') + `<button class="cell act" data-act="addPast">${D.past ? '追加途中の記録を続ける' : '過去の記録を追加'}</button>`)}</div>`}
  ${group('部位別のセット数', `<div class="pad">${STRENGTH_PARTS.map((p) => `<div class="bar"><span>${shortPart(p)}</span><div><i style="width:${(wk[p] || 0) / mx * 100}%"></i></div><b>${wk[p] || 0}</b></div>`).join('')}</div>`, '直近7日間の合計です。ベンチプレスでの三頭のように、補助で使った分は0.5セットと数えます（メニューの自動作成と同じ数え方）。大きくしたい部位は、週10セットくらいが一つの目安です。')}
  ${group('データ', `<button class="cell act" data-act="backup">バックアップを保存</button><label class="cell act">バックアップから復元<input type="file" accept=".json,application/json" data-ch="restore" hidden></label><button class="cell act" data-act="csv">CSVで書き出す</button>`, `記録はこの端末の中だけに保存されます。${D.bk ? `最後のバックアップは${dlabel(D.bk)}です。` : 'まだバックアップがありません。'}バージョン ${VER}`)}`;
}
// 同じ日に記録が2つ以上ある時は、一覧から選ぶ
function shDay(list) {
  sheet(dlabel(list[0].start), group('', list.map((s) => cell(`data-act="showSession" data-id="${esc(s.id)}"`, esc(s.name), s.items.map((i) => esc(getEx(i.ex, i.name).name)).join('、'))).join('')));
}
function shSession(id) {
  const s = D.sessions.find((x) => x.id === id); if (!s) return;
  sheet(s.name, `<p class="mut lead2">${dlabel(s.start)}${s.end ? `・${Math.max(1, Math.round((s.end - s.start) / 60000))}分` : ''}</p>
    ${group('', s.items.map((i) => { const e = getEx(i.ex, i.name); return `<div class="cell log"><b>${esc(e.name)}</b><span>${doneSets(i).map((x) => setText(e, x)).join('、')}</span></div>`; }).join(''))}
    <button class="btn fill" data-act="again" data-id="${esc(id)}">同じメニューを使う</button><button class="btn tint" data-act="edit" data-id="${esc(id)}">記録を修正</button>`);
}

// ---------- シート ----------
let pickFor = null; let pickPart = 'all';
function sheet(title, html, close = '完了') {
  const el = $('#sheet'); const b = $('#sheetBody');
  const same = !el.classList.contains('hidden') && b.dataset.t === title;
  b.dataset.t = title;
  b.setAttribute('aria-label', title);
  b.innerHTML = `<div class="shtop"><i class="grab"></i><h2>${esc(title)}</h2><button data-act="close">${close}</button></div><div class="shc">${html}</div>`;
  el.classList.remove('hidden'); document.body.classList.add('noscroll');
  if (!same) b.scrollTop = 0;
  showPill(b); applyFind(b);
}
function closeSheet() {
  // 入力中の欄を確定してから閉じる（メモなどの書きかけを失わないため）
  const f = document.activeElement; if (f && $('#sheetBody').contains(f)) f.blur();
  $('#sheetBody').style.transform = ''; $('#sheet').classList.add('hidden'); document.body.classList.remove('noscroll'); }
// 横に並ぶ部位のボタンで、選んだものが見える位置まで動かす
function showPill(root) { root.querySelectorAll('.pills').forEach((p) => { const on = p.querySelector('.on'); if (on) p.scrollLeft = on.offsetLeft - p.offsetLeft - (p.clientWidth - on.offsetWidth) / 2; }); }
function shPick() {
  const keys = pickPart === 'all' ? Object.keys(PARTS) : [pickPart];
  sheet(pickFor.swap != null ? '種目を入れ替え' : '種目を追加', finder() + partFilter('pickPart', pickPart) + NOHIT + keys.map((k) => group(PARTS[k], allEx().filter((e) => e.part === k).map((e) => cell(`data-act="picked" data-id="${esc(e.id)}" data-n="${esc(findKey(e))}"`, nameOf(e), eqOf(e), "", false, figIcon(e))).join(''))).join(''), 'キャンセル');
}
function shDraftItem(i) {
  const m = D.draft.items[i]; const e = getEx(m.ex); const u = unitOf(e);
  const r = (l, f, v) => `<div class="cell"><span class="ct">${l}</span><em class="val">${v}</em><div class="step2"><button data-act="dadj" data-i="${i}" data-f="${f}" data-d="-1" aria-label="${l}を減らす">−</button><button data-act="dadj" data-i="${i}" data-f="${f}" data-d="1" aria-label="${l}を増やす">+</button></div></div>`;
  sheet(e.name, `<div class="figbox">${figSvg(e.id, e.part, true)}</div>${e.tip ? `<p class="mut lead2">${esc(e.tip)}</p>` : ''}
    ${group('', e.part === 'cardio' ? r('時間', 'min', `${m.min}分`) : r('セット数', 'n', m.n) + r(`${u}数の下限`, 'lo', m.lo) + r(`${u}数の上限`, 'hi', m.hi) + r('休憩', 'rest', `${m.rest}秒`))}
    ${group('', `<button class="cell act" data-act="mv" data-i="${i}" data-d="-1" ${i ? '' : 'disabled'}>上へ移動</button><button class="cell act" data-act="mv" data-i="${i}" data-d="1" ${i < D.draft.items.length - 1 ? '' : 'disabled'}>下へ移動</button><button class="cell act" data-act="swap" data-for="draft" data-i="${i}">別の種目にする</button>`)}
    <div class="card grp"><button class="cell act red" data-act="drm" data-i="${i}">メニューから外す</button></div>`);
}
function shItemMenu(i) {
  const n = S().items.length;
  sheet(getEx(S().items[i].ex, S().items[i].name).name, `${group('', `<button class="cell act" data-act="smv" data-i="${i}" data-d="-1" ${i ? '' : 'disabled'}>上へ移動</button><button class="cell act" data-act="smv" data-i="${i}" data-d="1" ${i < n - 1 ? '' : 'disabled'}>下へ移動</button><button class="cell act" data-act="sswap" data-i="${i}">別の種目にする</button>`)}
    <div class="card grp"><button class="cell act red" data-act="srm" data-i="${i}">この種目を外す</button></div>`);
}
