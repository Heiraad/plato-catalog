import re
import collections, pathlib, re, unittest
R = pathlib.Path(__file__).resolve().parents[1]
FILES = ['assets/styles-profile.css']
TARGETS = {'#view-profile .pb2-bubble', '#view-profile .pb2-bubble b', '#view-profile .pb2-bubble.has-art', '#view-profile .pb2-bubble canvas', '#view-profile .pb2-bubble.has-art b'}
EXPECTED = {"((), '#view-profile .pb2-bubble', 'height')": ('18.52cqw', True), "((), '#view-profile .pb2-bubble', 'min-height')": ('18.52cqw', True), "((), '#view-profile .pb2-bubble', 'max-height')": ('18.52cqw', True), "((), '#view-profile .pb2-bubble', 'background')": ('#232329', False), "((), '#view-profile .pb2-bubble.has-art', 'background')": ('transparent', True), "((), '#view-profile .pb2-bubble b', 'display')": ('-webkit-box', True), "((), '#view-profile .pb2-bubble b', '-webkit-line-clamp')": ('2', True), "((), '#view-profile .pb2-bubble b', '-webkit-box-orient')": ('vertical', True), "((), '#view-profile .pb2-bubble b', 'overflow')": ('hidden', True), "((), '#view-profile .pb2-bubble.has-art b', 'padding-block')": ('1.2cqw', False), "((), '#view-profile .pb2-bubble b', 'align-items')": ('center', False), "((), '#view-profile .pb2-bubble b', 'justify-content')": ('center', True), "((), '#view-profile .pb2-bubble b', 'text-align')": ('center', True), "((), '#view-profile .pb2-bubble b', 'max-height')": ('none', True), "((), '#view-profile .pb2-bubble', 'margin-top')": ('3.29cqw', True), "((), '#view-profile .pb2-bubble canvas', 'height')": ('18.52cqw', True), "((), '#view-profile .pb2-bubble', 'width')": ('88%', True), "((), '#view-profile .pb2-bubble canvas', 'width')": ('100%', True), "((), '#view-profile .pb2-bubble b', 'font-size')": ('4.59cqw', True), "((), '#view-profile .pb2-bubble b', 'line-height')": ('1.28', True), "((), '#view-profile .pb2-bubble b', 'padding-inline')": ('9.5%', True), "((), '#view-profile .pb2-bubble b', 'font-family')": ('Roboto,"Roboto Light",Arial,sans-serif', True), "((), '#view-profile .pb2-bubble b', 'font-weight')": ('400', True), "((), '#view-profile .pb2-bubble b', 'transform')": ('translateY(.10cqw)', True), "((), '#view-profile .pb2-bubble b', 'text-wrap')": ('balance', True), "((), '#view-profile .pb2-bubble.has-art', 'background-color')": ('transparent', True), "((), '#view-profile .pb2-bubble.has-art', 'border')": ('0', True), "((), '#view-profile .pb2-bubble.has-art', 'outline')": ('0', True), "((), '#view-profile .pb2-bubble.has-art', 'box-shadow')": ('none', True), "((), '#view-profile .pb2-bubble.has-art', 'filter')": ('none', True), "((), '#view-profile .pb2-bubble', 'transition')": ('none', True), "((), '#view-profile .pb2-bubble canvas', 'transition')": ('none', True), "((), '#view-profile .pb2-bubble b', 'transition')": ('none', True), "((), '#view-profile .pb2-bubble b', 'text-overflow')": ('ellipsis', False), "((), '#view-profile .pb2-bubble', 'padding')": ('0', True), "((), '#view-profile .pb2-bubble b', 'position')": ('absolute', True), "((), '#view-profile .pb2-bubble b', 'inset')": ('0', True), "((), '#view-profile .pb2-bubble b', 'width')": ('auto', True), "((), '#view-profile .pb2-bubble b', 'height')": ('100%', True), "((), '#view-profile .pb2-bubble b', 'box-sizing')": ('border-box', True), "((), '#view-profile .pb2-bubble b', '-webkit-box-pack')": ('center', True), "((), '#view-profile .pb2-bubble b', 'align-content')": ('center', True), "((), '#view-profile .pb2-bubble b', 'padding-block')": ('0', True)}
RISKY = ('dvh','svh','lvh','cqw','cqh','cqi','cqb','color-mix(','oklch(','oklab(','lab(','lch(','hwb(','color(','-webkit-')

