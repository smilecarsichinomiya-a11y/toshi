// 鑑定書を A4 の頁として描き、PDF にまとめる。
const Kantei = (() => {
const W = 1240, H = 1754, M = 110, SCALE = 1.5, S = Shichu, T = TEXT;
const WINE = '#6b0c28', DEEP = '#2a0410', GOLD = '#b98a45', PALE = '#efd9ae', INK = '#33141b', SOFT = '#7c5560', PAPER = '#fffaf9', LINE = '#e6cfcf';
const EC = ['#4c7a52', '#b3243c', '#b07d22', '#85808d', '#2b4470'];
const TITLE = '"Zen Antique","Hiragino Mincho ProN","Yu Mincho",serif', BODY = '"Shippori Mincho","Hiragino Mincho ProN","Yu Mincho",serif';
const NOHEAD = /[、。，．・」』）】〉》！？ーぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮ々〜…]/, NOTAIL = /[「『（【〈《]/;

function wrap(ctx, text, w) {
  const out = [];
  for (const para of String(text).split('\n')) {
    const tk = para.match(/[A-Za-z0-9.,:%]+|./gu) || ['']; let line = '';
    for (const c of tk) {
      if (line && ctx.measureText(line + c).width > w && !NOHEAD.test(c)) { let carry = ''; while (line.length > 1 && NOTAIL.test(line.at(-1))) { carry = line.at(-1) + carry; line = line.slice(0, -1); } out.push(line); line = carry + c; }
      else line += c;
    }
    out.push(line);
  }
  return out;
}
class Doc {
  constructor(ctx, onPage, brand) { Object.assign(this, { ctx, onPage, brand, n: 0, y: 0, base: 26 }); }
  font(size, weight = 500, family = BODY) { this.ctx.font = `${weight} ${size}px ${family}`; }
  put(s, x, y, { size = 26, weight = 500, color = INK, align = 'left', family = BODY } = {}) { this.font(size, weight, family); this.ctx.fillStyle = color; this.ctx.textAlign = align; this.ctx.fillText(s, x, y); }
  async close() { if (this.n) await this.onPage(this.n); }
  async page(title, sub) {
    await this.close(); this.n++; const c = this.ctx; c.textBaseline = 'alphabetic';
    c.fillStyle = PAPER; c.fillRect(0, 0, W, H); if (title == null) return;
    this.title = title; c.fillStyle = WINE; c.fillRect(0, 0, W, 190);
    this.put(title, M, 118, { size: 54, color: PALE, family: TITLE, weight: 400 }); if (sub) this.put(sub, W - M, 114, { size: 24, color: '#e9c7bd', align: 'right' });
    this.put(this.brand || '', M, H - 56, { size: 20, color: SOFT }); this.put(String(this.n), W - M, H - 56, { size: 20, color: SOFT, align: 'right' });
    this.y = 268;
  }
  async need(h) { if (this.y + h > H - 110) await this.page(this.title, 'つづき'); }
  async text(s, { size = this.base, lh = 1.9, x = M, w = W - 2 * M, gap = 22, ...o } = {}) {
    this.font(size, o.weight, o.family); const ls = wrap(this.ctx, s, w); if (ls.length < 5) await this.need(ls.length * size * lh);
    for (const l of ls) { await this.need(size * lh); this.y += size * lh; this.put(l, x, this.y - size * (lh - 1) / 2 - size * .12, { size, ...o }); } this.y += gap;
  }
  async head(s) { await this.need(190); this.y += 14; this.put(s, M, this.y + 40, { size: 38, color: WINE, family: TITLE, weight: 400 }); this.y += 62; }
}
const sect = (o, d) => new Date(d).toLocaleDateString('ja-JP', { year: 'numeric', month: 'long', day: 'numeric', ...o });
const era = y => y >= 2019 ? `令和${y - 2018 === 1 ? '元' : y - 2018}年` : y >= 1989 ? `平成${y - 1988 === 1 ? '元' : y - 1988}年` : y >= 1927 ? `昭和${y - 1925}年` : '';
const birthText = i => `${i.y}年${era(i.y) ? `（${era(i.y)}）` : ''}${i.m}月${i.d}日　${i.unknown ? '時刻不明' : `${i.h}時${String(i.min).padStart(2, '0')}分`}${i.pref ? `　${i.pref}` : ''}`;
function luckNow(c, year) { const t = Date.UTC(year, 6, 1); let k = -1; c.luck.forEach((l, i) => { if (l.fromTime <= t) k = i; }); return k; }

function cover(d, c, r) {
  const x = d.ctx, g = x.createRadialGradient(W / 2, 760, 60, W / 2, 760, 1150); g.addColorStop(0, '#8d1033'); g.addColorStop(.45, '#520820'); g.addColorStop(1, '#1b020b'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#d9ad6c'; x.lineWidth = 2; x.strokeRect(44, 44, W - 88, H - 88); x.lineWidth = .8; x.strokeRect(56, 56, W - 112, H - 112);
  d.put('四柱推命鑑定書', W / 2, 218, { size: 72, color: PALE, align: 'center', family: TITLE, weight: 400 });
  const cx = W / 2, cy = 770, me = c.cols[2];
  // 六十干支の輪。真上に、この人の日柱が来るように回す
  for (let i = 0; i < 60; i++) { const a = (i - me.i) / 60 * Math.PI * 2, on = i === me.i; x.save(); x.translate(cx, cy); x.rotate(a); d.put(S.STEMS[i % 10], 0, -418, { size: on ? 34 : 23, color: on ? '#fff0cf' : '#d9ad6ca6', align: 'center', weight: on ? 700 : 500 }); d.put(S.BRANCHES[i % 12], 0, on ? -380 : -390, { size: on ? 34 : 23, color: on ? '#fff0cf' : '#d9ad6ca6', align: 'center', weight: on ? 700 : 500 }); x.restore(); }
  x.lineWidth = 1.6; for (const q of [462, 362, 352]) { x.beginPath(); x.arc(cx, cy, q, 0, 7); x.stroke(); }
  for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2; x.beginPath(); x.moveTo(cx + Math.sin(a) * 462, cy - Math.cos(a) * 462); x.lineTo(cx + Math.sin(a) * (i % 5 ? 470 : 482), cy - Math.cos(a) * (i % 5 ? 470 : 482)); x.stroke(); }
  const gg = x.createLinearGradient(cx - 220, cy - 220, cx + 220, cy + 220); gg.addColorStop(0, '#c08f50'); gg.addColorStop(.45, '#fbe5b8'); gg.addColorStop(1, '#b67c3f'); d.put(S.STEMS[c.me], cx, cy + 128, { size: 400, color: gg, align: 'center', family: TITLE, weight: 400 });
  d.put(T.day[c.me][0], cx, cy + 254, { size: 36, color: '#f6dfd0', align: 'center', family: TITLE, weight: 400 });
  d.put(`${r.name || 'あなた'}　様`, cx, 1420, { size: 54, color: PALE, align: 'center', family: TITLE, weight: 400 });
  d.put(birthText(c.input), cx, 1484, { size: 26, color: '#f0d3c6', align: 'center' });
  d.put(`${sect({}, r.date)}　${r.brand || ''}`, cx, 1614, { size: 24, color: '#dcb3a8', align: 'center' });
}
async function meishiki(d, c) {
  await d.page('あなたの命式', '生まれた瞬間の気の配置'); const x = d.ctx, names = ['年柱', '月柱', '日柱', '時柱'], roles = ['先祖、幼い頃', '仕事、社会', '自分、結婚', '子ども、晩年'], cw = 225, left = M + 120, top = d.y;
  const rows = [['', 74], ['通変星', 58], ['天干', 128], ['地支', 128], ['蔵干', 58], ['十二運', 58]], tot = rows.reduce((a, r) => a + r[1], 0);
  x.fillStyle = '#f8e6e4'; x.fillRect(left + cw, top, cw, tot);
  let y = top; rows.forEach(([n, h], ri) => {
    x.strokeStyle = LINE; x.lineWidth = 1.5; x.beginPath(); x.moveTo(M, y + h); x.lineTo(W - M, y + h); x.stroke(); d.put(n, M, y + h / 2 + 8, { size: 22, color: SOFT });
    c.cols.forEach((p, i) => { const cx = left + cw * (3 - i) + cw / 2, mid = y + h / 2; if (ri === 0) { d.put(names[i], cx, mid + 2, { size: 28, weight: 700, color: WINE, align: 'center' }); d.put(roles[i], cx, mid + 28, { size: 18, color: SOFT, align: 'center' }); return; }
      if (!p) { if (ri === 2) d.put('不明', cx, mid + 9, { size: 24, color: SOFT, align: 'center' }); return; }
      if (ri === 1) d.put(p.god == null ? 'あなた自身' : S.GODS[p.god], cx, mid + 9, { size: 25, align: 'center' });
      if (ri === 2) d.put(S.STEMS[p.stem], cx, mid + 34, { size: 98, align: 'center', family: TITLE, weight: 400, color: EC[S.elem(p.stem)] });
      if (ri === 3) d.put(S.BRANCHES[p.branch], cx, mid + 34, { size: 98, align: 'center', family: TITLE, weight: 400, color: EC[S.elem(p.hidden[0].stem)] });
      if (ri === 4) d.put(`${p.hidden.map(q => S.STEMS[q.stem]).join(' ')}（${S.GODS[p.hidden[0].god]}）`, cx, mid + 9, { size: 23, align: 'center' });
      if (ri === 5) d.put(S.STAGES[p.stage], cx, mid + 9, { size: 25, align: 'center' }); });
    y += h; }); d.y = y + 26;
  await d.head('五つの気の釣り合い'); const sum = c.power.reduce((a, b) => a + b), max = Math.max(...c.power);
  c.power.forEach((p, i) => { const yy = d.y + 6; d.put(S.ELEMENTS[i], M, yy + 32, { size: 34, family: TITLE, weight: 400, color: EC[i] }); d.put(T.elem[i][0], M + 54, yy + 30, { size: 22, color: SOFT }); x.fillStyle = '#f3e3e2'; x.fillRect(M + 240, yy + 8, 690, 26); x.fillStyle = EC[i]; x.fillRect(M + 240, yy + 8, 690 * p / max, 26); d.put(`${Math.round(p / sum * 100)}%`, W - M, yy + 32, { size: 24, align: 'right' }); d.y += 50; });
  d.y += 22; const hi = c.power.indexOf(max), lo = c.power.indexOf(Math.min(...c.power));
  await d.text(T.elem[hi][1] + '\n' + T.elem[lo][2], { size: 25, lh: 1.75 });
  await d.head(`気の強さは「${T.strength[c.strength][0]}」`); await d.text(T.strength[c.strength][1], { size: 25, lh: 1.75 });
  const notes = [`空亡：${c.voids.map(v => S.BRANCHES[v]).join('、')}`, c.shift ? `出生地の時差${c.shift > 0 ? '＋' : '−'}${Math.abs(c.shift)}分を補正` : '', ...c.warn].filter(Boolean); await d.text(notes.join('　'), { size: 20, color: SOFT, lh: 1.65 });
}
async function build(d, c, r) {
  const i = c.input; await d.page(null); cover(d, c, r); await meishiki(d, c);
  const day = T.day[c.me], core = c.cols[1].hidden[0].god;
  d.base = 33; await d.page('あなたの本質', `日柱は「${c.cols[2].name}」`);
  await d.text(day[0], { size: 46, family: TITLE, weight: 400, color: WINE, gap: 10 }); await d.text(day[1], { size: 34 });
  await d.head('人との関わり'); await d.text(day[2]); await d.head('生まれ持った運の質'); await d.text(`日柱の十二運は「${S.STAGES[c.cols[2].stage]}」です。${T.stage[c.cols[2].stage]}`); await d.head('力を出しきるには'); await d.text(day[3]);
  await d.page('才能、お金、縁', `中心の星は「${S.GODS[core]}」`); for (const [k, h] of ['才能と仕事', 'お金', '恋と人の縁'].entries()) { await d.head(h); await d.text(T.core[core][k], { gap: 34 }); }
  const outer = c.cols[1].god; if (outer !== core) { await d.head('外から見えるあなた'); await d.text(`月柱の表には「${S.GODS[outer]}」が出ています。周りの人には、まずこの星の顔が見えています。${T.core[outer][0].split('。')[1]}。`); }
  const th = T.theme[r.theme]; await d.page(th[0], `あなたを助ける気は「${S.ELEMENTS[c.lucky]}」`);
  if (r.question) { await d.head('ご相談'); await d.text(`「${r.question}」`, { size: 33 }); }
  await d.head(r.question ? '命式からの答え' : '命式からの助言'); await d.text(th[1][c.lucky], { size: 33 }); const yl = S.yearLuck(c, r.year); await d.text(`${r.year}年は「${T.year[yl.god][0]}」にあたります。${T.year[yl.god][r.theme === 'love' ? 3 : 2]}`, { size: 33 });
  const now = luckNow(c, r.year); if (now >= 0 && !r.comment) { await d.head('いまの十年'); await d.text(`${c.luck[now].from}年からの十年は「${S.GODS[c.luck[now].god]}」の季節です。${T.luck[c.luck[now].god]}`); await d.head('心に留めておくこと'); await d.text(T.day[c.me][3]); }
  if (r.comment) { await d.head('あなたへ'); await d.text(r.comment, { size: 33 }); }
  d.base = 26; await d.page('十年ごとの運', '大運の流れ');
  await d.text(`人生には、およそ十年ごとに変わる季節があります。${now < 0 ? '最初の大運は、これから始まります。' : `いまのあなたは「${S.GODS[c.luck[now].god]}」の十年にいます。`}`);
  for (const [k, l] of c.luck.slice(0, 9).entries()) {
    d.font(23); const ls = wrap(d.ctx, T.luck[l.god], 640), h = Math.max(96, ls.length * 38 + 26); await d.need(h); const y = d.y, on = k === now; if (on) { d.ctx.fillStyle = '#f6dedd'; d.ctx.fillRect(M - 24, y, W - 2 * M + 48, h); }
    d.put(`${l.age}歳から`, M, y + 42, { size: 26, weight: 700, color: on ? WINE : INK }); d.put(`${l.from}年`, M, y + 74, { size: 21, color: SOFT }); d.put(l.name, M + 170, y + 58, { size: 42, family: TITLE, weight: 400, color: EC[S.elem(l.stem)] }); d.put(S.GODS[l.god], M + 278, y + 42, { size: 24, weight: 700 }); d.put(l.void ? '空亡' : S.STAGES[l.stage], M + 278, y + 74, { size: 21, color: SOFT });
    ls.forEach((s, j) => d.put(s, M + 380, y + 40 + j * 38, { size: 23 })); d.ctx.strokeStyle = LINE; d.ctx.lineWidth = 1.2; d.ctx.beginPath(); d.ctx.moveTo(M, y + h); d.ctx.lineTo(W - M, y + h); d.ctx.stroke(); d.y += h;
  }
  d.y += 18; await d.text(`起運は${Math.floor(c.startMonths / 12)}歳${c.startMonths % 12}か月、${c.forward ? '順' : '逆'}に進みます。`, { size: 20, color: SOFT });
  const yt = T.year[yl.god]; await d.page(`${r.year}年の運勢`, `${yl.name}の年　${S.GODS[yl.god]}`); await d.text(yt[0], { size: 46, family: TITLE, weight: 400, color: WINE, gap: 10 }); await d.text(yt[1] + (yl.rel ? T.rel[yl.rel] : '') + (yl.void ? T.void : ''), { size: 29 }); await d.head('仕事とお金'); await d.text(yt[2], { size: 29 }); await d.head('恋と人の縁'); await d.text(yt[3], { size: 29 });
  await d.head('その先の九年'); for (let k = 1; k < 10; k++) { const q = S.yearLuck(c, r.year + k), y = d.y; await d.need(50); const yy = d.y; d.put(`${q.y}年`, M, yy + 32, { size: 25, weight: 700 }); d.put(`${q.y - i.y}歳`, M + 130, yy + 32, { size: 21, color: SOFT }); d.put(q.name, M + 220, yy + 33, { size: 28, family: TITLE, weight: 400, color: EC[S.elem(q.stem)] }); d.put(S.GODS[q.god], M + 320, yy + 32, { size: 23 }); d.put(T.year[q.god][0], M + 440, yy + 32, { size: 25 }); d.put([q.void && '整える年', q.rel === '冲' && '変化が大きい', q.rel === '合' && '縁に恵まれる'].filter(Boolean).join('、'), W - M, yy + 32, { size: 21, color: WINE, align: 'right' }); d.y += 50; }
  await d.page(`${r.year}年の月ごとの運`, '節分のころから一年'); for (const q of S.monthLuck(c, r.year)) {
    const y = d.y, h = 108; d.put(`${q.m}月${q.d}日`, M, y + 46, { size: 27, weight: 700 }); d.put(q.y !== r.year ? `${q.y}年 ${q.term}` : `${q.term}から`, M, y + 78, { size: 20, color: SOFT }); d.put(q.name, M + 190, y + 62, { size: 40, family: TITLE, weight: 400, color: EC[S.elem(q.stem)] }); d.put(S.GODS[q.god], M + 296, y + 58, { size: 23, color: SOFT });
    d.put(T.month[q.god], M + 400, y + (q.rel || q.void ? 46 : 60), { size: 25 }); const tag = [q.rel === '冲' && '予定に余裕を', q.rel === '合' && 'まとまりやすい', q.rel === '同' && '身近な関係を見直す', q.void && '広げず整える'].filter(Boolean).join('、'); if (tag) d.put(tag, M + 400, y + 82, { size: 21, color: WINE }); d.ctx.strokeStyle = LINE; d.ctx.beginPath(); d.ctx.moveTo(M, y + h); d.ctx.lineTo(W - M, y + h); d.ctx.stroke(); d.y += h; }
  const care = T.care[c.lucky]; await d.page('運を整える', `「${S.ELEMENTS[c.lucky]}」の気を補う`); await d.text(`あなたの命式を助けるのは「${S.ELEMENTS[c.lucky]}」の気、つまり${T.elem[c.lucky][0]}です。暮らしの中に少しずつ取り入れてみてください。`, { size: 33 });
  for (const [k, v] of [['色', care[0]], ['方位', care[1]], ['時間と場所', care[2]]]) { d.put(k, M, d.y + 38, { size: 24, color: SOFT }); d.put(v, M + 200, d.y + 40, { size: 34, family: TITLE, weight: 400, color: EC[c.lucky] }); d.y += 70; }
  d.y += 16; await d.head('今日から始める三つのこと'); for (const s of care[3]) { d.ctx.fillStyle = EC[c.lucky]; d.ctx.beginPath(); d.ctx.arc(M + 10, d.y + 33, 7, 0, 7); d.ctx.fill(); await d.text(s, { size: 32, x: M + 40, w: W - 2 * M - 40, gap: 8 }); }
  d.y += 30; await d.head('最後に'); await d.text(`命式は、生まれた時に受け取った種のようなものです。どんな花にするかは、これからの選び方で変わります。${r.name ? r.name + '様' : 'あなた'}のこれからが、実り多いものでありますように。`, { size: 33 });
  d.y += 20; await d.text('この鑑定書は、四柱推命の理論に沿ってアプリが命式を計算し、作成したものです。日は午前0時に替わるものとし、年と月は節入りの時刻で分けています。流派によって読み方が異なる場合があります。占いは将来の結果を保証するものではありません。健康、法律、投資などの判断は、それぞれの専門家にご相談ください。', { size: 20, color: SOFT, lh: 1.75 });
  await d.close();
}
/** 戻り値は頁ごとの JPEG（Blob） */
async function render(c, r) {
  const cv = document.createElement('canvas'), x = cv.getContext('2d'); const chars = new Set(), real = x.fillText.bind(x);
  cv.width = 10; cv.height = 10; x.fillText = s => { for (const k of s) chars.add(k); }; await build(new Doc(x, async () => {}, r.brand), c, r);
  const all = [...chars].join(''); await Promise.race([Promise.all([`500 26px "Shippori Mincho"`, `700 26px "Shippori Mincho"`, `400 40px "Zen Antique"`].map(f => document.fonts.load(f, all))).catch(() => {}), new Promise(k => setTimeout(k, 8000))]);
  cv.width = W * SCALE; cv.height = H * SCALE; x.scale(SCALE, SCALE); x.fillText = real; const pages = [];
  await build(new Doc(x, () => new Promise((ok, ng) => cv.toBlob(b => b ? (pages.push(b), ok()) : ng(Error('画像を作れませんでした')), 'image/jpeg', .9)), r.brand), c, r); return pages;
}
async function pdf(pages) {
  const enc = new TextEncoder(), parts = [], off = []; let len = 0; const add = p => { const b = typeof p === 'string' ? enc.encode(p) : p; parts.push(b); len += b.length; }, obj = (n, f) => { off[n] = len; add(`${n} 0 obj\n`); f(); add('\nendobj\n'); };
  add('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'); obj(1, () => add('<</Type/Catalog/Pages 2 0 R/ViewerPreferences<</DisplayDocTitle true>>/Lang(ja)>>')); obj(2, () => add(`<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`));
  for (const [i, b] of pages.entries()) { const n = 3 + i * 3, data = new Uint8Array(await b.arrayBuffer()), cmd = 'q 595.28 0 0 841.89 0 0 cm /I Do Q'; obj(n, () => add(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Contents ${n + 1} 0 R/Resources<</XObject<</I ${n + 2} 0 R>>>>>>`)); obj(n + 1, () => add(`<</Length ${cmd.length}>>\nstream\n${cmd}\nendstream`)); obj(n + 2, () => { add(`<</Type/XObject/Subtype/Image/Width ${W * SCALE}/Height ${H * SCALE}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${data.length}>>\nstream\n`); add(data); add('\nendstream'); }); }
  const x = len, n = off.length; add(`xref\n0 ${n}\n0000000000 65535 f \n${off.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${n}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`); return new Blob(parts, { type: 'application/pdf' });
}
return { render, pdf, luckNow, birthText };
})();
