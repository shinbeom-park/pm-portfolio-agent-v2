#!/usr/bin/env python3
"""노션 조회 외의 작업, 저장소 포크와 등록된 원본의 쓰기 명령을 검사한다.

차단은 종료 코드 2로 전달한다. 목록은 GUARD_READONLY_FILE 또는 훅과 같은 폴더의
readonly-repos.txt에서 읽는다. 중첩 스크립트의 모든 동작을 검사하지는 않는다.
"""
import json, os, re, shlex, sys

SEP = {'&&', '||', ';', '|', '&', '(', ')', '|&', ';;'}
WRAPPERS = {'sudo', 'command', 'env', 'time', 'nohup', 'exec', 'builtin'}
SHELLS = {'bash', 'sh', 'zsh', 'dash'}
GIT_OPTS_WITH_ARG = {'-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path', '--super-prefix', '--config-env'}
GH_READ = {'list', 'view', 'status', 'diff', 'checks', 'checkout', 'download', 'clone', 'watch', 'logs', 'verify', 'verify-asset', 'get'}
GH_GROUPS = {'pr', 'issue', 'release', 'repo', 'label', 'workflow', 'run', 'secret', 'variable', 'discussion', 'cache', 'ruleset', 'gist', 'project'}
GH_API_OPTS_WITH_ARG = {'-X', '--method', '-H', '--header', '-f', '--raw-field', '-F', '--field', '--input', '-q', '--jq',
                        '-t', '--template', '--hostname', '--cache', '-p', '--preview'}
FORK_MSG = '저장소 포크는 하지 않는다(원 저장소 주인에게 보인다). 클론만 한다.'


def real(p):
    return os.path.realpath(os.path.expanduser(p))


def load_readonly():
    here = os.path.dirname(os.path.abspath(__file__))
    listing = os.environ.get('GUARD_READONLY_FILE') or os.path.join(here, 'readonly-repos.txt')
    paths = []
    try:
        for line in open(listing, encoding='utf-8'):
            line = line.split('#')[0].strip()
            if line:
                paths.append(real(line))
    except OSError:
        pass
    return paths


def remotes_of(paths):
    """읽기 전용 저장소의 원격 이름(owner/name, 소문자)을 .git/config에서 읽는다."""
    found = set()
    for p in paths:
        cands = [p]
        try:
            cands += [os.path.join(p, d) for d in os.listdir(p)]
        except OSError:
            pass
        for c in cands:
            try:
                text = open(os.path.join(c, '.git', 'config'), encoding='utf-8', errors='ignore').read()
            except OSError:
                continue
            for url in re.findall(r'^\s*url\s*=\s*(\S+)', text, re.M):
                m = re.search(r'[:/]([\w.-]+)/([\w.-]+?)(?:\.git)?/?$', url)
                if m:
                    found.add((m.group(1) + '/' + m.group(2)).lower())
    return found


def inside(path, roots):
    rp = real(path)
    for r in roots:
        try:
            if os.path.commonpath([rp, r]) == r:
                return r
        except ValueError:
            pass
    return None


def names_in(text, protected):
    low = text.lower()
    for name in protected:
        if re.search(r'(?<![\w.-])' + re.escape(name) + r'(?![\w-])', low):
            return name
    return None


def strip_heredocs(cmd):
    """heredoc 본문은 명령이 아니라 글이므로 뺀다. 본문을 셸에 먹이는 꼴이 있었는지를 함께 돌려준다."""
    out, wait, fed_to_shell = [], [], False
    for line in cmd.split('\n'):
        if wait:
            if line.strip() == wait[0]:
                wait.pop(0)
            continue
        marks = re.findall(r"<<-?\s*(['\"]?)([A-Za-z_][A-Za-z0-9_]*)\1", line)
        if marks:
            wait = [m[1] for m in marks]
            if re.search(r'(^|[;&|(]\s*)(bash|sh|zsh|dash)\b', line):
                fed_to_shell = True
        out.append(line)
    return '\n'.join(out), fed_to_shell


def split_segments(cmd):
    lex = shlex.shlex(cmd, posix=True, punctuation_chars='();<>|&\n')
    lex.whitespace = ' \t\r'
    lex.whitespace_split = True
    lex.commenters = ''
    segs, cur = [], []
    for tok in lex:
        if tok in SEP or (tok and not tok.strip('\n;&|()')):
            if cur:
                segs.append(cur)
            cur = []
        else:
            cur.append(tok)
    if cur:
        segs.append(cur)
    return segs


