{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ALL = Object.keys(CARDS), WAY = ['正位置', '逆位置'], TOPIC = { all: '全体', love: '恋', work: '仕事とお金' };
const rand = n => { const a = new Uint32Array(1), lim = 2 ** 32 - 2 ** 32 % n; do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % n; };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const store = (box, key) => ({ get: d => { try { return JSON.parse(box().getItem(key)) ?? d; } catch { return d; } }, set: v => { try { box().setItem(key, JSON.stringify(v)); return true; } catch { return false; } } });
const diary = store(() => localStorage, 'yoibeni.diary'), draft = store(() => sessionStorage, 'yoibeni.draft');

/* 音。すべてその場で合成する */
let ac = null, soundOn = false;
const tone = (f, t, len, vol) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len); };
const rustle = (vol = .12, len = .16) => {
  if (!soundOn) return; const b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = .6; g.gain.value = vol; s.connect(f).connect(g).connect(ac.destination); s.start();
};
const bell = major => { if (!soundOn) return; const t = ac.currentTime + .25, b = major ? 196 : 293.7; [[1, .09, 5], [2.01, .04, 3.6], [2.98, .025, 2.4], [4.17, .012, 1.6]].forEach(([m, v, l]) => tone(b * m, t, l, v)); };
$('sound').onclick = async e => {
  soundOn = !soundOn;
  if (soundOn) try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); await ac.resume(); bell(true); } catch { soundOn = false; }
  e.target.setAttribute('aria-pressed', soundOn); e.target.textContent = soundOn ? '音を消す' : '音を出す';
};

