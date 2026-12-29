import re
import collections, pathlib, re, unittest
R = pathlib.Path(__file__).resolve().parents[1]
FILES = ['styles.css', 'assets/styles-views.css']
TARGETS = {'.drawer.closing .drawer-panel', '#dBack', '[dir="rtl"] .drawer.closing .drawer-panel', '.drawer.closing .drawer-scrim', '.drawer', '.drawer-actions', '.similar', '.drawer-scrim', '[dir="rtl"] #dBack', '.drawer-panel', '.drawer .close'}
EXPECTED = {"((), '.drawer-panel', 'scroll-padding-block')": ('8px', False), "((), '.drawer', 'position')": ('fixed', False), "((), '.drawer', 'inset')": ('0', False), "((), '.drawer', 'z-index')": ('100', True), "((), '.drawer-scrim', 'position')": ('absolute', False), "((), '.drawer-scrim', 'inset')": ('0', False), "((), '.drawer-scrim', 'background')": ('#04060cd9', False), "((), '.drawer-scrim', 'backdrop-filter')": ('none', False), "((), '.drawer-panel', 'position')": ('absolute', False), "((), '.drawer-panel', 'inset-inline-end')": ('0', False), "((), '.drawer-panel', 'top')": ('0', False), "((), '.drawer-panel', 'height')": ('100dvh', False), "((), '.drawer-panel', 'width')": ('min(480px,100%)', True), "((), '.drawer-panel', 'overflow')": ('auto', False), "((), '.drawer-panel', 'background')": ('var(--bg2)', False), "((), '.drawer-panel', 'border-inline-start')": ('1px solid var(--line)', False), "((), '.drawer-panel', 'padding')": ('20px', False), "((), '.drawer .close', 'float')": ('none', True), "((), '.drawer-actions', 'display')": ('grid', True), "((), '.drawer-actions', 'flex-wrap')": ('wrap', False), "((), '.drawer-actions', 'gap')": ('8px', False), "((), '.drawer-actions', 'margin')": ('16px 0', False), "((), '.similar', 'display')": ('grid', False), "((), '.similar', 'grid-template-columns')": ('repeat(2,minmax(0,1fr))', False), "((), '.similar', 'gap')": ('12px', False), "((), '.drawer-panel', 'padding-bottom')": ('calc(20px + env(safe-area-inset-bottom))', False), "((), '.drawer .close', 'position')": ('static', True), "((), '.drawer .close', 'top')": ('10px', False), "((), '.drawer .close', 'z-index')": ('3', False), "((), '.drawer .close', 'width')": ('44px', False), "((), '.drawer .close', 'height')": ('44px', False), "((), '.drawer .close', 'padding')": ('0', False), "((), '.drawer .close', 'display')": ('grid', False), "((), '.drawer .close', 'place-items')": ('center', False), "((), '.drawer .close', 'border-radius')": ('50%', False), "((), '.drawer .close', 'background')": ('#1c1c23e6', True), "((), '.drawer .close', 'margin')": ('0', True), "((), '.drawer-scrim', '-webkit-backdrop-filter')": ('none', False), "((), '.drawer .close', 'min-width')": ('44px', False), "((), '.drawer .close', 'min-height')": ('44px', False), "((), '.drawer .close', 'aspect-ratio')": ('1', False), "((), '.drawer .close', 'flex')": ('none', False), "((), '.drawer .close', 'line-height')": ('1', False), "((), '#dBack', 'float')": ('right', False), "((), '#dBack', 'margin')": ('2px 2px 12px 12px', False), '((), \'[dir="rtl"] #dBack\', \'float\')': ('left', False), '((), \'[dir="rtl"] #dBack\', \'margin\')': ('2px 12px 12px 2px', False), "((), '.drawer.closing .drawer-scrim', 'opacity')": ('0', False), "((), '.drawer.closing .drawer-scrim', 'transition')": ('opacity .34s ease', True), "((), '.drawer.closing .drawer-panel', 'transform')": ('translateX(40px) scale(.99)', False), "((), '.drawer.closing .drawer-panel', 'opacity')": ('0', False), "((), '.drawer.closing .drawer-panel', 'transition')": ('transform .34s cubic-bezier(.22,1,.36,1),opacity .34s ease', True), '((), \'[dir="rtl"] .drawer.closing .drawer-panel\', \'transform\')': ('translateX(-40px) scale(.99)', False), "((), '.drawer-actions', 'grid-template-columns')": ('1fr 1fr', False), "((), '.drawer-panel', 'animation')": ('drawerSoft .45s cubic-bezier(.22,1,.36,1) both', False), "(('@media(prefers-reduced-motion:reduce)',), '.drawer-panel', 'animation')": ('none', True), "(('@media(prefers-reduced-motion:reduce)',), '.drawer.closing .drawer-panel', 'transition')": ('none', True), "(('@media(prefers-reduced-motion:reduce)',), '.drawer.closing .drawer-scrim', 'transition')": ('none', True), "((), '.drawer.closing .drawer-scrim', 'animation')": ('scrimOut .34s ease both', True), "((), '.drawer.closing .drawer-panel', 'animation')": ('drawerOut .34s cubic-bezier(.22,1,.36,1) both', True), '((), \'[dir="rtl"] .drawer.closing .drawer-panel\', \'animation-name\')': ('drawerOutRtl', True), "(('@media(prefers-reduced-motion:reduce)',), '.drawer.closing .drawer-panel', 'animation')": ('none', True), "(('@media(prefers-reduced-motion:reduce)',), '.drawer.closing .drawer-scrim', 'animation')": ('none', True), "(('@media(min-width:861px)',), '.drawer-panel', 'width')": ('min(480px,100vw)', False), "(('@media(min-width:861px)',), '.drawer-panel', 'will-change')": ('auto', False), "(('@media(prefers-reduced-motion:reduce)',), '.drawer-panel', 'transition')": ('none', True), "(('@media(prefers-reduced-data:reduce)',), '.drawer-scrim', 'backdrop-filter')": ('none', True), "(('@media(prefers-reduced-data:reduce)',), '.drawer-scrim', '-webkit-backdrop-filter')": ('none', True), "(('@media(max-width:860px)',), '.drawer-panel', 'opacity')": ('1', True), "(('@media(max-width:860px)',), '.drawer-panel', 'animation')": ('drawerSlideIn .34s cubic-bezier(.22,1,.36,1) both', True), "(('@media(max-width:860px)',), '.drawer.closing .drawer-panel', 'opacity')": ('1', True), "(('@media(max-width:860px)',), '.drawer.closing .drawer-panel', 'transform')": ('translateX(100%)', True), "(('@media(max-width:860px)',), '.drawer.closing .drawer-panel', 'transition')": ('transform .34s cubic-bezier(.22,1,.36,1)', True), "(('@media(max-width:860px)',), '.drawer.closing .drawer-panel', 'animation')": ('none', True), '((\'@media(max-width:860px)\',), \'[dir="rtl"] .drawer.closing .drawer-panel\', \'transform\')': ('translateX(-100%)', True)}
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

class V589(unittest.TestCase):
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