def url_like(args):
    return ' '.join(a for a in args if 'github.com' in a or a.startswith('git@') or '://' in a)


def repo_flags(args):
    out = []
    for i, a in enumerate(args):
        if a in ('-R', '--repo') and i + 1 < len(args):
            out.append(args[i + 1])
        elif a.startswith('--repo='):
            out.append(a.split('=', 1)[1])
        elif a.startswith('-R') and len(a) > 2:
            out.append(a[2:])
    return ' '.join(out)


def remote_urls(start):
    """start에서 위로 올라가며 찾은 저장소의 원격 이름과 주소."""
    d = real(start)
    while True:
        cfg = os.path.join(d, '.git', 'config')
        if os.path.isfile(cfg):
            text = open(cfg, encoding='utf-8', errors='ignore').read()
            return dict(re.findall(r'\[remote "([^"]+)"\][^\[]*?url\s*=\s*(\S+)', text, re.S))
        up = os.path.dirname(d)
        if up == d:
            return {}
        d = up


class Block(Exception):
    pass


def check_git(args, cur, env_dirs, roots, protected):
    dirs, i, sub = list(env_dirs), 0, None
    base = cur
    while i < len(args):
        a = args[i]
        if a == '-C' and i + 1 < len(args):
            base = os.path.normpath(os.path.join(base, os.path.expanduser(args[i + 1]))); i += 2; continue
        if a in ('--git-dir', '--work-tree') and i + 1 < len(args):
            dirs.append(os.path.join(base, os.path.expanduser(args[i + 1]))); i += 2; continue
        if a.startswith('--git-dir=') or a.startswith('--work-tree='):
            dirs.append(os.path.join(base, os.path.expanduser(a.split('=', 1)[1]))); i += 1; continue
        if a in GIT_OPTS_WITH_ARG and i + 1 < len(args):
            i += 2; continue
        if a.startswith('-'):
            i += 1; continue
        sub = a; break
    if sub not in ('commit', 'push'):
        return
    for d in [base] + dirs:
        hit = inside(d, roots)
        if hit:
            raise Block(f'{hit} 는 읽기 전용으로 받아 둔 저장소다. 커밋과 푸시를 하지 않는다.')
    if sub == 'push':
        rest = [a for a in args[i + 1:] if not a.startswith('-')]
        urls = remote_urls(base)
        target = url_like(rest) + ' ' + ' '.join(urls.get(a, '') for a in rest)
        name = names_in(target, protected)
        if name:
            raise Block(f'{name} 은 읽기 전용으로 받아 둔 저장소의 원격이다. 푸시하지 않는다.')


def check_gh(args, cur, roots, protected):
    if not args:
        return
    if args[0] == 'repo' and len(args) > 1 and args[1] == 'fork':
        raise Block(FORK_MSG)
    here = inside(cur, roots)
    if args[0] == 'api':
        method, fields, endpoint, i = None, False, None, 1
        while i < len(args):
            a = args[i]
            if a in ('-X', '--method') and i + 1 < len(args):
                method = args[i + 1].upper(); i += 2; continue
            if a.startswith('-X') and len(a) > 2:
                method = a[2:].upper(); i += 1; continue
            if a.startswith('--method='):
                method = a.split('=', 1)[1].upper(); i += 1; continue
            if a in ('-f', '--raw-field', '-F', '--field', '--input'):
                fields = True; i += 2; continue
            if a.startswith(('--raw-field=', '--field=', '--input=')) or re.match(r'-[fF].+', a):
                fields = True; i += 1; continue
            if a in GH_API_OPTS_WITH_ARG and i + 1 < len(args):
                i += 2; continue
            if a.startswith('-'):
                i += 1; continue
            if endpoint is None:
                endpoint = a
            i += 1
        method = method or ('POST' if fields else 'GET')
        if method == 'GET' or not endpoint:
            return
        if re.search(r'/forks/?(\?.*)?$', endpoint):
            raise Block(FORK_MSG)
        name = names_in(endpoint, protected)
        if name or (here and ('{owner}' in endpoint or '{repo}' in endpoint)):
            raise Block(f'{name or here} 은 읽기 전용으로 받아 둔 저장소다. GitHub에 쓰는 요청을 보내지 않는다.')
        return
    if args[0] in GH_GROUPS and len(args) > 1 and not args[1].startswith('-') and args[1] not in GH_READ:
        flagged = repo_flags(args[2:])
        name = names_in(flagged + ' ' + url_like(args[2:]), protected)
        if name or (here and not flagged):
            raise Block(f'{name or here} 은 읽기 전용으로 받아 둔 저장소다. PR, 이슈, 댓글처럼 원 저장소에 남는 동작을 하지 않는다.')