/* 画面の切り替え */
const VIEWS = ['home', 'ritual', 'table', 'cards', 'diary'];
const show = v => {
  VIEWS.forEach(x => $(x).hidden = x !== v); Velvet.flat = v === 'home' ? 0 : 1;
  document.querySelectorAll('[data-nav]').forEach(a => a.dataset.nav === (v === 'ritual' || v === 'table' ? 'home' : v) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  scrollTo(0, 0); if (v !== 'ritual') stopMix();
};
const route = () => { const h = location.hash.slice(1); if (h === 'cards') { gallery(); show('cards'); } else if (h === 'diary') { entries(); show('diary'); } else show('home'); };
addEventListener('hashchange', route);
document.querySelectorAll('a[href="#"]').forEach(a => a.onclick = e => { e.preventDefault(); if (location.hash) history.replaceState(null, '', location.pathname + location.search); route(); });

/* 入口 */
{
  const age = ((Date.now() / 864e5 - 10962.76) % 29.530588 + 29.530588) % 29.530588;
  $('moon').textContent = age < 1.5 || age > 28 ? '今夜は新月のころ。始まりを問うのに良い夜です。' : age < 13.3 ? '今夜の月は満ちていく途中。これから育つものを問うのに良い夜です。' : age < 16.3 ? '今夜は満月のころ。隠れていた想いが浮かび上がる夜です。' : '今夜の月は欠けていく途中。手放すものを問うのに良い夜です。';
}
const mini = s => {
  const w = Math.max(...s.pos.map(p => p[2])) + 1, h = Math.max(...s.pos.map(p => p[3])) * 1.85 + 1.7;
  return `<svg viewBox="-.1 -.1 ${w + .2} ${h + .2}" aria-hidden="true">${s.pos.map(([, , x, y, side]) => side ? `<rect x="${x - .35}" y="${y * 1.85 + .35}" width="1.7" height="1"/>` : `<rect x="${x}" y="${y * 1.85}" width="1" height="1.7"/>`).join('')}</svg>`;
};
$('spreads').innerHTML = Object.entries(SPREADS).map(([k, s]) => `<label><input type="radio" name="spread" id="s-${k}" value="${k}" ${k === 'three' ? 'checked' : ''}><span>${mini(s)}<span style="all:unset">${s.name}<small>${s.hint}</small></span></span></label>`).join('');
const form = $('ask');
{
  const d = draft.get(null);
  if (d) { $('question').value = d.q || ''; $('reversed').checked = d.rev !== false; if (TOPIC[d.topic]) form.elements.topic.value = d.topic; if (SPREADS[d.spread]) form.elements.spread.value = d.spread; }
}
const readForm = () => ({ q: $('question').value.trim(), topic: form.elements.topic.value, spread: form.elements.spread.value, rev: $('reversed').checked });
form.oninput = () => draft.set(readForm());
form.onsubmit = e => { e.preventDefault(); begin(readForm()); };

/* 混ぜる */
const cloth = $('cloth'); let S = null, deck = [], mixing = 0, stir = null, mode = '', raised = -1;
const stopMix = () => { cancelAnimationFrame(mixing); mixing = 0; };
const put = c => c.el.style.transform = `translate3d(${c.x.toFixed(1)}px,${c.y.toFixed(1)}px,0) rotate(${c.r.toFixed(1)}deg)${c.s ? ` scale(${c.s})` : ''}`;
const say = (h, p) => { $('say').textContent = h; $('saysub').textContent = p; };
const cardW = () => cloth.clientWidth < 620 ? 66 : cloth.clientWidth < 1000 ? 92 : 118;
function begin(opts) {
  S = { ...opts, picks: [], n: SPREADS[opts.spread].pos.length };
  show('ritual'); mode = 'mix'; raised = -1; cloth.className = ''; cloth.removeAttribute('tabindex'); cloth.removeAttribute('role'); $('stop').hidden = false; $('auto').hidden = true;
  say('問いを思いながら、札を混ぜてください', '布の上を、指やカーソルでゆっくりかき回します。'); $('say').focus({ preventScroll: true });
  cloth.style.setProperty('--cw', cardW() + 'px');
  cloth.innerHTML = '<i></i>'.repeat(78);
  const W = cloth.clientWidth / 2, H = cloth.clientHeight / 2;
  deck = [...cloth.children].map(el => { const a = Math.random() * 6.283, q = Math.sqrt(Math.random()) * (calm ? .8 : .25); return { el, x: Math.cos(a) * q * W * .8, y: Math.sin(a) * q * H * .7, r: Math.random() * 360, vx: 0, vy: 0, vr: 0 }; });
  deck.forEach(put); stir = null;
  const t0 = performance.now(); let px = 0, py = 0, moved = 0, told = false, live = t0 + 3400;
  const push = (x, y, dx, dy) => { const R = Math.max(110, W * .3); for (const c of deck) { const ex = c.x - x, ey = c.y - y, d = Math.hypot(ex, ey); if (d < R) { const f = (1 - d / R) * .3; c.vx += dx * f - ey / R * f * 5 + ex / R * f * 5; c.vy += dy * f + ex / R * f * 5 + ey / R * f * 5; c.vr += (ex * dy - ey * dx) / R * f * .25; } } };
  const tick = t => {
    mixing = requestAnimationFrame(tick); const s = (t - t0) / 1000;
    if (!calm && s < 2.6) { const a = s * 4.2, q = .15 + s * .2, x = Math.cos(a) * W * q, y = Math.sin(a) * H * q; if (s > .05) push(x, y, (x - px) * 1.4, (y - py) * 1.4); px = x; py = y; }
    if (stir) { const d = Math.hypot(stir.dx, stir.dy); if (d) { push(stir.x, stir.y, stir.dx, stir.dy); moved += d; live = t + 1400; if (moved % 160 < d) rustle(.05, .12); stir.dx = stir.dy = 0; if (!told && moved > 2200) { told = true; $('saysub').textContent = 'よく混ざりました。気が済んだところで、手を止めてください。'; } } }
    const mx = Math.max(20, W - cardW() * .7), my = Math.max(20, H - cardW() * .9);
    // 重なりすぎた札どうしは離れ、端の札は布の中ほどへゆるく戻る
    if (t < live) { const gap = cardW() * .95; for (let i = 0; i < 78; i++) { const a = deck[i]; a.vx -= a.x / W * .32; a.vy -= a.y / H * .32; for (let j = i + 1; j < 78; j++) { const b = deck[j], ex = b.x - a.x, ey = b.y - a.y, d = Math.hypot(ex, ey) || 1; if (d < gap) { const f = (1 - d / gap) * .34 / d; a.vx -= ex * f; a.vy -= ey * f; b.vx += ex * f; b.vy += ey * f; } } } }
    for (const c of deck) {
      if (Math.abs(c.vx) + Math.abs(c.vy) + Math.abs(c.vr) < .02) continue;
      c.x += c.vx; c.y += c.vy; c.r += c.vr; c.vx *= .88; c.vy *= .88; c.vr *= .9;
      if (Math.abs(c.x) > mx) { c.x += (Math.sign(c.x) * mx - c.x) * .3; c.vx *= -.3; } if (Math.abs(c.y) > my) { c.y += (Math.sign(c.y) * my - c.y) * .3; c.vy *= -.3; }
      put(c);
    }
  };
  stopMix(); mixing = requestAnimationFrame(tick);
}
const at = e => { const b = cloth.getBoundingClientRect(); return [e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2]; };

/* 扇に広げて選ぶ */
function fan(first) {
  stopMix(); const W = cloth.clientWidth, H = cloth.clientHeight, cw = cardW(), ch = cw * 1.708;
  cloth.style.setProperty('--cw', cw + 'px');
  const rows = W < 620 ? 3 : W < 1000 ? 2 : 1, m = Math.ceil(78 / rows), ww = Math.min(W - cw * 1.35, 1080), arc = rows === 1 ? 70 : 16;
  S.ts = Math.min(.5, H / 5 / ch); S.th = -H / 2 + ch * S.ts / 2 + 6; S.tp = Math.min(cw * S.ts + 12, (W - cw * S.ts) / Math.max(1, S.n - 1));
  const top = -H / 2 + ch * S.ts + 34, room = H / 2 - top - ch - arc - 8, pitch = rows > 1 ? Math.min(ch * .8, Math.max(30, room / (rows - 1))) : 0, start = top + ch / 2 + Math.max(0, (room - pitch * (rows - 1)) / 2);
  deck.forEach((c, i) => {
    if (c.pick != null) return; c.row = Math.floor(i / m); const u = (i % m) / (m - 1) * 2 - 1;
    c.x = u * ww / 2; c.y = start + c.row * pitch + u * u * arc; c.r = u * (rows === 1 ? 15 : 7); c.s = 0; c.el.style.zIndex = i; put(c);
  });
  deck.filter(c => c.pick != null).forEach(tray);
  if (first) { cloth.className = 'gather'; setTimeout(() => { if (mode === 'pick') cloth.className = 'fan'; }, calm ? 0 : 1000); }
}
const tray = c => { c.x = (c.pick - (S.n - 1) / 2) * S.tp; c.y = S.th; c.r = 0; c.s = S.ts; c.el.style.zIndex = 100 + c.pick; put(c); };
const prompt = () => { const p = SPREADS[S.spread].pos, i = S.picks.length; say(S.n === 1 ? '呼ばれた一枚を選んでください' : `${i + 1}枚目、「${p[i][0]}」の札を選んでください`, `${p[i][1]}。残り${S.n - i}枚。`); };
$('stop').onclick = () => {
  S.order = shuffle([...ALL]); S.turn = ALL.map(() => S.rev && rand(2) ? 1 : 0);
  mode = 'pick'; $('stop').hidden = true; $('auto').hidden = false; rustle(.2, .5); fan(true); prompt(); $('say').focus({ preventScroll: true });
  cloth.tabIndex = 0; cloth.setAttribute('role', 'slider'); cloth.setAttribute('aria-label', '伏せた札の扇。左右の矢印キーで札を移り、エンターキーで引きます'); cloth.setAttribute('aria-valuemin', 1); cloth.setAttribute('aria-valuemax', 78); cloth.setAttribute('aria-valuenow', 39);
};
const lift = i => {
  if (i === raised) return; const o = deck[raised]; if (o && o.pick == null) { o.el.classList.remove('up'); put(o); }
  raised = i; const c = deck[i]; if (!c) return; const a = c.r * Math.PI / 180, k = cardW() * .28; c.el.classList.add('up');
  c.el.style.transform = `translate3d(${(c.x + Math.sin(a) * k).toFixed(1)}px,${(c.y - Math.cos(a) * k).toFixed(1)}px,0) rotate(${c.r.toFixed(1)}deg)`; cloth.setAttribute('aria-valuenow', i + 1);
};
const near = (x, y) => {
  let best = -1, bd = 1e9; const ch = cardW() * 1.708;
  deck.forEach((c, i) => { if (c.pick != null) return; const dy = Math.abs(y - c.y); if (dy > ch * .62) return; const d = Math.abs(x - c.x) + dy * .5; if (Math.abs(x - c.x) < cardW() * .7 && d < bd) { bd = d; best = i; } });
  return best;
};
function draw(i) {
  const c = deck[i]; if (mode !== 'pick' || !c || c.pick != null || S.picks.length >= S.n) return;
  if (raised === i) { raised = -1; c.el.classList.remove('up'); }
  c.pick = S.picks.length; S.picks.push([S.order[i], S.turn[i]]); tray(c); rustle();
  if (S.picks.length === S.n) { mode = 'done'; $('auto').hidden = true; say('札が揃いました', ''); const mine = S; setTimeout(() => { if (S === mine && !$('ritual').hidden) lay({ id: Date.now(), q: S.q, topic: S.topic, spread: S.spread, cards: S.picks, open: [] }); }, calm ? 200 : 900); } else prompt();
}
cloth.onpointerdown = e => { const [x, y] = at(e); if (mode === 'mix') { stir = { x, y, dx: 0, dy: 0 }; cloth.setPointerCapture(e.pointerId); } else if (mode === 'pick') lift(near(x, y)); };
cloth.onpointermove = e => { const [x, y] = at(e); if (mode === 'mix') { if (stir) { stir.dx += x - stir.x; stir.dy += y - stir.y; stir.x = x; stir.y = y; } else stir = { x, y, dx: 0, dy: 0 }; } else if (mode === 'pick') lift(near(x, y)); };
cloth.onpointerup = e => { if (mode === 'mix') { if (e.pointerType !== 'mouse') stir = null; } else if (mode === 'pick' && cloth.className === 'fan') { const i = near(...at(e)); if (i >= 0) draw(i); } };
cloth.onpointerleave = cloth.onpointercancel = () => { stir = null; if (mode === 'pick') lift(-1); };
cloth.onkeydown = e => {
  if (mode !== 'pick') return; const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (step) { e.preventDefault(); let i = raised < 0 ? 38 : raised; do i = (i + step + 78) % 78; while (deck[i].pick != null); lift(i); } else if ((e.key === 'Enter' || e.key === ' ') && raised >= 0) { e.preventDefault(); draw(raised); }
};
$('auto').onclick = () => { $('auto').hidden = true; const mine = S, go = () => { if (S !== mine || mode !== 'pick') return; const free = deck.map((c, i) => c.pick == null ? i : -1).filter(i => i >= 0); draw(free[rand(free.length)]); setTimeout(go, calm ? 0 : 260); }; go(); };

/* 卓に並べて読む */
let R = null, cur = -1;
const opened = () => R.open.length === R.cards.length;
function lay(r) {
  R = r; cur = -1; const sp = SPREADS[r.spread]; show('table');
  $('asked').textContent = r.q ? `「${r.q}」` : `${sp.name}、${TOPIC[r.topic]}について`;
  $('spread').innerHTML = sp.pos.map(([name, , , , side], i) => { const [id, rev] = r.cards[i]; return `<button type="button" class="slot${side ? ' side' : ''}" data-i="${i}" style="animation-delay:${i * 90}ms">${side ? '' : `<b>${r.spread === 'celtic' && i === 0 ? '現在と試練' : name}</b>`}<span class="body"><img src="img/back.webp" alt=""><img class="f${rev ? ' rev' : ''}" src="img/${id}.webp" alt=""></span></button>`; }).join('');
  size(); r.open.forEach(i => slot(i).classList.add('open')); labels();
  if (opened()) read(0); else $('read').innerHTML = `<h3>札をめくる</h3><p class="main">${r.cards.length > 1 ? '気になる札から触れてください。順にめくるなら、下のボタンで。' : '札に触れると、表を向きます。'}</p><div class="row"><button class="go" type="button" data-next>${r.cards.length > 1 ? '最初の札をめくる' : '札をめくる'}</button></div>`;
}
const slot = i => $('spread').children[i];
const labels = () => SPREADS[R.spread].pos.forEach(([name], i) => { const [id, rev] = R.cards[i]; slot(i).setAttribute('aria-label', R.open.includes(i) ? `${name}、${CARDS[id].name}、${WAY[rev]}` : `${name}の札をめくる`); });
function size() {
  if (!R || $('table').hidden) return; const p = SPREADS[R.spread].pos, W = $('spread').parentNode.clientWidth, wide = innerWidth > 820;
  const cols = Math.max(...p.map(a => a[2])) + 1, rows = Math.max(...p.map(a => a[3])) + 1, gap = 34, spaced = R.spread === 'celtic' ? 1 : 1.14;
  const uw = (cols - 1) * spaced + 1; let cw = Math.min((W - 12) / uw, R.spread === 'one' ? (wide ? 330 : 210) : 230);
  if (wide) cw = Math.min(cw, Math.max(58, ((innerHeight - 90) / rows - gap) / 1.708));
  const el = $('spread'), row = cw * 1.708 + gap; el.style.setProperty('--cw', cw + 'px'); el.style.width = cw * uw + 'px'; el.style.height = row * rows + 'px';
  p.forEach(([, , x, y], i) => { slot(i).style.left = x * spaced * cw + 'px'; slot(i).style.top = y * row + gap - 6 + 'px'; });
}
function turn(i) {
  if (!R.open.includes(i)) { R.open.push(i); slot(i).classList.add('open'); rustle(.16, .22); bell(R.cards[i][0][0] === 'm'); labels(); if (opened()) save(); }
  read(i);
}
const texts = (c, rev, topic) => (topic !== 'work' ? `<h4>恋</h4><p>${c.love[rev]}</p>` : '') + (topic !== 'love' ? `<h4>仕事とお金</h4><p>${c.work[rev]}</p>` : '');
function read(i) {
  cur = i; [...$('spread').children].forEach((s, j) => s.classList.toggle('now', j === i && R.cards.length > 1));
  const [id, rev] = R.cards[i], c = CARDS[id], [name, about] = SPREADS[R.spread].pos[i], left = R.cards.length - R.open.length;
  $('read').innerHTML = `<div aria-live="polite"><img class="pic${rev ? ' rev' : ''}" src="img/${id}.webp" alt=""><p class="where"><strong>${name}</strong>　${about}</p><h3>${c.name}</h3><p><span class="way">${WAY[rev]}</span>　${c.key[rev]}</p><p class="main">${c.text[rev]}</p>${texts(c, rev, R.topic)}</div>`
    + (left ? `<div class="row"><button class="go" type="button" data-next>次の札をめくる</button>${left > 1 ? '<button class="quiet" type="button" data-all>すべてめくる</button>' : ''}</div>` : whole());
  const n = $('note'); if (n) n.oninput = () => { R.note = n.value; save(); };
}
function whole() {
  const n = R.cards.length, cs = R.cards.map(([id]) => CARDS[id]), P = SPREADS[R.spread].pos, out = [];
  if (n > 1) {
    const maj = cs.filter(c => c.suit === 'm').length, revs = R.cards.filter(c => c[1]).length;
    const cnt = Object.entries({ w: 0, c: 0, s: 0, p: 0 }).map(([k]) => [k, cs.filter(c => c.suit === k).length]).sort((a, b) => b[1] - a[1]);
    if (maj / n >= .5) out.push(`${n}枚のうち${maj}枚が大アルカナです。日々の小さな出来事ではなく、人生の節目に触れる問いのようです。`);
    else if (!maj) out.push('大アルカナは現れませんでした。運命に押されているのではなく、あなたの選び方ひとつで動かせることです。');
    if (cnt[0][1] >= Math.max(2, n * .4) && cnt[0][1] > cnt[1][1]) out.push(SUITS[cnt[0][0]].many);
    if (n >= 5) { const none = cnt.filter(x => !x[1]).map(x => SUITS[x[0]]); if (none.length === 1) out.push(`${none[0].name}が一枚もありません。${none[0].el}の気、つまり${none[0].about}が、いま足りていないものです。`); }
    if (revs === n) out.push('すべての札が逆位置で出ました。力は外ではなく、内側に向いています。動く前に、心を整える時です。');
    else if (revs / n >= .6) out.push('逆位置が多く、流れは滞りがちです。急がず、ほどけるのを待ってください。'); else if (!revs && n >= 3 ) out.push('逆位置は一枚もなく、流れは素直です。');
    const courts = cs.filter(c => c.suit !== 'm' && c.num > 10).length; if (courts >= 2 && courts / n >= .3) out.push('人物の札が重なりました。鍵を握るのは状況よりも、そこにいる誰かです。');
    const e = R.cards[n - 1], ec = CARDS[e[0]]; out.push(`「${P[n - 1][0]}」に置かれたのは、${ec.name}の${WAY[e[1]]}。${ec.key[e[1]]}へと向かう流れです。`);
    let q = cs.reduce((a, c) => a + c.num, 0); while (q > 21) q = [...String(q)].reduce((a, d) => a + +d, 0);
    const Q = CARDS['m' + String(q).padStart(2, '0')]; out.push(`札の数をすべて足して導く「奥の札」は、${Q.name}です。この占いの底には、${Q.key[0]}という主題が流れています。`);
  }
  return `<div class="whole">${n > 1 ? `<h3>全体の読み</h3>${out.map(t => `<p>${t}</p>`).join('')}<ul class="list">${P.map(([name], i) => `<li><button type="button" data-read="${i}"><span>${name}</span><span>${cs[i].name}</span><span>${WAY[R.cards[i][1]]}</span></button></li>`).join('')}</ul>` : ''}
  <label for="note">感じたことを書き残す</label><textarea id="note" rows="3" maxlength="1000">${esc(R.note || '')}</textarea><p class="hint">${R.lost ? 'このブラウザでは記録を保存できません。' : '結果と一緒に、日記へ自動で残ります。'}</p>
  <div class="row"><button class="go" type="button" data-again>もう一度占う</button></div></div>`;
}
$('spread').onclick = e => { const b = e.target.closest('.slot'); if (!b) return; turn(+b.dataset.i); if (innerWidth <= 820) setTimeout(() => $('read').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }), calm ? 0 : 900); };
$('read').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const top = () => { const y = $('read').getBoundingClientRect().top; if (y < 0) scrollBy({ top: y - 12, behavior: calm ? 'auto' : 'smooth' }); };
  if ('next' in b.dataset) { turn(R.cards.findIndex((_, i) => !R.open.includes(i))); top(); $('read').querySelector('[data-next],[data-again]')?.focus({ preventScroll: true }); }
  else if ('all' in b.dataset) { R.cards.forEach((_, i) => { if (!R.open.includes(i)) { R.open.push(i); setTimeout(() => slot(i)?.classList.add('open'), calm ? 0 : i * 110); } }); rustle(.2, .5); bell(true); labels(); save(); read(cur); }
  else if (b.dataset.read) { read(+b.dataset.read); top(); } else if ('again' in b.dataset) { show('home'); }
};
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { size(); if (!$('ritual').hidden && mode === 'pick') fan(false); }, 120); });

