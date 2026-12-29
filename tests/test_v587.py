import re
import collections, pathlib, re, unittest
R = pathlib.Path(__file__).resolve().parents[1]
FILES = ['styles.css', 'assets/styles-views.css']
TARGETS = {'#view-events', '.ev-ico svg', '.ev-unit', '.ev-unit strong', '.ev-hero-top', '.ev-hero p', 'body[data-view="events"] .topbar .tabs::before', '.ev-hero .ev-hero-title', '.ev-count-label', '.ev-hero .ev-kicker', '.ev-card.past', 'body[data-view="events"] .layout', '.ev-unit span', '.ev-card.past .ev-rel', '[dir="rtl"] body[data-view="events"] .topbar .tabs::before', '.ev-hero', '.ev-count', '#eventsRoot', '.ev-kicker', '.ev-ico.big[data-kind="monster"] svg'}
EXPECTED = {'((), \'body[data-view="events"] .topbar .tabs::before\', \'transform\')': ('translateX(calc(261.11% + 4px))', False), '((), \'[dir="rtl"] body[data-view="events"] .topbar .tabs::before\', \'transform\')': ('translateX(calc(-261.11% - 4px))', False), '((), \'body[data-view="events"] .layout\', \'grid-template-columns\')': ('1fr', False), '((), \'body[data-view="events"] .layout\', \'max-width\')': ('780px', False), "((), '.ev-hero', 'position')": ('relative', False), "((), '.ev-hero', 'overflow')": ('hidden', False), "((), '.ev-hero', 'border')": ('1px solid color-mix(in srgb,var(--ev) 45%,transparent)', False), "((), '.ev-hero', 'border-radius')": ('22px', False), "((), '.ev-hero', 'padding')": ('20px', False), "((), '.ev-hero', 'background')": ('radial-gradient(520px 240px at 85% -40%,rgba(216,198,144,.16),transparent 70%),linear-gradient(145deg,#17171d,#101014)', False), "((), '.ev-hero', 'box-shadow')": ('0 18px 44px #0009', False), "((), '.ev-hero-top', 'display')": ('flex', False), "((), '.ev-hero-top', 'gap')": ('14px', False), "((), '.ev-hero-top', 'align-items')": ('flex-start', False), "((), '.ev-hero p', 'margin')": ('0', False), "((), '.ev-hero p', 'color')": ('var(--muted)', False), "((), '.ev-hero p', 'font-size')": ('15px', False), "((), '.ev-kicker', 'color')": ('var(--gold2)', False), "((), '.ev-kicker', 'font-size')": ('12px', False), "((), '.ev-kicker', 'font-weight')": ('800', False), "((), '.ev-kicker', 'letter-spacing')": ('.02em', False), "((), '.ev-kicker', 'text-transform')": ('uppercase', False), "((), '.ev-ico svg', 'width')": ('25px', False), "((), '.ev-ico svg', 'height')": ('25px', False), "((), '.ev-count-label', 'margin')": ('18px 0 8px', False), "((), '.ev-count-label', 'color')": ('var(--muted)', False), "((), '.ev-count-label', 'font-size')": ('13px', False), "((), '.ev-count-label', 'font-weight')": ('700', False), "((), '.ev-count', 'display')": ('grid', False), "((), '.ev-count', 'grid-template-columns')": ('repeat(4,minmax(0,1fr))', False), "((), '.ev-count', 'gap')": ('10px', False), "((), '.ev-count', 'max-width')": ('560px', False), "((), '.ev-unit', 'border')": ('1px solid rgba(255,255,255,.09)', False), "((), '.ev-unit', 'background')": ('rgba(10,10,12,.65)', False), "((), '.ev-unit', 'border-radius')": ('16px', False), "((), '.ev-unit', 'padding')": ('12px 6px', False), "((), '.ev-unit', 'text-align')": ('center', False), "((), '.ev-unit strong', 'display')": ('block', False), "((), '.ev-unit strong', 'font-size')": ('clamp(24px,5vw,36px)', False), "((), '.ev-unit strong', 'line-height')": ('1', False), "((), '.ev-unit strong', 'font-variant-numeric')": ('tabular-nums', False), "((), '.ev-unit span', 'display')": ('block', False), "((), '.ev-unit span', 'margin-top')": ('5px', False), "((), '.ev-unit span', 'color')": ('var(--muted)', False), "((), '.ev-unit span', 'font-size')": ('12px', False), "((), '.ev-card.past', 'opacity')": ('1', False), "((), '.ev-card.past', 'filter')": ('none', False), "((), '.ev-card.past .ev-rel', 'color')": ('#c9c9d4', False), "(('@media(max-width:560px)',), '.ev-hero', 'padding')": ('18px', False), "(('@media(max-width:560px)',), '.ev-hero-top', 'gap')": ('12px', False), "(('@media(max-width:560px)',), '.ev-count', 'gap')": ('8px', False), "(('@media(max-width:560px)',), '.ev-unit', 'padding')": ('11px 4px', False), "(('@media(max-width:560px)',), '.ev-unit', 'border-radius')": ('13px', False), "(('@media(prefers-reduced-motion:reduce)',), '#view-events', 'animation')": ('none', True), "((), '#view-events', 'max-width')": ('780px', False), "((), '#view-events', 'margin-inline')": ('auto', False), "((), '#view-events', 'width')": ('100%', False), "(('@media(max-width:860px)',), '.ev-hero-top', 'align-items')": ('flex-start', False), "((), '.ev-card.past', 'background')": ('#141419', False), "((), '.ev-card.past', 'border-color')": ('#2e2e36', False), "((), '.ev-hero', 'border-color')": ('rgba(216,198,144,.45)', False), "((), '.ev-kicker', 'display')": ('inline-block', False), "((), '.ev-kicker', 'padding')": ('3px 10px', False), "((), '.ev-kicker', 'border')": ('1px solid rgba(216,198,144,.4)', False), "((), '.ev-kicker', 'border-radius')": ('999px', False), "((), '.ev-kicker', 'background')": ('rgba(216,198,144,.1)', False), "((), '.ev-unit', 'border-color')": ('rgba(216,198,144,.28)', False), "((), '.ev-hero .ev-kicker', 'margin-top')": ('-6px', False), "((), '.ev-hero .ev-hero-title', 'margin-top')": ('14px', False), "((), '.ev-ico svg', 'display')": ('block', False), '((), \'.ev-ico.big[data-kind="monster"] svg\', \'transform\')': ('translateY(-2px)', False), "((), '.ev-hero p', 'line-height')": ('1.45', False), "(('@media(prefers-reduced-motion:reduce)',), '#view-events', 'transition')": ('none', True), "(('@media(prefers-reduced-data:reduce)',), '.ev-hero', 'box-shadow')": ('none', True), "((), '#view-events', 'min-height')": ('0', False), "((), '#eventsRoot', 'min-height')": ('0', False), '((), \'body[data-view="events"] .layout\', \'min-height\')': ('0', False), "((), '.ev-hero .ev-hero-title', 'margin')": ('2px 0 4px', False), "((), '.ev-hero .ev-hero-title', 'font-size')": ('clamp(24px,4.5vw,38px)', False), "((), '.ev-hero .ev-hero-title', 'line-height')": ('1.15', False), "((), '.ev-hero .ev-hero-title', 'letter-spacing')": ('-.02em', False), "((), '.ev-hero .ev-hero-title', 'margin-bottom')": ('6px', False), "((), '.ev-hero .ev-hero-title', 'white-space')": ('nowrap', False), "((), '.ev-hero .ev-hero-title', 'overflow')": ('hidden', False), "((), '.ev-hero .ev-hero-title', 'text-overflow')": ('ellipsis', False), "((), '.ev-hero .ev-hero-title', 'max-width')": ('100%', False)}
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

class V587(unittest.TestCase):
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
