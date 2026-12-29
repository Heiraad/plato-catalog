import re
import collections, pathlib, re, unittest
R = pathlib.Path(__file__).resolve().parents[1]
FILES = ['styles.css', 'assets/styles-views.css']
TARGETS = {'#pbMiniBubble', '#view-profile .pb2-bubble', '#view-profile .pb2-bubble.has-art', '#view-profile .pb2-avatarImg', '#pbBadgeArt', '#pbName', '#view-profile .pb2-frame', '#view-profile .pb2-badgeImg', '#view-profile .pb2-mini-bubble', '#view-profile #pbName', '#view-profile .pb2-name-row', '#view-profile .pb2-bubble b'}
EXPECTED = {"((), '#pbName', 'font-size')": ('28px', False), "((), '#pbName', 'font-weight')": ('800', False), "((), '#pbName', 'letter-spacing')": ('-.02em', False), "((), '#pbName', 'text-shadow')": ('0 2px 10px #0008', False), "((), '#pbName', 'overflow')": ('hidden', False), "((), '#pbName', 'text-overflow')": ('ellipsis', False), "((), '#pbName', 'white-space')": ('nowrap', False), "(('@media(max-width:860px)',), '#pbName', 'font-size')": ('25px', False), "((), '#pbName', 'line-height')": ('1.1', False), "((), '#pbName', 'overflow-wrap')": ('anywhere', False), "((), '#view-profile .pb2-frame', 'width')": ('33cqw', False), "((), '#view-profile .pb2-frame', 'height')": ('33cqw', False), "((), '#view-profile .pb2-frame', 'margin-top')": ('-13.5cqw', False), "((), '#view-profile .pb2-avatarImg', 'width')": ('84%', False), "((), '#view-profile .pb2-avatarImg', 'height')": ('84%', False), "((), '#view-profile .pb2-name-row', 'margin-top')": ('2cqw', False), "((), '#view-profile .pb2-name-row', 'min-height')": ('6.5cqw', False), "((), '#view-profile .pb2-name-row', 'gap')": ('0', True), "((), '#view-profile .pb2-name-row', 'flex-wrap')": ('wrap', True), "((), '#view-profile #pbName', 'font-size')": ('5.8cqw', True), "((), '#view-profile #pbName', 'font-weight')": ('600', True), "((), '#view-profile #pbName', 'line-height')": ('1.15', False), "((), '#view-profile #pbName', 'letter-spacing')": ('-.01em', False), "((), '#view-profile #pbName', 'white-space')": ('normal', False), "((), '#view-profile #pbName', 'overflow')": ('hidden', False), "((), '#view-profile #pbName', 'text-overflow')": ('ellipsis', False), "((), '#view-profile .pb2-badgeImg', 'width')": ('4.75cqw', True), "((), '#view-profile .pb2-badgeImg', 'height')": ('4.75cqw', True), "((), '#view-profile .pb2-bubble', 'width')": ('79.5%', False), "((), '#view-profile .pb2-bubble', 'min-height')": ('15.4cqw', False), "((), '#view-profile .pb2-bubble', 'margin-top')": ('3.5cqw', False), "((), '#view-profile .pb2-bubble', 'padding')": ('0', False), "((), '#view-profile .pb2-bubble', 'border-radius')": ('4.5cqw', False), "((), '#view-profile .pb2-bubble', 'background')": ('#232329', False), "((), '#view-profile .pb2-bubble.has-art', 'background')": ('transparent', False), "((), '#view-profile .pb2-bubble b', 'font-size')": ('3.6cqw', False), "((), '#view-profile .pb2-bubble b', 'font-weight')": ('600', False), "((), '#view-profile .pb2-bubble b', 'line-height')": ('1.25', False), "((), '#view-profile .pb2-bubble b', 'white-space')": ('normal', False), "((), '#view-profile .pb2-bubble b', 'overflow')": ('visible', False), "((), '#view-profile .pb2-bubble b', 'text-overflow')": ('clip', False), "((), '#view-profile .pb2-mini-bubble', 'width')": ('4.75cqw', True), "((), '#view-profile .pb2-mini-bubble', 'height')": ('4.75cqw', True), "((), '#view-profile .pb2-mini-bubble', 'object-fit')": ('contain', False), "((), '#view-profile .pb2-mini-bubble', 'vertical-align')": ('middle', False), "((), '#view-profile .pb2-bubble.has-art', 'width')": ('fit-content', False), "((), '#view-profile .pb2-bubble.has-art', 'max-width')": ('92%', False), "((), '#view-profile .pb2-bubble.has-art', 'min-height')": ('0', False), "((), '#view-profile .pb2-bubble b', 'position')": ('absolute', False), "((), '#view-profile .pb2-bubble b', 'inset')": ('0', False), "((), '#view-profile .pb2-bubble b', 'display')": ('flex', False), "((), '#view-profile .pb2-bubble b', 'align-items')": ('center', False), "((), '#view-profile .pb2-bubble b', 'justify-content')": ('center', False), "((), '#view-profile .pb2-bubble b', 'padding')": ('0 8cqw', False), "((), '#view-profile .pb2-avatarImg', 'border')": ('0', False), "((), '#view-profile .pb2-avatarImg', 'padding')": ('0', False), "((), '#view-profile .pb2-avatarImg', 'margin')": ('0', False), "((), '#view-profile .pb2-avatarImg', 'box-sizing')": ('border-box', False), "((), '#view-profile .pb2-avatarImg', 'object-fit')": ('cover', False), "((), '#view-profile .pb2-avatarImg', 'border-radius')": ('50%', False), "((), '#pbBadgeArt', 'margin-inline-start')": ('0.75cqw', True), "((), '#pbMiniBubble', 'margin-inline-start')": ('0.75cqw', True), "((), '#view-profile .pb2-name-row', 'align-items')": ('center', True), "((), '#pbBadgeArt', 'display')": ('inline-flex', False), "((), '#pbMiniBubble', 'display')": ('inline-flex', False), "((), '#pbBadgeArt', 'align-items')": ('center', False), "((), '#pbMiniBubble', 'align-items')": ('center', False), "((), '#view-profile .pb2-name-row', 'justify-content')": ('center', True), "((), '#view-profile .pb2-name-row', 'max-width')": ('100%', False), "((), '#view-profile #pbName', 'min-width')": ('0', False), "((), '#view-profile .pb2-bubble b', 'overflow-wrap')": ('anywhere', False), "((), '#view-profile .pb2-bubble b', 'word-break')": ('break-word', False), "((), '#view-profile .pb2-bubble b', 'text-align')": ('center', False), "((), '#view-profile #pbName', 'overflow-wrap')": ('anywhere', False), "((), '#pbName', 'unicode-bidi')": ('isolate', False)}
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

class V594(unittest.TestCase):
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
