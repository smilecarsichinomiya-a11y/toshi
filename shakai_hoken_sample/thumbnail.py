"""サムネイル(1280x720)。make_video.py のパーツを再利用。"""
import os
from PIL import Image, ImageDraw
import make_video as m

W, H = 1280, 720
bg = m.make_bg().resize((W, H))
im = bg.copy()
d = ImageDraw.Draw(im)
d.rectangle((0, 0, W, 18), fill=m.YEL)
m.tx(d, (60, 120), "月給30万円なのに…", 64, m.WHITE, "lm")
m.tx(d, (60, 250), "手取り", 150, m.YEL, "lm")
m.tx(d, (610, 250), "なぜ減る？", 120, m.WHITE, "lm")
m.rr(d, (60, 370, 800, 500), 28, fill=(200, 50, 60))
m.tx(d, (90, 435), "社会保険料", 48, m.WHITE, "lm")
m.tx(d, (780, 435), "月46,500円", 66, m.YEL, "rm")
m.tx(d, (60, 560), "令和8年度版｜全項目を数字で解説", 40, (200, 220, 245), "lm")
for who, x in (("Z", 800), ("M", 1000)):
    a = m.avatar(who, 2, 0).resize((300, 300))
    im.paste(a, (x, 330), a)
os.makedirs(m.OUT, exist_ok=True)
im.save(os.path.join(m.OUT, "thumbnail.png"))
print("ok")
