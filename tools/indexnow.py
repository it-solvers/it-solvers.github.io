#!/usr/bin/env python3
"""바뀐 페이지 주소를 IndexNow 로 알린다(네이버·Bing 등 참여 검색엔진이 공유).

배포(푸시)가 끝난 뒤에 실행한다.
  python3 tools/indexnow.py                     # sitemap.xml 의 lastmod 가 오늘인 페이지
  python3 tools/indexnow.py --since 2026-12-01  # 그 날짜 이후에 바뀐 페이지
  python3 tools/indexnow.py --all               # 모든 페이지
  python3 tools/indexnow.py --changed <커밋>    # 그 커밋 이후 파일이 바뀐 페이지(자동 실행용)
  --dry-run 을 붙이면 보내지 않고 목록만 보여 준다.
"""
import datetime
import json
import pathlib
import re
import subprocess
import sys
import urllib.request

HOST = "itsolvers.co.kr"
KEY = "7eacebafea23be32e7cdd4fd06ab140d"  # 공개용 키: 사이트 루트의 <키>.txt 와 같아야 한다(비밀번호가 아님)
UA = {"User-Agent": "itsolvers-indexnow/1.0"}  # 파이썬 기본값은 Cloudflare 가 403 으로 막는다
ROOT = pathlib.Path(__file__).resolve().parent.parent


def pages(since):
    xml = (ROOT / "sitemap.xml").read_text(encoding="utf-8")
    found = []
    for block in re.findall(r"<url>(.*?)</url>", xml, re.S):
        loc = re.search(r"<loc>(.*?)</loc>", block).group(1)
        mod = re.search(r"<lastmod>(.*?)</lastmod>", block)
        if since is None or (mod and mod.group(1)[:10] >= since):
            found.append(loc)
    return found


def changed(base):
    """base 커밋 이후 바뀐 html 파일 중 sitemap.xml 에 있는 주소"""
    out = subprocess.run(["git", "diff", "--name-only", base, "HEAD"], cwd=ROOT,
                         capture_output=True, text=True, check=True).stdout.split()
    urls = {f"https://{HOST}/" + re.sub(r"(index)?\.html$", "", f) for f in out if f.endswith(".html")}
    return [u for u in pages(None) if u in urls]


def main():
    args = sys.argv[1:]
    since = datetime.date.today().isoformat()
    if "--all" in args:
        since = None
    elif "--since" in args:
        since = args[args.index("--since") + 1]
    urls = changed(args[args.index("--changed") + 1]) if "--changed" in args else pages(since)
    print("\n".join(urls) or "보낼 페이지가 없습니다.")
    if not urls or "--dry-run" in args:
        return
    key_url = f"https://{HOST}/{KEY}.txt"
    try:  # 키 파일이 아직 배포되지 않았으면 보내지 않는다
        with urllib.request.urlopen(urllib.request.Request(key_url, headers=UA), timeout=15) as res:
            ok = res.read().decode().strip() == KEY
    except OSError:
        ok = False
    if not ok:
        sys.exit(f"키 파일을 확인할 수 없습니다. 푸시·배포한 뒤 다시 실행하세요: {key_url}")
    body = json.dumps({"host": HOST, "key": KEY, "keyLocation": key_url, "urlList": urls}).encode()
    req = urllib.request.Request(
        "https://api.indexnow.org/indexnow", data=body,
        headers={**UA, "Content-Type": "application/json; charset=utf-8"},
    )
    with urllib.request.urlopen(req, timeout=30) as res:
        print(f"보냄: {len(urls)}개, 응답 {res.status}")


if __name__ == "__main__":
    main()
