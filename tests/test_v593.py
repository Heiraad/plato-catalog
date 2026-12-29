import re
import collections, pathlib, re, unittest
R = pathlib.Path(__file__).resolve().parents[1]
FILES = ['styles.css', 'assets/styles-views.css']
TARGETS = {'.pb2-identity-tools>*', '#view-profile .pb2-preview-wrap', '.pb2-identity-tools'}
EXPECTED = {"((), '.pb2-identity-tools', 'display')": ('flex', True), "((), '.pb2-identity-tools', 'gap')": ('8px', True), "((), '.pb2-identity-tools', 'flex-wrap')": ('wrap', False), "((), '.pb2-identity-tools', 'margin-top')": ('12px', False), "((), '.pb2-identity-tools', 'align-items')": ('stretch', True), "((), '.pb2-identity-tools', 'grid-template-columns')": ('repeat(2,minmax(0,1fr))', True), "((), '.pb2-identity-tools>*', 'min-width')": ('0', False), "((), '.pb2-identity-tools>*', 'width')": ('auto', True), "((), '.pb2-identity-tools>*', 'box-sizing')": ('border-box', True), "((), '.pb2-identity-tools>*', 'text-align')": ('center', True), "((), '.pb2-identity-tools>*', 'white-space')": ('normal', True), "((), '.pb2-identity-tools>*', 'overflow')": ('visible', True), "((), '.pb2-identity-tools>*', 'text-overflow')": ('clip', True), "((), '#view-profile .pb2-preview-wrap', 'container-type')": ('inline-size', False), "((), '#view-profile .pb2-preview-wrap', 'width')": ('min(560px,100%)', False), "((), '#view-profile .pb2-preview-wrap', 'max-width')": ('100%', False), "((), '#view-profile .pb2-preview-wrap', 'margin')": ('0 auto', False), "((), '#view-profile .pb2-preview-wrap', 'position')": ('sticky', False), "((), '#view-profile .pb2-preview-wrap', 'top')": ('88px', False), "((), '#view-profile .pb2-preview-wrap', 'z-index')": ('35', False), "((), '#view-profile .pb2-preview-wrap', 'align-self')": ('start', False), "((), '#view-profile .pb2-preview-wrap', 'margin-inline')": ('auto', False), "((), '#view-profile .pb2-preview-wrap', 'background')": ('var(--bg)', False), "(('@media(max-width:1100px)',), '#view-profile .pb2-preview-wrap', 'top')": ('0', True), "(('@media(max-width:1100px)',), '#view-profile .pb2-preview-wrap', 'width')": ('min(420px,100%)', True), "((), '.pb2-identity-tools>*', 'display')": ('flex', True), "((), '.pb2-identity-tools>*', 'align-items')": ('center', True), "((), '.pb2-identity-tools>*', 'justify-content')": ('center', True), "((), '.pb2-identity-tools>*', 'height')": ('48px', True), "((), '.pb2-identity-tools>*', 'min-height')": ('48px', True), "((), '.pb2-identity-tools>*', 'margin')": ('0', True), "((), '.pb2-identity-tools>*', 'padding')": ('8px 10px', True), "((), '.pb2-identity-tools>*', 'font-size')": ('14px', True), "((), '.pb2-identity-tools>*', 'font-weight')": ('600', True), "((), '.pb2-identity-tools>*', 'line-height')": ('1.2', True), "(('@media(max-width:420px)',), '.pb2-identity-tools>*', 'font-size')": ('13.5px', True), "(('@media(max-width:420px)',), '.pb2-identity-tools>*', 'padding-inline')": ('6px', True), "(('@media(min-width:1101px)',), '#view-profile .pb2-preview-wrap', 'width')": ('min(560px,100%)', True), "(('@media(max-width:1100px)',), '#view-profile .pb2-preview-wrap', 'padding-top')": ('8px', False), "(('@media(max-width:1100px)',), '#view-profile .pb2-preview-wrap', 'background')": ('var(--bg,#0a0a0c)', False), "((), '.pb2-identity-tools>*', 'flex')": ('1 1 0', True), "(('@media(min-width:861px)',), '#view-profile .pb2-preview-wrap', 'position')": ('sticky', False), "(('@media(min-width:861px)',), '#view-profile .pb2-preview-wrap', 'top')": ('76px', False), "(('@media(min-width:861px)',), '#view-profile .pb2-preview-wrap', 'width')": ('100%', True), "(('@media(min-width:861px)',), '#view-profile .pb2-preview-wrap', 'max-width')": ('100%', False), "(('@media(min-width:861px)',), '#view-profile .pb2-preview-wrap', 'margin')": ('0', False), "(('@media(max-width:1100px) and (max-height:560px)',), '#view-profile .pb2-preview-wrap', 'position')": ('static', True), "(('@media(max-width:1100px) and (max-height:560px)',), '#view-profile .pb2-preview-wrap', 'top')": ('auto', True), "((), '#view-profile .pb2-preview-wrap', 'min-width')": ('0', False)}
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

class V593(unittest.TestCase):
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