def norm(s):
    return ' '.join(re.sub(r'/\*.*?\*/', ' ', s, flags=re.S).split())

def rules():
    out = []
    for fn in FILES:
        s = re.sub(r'/\*.*?\*/', lambda m: ' ' * len(m.group()), (R / fn).read_text(encoding='utf-8'), flags=re.S)
        stack, i, pre_start = [], 0, 0
        while i < len(s):
            if s[i] == '{':
                pre = s[pre_start:i].strip(); depth, j = 1, i + 1
                while j < len(s) and depth:
                    depth += (s[j] == '{') - (s[j] == '}'); j += 1
                body = s[i + 1:j - 1]
                if pre.startswith('@') and '{' in body:
                    if not pre.lower().startswith(('@keyframes', '@-webkit-keyframes')):
                        stack.append((' '.join(pre.split()), j))
                    pre_start = i + 1; i += 1; continue
                if pre and '{' not in body and not pre.startswith('@'):
                    decls = []
                    for part in body.split(';'):
                        if ':' in part:
                            p, v = part.split(':', 1); v = norm(v)
                            imp = bool(re.search(r'!\s*important$', v, re.I))
                            if imp: v = re.sub(r'!\s*important$', '', v, flags=re.I).strip()
                            decls.append((p.strip().lower() if not p.strip().startswith('--') else p.strip(), v, imp))
                    sels, depth, cur = [], 0, ''
                    for c in pre:
                        depth += (c in '([') - (c in ')]')
                        if c == ',' and depth == 0: sels.append(norm(cur)); cur = ''
                        else: cur += c
                    sels.append(norm(cur))
                    out.append((tuple(x[0] for x in stack), sels, decls))
                i = j; pre_start = j
                while stack and i >= stack[-1][1] - 1: stack.pop()
                continue
            if s[i] == '}':
                if stack: stack.pop()
                i += 1; pre_start = i; continue
            i += 1
    return out

class V598(unittest.TestCase):
    def test_no_strict_dead_target_declarations(self):
        rs = rules(); killers = collections.defaultdict(list)
        for idx, (ctx, sels, decls) in enumerate(rs):
            if len(sels) != 1: continue
            for di, (prop, val, imp) in enumerate(decls):
                killers[(ctx, sels[0], prop)].append((idx, di, val, imp))
        dead = []
        for idx, (ctx, sels, decls) in enumerate(rs):
            if len(sels) != 1 or sels[0] not in TARGETS: continue
            for di, (prop, val, imp) in enumerate(decls):
                for ki, kd, kval, kimp in killers[(ctx, sels[0], prop)]:
                    if (ki > idx or (ki == idx and kd > di)) and (kimp or not imp) and not any(t in kval.lower() and t not in val.lower() for t in RISKY) and not (prop == 'overflow' and kval == 'clip' and val != 'clip'):
                        dead.append((sels[0], ctx, prop)); break
        self.assertEqual(dead, [])

    def test_target_winner_map_kept(self):
        best = {}
        for idx, (ctx, sels, decls) in enumerate(rules()):
            for sel in sels:
                if sel not in TARGETS: continue
                for di, (prop, val, imp) in enumerate(decls):
                    key = str((ctx, sel, prop)); rank = (1 if imp else 0, idx, di)
                    if key not in best or rank > best[key][0]: best[key] = (rank, (val, imp))
        self.assertEqual({k: v[1] for k, v in best.items()}, EXPECTED)

    def test_version(self):
        read = lambda p: (R / p).read_text(encoding='utf-8')
        self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
        self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
        self.assertIn('platodex-version',read('app.js'))
        self.assertRegex(read('assets/app-views.js'),r'assets/app\-profile\.js\?h=[0-9a-f]{16}')
        self.assertRegex(read('assets/app-views.js'),r'assets/styles\-profile\.css\?h=[0-9a-f]{16}')

if __name__ == '__main__':
    unittest.main()
