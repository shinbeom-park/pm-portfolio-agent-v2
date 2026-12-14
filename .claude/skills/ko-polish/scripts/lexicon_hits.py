#!/usr/bin/env python3
"""낱말 사전 대조: 글에서 im-not-ai 낱말 사전에 걸리는 줄을 찾는다.

사용: python3 -I lexicon_hits.py <글 파일> [<글 파일> ...]
  글 파일은 .txt나 .md. 장표(HTML)는 먼저 글만 뽑는다:
  node .claude/skills/pm-portfolio/scripts/text.cjs <deck.html>  →  <덱 폴더>/out/deck-text.txt

걸린 줄을 「[ID|change/conditional] 표제어 :: 줄 번호: 줄」로 찍는다.
기계 대조라 놓치는 꼴(활용형)과 잘못 잡는 것(원문 인용, 명사형 끝맺음)이 있다.
고칠지는 사전 항목의 change_when / keep_when을 보고 문맥으로 정한다.
"""
import json
import re
import sys
from pathlib import Path

LEX = Path(__file__).resolve().parent.parent / 'references' / 'im-not-ai' / 'lexicon.json'


def main(paths):
    entries = json.loads(LEX.read_text(encoding='utf-8'))['entries']
    rules = []
    for e in entries:
        rx = e['regex_detect']
        ex = e['regex_detect_exclude']
        if not rx:
            continue
        try:
            rules.append((e, re.compile(rx), re.compile(ex) if ex else None))
        except re.error:
            continue
    total = 0
    for p in paths:
        lines = Path(p).read_text(encoding='utf-8').split('\n')
        print(f'===== {p}')
        for e, r, rex in rules:
            for n, ln in enumerate(lines, 1):
                if r.search(ln) and not (rex and rex.search(ln)):
                    total += 1
                    print(f"[{e['id']}|{e['tier']}] {e['headword']} :: {n}: {ln.strip()[:140]}")
    print(f'걸린 줄 {total}개')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(2)
    main(sys.argv[1:])
