#!/usr/bin/env python3
"""고치기 전과 뒤를 견줘, 바뀐 곳을 표시한 판을 만들고 숫자가 그대로인지 본다.

사용: python3 -I mark_diff.py <고치기 전 파일> <고친 뒤 파일> <표시본 파일>
  1. HTML(장표): 태그가 같은지 확인하고, 태그 사이 글자만 견줘 표시한 HTML을 쓴다.
     표시본은 고친 뒤 파일과 같은 폴더에 두어야 그림·글꼴 경로가 맞는다.
     PDF는 pm-portfolio의 render.cjs로 낸다(표시 때문에 칸이 조금 밀릴 수 있다. 확인용).
  2. .md / .txt(이력서, 자기소개서, 노션 글, 메일): 고친 뒤 글 전체를 줄마다 보이고,
     바뀐 곳을 표시한 HTML 한 장을 쓴다. PDF는 html2pdf.cjs로 낸다.
표시: 빠진 글자는 빨간 취소선, 들어간 글자는 노란 바탕.
끝에 바뀐 조각 수와 숫자 대조 결과(같음/다름)를 찍는다. 다르면 고친 판을 다시 본다.
"""
import difflib
import html
import re
import sys
from pathlib import Path

CSS = ('ins.hl{background:#FFE14D;text-decoration:none;color:inherit;border-radius:3px;padding:0 1px}'
       'del.hl{color:#E5484D;background:#FFE1E1;text-decoration:line-through;'
       'text-decoration-thickness:2px;font-weight:800;border-radius:3px;padding:0 2px}')
NUM = re.compile(r'\d[\d,.:~%]*')


def mark(a, b, esc=False):
    e = html.escape if esc else (lambda s: s)
    out = ''
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if op == 'equal':
            out += e(b[j1:j2])
        if op in ('delete', 'replace'):
            out += f'<del class="hl">{e(a[i1:i2])}</del>'
        if op in ('insert', 'replace'):
            out += f'<ins class="hl">{e(b[j1:j2])}</ins>'
    return out


def html_mode(a, b):
    ta = re.split(r'(<[^>]+>)', a)
    tb = re.split(r'(<[^>]+>)', b)
    if len(ta) != len(tb) or any(x != y for x, y in zip(ta, tb) if x.startswith('<')):
        sys.exit('태그 구조가 다릅니다. 고친 판에서 태그를 건드렸는지 보세요.')
    out, n, na, nb = [], 0, [], []
    for x, y in zip(ta, tb):
        if not x.startswith('<'):
            na += NUM.findall(x)
            nb += NUM.findall(y)
        if x == y:
            out.append(y)
            continue
        n += 1
        out.append(f'<span>{mark(x, y)}</span>')  # 한 덩어리로 감싸 칸 배치(grid, flex)가 깨지지 않게
    doc = ''.join(out).replace('</head>', f'<style>{CSS}</style></head>', 1)
    return doc, n, na == nb


def text_mode(a, b, title):
    la, lb = a.split('\n'), b.split('\n')
    rows, n = [], 0
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, la, lb, autojunk=False).get_opcodes():
        if op == 'equal':
            rows += [html.escape(x) for x in lb[j1:j2]]
            continue
        n += 1
        old, new = '\n'.join(la[i1:i2]), '\n'.join(lb[j1:j2])
        rows += mark(old, new, esc=True).split('\n')
    body = '\n'.join(f'<p>{r or "&nbsp;"}</p>' for r in rows)
    doc = (f'<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>{html.escape(title)}</title>'
           f'<style>body{{font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif;'
           f'max-width:760px;margin:40px auto;padding:0 24px;font-size:15px;line-height:1.7;color:#111}}'
           f'p{{margin:0 0 6px}}h1{{font-size:18px}}.k{{color:#666;font-size:13px;margin-bottom:24px}}{CSS}</style></head>'
           f'<body><h1>{html.escape(title)}</h1><div class="k">빨간 취소선: 빠진 글자 · 노란 바탕: 들어간 글자</div>{body}</body></html>')
    return doc, n, NUM.findall(a) == NUM.findall(b)


def main(src, dst, out):
    a = Path(src).read_text(encoding='utf-8')
    b = Path(dst).read_text(encoding='utf-8')
    if src.endswith('.html'):
        doc, n, same = html_mode(a, b)
    else:
        doc, n, same = text_mode(a, b, Path(dst).name + ' · 바뀐 곳')
    Path(out).write_text(doc, encoding='utf-8')
    print(f'표시본: {out}')
    print(f'바뀐 조각 {n}개 · 숫자 {"같음" if same else "다름(고친 판을 다시 볼 것)"}')


if __name__ == '__main__':
    if len(sys.argv) != 4:
        print(__doc__)
        sys.exit(2)
    main(*sys.argv[1:])
