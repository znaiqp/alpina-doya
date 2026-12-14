#!/usr/bin/env python3
"""Flag changes to the design that Jinwoo Han has designated as protected.

Protected:
  * protected.css (whole file)
  * regions between "@protected:start <name>" and "@protected:end <name>"
    in index.html and app.js

Usage: check_protected_design.py BASE_REF [HEAD_REF]
Compares BASE_REF with HEAD_REF (default: the working tree). Works for the main
branch (files under alpina-bespoke/dist/) and the gh-pages branch (files at the root).
Exits 1 and prints a notice when anything protected changed.
"""
import re
import subprocess
import sys
from pathlib import Path

OWNER = "Jinwoo Han (GitHub: @znaiqp, UXUI Designer)"
WHOLE_FILES = ["protected.css"]
REGION_FILES = ["index.html", "app.js"]
PREFIXES = ["alpina-bespoke/dist/", ""]
REGION = re.compile(r"@protected:start ([\w-]+).*?\n(.*?)@protected:end \1", re.S)


def read(ref, path):
    if ref is None:
        p = Path(path)
        return p.read_text(encoding="utf-8") if p.exists() else None
    try:
        return subprocess.run(["git", "show", f"{ref}:{path}"], check=True,
                              capture_output=True, text=True).stdout
    except subprocess.CalledProcessError:
        return None


def regions(text):
    return {m.group(1): m.group(2) for m in REGION.finditer(text or "")}


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    base, head = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else None)
    changed = []
    for prefix in PREFIXES:
        for name in WHOLE_FILES:
            path = prefix + name
            before, after = read(base, path), read(head, path)
            if before is not None and before != after:
                changed.append(f"{path} (whole file)")
        for name in REGION_FILES:
            path = prefix + name
            before, after = read(base, path), read(head, path)
            if before is None:
                continue
            old, new = regions(before), regions(after)
            for region in old:
                if old[region] != new.get(region):
                    changed.append(f"{path} — protected region '{region}'")
    if not changed:
        print("Protected design unchanged.")
        return
    print("::error title=Protected design changed::"
          f"These parts were designated as protected by {OWNER}.")
    print()
    print(f"⚠️  이 부분은 {OWNER}이(가) 보호 대상으로 지정한 디자인입니다.")
    print("    (헤더바 크기·인터랙션, 히어로 제목 폰트·위치, index 배치·크기,")
    print("     챕터 숫자·제목 폰트, 하단 그라데이션 인터랙션)")
    print("    변경이 필요하면 한진우에게 먼저 확인해 주세요.")
    print()
    print("Changed:")
    for item in changed:
        print(f"  - {item}")
    sys.exit(1)


if __name__ == "__main__":
    main()
