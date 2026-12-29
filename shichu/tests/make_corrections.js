// engine.js の CORR（節入り時刻の補正表）を作る。astronomy-engine が必要
const S = require('../engine.js'), A = require('astronomy-engine'); let s = '';
for (let y = 1900; y <= 2100; y++) for (let n = 0; n < 12; n++) { const t = S.setsuRaw(y, n), r = A.SearchSunLongitude((315 + n * 30) % 360, new Date(t - 3 * 864e5), 6); s += String.fromCharCode(77 + Math.round((r.date - t) / 6e4)); }
if (!/^[A-Z]+$/.test(s)) throw Error('範囲外: ' + s.replace(/[A-Z]/g, '')); process.stdout.write(s);
