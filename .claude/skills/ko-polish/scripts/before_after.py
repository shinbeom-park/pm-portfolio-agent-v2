#!/usr/bin/env python3
"""고치기 전과 뒤의 글을 「자리 / 전 / 후」 표 한 장으로 보인다.

사용: python3 -I before_after.py <전.txt 또는 .html> <후.txt 또는 .html> <표.html> [자리 이름 ...]
  1. mark_diff.py는 태그가 같을 때만 HTML을 견주고, 글 모드에서는 줄이 합쳐지거나 빠지면
     삭제된 줄의 위치를 확인하기 어렵다. 이 도구는 바뀐 덩어리마다
     전과 후를 나란히 놓아 줄이 합쳐져도 무엇이 어떻게 바뀌었는지 바로 보인다.
  2. HTML을 주면 <body> 안의 글을 칸 단위 줄로 뽑아 견준다(태그가 달라도 된다).
  3. 자리 이름은 바뀐 덩어리 순서대로 붙는다(없으면 비운다). PDF는 html2pdf.cjs로 낸다.
표시: 빠진 글자는 빨간 취소선, 들어간 글자는 노란 바탕.
"""
import difflib
import html
import re
import sys
from pathlib import Path


def lines(path):
    s = Path(path).read_text(encoding='utf-8')
    if path.endswith('.html'):
        s = s.split('<body', 1)[-1]
        s = re.sub(r'<style>.*?</style>', '', s, flags=re.S)
        s = re.sub(r'<br\s*/?>', '\n', s)
        s = re.sub(r'</(div|p|h1|h2|h3|h5|li|small|section|header|dd|dt)>|<small>', '\n', s)
        s = re.sub(r'<[^>]+>', '', s)
        s = html.unescape(s)
    return [l.strip() for l in s.split('\n') if l.strip()]


def sides(x, y):
    o = n = ''
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, x, y, autojunk=False).get_opcodes():
        if op == 'equal':
            o += html.escape(x[i1:i2]); n += html.escape(y[j1:j2])
        if op in ('delete', 'replace'):
            o += f'<del>{html.escape(x[i1:i2])}</del>'
        if op in ('insert', 'replace'):
            n += f'<ins>{html.escape(y[j1:j2])}</ins>'
    return o.replace('\n', '<br>'), n.replace('\n', '<br>')


def main(a_path, b_path, out, labels):
    a, b = lines(a_path), lines(b_path)
    rows, k = [], 0
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if op == 'equal':
            continue
        o, n = sides('\n'.join(a[i1:i2]), '\n'.join(b[j1:j2]))
        lab = html.escape(labels[k]) if k < len(labels) else ''
        k += 1
        rows.append(f'<tr><td class="lab">{lab}</td><td>{o or "&nbsp;"}</td><td>{n or "(지움)"}</td></tr>')
    doc = ('<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>바뀐 곳 전후</title><style>'
           'body{font-family:"Pretendard","Noto Sans KR",sans-serif;margin:32px;color:#111;font-size:12.5px;line-height:1.65}'
           'h1{font-size:17px;margin:0 0 4px}.k{color:#666;font-size:11.5px;margin-bottom:14px}'
           'table{border-collapse:collapse;width:100%}td,th{border:1px solid #E3E5E9;padding:7px 9px;vertical-align:top}'
           'th{background:#F5F6F8;font-size:11.5px;text-align:left}td.lab{width:92px;color:#565C66;font-size:11.5px}'
           'ins{background:#FFE14D;text-decoration:none;border-radius:3px;padding:0 1px}'
           'del{color:#E5484D;background:#FFE1E1;text-decoration:line-through;text-decoration-thickness:2px;border-radius:3px;padding:0 1px}'
           f'</style></head><body><h1>{html.escape(Path(b_path).name)} · 바뀐 곳 전후</h1>'
           '<div class="k">빨간 취소선은 빠진 글자, 노란 바탕은 들어간 글자</div>'
           '<table><tr><th>자리</th><th>전</th><th>후</th></tr>' + ''.join(rows) + '</table></body></html>')
    Path(out).write_text(doc, encoding='utf-8')
    print(f'표: {out} · 바뀐 곳 {len(rows)}개')


if __name__ == '__main__':
    if len(sys.argv) < 4:
        print(__doc__); sys.exit(2)
    main(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:])
