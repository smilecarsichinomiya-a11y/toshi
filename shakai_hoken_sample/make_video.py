#!/usr/bin/env python3
"""サンプル動画生成: 月給30万円の手取りはなぜ減る？① 社会保険料編(令和8年度)

使い方:
  python3 make_video.py            # 音声合成 → 1080p動画を out/ に出力
  TTS=voicevox python3 make_video.py   # VOICEVOX(ずんだもん/四国めたん)で合成(手元PC用)
  python3 make_video.py --frame 12.5   # その時刻の静止画だけ出力(確認用)
"""
import math, os, subprocess, sys, wave
import numpy as np
from multiprocessing import Pool
from PIL import Image, ImageDraw, ImageFont

from calc import employee, company
from script_data import SCENES
import tts

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.environ.get("WORK", "/tmp/claude-0/s/452259146285/scratchpad/work")
OUT = os.path.join(HERE, "out")
W, H, FPS = 1920, 1080, 30
INTRO, ENDC, GAP, TAIL = 3.2, 6.0, 0.32, 0.9
SR = 48000

# ---------- 色 ----------
BG1, BG2 = (14, 26, 43), (20, 44, 72)
WHITE, INK, GRAY = (255, 255, 255), (22, 32, 48), (110, 124, 145)
YEL = (255, 210, 63)
C_KENPO, C_KAIGO, C_KOSEI, C_KOYO, C_SHIEN = (34, 195, 166), (255, 159, 67), (76, 141, 255), (155, 107, 255), (255, 111, 165)
ZC, MC = (122, 196, 70), (148, 99, 224)
E = employee(300000, True)
CO = company(300000, True)
ITEMS = [  # key, 名称, 色
    ("kosei", "厚生年金", C_KOSEI), ("kenpo", "健康保険", C_KENPO), ("kaigo", "介護保険", C_KAIGO),
    ("koyo", "雇用保険", C_KOYO), ("shien", "子ども・子育て支援金", C_SHIEN)]
COL = {k: c for k, _, c in ITEMS}
NAME = {k: n for k, n, _ in ITEMS}

# ---------- フォント ----------
FB = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"
FR = "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"
_fc = {}


def font(sz, bold=True):
    k = (sz, bold)
    if k not in _fc:
        _fc[k] = ImageFont.truetype(FB if bold else FR, sz, index=0)
    return _fc[k]


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def eo(x):  # ease out cubic
    x = clamp(x)
    return 1 - (1 - x) ** 3


def eb(x):  # ease out back
    x = clamp(x)
    c1, c3 = 1.70158, 2.70158
    return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2


def ap(t, t0, dur=0.45):
    return eo((t - t0) / dur)


def mix(a, b, k):
    return tuple(int(a[i] + (b[i] - a[i]) * k) for i in range(3))


def yen(n):
    return f"{n:,}円"


# ---------- 背景 ----------
def make_bg():
    g = np.zeros((H, W, 3), np.uint8)
    for i in range(3):
        g[:, :, i] = np.linspace(BG1[i], BG2[i], H)[:, None]
    im = Image.fromarray(g)
    d = ImageDraw.Draw(im)
    for x in range(0, W, 96):
        d.line([(x, 0), (x, H)], fill=mix(BG1, BG2, 0.35), width=1)
    for y in range(0, H, 96):
        d.line([(0, y), (W, y)], fill=mix(BG1, BG2, 0.35), width=1)
    return im


# ---------- 描画ヘルパ ----------
def rr(d, box, r, fill=None, outline=None, width=0):
    d.rounded_rectangle(box, r, fill=fill, outline=outline, width=width)


def tx(d, xy, s, sz, fill=WHITE, anchor="lm", bold=True):
    d.text(xy, s, font=font(sz, bold), fill=fill, anchor=anchor)


def shadow_card(im, box, r=28, fill=WHITE):
    x0, y0, x1, y1 = box
    d = ImageDraw.Draw(im)
    rr(d, (x0, y0 + 8, x1, y1 + 8), r, fill=mix(BG1, (0, 0, 0), 0.5))
    rr(d, box, r, fill=fill)


def wrap(s, fnt, maxw):
    lines, cur = [], ""
    for ch in s:
        if fnt.getlength(cur + ch) > maxw and cur and ch not in "。、」！？）…":
            lines.append(cur)
            cur = ch
        else:
            cur += ch
    if cur:
        lines.append(cur)
    return lines


# ---------- アバター(オリジナルの仮キャラ) ----------
_av = {}


