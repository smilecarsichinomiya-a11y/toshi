"""社会保険料の試算(令和8年度・協会けんぽ東京・賞与なし)。

料率の根拠(検索で確認した公式ページの抜粋。公式サイトへの直接アクセスは不可だったため、
公開前に必ず公式ページで再確認すること):
  - 健康保険料率   9.85%  (協会けんぽ 東京都 令和8年度)
  - 介護保険料率   1.62%  (40歳〜64歳)
  - 子ども・子育て支援金率 0.23% (令和8年4月分〜、労使折半)
  - 厚生年金保険料率 18.3%  (法定・固定)
  - 雇用保険(労働者負担) 0.5%  /  事業主負担 0.85%(うち二事業0.35%)
健保・介護・支援金・厚生年金は労使折半。
"""

RATES = {
    "kenpo": 9.85,       # 健康保険
    "kaigo": 1.62,       # 介護保険
    "shien": 0.23,       # 子ども・子育て支援金
    "kosei": 18.3,       # 厚生年金
}
KOYO_EMP = 0.5      # 雇用保険 本人
KOYO_CO = 0.85      # 雇用保険 会社


def _half(base, rate_pct):
    # 折半後の端数: 協会けんぽの個人負担は「50銭以下切り捨て・50銭超切り上げ」
    v = base * rate_pct / 100 / 2
    import math
    f = math.floor(v)
    return f + (1 if v - f > 0.5 else 0)


def employee(salary, age40=True):
    d = {
        "kenpo": _half(salary, RATES["kenpo"]),
        "kaigo": _half(salary, RATES["kaigo"]) if age40 else 0,
        "shien": _half(salary, RATES["shien"]),
        "kosei": _half(salary, RATES["kosei"]),
        "koyo": round(salary * KOYO_EMP / 100),
    }
    d["total"] = sum(d.values())
    return d


def company(salary, age40=True):
    d = {
        "kenpo": _half(salary, RATES["kenpo"]),
        "kaigo": _half(salary, RATES["kaigo"]) if age40 else 0,
        "shien": _half(salary, RATES["shien"]),
        "kosei": _half(salary, RATES["kosei"]),
        "koyo": round(salary * KOYO_CO / 100),
    }
    d["total"] = sum(d.values())
    return d


if __name__ == "__main__":
    for s in (200000, 300000, 500000):
        for a in (False, True):
            e = employee(s, a)
            print(s, "40+" if a else "<40", e, f"{e['total']/s*100:.2f}%")
    print("company 300k", company(300000))