/* 日記 */
function save() { const all = diary.get([]), i = all.findIndex(x => x.id === R.id), { id, q, topic, spread, cards, open, note } = R, rec = { id, q, topic, spread, cards, open, note }; if (i < 0) all.unshift(rec); else all[i] = rec; R.lost = !diary.set(all.slice(0, 300)); }
const day = t => new Date(t).toLocaleString('ja-JP', { year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
function entries() {
  const all = diary.get([]).filter(x => SPREADS[x.spread] && x.cards.every(c => CARDS[c[0]]));
  $('entries').innerHTML = all.map(x => `<article class="entry"><div class="thumbs">${x.cards.slice(0, 10).map(([id, rev]) => `<img class="pic${rev ? ' rev' : ''}" src="img/${id}.webp" alt="${CARDS[id].name}">`).join('')}</div><div><p>${x.q ? esc(x.q) : '問いは心の中に'}</p><p class="hint">${day(x.id)}　${SPREADS[x.spread].name}　${TOPIC[x.topic]}</p>${x.note ? `<p>${esc(x.note)}</p>` : ''}</div><div class="row"><button class="quiet" type="button" data-see="${x.id}">読み返す</button><button class="quiet" type="button" data-del="${x.id}">消す</button></div></article>`).join('') || '<p class="entry" style="display:block">まだ何も書かれていません。占いを一つ終えると、ここに残ります。</p>';
}
$('entries').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const { see, del } = b.dataset;
  if (see) { const r = diary.get([]).find(x => x.id == see); if (r) { history.replaceState(null, '', location.pathname + location.search); lay(r); } }
  else if (b.dataset.sure) { diary.set(diary.get([]).filter(x => x.id != del)); entries(); } else { b.dataset.sure = 1; b.textContent = '本当に消す'; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = '消す'; } }, 4000); }
};

