// 四柱推命の計算。画面とは独立していて、Node からも読める。
(function (root) {
const STEMS = [...'甲乙丙丁戊己庚辛壬癸'], BRANCHES = [...'子丑寅卯辰巳午未申酉戌亥'], ELEMENTS = [...'木火土金水'];
const GODS = ['比肩', '劫財', '食神', '傷官', '偏財', '正財', '偏官', '正官', '偏印', '印綬'];
const STAGES = ['長生', '沐浴', '冠帯', '建禄', '帝旺', '衰', '病', '死', '墓', '絶', '胎', '養'];
const TERMS = ['立春', '啓蟄', '清明', '立夏', '芒種', '小暑', '立秋', '白露', '寒露', '立冬', '大雪', '小寒'];
// 蔵干。先頭が本気
const HIDDEN = ['癸', '己癸辛', '甲丙戊', '乙', '戊乙癸', '丙庚戊', '丁己', '己丁乙', '庚壬戊', '辛', '戊辛丁', '壬甲'].map(s => [...s].map(c => STEMS.indexOf(c)));
const mod = (a, n) => ((a % n) + n) % n, elem = s => s >> 1, DAY = 864e5, HOUR = 36e5;

// 太陽の視黄経（度）。Meeus の式に主な惑星と月の摂動を加えたもの
function sunLongitude(ms) {
  const yr = 1970 + ms / (365.2425 * DAY), dt = yr < 1955 ? 30 : yr < 2000 ? 30 + (yr - 1955) * .76 : 64 + (yr - 2000) * .25;
  const T = (ms / DAY + 2440587.5 + dt / 86400 - 2415020) / 36525, r = Math.PI / 180, sin = d => Math.sin(d * r), cos = d => Math.cos(d * r);
  const M = 358.47583 + 35999.04975 * T - .00015 * T * T;
  const L = 279.69668 + 36000.76892 * T + .0003025 * T * T + (1.91946 - .004789 * T) * sin(M) + (.020094 - .0001 * T) * sin(2 * M) + .000293 * sin(3 * M)
    + .00134 * cos(153.23 + 22518.7541 * T) + .00154 * cos(216.57 + 45037.5082 * T) + .002 * cos(312.69 + 32964.3577 * T) + .00179 * sin(350.74 + 445267.1142 * T) + .00178 * sin(231.19 + 20.2 * T)
    - .00569 - .00479 * sin(259.18 - 1934.142 * T);
  return mod(L, 360);
}
// near の前後で黄経が deg になる時刻（UTCミリ秒）
function termTime(deg, near) { let t = near; for (let i = 0; i < 8; i++) t -= (mod(sunLongitude(t) - deg + 180, 360) - 180) / 360 * 365.2422 * DAY; return t; }
// 立春から数えて n 番目の節の時刻。year は立春の属する年
const setsuRaw = (year, n) => termTime(mod(315 + n * 30, 360), Date.UTC(year, 1, 4) + n * 30.44 * DAY);
// 1900年から2100年の節ごとの補正。M を0分として1文字1分（tests/make_corrections.js で作成）
const CORR = 'JLMMLKLMNNMKKLMNMLLMNOONLLLNNLKKLMNNMLLLLLKKJKKLMMMMMMMNMMLLMOPPOOPPPPNLLMNPPONOPPOLKJKLNMMNOPPNLKJKLLMNOPQPONLKKKLMNNOPPONLJIIJKKKKLMMKIGGHIIIIIKMMKIHIKLKJJKMNNKJJKLMLJJKLMLKJJKLLLKJKLLLKJJKLMMMLLLNNNMLMNPPPNMNPPPNMMOPQOMLMOONLKLMOOMLLMNNMLLMNONMMMNNNNMMNOOONMMMMMMMMMNNNMLKJJKKKKKLMMLKIIIJKJJKMOONLKJKLKJJLNOONLKJJJIIIJLMMMLKJIIIHIJKLMNMLKJJKKKKKLNPPNLLMMMLKKMOPONLLMMMKJJKMNMLLLMNMLKKLMNNNNNOOONMMMMNNNMMNNONMLLLMMLKKKLMMKJJKLLJIIJLMLKJLMNMKJJLNNMLLMNNMKJJKLMLKKLMMLJIIJKLLLKLMMMLKJKMNONMMMNONLKLNPPOMMMNNMKJKNOOMLKLLKJIIKMNNMLLLLKJJKLMNOONNMMKKKKKLMMNMLLKJJIIIJKLMLKKKKKIIIJLMMLKLMMMKJKLMNMMMNOONMLLLMMLLKLMMMLLLLLLLLKKLMNONNMNOONMLMNPQPONOPPNLKLNOONNNOPOMKJJLMMLLMNONMKJJKLMMNNOOONMKKLLMMMMMNNMKJIIJKKJJJLLLIHHIKKJIIJLMLIHIKMLKJJLMMLJJKMNMLKKLMMKJIJKLLLKKKKLLKJJKMNNMMMNOONMLMOPPONNOPPOMLMNPONMNOOONLLLNNMLMMNNNMMLMNNMMNNNNNNNNNNNNNMMMMMMMLLLLLLJJIJKKJJJLMMLJIJKKKJJLNOOMKKKKKKJKLNOONLKKJJJJJKLMNNMKJIIJJJJKMOPOMKKLMMLLMOQRPNMMNNNLKLNPPNLLLMMLKKKMNNMLLMNNMMLMNONNMNNNOOONNNOONMMMNOONMLMNMLKJJLMMLKKLNMLJIKMNNMLMNPOMKJLNONMLMNONLKJKLMMLLLLMMLKJJKLMMLLLLMMLKLMOPPOMMNOONLMOPQPNMMMNMKKKMOONMLLLLKJJLMNOONNMMLKKKLMNOOOONMLLKKKKLMNNMLKKKJIHIJLLLKJKLLKIIIKMMMLMNOONLKLMNNNMNNOONMLLLMMMMMMNOONMLLMNNNMMNOQPNMNOPPOMMOQRQONOQQPNLLMOONMMNOOMLJJKLMLLMNOONMLKLLMMMNNOOOMLKKLMMMLMMNNLKJJKLLKJKLMMKIHJLMLKKLMNMKJJLNONMMNOONLKKLMNNMMMNNLKJJJLMMNNMNNNMLKKLNPPPOOPQPNMLNPQQPPQRRPNMMNOPPOOPPPOMLLMNNNNOOPPOONNNNOOOOOOOPOONNNNNMLLLMNMLLKLMMKJIJKLKJJKMMMKIIJKLKKLMOONMKKKLLLLMNOONMLJJJKKKKLMNONLJJKLMMLMNPQPNLLNOONMMOQRQNLMNOONMMNPPOMKLMNNMLLMNNMLLLMNNNMNOOOONMMNOOOOOOOOOMLKLMNNMLMNNNLJJKMMMLLMOONMKKLNNMLMOPPONMMMNNMMMNOONMMLLLLLKKLLMMMLKKLMMMLLMNOONMMNPPOMMMOPONMNOPPNMLMNNMLLMNOONMMLLLLLLMNOOOONMMLMMMMNOPQPNMMLLLKKKMNOMKKKKKJIIJLNNLKKLMLKJJLNOOMMMNONMLLMOPPNNNNONNMMMNOONMLMNNNNMMNPQONMMOPPOOOQSSQOMNOPPONNPQQOLKLMMMLLMNONMKKKKKKKLLMNNMLKKKLLLLMMNNNMKKLLMLKKLLMLKIIKLLKJJJLLKIIJLNMLKLMMMLKKLNOONMMMMMLKKKLMNNMMLLLKKJJKLNNNMLLMMLKJKMOPPONOPPOMLMOPQPOOPPPNMLLMNNNNNNONNMLLMNNNNNNOOONNMMNNONNMNNONMLLMNMLKKKLLKJIJLLKIHHJKJIHIKMMKJIJKLKJJKMNNMKJJKKKKJKLMNMLKJJKKKJJKMNOMKKKLMMLKLNPQOMLMOPOMMMOQQOMMMNNMLLLMNMKJKKLLKKKLMMLKKKLLLMMMMNNMMLKKKLMMMMMNNLJIIJKLKKKMNMKIHIJKKJJKMONMKJJLLLLLMOOONLKKKKKKKLLLMLLJIIJJKJJJKLMLJIIKLLKJJKMMMKKLMNNLKKKMMLKKLMNMLKJJJJJIJKLLLLKJIIJJJKLMNNNMKJKKKKKKLNNNLJIJJJIHIJLMLIHHIJIGGHJLLJIHIKKJIHILMMLKKLLMLKKKMNNMLKKKLLKJJKMMMLJJKLMMKKLNOOMLKLNNNLLNPPOMLLLMMLKKMNNMLJJJJJIHIJKKKJIIIIHHHIJKKKKKJJJJJIII';
const setsu = (year, n) => { year += Math.floor(n / 12); n = mod(n, 12); return setsuRaw(year, n) + ((CORR.charCodeAt((year - 1900) * 12 + n) || 77) - 77) * 6e4; };

// 日本の夏時刻（1948年から1951年）。時計の時刻で比べる
const DST = { 1948: ['05-02', '09-12'], 1949: ['04-03', '09-11'], 1950: ['05-07', '09-10'], 1951: ['05-06', '09-09'] };
function isDST(y, m, d) { const r = DST[y]; if (!r) return false; const k = String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0'); return k >= r[0] && k < r[1]; }

const pillar = i => ({ i: mod(i, 60), stem: mod(i, 10), branch: mod(i, 12), name: STEMS[mod(i, 10)] + BRANCHES[mod(i, 12)] });
function god(day, other) { return mod(elem(other) - elem(day), 5) * 2 + ((day ^ other) & 1); }
const START = [11, 6, 2, 9, 2, 9, 5, 0, 8, 3];
const stage = (stem, branch) => mod(stem % 2 ? START[stem] - branch : branch - START[stem], 12);
function relation(a, b) { return a === b ? '同' : mod(a - b, 12) === 6 ? '冲' : mod(a + b, 12) === 1 ? '合' : ''; }
function yearMonth(utc) {
  let y = new Date(utc + 9 * HOUR).getUTCFullYear(), m = 11; if (utc < setsu(y, 0)) y--;
  while (m > 0 && utc < setsu(y, m)) m--;
  const yp = pillar(y - 4); return { y, m, year: yp, month: monthPillar(yp.stem, m) };
}
function monthPillar(yearStem, m) { const s = mod((yearStem % 5) * 2 + 2 + m, 10), b = mod(2 + m, 12); for (let i = b; i < 60; i += 12) if (i % 10 === s) return pillar(i); }

/** o: {y,m,d,h,min,unknown,lon,late,male}  h/min は時計の時刻。lon は出生地の経度（なければ補正なし）。late は23時で日を替える流派 */
function chart(o) {
  const dst = isDST(o.y, o.m, o.d), h = o.unknown ? 12 : o.h, min = o.unknown ? 0 : o.min;
  const wall = Date.UTC(o.y, o.m - 1, o.d, h, min), utc = wall - (o.tz ?? 9) * HOUR - (dst ? HOUR : 0);
  const shift = o.unknown || o.lon == null ? 0 : Math.round((o.lon - 135) * 4), local = new Date(wall - (dst && !o.unknown ? HOUR : 0) + shift * 6e4);
  const ym = yearMonth(utc), hh = local.getUTCHours(), dayNo = Math.floor(local.getTime() / DAY) + 2440588 + (o.late && hh === 23 && !o.unknown ? 1 : 0);
  const day = pillar(dayNo + 49), hb = mod(Math.floor((hh + 1) / 2), 12);
  let hour = null;
  if (!o.unknown) { const ds = mod(day.stem + (hh === 23 && !o.late ? 1 : 0), 10), s = mod((ds % 5) * 2 + hb, 10); for (let i = hb; i < 60; i += 12) if (i % 10 === s) hour = pillar(i); }
  const me = day.stem, cols = [ym.year, ym.month, day, hour].map((p, i) => p && ({ ...p, god: i === 2 ? null : god(me, p.stem), hidden: HIDDEN[p.branch].map(s => ({ stem: s, god: god(me, s) })), stage: stage(me, p.branch) }));
  // 五行の量。天干は1、地支は本気から順に配り、季節を決める月支は2倍
  const power = [0, 0, 0, 0, 0]; let total = 0;
  cols.forEach((c, i) => { if (!c) return; power[elem(c.stem)] += 1; if (i !== 2) total += 1; const n = c.hidden.length, w = n === 1 ? [1] : n === 2 ? [.7, .3] : [.6, .25, .15], k = i === 1 ? 2 : 1; c.hidden.forEach((x, j) => power[elem(x.stem)] += w[j] * k); total += k; });
  const e = elem(me), support = (power[e] - 1 + power[mod(e - 1, 5)]) / total, strength = support >= .52 ? 2 : support <= .32 ? 0 : 1;
  const pick = a => a.reduce((x, y) => power[y] < power[x] ? y : x);
  const lucky = strength === 0 ? pick([mod(e - 1, 5), e]) : strength === 2 ? pick([mod(e + 1, 5), mod(e + 2, 5), mod(e + 3, 5)]) : pick([0, 1, 2, 3, 4]);
  const voids = [mod(10 - Math.floor(day.i / 10) * 2, 12), mod(11 - Math.floor(day.i / 10) * 2, 12)];
  const prev = setsu(ym.y, ym.m), next = setsu(ym.y, ym.m + 1), forward = (ym.year.stem % 2 === 0) === !!o.male;
  const months = Math.round((forward ? next - utc : utc - prev) / DAY / 3 * 12), luck = [];
  for (let k = 0; k < 9; k++) { const p = pillar(ym.month.i + (forward ? 1 : -1) * (k + 1)), a = Math.floor(months / 12) + k * 10, s = new Date(Date.UTC(o.y, o.m - 1 + months + k * 120, o.d)); luck.push({ ...p, age: a, from: s.getUTCFullYear(), fromTime: s.getTime(), god: god(me, p.stem), stage: stage(me, p.branch), void: voids.includes(p.branch) }); }
  const warn = [];
  const edge = Math.min(utc - prev, next - utc);
  if (o.unknown ? edge < 13 * HOUR : edge < 20 * 6e4) warn.push(`節入り（${TERMS[utc - prev < next - utc ? ym.m : mod(ym.m + 1, 12)]}）のすぐ近くの生まれです。${o.unknown ? '生まれた時刻によって' : '時刻が少しずれると'}月柱が変わります。`);
  if (dst && !o.unknown) warn.push('サマータイム期間の生まれなので、時計の時刻から1時間引いて計算しました。');
  if (!o.unknown) { const into = mod(local.getUTCHours() * 60 + local.getUTCMinutes() + 60, 120); if (into < 10 || into >= 110) warn.push('時柱の境目に近い時刻です。母子手帳などで時刻を確かめられると安心です。'); }
  return { input: o, cols, me, e, power, support, strength, lucky, voids, forward, startMonths: months, luck, warn, dst, shift, local };
}
function yearLuck(c, y) { const p = pillar(y - 4); return { y, ...p, god: god(c.me, p.stem), stage: stage(c.me, p.branch), rel: relation(c.cols[2].branch, p.branch), void: c.voids.includes(p.branch) }; }
function monthLuck(c, y) { const s = pillar(y - 4).stem; return TERMS.map((term, m) => { const p = monthPillar(s, m), d = new Date(setsu(y, m) + 9 * HOUR); return { ...p, term, y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), god: god(c.me, p.stem), rel: relation(c.cols[2].branch, p.branch), void: c.voids.includes(p.branch) }; }); }

/** お客さまの返信文から申し込み内容を読み取る。和暦と全角に対応 */
function parseOrder(text) {
  const t = text.normalize('NFKC').replace(/[\u200b\ufeff]/g, ''), out = {};
  const field = re => { const m = t.match(new RegExp('^[^\\S\\n]*[・●■◆*-]*[^\\S\\n]*(?:' + re + ')[^:\\n]*:[^\\S\\n]*(.*)$', 'm')); return m ? m[1].trim() : ''; };
  const name = field('お?名前|氏名|ニックネーム'); if (name) out.name = name.replace(/\s*(様|さま|さん)$/, '');
  const dt = field('生年月日|誕生日') || t, w = dt.match(/(明治|大正|昭和|平成|令和|[MTSHR](?=\s*\d))\s*(元|\d{1,2})\s*[年.\/-]\s*(\d{1,2})\s*[月.\/-]\s*(\d{1,2})/i), g = dt.match(/((?:19|20)\d\d)\s*[年.\/-]\s*(\d{1,2})\s*[月.\/-]\s*(\d{1,2})/) || dt.match(/\b((?:19|20)\d\d)(\d\d)(\d\d)\b/);
  if (w) { const base = { 明: 1867, 大: 1911, 昭: 1925, 平: 1988, 令: 2018, M: 1867, T: 1911, S: 1925, H: 1988, R: 2018 }[w[1][0].toUpperCase()]; Object.assign(out, { y: base + (w[2] === '元' ? 1 : +w[2]), m: +w[3], d: +w[4] }); }
  else if (g) Object.assign(out, { y: +g[1], m: +g[2], d: +g[3] });
  const tm = field('(?:生まれた|出生)?(?:時刻|時間)|出生時'), h = tm.match(/(午前|午後|朝|昼|夕方?|夜|深夜|AM|PM)?\s*(\d{1,2})\s*(?::|時)\s*(?:(\d{1,2})|(半))?/i);
  if (h) { let x = +h[2]; const p = (h[1] || '').toUpperCase(); if (/午後|夕|PM/.test(p) && x < 12) x += 12; if (p === '昼' && x < 6) x += 12; if (p === '夜' && x >= 5 && x < 12) x += 12; if (/午前|深夜|AM/.test(p) && x === 12) x = 0; if (x === 24) x = 0; if (x < 24) { out.h = x; out.min = h[4] ? 30 : +(h[3] || 0); out.unknown = false; } }
  else if (/不明|わから|分から|知ら/.test(tm)) out.unknown = true;
  const pl = field('(?:生まれた|出生)?(?:都道府県|場所|地)|出身') || ''; const pf = Object.keys(PREFS).find(p => pl.includes(p) || pl.includes(p.replace(/[都府県]$/, ''))); if (pf) out.pref = pf;
  const sx = field('性別'); if (/女/.test(sx)) out.male = false; else if (/男/.test(sx)) out.male = true;
  out.question = field('知りたいこと|ご?相談|ご?質問|悩み');
  return out;
}
// 県庁所在地の経度
const PREFS = { 北海道: 141.35, 青森県: 140.74, 岩手県: 141.15, 宮城県: 140.87, 秋田県: 140.1, 山形県: 140.36, 福島県: 140.47, 茨城県: 140.45, 栃木県: 139.88, 群馬県: 139.06, 埼玉県: 139.65, 千葉県: 140.12, 東京都: 139.69, 神奈川県: 139.64, 新潟県: 139.02, 富山県: 137.21, 石川県: 136.63, 福井県: 136.22, 山梨県: 138.57, 長野県: 138.18, 岐阜県: 136.72, 静岡県: 138.38, 愛知県: 136.91, 三重県: 136.51, 滋賀県: 135.87, 京都府: 135.76, 大阪府: 135.52, 兵庫県: 135.18, 奈良県: 135.83, 和歌山県: 135.17, 鳥取県: 134.24, 島根県: 133.05, 岡山県: 133.93, 広島県: 132.46, 山口県: 131.47, 徳島県: 134.56, 香川県: 134.04, 愛媛県: 132.77, 高知県: 133.53, 福岡県: 130.42, 佐賀県: 130.3, 長崎県: 129.87, 熊本県: 130.74, 大分県: 131.61, 宮崎県: 131.42, 鹿児島県: 130.56, 沖縄県: 127.68 };
const api = { STEMS, BRANCHES, ELEMENTS, GODS, STAGES, TERMS, PREFS, chart, yearLuck, monthLuck, parseOrder, setsu, setsuRaw, isDST, sunLongitude, elem, mod };
if (typeof module !== 'undefined') module.exports = api; else root.Shichu = api;
})(typeof window === 'undefined' ? globalThis : window);