def avatar(who, mouth, blink):
    k = (who, mouth, blink)
    if k in _av:
        return _av[k]
    S = 3
    n = 260 * S
    im = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    c = n // 2

    def E_(cx, cy, rx, ry, **kw):
        d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), **kw)

    if who == "Z":  # ずんだ餅色のまめキャラ(仮)
        dark = (70, 120, 40)
        d.polygon([(c - 100 * S, 260 * S), (c - 70 * S, 205 * S), (c + 70 * S, 205 * S), (c + 100 * S, 260 * S)], fill=(60, 150, 90))
        E_(c - 38 * S, 38 * S, 22 * S, 34 * S, fill=(150, 215, 90), outline=dark, width=3 * S)
        E_(c + 38 * S, 38 * S, 22 * S, 34 * S, fill=(150, 215, 90), outline=dark, width=3 * S)
        E_(c, 130 * S, 98 * S, 90 * S, fill=(176, 226, 112), outline=dark, width=4 * S)
        E_(c, 160 * S, 68 * S, 40 * S, fill=(196, 236, 140))
        ey = 125 * S
        for sx in (-1, 1):
            ex = c + sx * 42 * S
            if blink:
                d.arc((ex - 17 * S, ey - 8 * S, ex + 17 * S, ey + 14 * S), 200, 340, fill=(30, 40, 30), width=5 * S)
            else:
                E_(ex, ey, 17 * S, 24 * S, fill=(30, 40, 30))
                E_(ex - 5 * S, ey - 8 * S, 6 * S, 8 * S, fill=WHITE)
            E_(c + sx * 68 * S, 158 * S, 14 * S, 9 * S, fill=(255, 160, 150))
    else:  # 紫ツインテのキャラ(仮)
        hair = (118, 76, 196)
        d.polygon([(c - 100 * S, 260 * S), (c - 70 * S, 205 * S), (c + 70 * S, 205 * S), (c + 100 * S, 260 * S)], fill=(90, 70, 150))
        E_(c - 100 * S, 150 * S, 34 * S, 70 * S, fill=hair)
        E_(c + 100 * S, 150 * S, 34 * S, 70 * S, fill=hair)
        E_(c, 125 * S, 100 * S, 96 * S, fill=hair)
        E_(c, 140 * S, 80 * S, 82 * S, fill=(255, 228, 210), outline=(170, 120, 100), width=3 * S)
        d.pieslice((c - 86 * S, 30 * S, c + 86 * S, 190 * S), 180, 360, fill=hair)
        d.polygon([(c - 80 * S, 105 * S), (c - 20 * S, 70 * S), (c - 10 * S, 112 * S)], fill=hair)
        d.polygon([(c + 80 * S, 105 * S), (c + 20 * S, 70 * S), (c + 10 * S, 112 * S)], fill=hair)
        E_(c - 78 * S, 70 * S, 14 * S, 10 * S, fill=(255, 111, 165))
        E_(c + 78 * S, 70 * S, 14 * S, 10 * S, fill=(255, 111, 165))
        ey = 142 * S
        for sx in (-1, 1):
            ex = c + sx * 34 * S
            if blink:
                d.arc((ex - 16 * S, ey - 8 * S, ex + 16 * S, ey + 14 * S), 200, 340, fill=(60, 40, 90), width=5 * S)
            else:
                E_(ex, ey, 15 * S, 22 * S, fill=(70, 50, 130))
                E_(ex - 4 * S, ey - 7 * S, 5 * S, 7 * S, fill=WHITE)
            E_(c + sx * 56 * S, 166 * S, 12 * S, 8 * S, fill=(255, 170, 160))
    my = 178 * S if who == "M" else 172 * S
    if mouth == 0:
        d.arc((c - 14 * S, my - 10 * S, c + 14 * S, my + 8 * S), 20, 160, fill=(120, 50, 50), width=4 * S)
    else:
        h = (9 if mouth == 1 else 17) * S
        E_(c, my + 2 * S, 13 * S, h, fill=(110, 40, 50))
        if mouth == 2:
            E_(c, my + 10 * S, 8 * S, 6 * S, fill=(235, 110, 120))
    im = im.resize((260, 260), Image.LANCZOS)
    _av[k] = im
    return im


# ---------- 時間軸 ----------
class Line:
    pass


