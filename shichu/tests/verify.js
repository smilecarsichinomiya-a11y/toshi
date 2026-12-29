// 外部の暦ライブラリと突き合わせる検算。
// 使い方: npm i lunar-javascript astronomy-engine のあと NODE_PATH=<node_modules> node tests/verify.js
const S = require('../engine.js'), { Solar } = require('lunar-javascript'), A = require('astronomy-engine'), assert = require('assert');
let worst = 0;
for (let y = 1920; y <= 2060; y++) for (let n = 0; n < 12; n++) { const t = S.setsu(y, n), r = A.SearchSunLongitude((315 + n * 30) % 360, new Date(t - 3 * 864e5), 6); worst = Math.max(worst, Math.abs(r.date - t)); }
console.log('節入り時刻の最大誤差', (worst / 6e4).toFixed(1), '分'); assert(worst < 6e4);
let n = 0, near = 0, seed = 7; const rnd = k => (seed = (seed * 16807) % 2147483647) % k;
while (n < 20000) {
  const y = 1920 + rnd(120), m = 1 + rnd(12), d = 1 + rnd(28), h = rnd(24), min = rnd(60), male = !!rnd(2); if (S.isDST(y, m, d)) continue; n++;
  const c = S.chart({ y, m, d, h, min, tz: 8, male }), e = Solar.fromYmdHms(y, m, d, h, min, 0).getLunar().getEightChar(); e.setSect(2);
  const mine = c.cols.map(x => x.name).join(' '); if (mine !== e.toString()) { const u = Date.UTC(y, m - 1, d, h - 8, min), gap = Math.min(...[-1, 0].flatMap(k => S.TERMS.map((_, i) => Math.abs(S.setsu(y + k, i) - u)))); assert(gap < 3 * 6e4, `${y}-${m}-${d} ${h}:${min} ${mine} / ${e}`); near++; continue; }
  const yun = e.getYun(male ? 1 : 0, 2), l = yun.getDaYun(); assert.equal(c.luck[0].name, l[1].getGanZhi()); assert(Math.abs(c.startMonths - (yun.getStartYear() * 12 + yun.getStartMonth())) <= 1, `起運 ${y}-${m}-${d} ${c.startMonths} ${yun.getStartYear()}.${yun.getStartMonth()}`);
  const g = { 七杀: '偏官', 正印: '印綬', 伤官: '傷官', 食神: '食神', 劫财: '劫財', 偏财: '偏財', 正财: '正財', 比肩: '比肩', 正官: '正官', 偏印: '偏印' };
  assert.equal(S.GODS[c.cols[0].god], g[e.getYearShiShenGan()]); assert.equal(S.GODS[c.cols[1].hidden[0].god], g[e.getMonthShiShenZhi()[0]]);
  const st = { 临官: '建禄', 冠带: '冠帯', 绝: '絶', 养: '養', 长生: '長生' }, z = e.getDayDiShi(); assert.equal(S.STAGES[c.cols[2].stage], st[z] || z);
  const xk = e.getDayXunKong(); assert(c.voids.every(b => xk.includes(S.BRANCHES[b])), xk);
}
console.log(n, '件の命式、大運、通変星、十二運、空亡が一致（節入り直前直後の差', near, '件）');
const f = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Tokyo', timeZoneName: 'longOffset' });
for (let t = Date.UTC(1947, 11, 31); t < Date.UTC(1952, 1, 1); t += 864e5) { const x = new Date(t + 3 * 36e5), j = new Date(t); assert.equal(f.format(x).includes('+10'), S.isDST(j.getUTCFullYear(), j.getUTCMonth() + 1, j.getUTCDate()), j.toISOString()); }
console.log('夏時刻の期間が一致');
const p = S.parseOrder('お名前：山田　花子 様\n生年月日：昭和４０年３月２日\n生まれた時刻：午後２時半\n生まれた都道府県：福岡\n性別：女性\n知りたいこと：老後のお金');
assert.deepEqual(p, { name: '山田 花子', y: 1965, m: 3, d: 2, h: 14, min: 30, unknown: false, pref: '福岡県', male: false, question: '老後のお金' });
const q = S.parseOrder('名前: Ａ子\n生年月日: S25/7/1\n生まれた時刻（不明なら「不明」）: 不明\n性別: 男'); assert.equal(q.y, 1950); assert.equal(q.unknown, true); assert.equal(q.male, true);
assert.equal(S.chart({ ...q }).cols[3], null); assert.equal(S.chart({ y: 1950, m: 7, d: 1, h: 0, min: 30, male: true }).local.getUTCDate(), 30);
console.log('申し込み文の読み取りOK');
