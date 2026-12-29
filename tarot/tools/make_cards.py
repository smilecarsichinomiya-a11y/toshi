"""1910年刊『The Pictorial Key to the Tarot』の線画を箔押し風のカード画像にする。
使い方: python make_cards.py <線画フォルダ> <出力フォルダ>
"""
import math, re, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H, M = 480, 820, 17
INK = np.array([38, 3, 13.])
FOIL = {"m": (232, 188, 112), "w": (226, 150, 104), "c": (228, 164, 158), "s": (200, 194, 200), "p": (206, 186, 108)}

def foil(rgb, seed):
    r = np.random.default_rng(seed)
    def cloud(n):
        return np.asarray(Image.fromarray((r.random((n * 2, n)) * 255).astype("uint8")).resize((W, H), Image.BICUBIC)) / 255 - .5
    y, x = np.mgrid[0:H, 0:W]
    light = 1 + .13 * np.cos((x / W + y / H * .9 - .75) * math.pi) + .16 * cloud(5) + .07 * cloud(40) + .04 * (r.random((H, W)) - .5)
    edge = np.minimum(np.minimum(x, W - x), np.minimum(y, H - y))
    light *= 1 - .3 * np.exp(-edge / 16)
    return np.clip(np.array(rgb)[None, None] * light[..., None], 0, 255)

def face(src, dst, suit, seed):
    im = Image.open(src).convert("L").resize((W - 2 * M, H - 2 * M), Image.LANCZOS)
    im = im.filter(ImageFilter.GaussianBlur(.5))
    a = 1 / (1 + np.exp(-(np.asarray(im) / 255. - .5) * 9))
    plate = np.ones((H, W)); plate[M:H - M, M:W - M] = a
    f = foil(FOIL[suit], seed)
    Image.fromarray((f * plate[..., None] + INK * (1 - plate[..., None])).astype("uint8")).save(dst, quality=80, method=6)

def back(dst):
    """裏面。180度回しても同じ図柄なので、伏せた札の向きは分からない。"""
    S = 3; mask = Image.new("L", (W * S, H * S)); d = ImageDraw.Draw(mask); cx, cy = W * S / 2, H * S / 2
    def line(p, w=1.2): d.line(p, fill=255, width=round(w * S), joint="curve")
    for i, w in ((14, 2.4), (21, .8), (40, .9)): d.rounded_rectangle([i * S, i * S, (W - i) * S, (H - i) * S], 10 * S, outline=255, width=round(w * S))
    # 菱格子の地紋（中央の円の外側）
    inner = Image.new("L", mask.size); di = ImageDraw.Draw(inner)
    for k in range(-40, 80):
        di.line([(k * 32 * S, 0), (k * 32 * S + H * S * .6, H * S)], fill=120, width=S)
        di.line([(k * 32 * S + 8 * S, H * S), (k * 32 * S + 8 * S + H * S * .6, 0)], fill=120, width=S)
    clip = Image.new("L", mask.size); dc = ImageDraw.Draw(clip)
    dc.rectangle([41 * S, 41 * S, (W - 41) * S, (H - 41) * S], fill=255); R = 172 * S
    dc.ellipse([cx - R, cy - R, cx + R, cy + R], fill=0)
    half = np.asarray(inner).astype(int); half = np.maximum(half, half[::-1, ::-1])
    mask.paste(Image.fromarray((half * (np.asarray(clip) > 0)).astype("uint8")), (0, 0), clip)
    d = ImageDraw.Draw(mask)
    for r, w in ((172, 2.2), (165, .8), (74, 1.4)): d.ellipse([cx - r * S, cy - r * S, cx + r * S, cy + r * S], outline=255, width=round(w * S))
    # 薔薇曲線を重ねた大輪
    for k, r0, r1 in ((8, 76, 162), (8, 76, 138), (16, 76, 112)):
        for ph in (0, math.pi / k):
            line([(cx + (r0 + (r1 - r0) * abs(math.cos(k * t / 2 + ph * k / 2))) * S * math.cos(t), cy + (r0 + (r1 - r0) * abs(math.cos(k * t / 2 + ph * k / 2))) * S * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 1600)], 1.1)
    # 眼
    e = [(cx + x * S, cy + s * 32 * S * math.cos(x / 62 * math.pi / 2) ** 1.25) for s, xs in ((-1, np.linspace(-62, 62, 90)), (1, np.linspace(62, -62, 90))) for x in xs]
    line(e + e[:1], 2.6)
    for r, f in ((25, 0), (14, 255)):
        d.ellipse([cx - r * S, cy - r * S, cx + r * S, cy + r * S], outline=255, fill=f, width=2 * S)
    for s in (-1, 1):
        for i in range(-4, 5):
            a = i * .2; d.line([(cx + math.sin(a) * 45 * S, cy + s * math.cos(a) * 42 * S), (cx + math.sin(a) * 64 * S, cy + s * math.cos(a) * 60 * S)], fill=255, width=round(1.6 * S))
        # 上下の三日月と星
        my = cy + s * 268 * S; r = 46 * S
        d.ellipse([cx - r * 1.45, my - r * 1.45, cx + r * 1.45, my + r * 1.45], fill=0, outline=255, width=round(1.4 * S))
        d.ellipse([cx - r, my - r, cx + r, my + r], fill=255); o = s * 17 * S; q = r * .86
        d.ellipse([cx - q, my - o - q, cx + q, my - o + q], fill=0)
        sy = my - s * 12 * S
        d.polygon([(cx + (15 if i % 2 == 0 else 4) * S * math.sin(i * math.pi / 4), sy + (15 if i % 2 == 0 else 4) * S * math.cos(i * math.pi / 4)) for i in range(8)], fill=255)
    a = np.asarray(mask.resize((W, H), Image.LANCZOS))[..., None] / 255.
    ground = foil((104, 9, 32), 3)
    Image.fromarray((foil(FOIL["m"], 9) * a + ground * (1 - a)).clip(0, 255).astype("uint8")).save(dst, quality=84, method=6)

if __name__ == "__main__":
    src, out = Path(sys.argv[1]), Path(sys.argv[2]); n = 0
    for p in sorted(src.glob("*.jpg")):
        s = re.search(r"(Cups|Pentacles|Swords|Wands)_(\d\d)", p.name)
        k, num = (s[1][0].lower(), s[2]) if s else ("m", re.search(r"Tarot_(\d\d)_", p.name)[1])
        face(p, out / f"{k}{num}.webp", k, n); n += 1
    back(out / "back.webp"); print(n, "枚")