def build_timeline(synth=True):
    os.makedirs(WORK, exist_ok=True)
    t = INTRO
    scenes, mix_ = [], []
    for si, sc in enumerate(SCENES):
        s = {"id": sc["id"], "title": sc["title"], "t0": t, "lines": []}
        lt = 0.6
        for li, (who, text) in enumerate(sc["lines"]):
            p = os.path.join(WORK, f"{sc['id']}_{li}_{who}.wav")
            if synth and not os.path.exists(p):
                tts.synth(text, who, p)
            with wave.open(p) as w:
                sr, nf = w.getframerate(), w.getnframes()
                pcm = np.frombuffer(w.readframes(nf), np.int16).astype(np.float32) / 32768
            assert sr == SR, sr
            dur = nf / sr
            env = np.array([np.sqrt(np.mean(pcm[i:i + SR // FPS] ** 2) + 1e-12) for i in range(0, nf, SR // FPS)])
            ln = Line()
            ln.who, ln.text, ln.t0, ln.dur, ln.env = who, text, lt, dur, env
            s["lines"].append(ln)
            mix_.append((t + lt, pcm))
            lt += dur + GAP
        s["dur"] = lt + TAIL - GAP
        scenes.append(s)
        t += s["dur"]
    end0 = t
    total = t + ENDC
    return scenes, mix_, end0, total


def write_audio(mix_, total, path):
    n = int(total * SR) + SR
    a = np.zeros(n, np.float32)
    for t0, pcm in mix_:
        i = int(t0 * SR)
        a[i:i + len(pcm)] += pcm * 0.9
    pk = np.abs(a).max()
    if pk > 0:
        a *= 0.89 / pk
    # BGM: 静かなパッド(ごく小さく)
    bgm = make_bgm(n)
    a = a + bgm
    a = np.clip(a, -1, 1)
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((a * 32767).astype(np.int16).tobytes())


def make_bgm(n):
    t = np.arange(n) / SR
    chords = [(220.00, 277.18, 329.63), (196.00, 246.94, 293.66), (174.61, 220.00, 261.63), (196.00, 246.94, 293.66)]
    out = np.zeros(n, np.float32)
    seg = 6.0
    for i, ch in enumerate(chords * (int(n / SR / seg / 4) + 2)):
        s0, s1 = int(i * seg * SR), int(min(n, (i + 1) * seg * SR + SR))
        if s0 >= n:
            break
        tt = t[s0:s1] - i * seg
        env = np.minimum(1, tt / 1.5) * np.minimum(1, np.maximum(0, (seg + 1 - tt)) / 1.5)
        sig = sum(np.sin(2 * np.pi * f * tt) + 0.25 * np.sin(2 * np.pi * 2 * f * tt) for f in ch)
        out[s0:s1] += (sig * env * 0.012).astype(np.float32)
    # 3拍ごとの控えめなアルペジオ
    notes = [440.0, 523.25, 659.25, 523.25]
    step = 0.75
    for k in range(int(n / SR / step)):
        f = notes[k % 4] * (0.5 if (k // 8) % 2 else 1)
        s0 = int(k * step * SR)
        L = int(1.1 * SR)
        if s0 + L > n:
            break
        tt = np.arange(L) / SR
        out[s0:s0 + L] += (np.sin(2 * np.pi * f * tt) * np.exp(-tt * 4.5) * 0.006).astype(np.float32)
    return out


# ---------- 共通パーツ ----------
def draw_chrome(im, d, T, sc, lt, scene_t, total_t):
    # 前提チップ
    chip = "前提：東京都・協会けんぽ／40歳以上／月給30万円（賞与なし）／令和8年度の料率"
    f = font(27, False)
    w = f.getlength(chip) + 60
    rr(d, ((W - w) / 2, 26, (W + w) / 2, 76), 25, fill=mix(BG2, WHITE, 0.10), outline=mix(BG2, WHITE, 0.25), width=2)
    tx(d, (W / 2, 51), chip, 27, mix(WHITE, BG2, 0.15), "mm", False)
    # タイトル
    a = ap(scene_t, 0.0, 0.5)
    x = 90 - (1 - a) * 60
    rr(d, (x, 100, x + 12, 164), 6, fill=YEL)
    tx(d, (x + 32, 132), sc["title"], 56, mix(BG2, WHITE, a))
    # 進行バー
    d.rectangle((0, H - 8, W, H), fill=mix(BG1, WHITE, 0.08))
    d.rectangle((0, H - 8, int(W * total_t), H), fill=YEL)


def subtitle(im, d, sc, lt):
    # 現在のライン
    cur = None
    for ln in sc["lines"]:
        if ln.t0 <= lt < ln.t0 + ln.dur + GAP * 0.6:
            cur = ln
    box = (350, 846, 1570, 1050)
    rr(d, box, 30, fill=(10, 18, 31), outline=mix(BG2, WHITE, 0.25), width=2)
    if cur is None:
        return None
    col = ZC if cur.who == "Z" else MC
    name = "ずんだもん" if cur.who == "Z" else "めたん"
    cw = font(30).getlength(name) + 44
    rr(d, (380, 826, 380 + cw, 876), 25, fill=col)
    tx(d, (380 + cw / 2, 851), name, 30, WHITE, "mm")
    fnt = font(45)
    lines = wrap(cur.text, fnt, 1140)
    pages = [lines[i:i + 2] for i in range(0, len(lines), 2)]
    pg = 0
    if len(pages) > 1:
        wts = [sum(len(x) for x in p) for p in pages]
        el = (lt - cur.t0) / max(cur.dur, 0.1)
        acc = 0
        for i, wv in enumerate(wts):
            acc += wv / sum(wts)
            if el < acc:
                pg = i
                break
        else:
            pg = len(pages) - 1
    yy = 940 if len(pages[pg]) == 2 else 965
    for i, l in enumerate(pages[pg]):
        tx(d, (380, yy + i * 58), l, 45, WHITE, "lm")
    return cur


def draw_avatars(im, d, cur, lt, total_t):
    for who, x in (("Z", 70), ("M", 1590)):
        speaking = cur is not None and cur.who == who
        mouth, bounce = 0, 0
        if speaking:
            idx = int((lt - cur.t0) * FPS)
            lvl = cur.env[idx] if 0 <= idx < len(cur.env) else 0
            mouth = 0 if lvl < 0.015 else (1 if lvl < 0.06 else 2)
            bounce = -abs(math.sin(lt * 14)) * 8 * min(1, lvl * 12)
        blink = (int(total_t * 1000) % 3400) < 140
        col = ZC if who == "Z" else MC
        cx, cy = x + 130, 940
        if speaking:
            d.ellipse((cx - 150, cy - 150, cx + 150, cy + 150), fill=mix(BG1, col, 0.22))
        a = avatar(who, mouth, blink)
        if not speaking:
            a = Image.blend(a.convert("RGBA"), Image.new("RGBA", a.size, BG1 + (0,)), 0.0)
        im.paste(a, (x, int(822 + bounce) + (0 if speaking else 10)), a)
        if not speaking:  # 非発話は少し暗く
            ov = Image.new("RGBA", (260, 260), BG1 + (0,))
            m = a.split()[3].point(lambda v: int(v * 0.35))
            im.paste(ov, (x, int(822 + bounce) + 10), m)


# ---------- 各シーンの本体 ----------
def line_t(sc, i, lt):  # 行iが始まってからの経過
    return lt - sc["lines"][i].t0


def V_hook(im, d, sc, lt):
    a1 = eb((lt - 0.2) / 0.7)
    shadow_card(im, (150, 250, 800, 640))
    tx(d, (475, 330), "月給（額面）", 38, GRAY, "mm")
    tx(d, (475, 470), "300,000円", 92, INK, "mm")
    tx(d, (475, 570), "会社が決めた給料", 30, GRAY, "mm", False)
    # 矢印
    ax = 830 + 20 * math.sin(lt * 4)
    d.polygon([(ax, 405), (ax + 190, 405), (ax + 190, 365), (ax + 270, 445), (ax + 190, 525), (ax + 190, 485), (ax, 485)], fill=YEL)
    tx(d, (ax + 80, 445), "控除", 38, INK, "mm")
    b = ap(lt, 0.6, 0.6)
    shadow_card(im, (1120, 250, 1770, 640), fill=mix(BG2, WHITE, b))
    tx(d, (1445, 330), "通帳に入る金額", 38, mix(BG2, GRAY, b), "mm")
    pulse = 1 + 0.06 * math.sin(lt * 5)
    tx(d, (1445, 480), "？", int(190 * pulse), mix(BG2, (230, 80, 80), b), "mm")
    # 給与明細の控除欄
    t1 = line_t(sc, 1, lt)
    if t1 > 0:
        a = ap(t1, 0.2, 0.5)
        rr(d, (520, 690, 1400, 790), 24, fill=mix(BG1, (60, 50, 10), a), outline=mix(BG1, YEL, a), width=4)
        tx(d, (960, 740), "犯人は 給与明細の「控除」欄", 46, mix(BG1, YEL, a), "mm")
    t3 = line_t(sc, 3, lt)
    if t3 > 0:
        a = ap(t3, 0.3, 0.5)
        tx(d, (480, 800), "今回：社会保険料 ✓", 34, mix(BG2, (130, 230, 170), a), "lm")
        tx(d, (1440, 800), "次回：所得税・住民税", 34, mix(BG2, (190, 200, 220), a), "rm")


def V_payslip(im, d, sc, lt):
    x0, y0, x1 = 420, 186, 1500
    a = eo(lt / 0.5)
    yo = (1 - a) * 40
    y0 += yo
    shadow_card(im, (x0, y0, x1, y0 + 622), 26)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((x0, y0, x1, y0 + 64), 26, fill=(30, 58, 95))
    d.rectangle((x0, y0 + 40, x1, y0 + 64), fill=(30, 58, 95))
    tx(d, (x0 + 34, y0 + 32), "給与明細（例）", 36, WHITE)
    tx(d, (x1 - 34, y0 + 32), "月給30万円・40歳以上", 28, (190, 210, 235), "rm", False)
    tx(d, (x0 + 40, y0 + 96), "支給", 28, GRAY, "lm")
    tx(d, (x0 + 160, y0 + 96), "基本給（月給）", 34, INK, "lm")
    tx(d, (x1 - 40, y0 + 96), "300,000円", 38, INK, "rm")
    d.line([(x0 + 30, y0 + 130), (x1 - 30, y0 + 130)], fill=(215, 222, 232), width=2)
    tx(d, (x0 + 40, y0 + 160), "控除", 28, GRAY, "lm")
    order = ["kenpo", "kaigo", "shien", "kosei", "koyo"]
    for i, k in enumerate(order):
        ti = line_t(sc, i + 1, lt)
        if ti < 0:
            continue
        a = ap(ti, 0.0, 0.35)
        yy = y0 + 200 + i * 50 + (1 - a) * 18
        if a < 1:
            pass
        rr(d, (x0 + 160, yy - 20, x0 + 188, yy + 8), 6, fill=mix(WHITE, COL[k], a))
        tx(d, (x0 + 204, yy - 6), NAME[k], 36, mix(WHITE, INK, a), "lm")
        tx(d, (x1 - 40, yy - 6), "▲" + yen(E[k]), 40, mix(WHITE, COL[k] if k != "kenpo" else (20, 150, 130), a), "rm")
    ti = line_t(sc, 6, lt)
    if ti > 0:
        a = ap(ti, 0.0, 0.4)
        yy = y0 + 200 + 5 * 50 + 4
        d.line([(x0 + 30, yy - 4), (x1 - 30, yy - 4)], fill=mix(WHITE, (215, 222, 232), a), width=3)
        tx(d, (x0 + 40, yy + 28), "社会保険料 合計", 38, mix(WHITE, INK, a), "lm")
        tx(d, (x0 + 560, yy + 28), "月給の15.5％", 30, mix(WHITE, (220, 70, 70), a), "lm", False)
        tx(d, (x1 - 40, yy + 28), "▲" + yen(E["total"]), 46, mix(WHITE, (220, 70, 70), a), "rm")
    ti = line_t(sc, 7, lt)
    if ti > 0:
        a = ap(ti, 0.1, 0.5)
        yy = y0 + 200 + 5 * 50 + 70
        rr(d, (x0 + 24, yy, x1 - 24, yy + 76), 18, fill=mix(WHITE, (255, 238, 170), a))
        tx(d, (x0 + 50, yy + 38), "差引（税金を引く前）", 34, mix(WHITE, INK, a), "lm")
        tx(d, (x1 - 50, yy + 38), yen(300000 - E["total"]), 52, mix(WHITE, INK, a), "rm")
        tx(d, (W / 2, y0 + 598), "※所得税・住民税は、ここからさらに引かれます（次回）", 26, mix(WHITE, GRAY, a), "mm", False)


def donut_layer(prog, hl):
    S = 2
    R, r = 260 * S, 150 * S
    n = 600 * S
    lay = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    dd = ImageDraw.Draw(lay)
    tot = E["total"]
    ang = -90.0
    sweep_all = 360 * prog
    used = 0.0
    for k, nm, col in ITEMS:
        span = E[k] / tot * 360
        s_a = min(span, max(0.0, sweep_all - used))
        used += span
        if s_a <= 0.2:
            ang += span
            continue
        off = 0
        if hl == k:
            mid = math.radians(ang + span / 2)
            off = 14 * S
            cx, cy = n // 2 + off * math.cos(mid), n // 2 + off * math.sin(mid)
        else:
            cx = cy = n // 2
        dd.pieslice((cx - R, cy - R, cx + R, cy + R), ang, ang + s_a, fill=col + (255,))
        ang += span
    dd.ellipse((n // 2 - r, n // 2 - r, n // 2 + r, n // 2 + r), fill=(0, 0, 0, 0))
    # 区切り線
    return lay.resize((600, 600), Image.LANCZOS)


def V_donut(im, d, sc, lt):
    hl = "kosei" if 0 <= line_t(sc, 1, lt) else None
    if line_t(sc, 2, lt) > 0:
        hl = "kosei"
    prog = eo(lt / 1.8)
    lay = donut_layer(prog, hl)
    im.paste(lay, (180, 190), lay)
    d = ImageDraw.Draw(im)
    tx(d, (480, 450), "毎月の合計", 32, (190, 205, 225), "mm", False)
    tx(d, (480, 515), yen(E["total"]), 62, WHITE, "mm")
    for i, (k, nm, col) in enumerate(ITEMS):
        a = ap(lt, 0.5 + i * 0.18, 0.4)
        y = 236 + i * 96
        if hl == k and line_t(sc, 1, lt) > 0:
            rr(d, (900, y - 40, 1830, y + 40), 22, fill=mix(BG2, col, 0.28), outline=col, width=3)
        rr(d, (930, y - 16, 962, y + 16), 8, fill=mix(BG2, col, a))
        tx(d, (990, y), nm, 42 if len(nm) < 6 else 36, mix(BG2, WHITE, a), "lm")
        tx(d, (1690, y), yen(E[k]), 44, mix(BG2, WHITE, a), "rm")
        tx(d, (1815, y), f"{E[k] / E['total'] * 100:.1f}%", 30, mix(BG2, (190, 205, 225), a), "rm", False)
    t3 = line_t(sc, 3, lt)
    if t3 > 0:
        a = ap(t3, 0.2, 0.5)
        rr(d, (900, 724, 1830, 806), 22, fill=mix(BG2, (30, 60, 120), a), outline=mix(BG2, C_KOSEI, a), width=3)
        tx(d, (1365, 765), "老齢・障害・遺族 ― 3つの年金につながる", 38, mix(BG2, WHITE, a), "mm")


def V_items(im, d, sc, lt):
    purposes = {
        "kenpo": ("病院の窓口負担を3割に", "医療費をみんなで支える"),
        "kaigo": ("40〜64歳が対象", "介護サービスの財源"),
        "koyo": ("失業したときの給付", "育児休業給付など"),
        "kosei": ("将来の年金の元手", "老齢・障害・遺族年金"),
        "shien": ("子ども・子育て支援の財源", "令和8年度から新設"),
    }
    slots = {"kenpo": (140, 200), "kaigo": (700, 200), "koyo": (1260, 200), "kosei": (140, 465), "shien": (700, 465)}
    act = set()
    if 0 <= line_t(sc, 0, lt) < sc["lines"][0].dur + GAP: act = {"kenpo"}
    if 0 <= line_t(sc, 1, lt) < sc["lines"][1].dur + GAP: act = {"kaigo", "koyo"}
    if line_t(sc, 2, lt) >= 0: act = {"shien"}
    order = ["kenpo", "kaigo", "koyo", "kosei", "shien"]
    for i, k in enumerate(order):
        a = eb((lt - 0.15 * i) / 0.6)
        if a <= 0:
            continue
        x, y = slots[k]
        w, h = (520, 235) if k != "shien" else (1080, 235)
        y = y + (1 - clamp(a)) * 40
        shadow_card(im, (x, y, x + w, y + h), 24, fill=mix(BG2, WHITE, clamp(a)))
        d = ImageDraw.Draw(im)
        col = COL[k]
        d.rounded_rectangle((x, y, x + w, y + 66), 24, fill=col)
        d.rectangle((x, y + 40, x + w, y + 66), fill=col)
        tx(d, (x + 26, y + 33), NAME[k], 38, WHITE if k != "kenpo" else (10, 50, 45))
        if k == "shien":
            rr(d, (x + w - 250, y + 14, x + w - 24, y + 52), 19, fill=YEL)
            tx(d, (x + w - 137, y + 33), "NEW 令和8年度から", 24, INK, "mm")
        tx(d, (x + 26, y + 110), purposes[k][0], 32, INK, "lm")
        tx(d, (x + 26, y + 156), purposes[k][1], 28, GRAY, "lm", False)
        amt = yen(E[k])
        tx(d, (x + w - 28, y + h - 36), amt, 46, INK, "rm")
        if k in act:
            rr(d, (x - 5, y - 5, x + w + 5, y + h + 5), 28, outline=YEL, width=5)
    t3 = line_t(sc, 3, lt)
    if t3 > 0:
        a = ap(t3, 0.2, 0.6)
        x, y = 700, 440
        tx(d, (x + 26, y + 205), "", 1)
    t4 = line_t(sc, 4, lt)
    # 計算式ストリップ
    if line_t(sc, 3, lt) > 0:
        a = ap(line_t(sc, 3, lt), 0.3, 0.5)
        yy = 735
        parts = ["料率 0.23％", "÷ 2（労使折半）", "＝ 本人 0.115％", "× 300,000円", f"＝ {yen(E['shien'])}"]
        n = 5 if t4 > 0 else 3
        xx = 140
        for i, p in enumerate(parts):
            if i >= n:
                break
            f = font(34)
            w = f.getlength(p) + 40
            hi = i == 4
            rr(d, (xx, yy, xx + w, yy + 62), 20, fill=mix(BG2, YEL if hi else (40, 70, 110), a))
            tx(d, (xx + w / 2, yy + 31), p, 34, mix(BG2, INK if hi else WHITE, a), "mm")
            xx += w + 14


def V_half(im, d, sc, lt):
    scale = 0.0165
    rows = [("あなた", E, 250), ("会社", CO, 400)]
    for j, (nm, dat, y) in enumerate(rows):
        a = ap(lt, 0.3 + j * 0.4 if j == 0 else 0, 0.6) if j == 0 else ap(line_t(sc, 1, lt), 0.2, 0.8)
        if j == 0 and line_t(sc, 0, lt) < 0 and lt < 0.3:
            a = 0
        tx(d, (90, y + 40), nm, 44, WHITE, "lm")
        x = 300
        for k, _, col in [("kosei", 0, C_KOSEI), ("kenpo", 0, C_KENPO), ("kaigo", 0, C_KAIGO), ("koyo", 0, C_KOYO), ("shien", 0, C_SHIEN)]:
            w = dat[k] * scale * a
            if w > 1:
                d.rectangle((x, y, x + w, y + 80), fill=col)
            x += w
        tot = dat["total"]
        if a > 0.8:
            lab = yen(tot) if j == 0 else f"約{tot:,}円"
            tx(d, (x + 24, y + 40), lab, 50, WHITE, "lm")
    t1 = line_t(sc, 1, lt)
    if t1 > 1.2:
        a = ap(t1, 1.2, 0.5)
        tx(d, (300, 520), f"雇用保険だけ会社が多め（本人 {yen(E['koyo'])} ／ 会社 {yen(CO['koyo'])}）", 34, mix(BG2, (255, 220, 120), a), "lm")
    t3 = line_t(sc, 3, lt)
    if t3 > -0.5:
        a = ap(t3, 0.0, 0.6)
        y = 590
        items = [("給与", "300,000円", (40, 70, 110)), ("会社負担", f"約{CO['total']:,}円", (30, 110, 100)), ("労災・拠出金など", "約2,000円", (70, 60, 120))]
        xx = 110
        for i, (a1, a2, c) in enumerate(items):
            w = 440
            rr(d, (xx, y, xx + w, y + 150), 22, fill=mix(BG2, c, a))
            tx(d, (xx + w / 2, y + 46), a1, 32, mix(BG2, (210, 225, 240), a), "mm", False)
            tx(d, (xx + w / 2, y + 100), a2, 46, mix(BG2, WHITE, a), "mm")
            if i < 2:
                tx(d, (xx + w + 25, y + 75), "＋", 44, mix(BG2, WHITE, a), "mm")
            xx += w + 50
        rr(d, (xx - 10, y, 1830, y + 150), 22, fill=mix(BG2, YEL, a))
        tx(d, ((xx - 10 + 1830) / 2, y + 40), "会社の実質負担", 30, mix(BG2, INK, a), "mm", False)
        tx(d, ((xx - 10 + 1830) / 2, y + 98), "約35万円", 56, mix(BG2, INK, a), "mm")
        tx(d, (1830, y + 176), "※概算（労災保険・子ども・子育て拠出金などを含む）", 24, mix(BG2, (190, 205, 225), a), "rm", False)


def V_age(im, d, sc, lt):
    cols = [("月給", 150, 360), ("39歳まで", 520, 380), ("40歳から", 900, 380), ("差額（月）", 1280, 400)]
    x0, y0 = 150, 180
    rr(d, (x0, y0, 1830, y0 + 80), 20, fill=(30, 58, 95))
    for nm, cx, w in cols:
        tx(d, (cx + w / 2, y0 + 40), nm, 34, WHITE, "mm")
    rowsd = [(300000, 130), (200000, 0), (500000, 0)]
    order = [(300000, line_t(sc, 1, lt)), (200000, line_t(sc, 4, lt)), (500000, line_t(sc, 4, lt) - 0.3)]
    for i, (sal, ti) in enumerate(order):
        if ti < 0:
            continue
        a = ap(ti, 0.0, 0.5)
        y = y0 + 90 + i * 110 + (1 - a) * 20
        e39, e40 = employee(sal, False), employee(sal, True)
        hi = sal == 300000
        rr(d, (x0, y, 1830, y + 98), 20, fill=mix(BG2, (255, 240, 190) if hi else (40, 66, 100), a), outline=mix(BG2, YEL, a) if hi else None, width=3)
        c1 = mix(BG2, INK if hi else WHITE, a)
        tx(d, (150 + 180, y + 49), f"{sal // 10000}万円", 50, c1, "mm")
        tx(d, (520 + 190, y + 49), yen(e39["total"]), 48, c1, "mm")
        tx(d, (900 + 190, y + 49), yen(e40["total"]), 48, c1, "mm")
        tx(d, (1280 + 200, y + 49), "+" + yen(e40["total"] - e39["total"]), 48, mix(BG2, (230, 70, 70) if hi else (255, 150, 150), a), "mm")
    t3 = line_t(sc, 3, lt)
    if t3 > 0:
        a = ap(t3, 0.2, 0.5)
        rr(d, (150, 615, 1830, 680), 20, fill=mix(BG2, (90, 40, 40), a))
        tx(d, (990, 648), f"月給30万円の人は、40歳で 年 +{yen(E['kaigo'] * 12)}", 40, mix(BG2, WHITE, a), "mm")
    t5 = line_t(sc, 5, lt)
    if t5 > 0:
        a = ap(t5, 0.0, 0.5)
        for nm, v, x, c in (("39歳まで", "約14.7％", 150, (40, 110, 150)), ("40歳から", "約15.5％", 1000, (160, 70, 70))):
            rr(d, (x, 700, x + 830, 806), 26, fill=mix(BG2, c, a))
            tx(d, (x + 415, 730), nm + "（月給に対する社会保険料）", 26, mix(BG2, (230, 240, 250), a), "mm", False)
            tx(d, (x + 415, 776), v, 52, mix(BG2, WHITE, a), "mm")


def V_teiji(im, d, sc, lt):
    x0 = 136
    for m in range(12):
        a = eb((lt - 0.04 * m) / 0.5)
        x = x0 + m * 138
        isjudge = m in (3, 4, 5)
        hi = line_t(sc, 1, lt) > 0 and isjudge
        fill = YEL if hi else (mix(BG2, WHITE, 0.14))
        rr(d, (x, 272 - (1 - clamp(a)) * 20, x + 130, 366 - (1 - clamp(a)) * 20), 18, fill=fill)
        tx(d, (x + 65, 319), f"{m + 1}月", 42, INK if hi else mix(WHITE, BG2, 0.1), "mm")
    t1 = line_t(sc, 1, lt)
    if t1 > 0:
        a = ap(t1, 0.2, 0.5)
        bx0, bx1 = x0 + 3 * 138, x0 + 6 * 138 - 8
        d.line([(bx0, 262), (bx0, 248), (bx1, 248), (bx1, 262)], fill=mix(BG2, YEL, a), width=5)
        tx(d, ((bx0 + bx1) / 2, 212), "給与の平均を見る（4〜6月）", 34, mix(BG2, YEL, a), "mm")
        # 矢印
        ax = (bx0 + bx1) / 2
        d.polygon([(ax - 22, 376), (ax + 22, 376), (ax + 22, 410), (ax + 46, 410), (ax, 452), (ax - 46, 410), (ax - 22, 410)], fill=mix(BG2, YEL, a))
        b = ap(t1, 0.6, 0.6)
        rr(d, (x0 + 8 * 138, 462, 1830, 548), 20, fill=mix(BG2, C_KOSEI, b))
        tx(d, ((x0 + 8 * 138 + 1830) / 2, 505), "9月分〜翌年8月分", 40, mix(BG2, WHITE, b), "mm")
        rr(d, (x0, 462, x0 + 8 * 138 - 10, 548), 20, fill=mix(BG2, (40, 70, 110), b))
        tx(d, (x0 + (8 * 138 - 10) / 2, 505), "この等級で、1年間の保険料を計算（標準報酬月額）", 34, mix(BG2, WHITE, b), "mm")
    t2 = line_t(sc, 2, lt)
    if t2 > 0:
        a = ap(t2, 0.1, 0.5)
        rr(d, (136, 580, 900, 806), 24, fill=mix(BG2, (40, 70, 110), a))
        tx(d, (518, 625), "等級が1つ上がると（30万→32万円）", 32, mix(BG2, (210, 225, 240), a), "mm", False)
        tx(d, (518, 695), "月 約 +3,000円", 64, mix(BG2, YEL, a), "mm")
        tx(d, (518, 770), "※40歳以上の場合", 24, mix(BG2, (190, 205, 225), a), "mm", False)
    t4 = line_t(sc, 4, lt)
    if t4 > 0:
        a = ap(t4, 0.1, 0.5)
        rr(d, (960, 580, 1824, 806), 24, fill=mix(BG2, (40, 90, 80), a))
        tx(d, (1392, 625), "でも、厚生年金は将来の年金に反映", 32, mix(BG2, (210, 235, 225), a), "mm", False)
        tx(d, (1392, 695), "手取り ↓（今） ／ 年金 ↑（将来）", 44, mix(BG2, WHITE, a), "mm")
        tx(d, (1392, 765), "一概に損とは言えない", 28, mix(BG2, (190, 225, 215), a), "mm", False)


def V_summary(im, d, sc, lt):
    cards = [
        (0, "①", f"月 {yen(E['total'])}", "月給30万円・東京・40歳以上\n社会保険料の合計", C_KENPO),
        (1, "②", "いちばん大きいのは厚生年金", f"{yen(E['kosei'])}（約6割）", C_KOSEI),
        (1, "③", "新しく加わった項目", "子ども・子育て支援金\n令和8年度〜", C_SHIEN),
    ]
    for i, (li, num, head, body, col) in enumerate(cards):
        t = line_t(sc, li, lt) - (0.4 if i == 2 else 0)
        a = eb(t / 0.6)
        if a <= 0:
            continue
        x = 120 + i * 580
        y = 190 + (1 - clamp(a)) * 40
        shadow_card(im, (x, y, x + 540, y + 370), 26, fill=mix(BG2, WHITE, clamp(a)))
        d = ImageDraw.Draw(im)
        d.rounded_rectangle((x, y, x + 540, y + 20), 10, fill=col)
        tx(d, (x + 34, y + 80), num, 56, col, "lm")
        hf = 44 if len(head) < 11 else 36
        tx(d, (x + 34, y + 160), head, hf, INK, "lm")
        for j, ln in enumerate(body.split("\n")):
            tx(d, (x + 34, y + 240 + j * 46), ln, 32, GRAY, "lm", False)
    t3 = line_t(sc, 3, lt)
    if t3 > 0:
        a = ap(t3, 0.1, 0.6)
        rr(d, (120, 600, 1800, 720), 30, fill=mix(BG2, (90, 50, 140), a), outline=mix(BG2, YEL, a), width=4)
        tx(d, (190, 660), "NEXT", 40, mix(BG2, YEL, a), "lm")
        tx(d, (360, 660), "次回：所得税・住民税で、手取りはいくらになる？", 46, mix(BG2, WHITE, a), "lm")
    t4 = line_t(sc, 4, lt)
    if t4 > 0:
        a = ap(t4, 0.1, 0.6)
        tx(d, (120, 770), "※令和8年度・協会けんぽ東京の料率で試算。加入先・賞与・扶養などで変わります。給与明細でご確認ください。", 27, mix(BG2, (205, 215, 230), a), "lm", False)


VIS = {"hook": V_hook, "payslip": V_payslip, "donut": V_donut, "items": V_items, "half": V_half,
       "age": V_age, "teiji": V_teiji, "summary": V_summary}


def draw_intro(im, d, t):
    a = ap(t, 0.1, 0.8)
    tx(d, (W / 2, 330), "第1回", 44, mix(BG2, YEL, a), "mm")
    b = ap(t, 0.3, 0.8)
    tx(d, (W / 2, 450), "月給30万円の手取りは、", 96, mix(BG2, WHITE, b), "mm")
    tx(d, (W / 2, 570), "なぜ減る？", 120, mix(BG2, WHITE, b), "mm")
    w = 900 * ap(t, 0.8, 0.9)
    d.rectangle((W / 2 - w / 2, 660, W / 2 + w / 2, 670), fill=YEL)
    c = ap(t, 1.3, 0.7)
    tx(d, (W / 2, 740), "社会保険料の全内訳【令和8年度版】", 52, mix(BG2, (200, 220, 245), c), "mm")
    for who, x in (("Z", 160), ("M", 1500)):
        av = avatar(who, 0, 0)
        im.paste(av, (x, 760), av)


def draw_end(im, d, t):
    a = ap(t, 0.1, 0.6)
    tx(d, (W / 2, 190), "ご視聴ありがとうございました", 70, mix(BG2, WHITE, a), "mm")
    rr(d, (330, 290, 1590, 760), 28, fill=mix(BG2, (10, 18, 31), a), outline=mix(BG2, (60, 90, 130), a), width=2)
    tx(d, (390, 345), "参考・出典", 36, mix(BG2, YEL, a), "lm")
    src = ["全国健康保険協会（協会けんぽ）令和8年度の保険料額表・保険料率（東京都）",
           "厚生労働省　令和8年度の雇用保険料率について",
           "日本年金機構　厚生年金保険料額表（保険料率18.3％）",
           "子ども・子育て支援金率0.23％（令和8年度・労使折半）"]
    for i, s in enumerate(src):
        tx(d, (390, 410 + i * 56), "・" + s, 29, mix(BG2, (225, 232, 243), a), "lm", False)
    tx(d, (390, 660), "※本動画は一般的な解説です。個別の事情により金額は変わります。", 28, mix(BG2, (190, 205, 225), a), "lm", False)
    tx(d, (390, 710), "音声：Open JTalk（サンプル用の仮音声）／キャラクター：オリジナルの仮デザイン", 26, mix(BG2, (160, 175, 200), a), "lm", False)
    tx(d, (W / 2, 880), "次回：所得税・住民税編", 52, mix(BG2, WHITE, a), "mm")
    tx(d, (W / 2, 960), "チャンネル登録で見逃さない", 34, mix(BG2, YEL, a), "mm", False)


# ---------- フレーム ----------
G = {}


def render(t):
    scenes, end0, total = G["scenes"], G["end0"], G["total"]
    im = G["bg"].copy()
    d = ImageDraw.Draw(im)
    tt = t / total
    if t < INTRO:
        draw_intro(im, d, t)
        d.rectangle((0, H - 8, int(W * tt), H), fill=YEL)
        return im
    if t >= end0:
        draw_end(im, d, t - end0)
        d.rectangle((0, H - 8, int(W * tt), H), fill=YEL)
        return im
    sc = next(s for s in scenes if s["t0"] <= t < s["t0"] + s["dur"])
    lt = t - sc["t0"]
    draw_chrome(im, d, t, sc, lt, lt, tt)
    VIS[sc["id"]](im, d, sc, lt)
    d = ImageDraw.Draw(im)
    cur = subtitle(im, d, sc, lt)
    d = ImageDraw.Draw(im)
    draw_avatars(im, d, cur, lt, t)
    return im


def frame_bytes(i):
    return render(i / FPS).convert("RGB").tobytes()


def init():
    scenes, mix_, end0, total = build_timeline(synth=False)
    G.update(scenes=scenes, end0=end0, total=total, bg=make_bg())


def main():
    scenes, mix_, end0, total = build_timeline(synth=True)
    G.update(scenes=scenes, end0=end0, total=total, bg=make_bg())
    print(f"total {total:.1f}s  scenes:", [(s['id'], round(s['t0'], 1), round(s['dur'], 1)) for s in scenes])
    if "--frame" in sys.argv:
        t = float(sys.argv[sys.argv.index("--frame") + 1])
        os.makedirs(WORK, exist_ok=True)
        p = os.path.join(WORK, f"frame_{t:.1f}.png")
        render(t).save(p)
        print(p)
        return
    os.makedirs(OUT, exist_ok=True)
    wavp = os.path.join(WORK, "audio.wav")
    write_audio(mix_, total, wavp)
    # チャプター
    with open(os.path.join(OUT, "chapters.txt"), "w") as f:
        f.write("0:00 オープニング\n")
        for s in scenes:
            f.write(f"{int(s['t0'] // 60)}:{int(s['t0'] % 60):02d} {s['title']}\n")
    nf = int(total * FPS)
    out = os.path.join(OUT, "sample_shakai_hoken_claude.mp4")
    ff = subprocess.Popen(
        ["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
         "-i", "-", "-i", wavp, "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
         "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out], stdin=subprocess.PIPE)
    with Pool(4, initializer=init) as pool:
        for i, b in enumerate(pool.imap(frame_bytes, range(nf), chunksize=6)):
            ff.stdin.write(b)
            if i % 300 == 0:
                print(f"{i}/{nf}", flush=True)
    ff.stdin.close()
    ff.wait()
    print("done", out)


if __name__ == "__main__":
    main()
