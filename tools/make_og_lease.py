#!/usr/bin/env python3
"""리스 연재 대표 이미지(1200×630)를 만든다. Chrome 이 설치된 Mac 에서 실행한다.

  python3 tools/make_og_lease.py
회차를 공개하면 OPEN 을 늘리고 다시 실행한다.
"""
import math
import pathlib
import subprocess
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
OPEN, TOTAL = 4, 10  # 공개한 회차 수, 전체 회차 수

STYLE = """<!doctype html><meta charset="utf-8"><style>
body{margin:0;width:1200px;height:630px;overflow:hidden;background:#0e1a30;color:#fff4e2;
  font-family:-apple-system,"Apple SD Gothic Neo",sans-serif;word-break:keep-all}
div,p,h1{position:absolute;margin:0}
h1{left:80px;font-size:76px;line-height:1.18;font-weight:800;letter-spacing:-1px}
p{left:80px;font-size:30px;color:#c4d0e4}
.tag{left:80px;top:80px;background:#ffb454;color:#2c1700;font-size:28px;font-weight:800;padding:10px 26px;border-radius:999px}
.site{left:80px;top:540px;font-size:24px;color:#c4d0e4}
</style>"""


def series():
    cells = ""
    for n in range(1, TOTAL + 1):
        x = 640 + (n - 1) % 5 * 98
        y = 215 + (n - 1) // 5 * 118
        color = "background:#ffb454;color:#2c1700" if n <= OPEN else "background:#162641;color:#c4d0e4"
        cells += (f'<div style="left:{x}px;top:{y}px;width:84px;height:104px;border-radius:18px;{color};'
                  f'display:flex;align-items:center;justify-content:center;font-size:40px;font-weight:800">{n}</div>')
    return (f'<div class="tag">{OPEN}/{TOTAL}회 공개</div><h1 style="top:190px">리스 업무지식<br>연재</h1>'
            '<p style="top:400px">시스템을 만들며 정리한 실무 지식</p>'
            f'{cells}<div class="site">itsolvers.co.kr</div>')


def schedule():
    """1회차 예제(후불): 1억 원, 12회, 회차 이자율 3%"""
    pmt, bal, bars = 10_046_208, 100_000_000, ""
    for t in range(1, 13):
        interest = math.floor(bal * 0.03)
        if t == 12:
            interest = pmt - bal
        bal -= pmt - interest
        hi = round(330 * interest / pmt)
        x = 626 + (t - 1) * 42
        bars += (f'<div style="left:{x}px;top:150px;width:32px;height:{hi}px;border-radius:5px;background:#ffb454"></div>'
                 f'<div style="left:{x}px;top:{153 + hi}px;width:32px;height:{327 - hi}px;border-radius:5px;background:#8fd8a8"></div>')
    assert bal == 0
    return ('<div class="tag">리스 연재 1/10</div><h1 style="top:190px">리스료 상환<br>스케줄</h1>'
            '<p style="top:400px">후불·선불, 잔존가치, 끝전 조정</p>' + bars +
            '<div style="left:626px;top:505px;font-size:24px;color:#ffb454;font-weight:700">■ 이자</div>'
            '<div style="left:736px;top:505px;font-size:24px;color:#8fd8a8;font-weight:700">■ 원금</div>'
            '<div class="site">itsolvers.co.kr</div>')


def termination():
    """2회차: 금융리스 중도해지 정산 예제"""
    rows = [("미회수원금", "17,825,945"), ("중도상환수수료", "1,782,594"), ("경과이자", "107,296"),
            ("보증RV", "2,761,764"), ("보증금 차감", "(5,587,200)")]
    out = '<div style="left:626px;top:120px;width:494px;height:3px;background:#fff4e2"></div>'
    for i, (k, v) in enumerate(rows):
        y = 142 + i * 58
        out += (f'<div style="left:626px;top:{y}px;font-size:30px;color:#c4d0e4">{k}</div>'
                f'<div style="right:80px;top:{y}px;font-size:30px">{v}</div>'
                f'<div style="left:626px;top:{y + 46}px;width:494px;height:1px;background:#2c4166"></div>')
    out += ('<div style="left:626px;top:450px;font-size:32px;font-weight:800;color:#ffb454">이용자 정산금</div>'
            '<div style="right:80px;top:444px;font-size:40px;font-weight:800;color:#ffb454">16,890,399</div>'
            '<div style="left:626px;top:505px;width:494px;height:3px;border-top:3px solid #fff4e2;border-bottom:3px solid #fff4e2"></div>')
    return ('<div class="tag">리스 연재 2/10</div><h1 style="top:190px">리스 중도해지<br>정산금</h1>'
            '<p style="top:400px">규정손해금, 금융·운용리스</p>' + out + '<div class="site">itsolvers.co.kr</div>')


def sheet(tag, title, sub, rows, total):
    """제목 옆에 계산서 모양의 표를 그린다"""
    out = '<div style="left:626px;top:120px;width:494px;height:3px;background:#fff4e2"></div>'
    for i, (k, v) in enumerate(rows):
        y = 142 + i * 66
        out += (f'<div style="left:626px;top:{y}px;font-size:30px;color:#c4d0e4">{k}</div>'
                f'<div style="right:80px;top:{y}px;font-size:30px">{v}</div>'
                f'<div style="left:626px;top:{y + 50}px;width:494px;height:1px;background:#2c4166"></div>')
    y = 142 + len(rows) * 66 + 10
    out += (f'<div style="left:626px;top:{y + 4}px;font-size:32px;font-weight:800;color:#ffb454">{total[0]}</div>'
            f'<div style="right:80px;top:{y}px;font-size:40px;font-weight:800;color:#ffb454">{total[1]}</div>'
            f'<div style="left:626px;top:{y + 62}px;width:494px;height:3px;border-top:3px solid #fff4e2;border-bottom:3px solid #fff4e2"></div>')
    return (f'<div class="tag">{tag}</div><h1 style="top:190px">{title}</h1>'
            f'<p style="top:400px">{sub}</p>{out}<div class="site">itsolvers.co.kr</div>')


SHEETS = (
    ("lease-series-03-deposit-offset", sheet("리스 연재 3/10", "보증금과<br>선수금 상계", "상계 방식별 연 수익률",
        [("5% Top-Down", "11.02%"), ("전액 균등상계", "11.06%"), ("5% 균등상계", "11.57%"), ("5% Bottom-Up", "12.12%")], ("만기정산", "12.13%"))),
    ("lease-series-04-yield", sheet("리스 연재 4/10", "리스 수익률", "같은 계약, 여러 숫자",
        [("명목 연이율", "10.0000%"), ("실효 연이율", "10.4713%"), ("XIRR", "10.4821%")], ("수수료 반영 후", "7.9805%"))),
)


for name, body in (("lease-series", series()), ("lease-series-01-payment-schedule", schedule()),
                   ("lease-series-02-early-termination", termination())) + SHEETS:
    with tempfile.TemporaryDirectory() as tmp:
        page = pathlib.Path(tmp, "og.html")
        page.write_text(STYLE + body, encoding="utf-8")
        out = ROOT / "images" / "og" / f"{name}.png"
        subprocess.run([CHROME, "--headless", "--hide-scrollbars", "--force-device-scale-factor=1",
                        "--window-size=1200,630", f"--screenshot={out}", page.as_uri()],
                       check=True, capture_output=True, timeout=60)
        print(out.relative_to(ROOT))