def check_curl(args, protected):
    text = ' '.join(args)
    if 'api.github.com' not in text:
        return
    writes = any(a in ('-d', '--data', '--data-raw', '--data-binary', '--json', '-F', '--form', '--form-string', '-T', '--upload-file') or a.startswith(('--data', '-d')) for a in args)
    m = re.search(r'(?:-X\s*|--request[ =])(\w+)', text)
    method = m.group(1).upper() if m else ('POST' if writes else 'GET')
    if method == 'GET':
        return
    if re.search(r'/repos/[^/\s]+/[^/\s]+/forks\b', text):
        raise Block(FORK_MSG)
    name = names_in(text, protected)
    if name:
        raise Block(f'{name} 은 읽기 전용으로 받아 둔 저장소다. GitHub에 쓰는 요청을 보내지 않는다.')


def scan(cmd, cwd, roots, protected, depth=0):
    cur = cwd
    for seg in split_segments(cmd):
        env_dirs = []
        while seg and (re.match(r'^[A-Za-z_][A-Za-z0-9_]*=', seg[0]) or seg[0] in WRAPPERS):
            if seg[0].startswith(('GIT_DIR=', 'GIT_WORK_TREE=')):
                env_dirs.append(os.path.join(cur, os.path.expanduser(seg[0].split('=', 1)[1])))
            seg = seg[1:]
        if not seg:
            continue
        head, args = os.path.basename(seg[0]), seg[1:]
        if head in ('cd', 'pushd'):
            target = next((a for a in args if not a.startswith('-')), None)
            if target:
                cur = os.path.normpath(os.path.join(cur, os.path.expanduser(target)))
        elif head == 'git':
            check_git(args, cur, env_dirs, roots, protected)
        elif head == 'gh':
            check_gh(args, cur, roots, protected)
        elif head == 'curl':
            check_curl(args, protected)
        elif head in SHELLS and '-c' in args and depth < 3:
            k = args.index('-c')
            if k + 1 < len(args):
                scan(args[k + 1], cur, roots, protected, depth + 1)
        elif head == 'eval' and depth < 3:
            scan(' '.join(args), cur, roots, protected, depth + 1)


def coarse(cmd, cwd, roots):
    """낱말로 쪼갤 수 없는 명령(따옴표가 안 닫힌 것 등)에만 쓰는 거친 검사."""
    if re.search(r'\bgh\s+repo\s+fork\b', cmd):
        raise Block(FORK_MSG)
    if re.search(r'\bgit\b[^|;&]*\b(commit|push)\b', cmd):
        for r in roots:
            if inside(cwd, [r]) or r in cmd:
                raise Block(f'{r} 는 읽기 전용으로 받아 둔 저장소다. 커밋과 푸시를 하지 않는다.')


def check_mcp(name):
    # 서버 별칭이 달라도 공식 도구의 notion- 접두어로 식별한다.
    server, _, action = name.removeprefix('mcp__').lower().rpartition('__')
    action = action.replace('_', '-')
    if action == 'fork-repository':
        raise Block(FORK_MSG)
    if 'notion' in server or action.startswith('notion-'):
        operation = action.removeprefix('notion-')
        if operation not in ('fetch', 'search') and not operation.startswith(('get-', 'list-', 'query-', 'retrieve-')):
            raise Block('노션은 읽기 전용입니다. 쓰기, 댓글 작성, 수정 제안을 실행할 수 없습니다.')


def main():
    data = json.load(sys.stdin)
    name = data.get('tool_name', '')
    if name.startswith('mcp__'):
        try:
            check_mcp(name)
        except Block as error:
            print(error, file=sys.stderr)
            return 2
        return 0
    cmd = (data.get('tool_input') or {}).get('command') or ''
    cwd = data.get('cwd') or os.getcwd()
    roots = load_readonly()
    protected = remotes_of(roots)
    try:
        body, fed_to_shell = strip_heredocs(cmd)
        try:
            scan(body, cwd, roots, protected)
        except ValueError:
            coarse(cmd, cwd, roots)
        if fed_to_shell:
            coarse(cmd, cwd, roots)
    except Block as b:
        print(str(b), file=sys.stderr)
        return 2
    return 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    except SystemExit:
        raise
    except Exception:
        sys.exit(0)