/* 図鑑 */
let suit = 'm';
function gallery() {
  $('suits').innerHTML = Object.entries(SUITS).map(([k, s]) => `<button type="button" data-s="${k}" aria-pressed="${k === suit}">${s.name}</button>`).join('');
  $('suitabout').textContent = suit === 'm' ? SUITS.m.about : `${SUITS[suit].el}の札。${SUITS[suit].about}をあらわします`;
  $('gallery').innerHTML = ALL.filter(i => i[0] === suit).map(i => `<button type="button" data-c="${i}"><img src="img/${i}.webp" alt="" loading="lazy">${CARDS[i].name}</button>`).join('');
}
$('suits').onclick = e => { const b = e.target.closest('button'); if (b) { suit = b.dataset.s; gallery(); $('suits').querySelector('[aria-pressed=true]').focus(); } };
const dlg = $('card');
$('gallery').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const c = CARDS[b.dataset.c];
  dlg.innerHTML = `<div class="two"><img src="img/${c.id}.webp" alt=""><div><h2 id="cardname">${c.name}</h2>${[0, 1].map(r => `<h3>${WAY[r]}</h3><p class="way">${c.key[r]}</p><p>${c.text[r]}</p>${texts(c, r, 'all')}`).join('')}<div class="row"><button class="quiet" type="button">閉じる</button></div></div></div>`;
  dlg.showModal(); dlg.scrollTop = 0;
};
dlg.onclick = e => { if (e.target === dlg || e.target.closest('button')) dlg.close(); };

route();
}
