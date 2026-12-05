"""音声合成。既定は Open JTalk(仮音声・オフライン)。
VOICEVOX エンジンが手元(http://127.0.0.1:50021)で動いていれば、環境変数 TTS=voicevox で
ずんだもん(ノーマル=3)・四国めたん(ノーマル=2)の本番音声に切り替わる。"""
import json, os, re, subprocess, sys, urllib.parse, urllib.request, wave

DIC = "/var/lib/mecab/dic/open-jtalk/naist-jdic"
HTS = "/usr/share/hts-voice/nitech-jp-atr503-m001/nitech_jp_atr503_m001.htsvoice"
VV = "http://127.0.0.1:50021"
VV_SPEAKER = {"Z": 3, "M": 2}  # ずんだもん ノーマル / 四国めたん ノーマル
# Open JTalk 仮音声の声色(ピッチ・声質で2人を分ける)
OJT = {"Z": dict(fm=4.0, a=0.57, r=1.12, jf=1.1), "M": dict(fm=9.0, a=0.60, r=1.05, jf=1.0)}

D = "零一二三四五六七八九"


def _below_10000(n):
    out = ""
    for v, u in ((1000, "千"), (100, "百"), (10, "十")):
        q, n = divmod(n, v)
        if q:
            out += ("" if q == 1 else D[q]) + u
    if n:
        out += D[n]
    return out


def kanji(n):
    if n == 0:
        return "零"
    out = ""
    for v, u in ((10**8, "億"), (10**4, "万")):
        q, n = divmod(n, v)
        if q:
            out += _below_10000(q) + u
    return out + _below_10000(n)


def to_reading(t):
    def dec(m):
        ip, fp = m.group(1).replace(",", ""), m.group(2)
        return kanji(int(ip)) + "点" + "".join(D[int(c)] for c in fp)
    t = re.sub(r"(\d[\d,]*)\.(\d+)", dec, t)
    t = re.sub(r"\d[\d,]*", lambda m: kanji(int(m.group(0).replace(",", ""))), t)
    t = t.replace("％", "パーセント").replace("%", "パーセント")
    t = t.replace("▲", "").replace("※", "")
    return t


def synth_ojt(text, who, out):
    p = OJT[who]
    tmp = out + ".txt"
    open(tmp, "w").write(to_reading(text))
    subprocess.run(
        ["open_jtalk", "-x", DIC, "-m", HTS, "-ow", out, "-s", "48000", "-p", "240",
         "-a", str(p["a"]), "-fm", str(p["fm"]), "-r", str(p["r"]), "-jf", str(p["jf"]), tmp],
        check=True, capture_output=True)


def synth_voicevox(text, who, out):
    sp = VV_SPEAKER[who]
    q = urllib.request.urlopen(urllib.request.Request(
        f"{VV}/audio_query?speaker={sp}&text={urllib.parse.quote(text)}", method="POST")).read()
    w = urllib.request.urlopen(urllib.request.Request(
        f"{VV}/synthesis?speaker={sp}", data=q, headers={"Content-Type": "application/json"},
        method="POST")).read()
    open(out, "wb").write(w)


def synth(text, who, out):
    if os.environ.get("TTS") == "voicevox":
        synth_voicevox(text, who, out)
    else:
        synth_ojt(text, who, out)


def wav_len(p):
    with wave.open(p) as w:
        return w.getnframes() / w.getframerate()
