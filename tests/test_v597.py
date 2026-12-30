import re
import collections, pathlib, re, unittest
R = pathlib.Path(__file__).resolve().parents[1]
FILES = ['styles.css', 'assets/styles-views.css']
TARGETS = {'.pb2-thumb-banner img', '.pb2-item:active', '.pb2-picker-tools', '.pb2-item:hover', '.pb2-search', '#view-profile .pb2-star-picker', '.pb2-thumb-bubble img', '.pb2-actions', '.pb2-sort', '.pb2-item', '.pb2-results', '#view-profile .pb2-card', '.pb2-thumb', '.pb2-summary-row', '.pb2-banner'}
EXPECTED = {"((), '.pb2-banner', 'aspect-ratio')": ('750/290', False), "((), '.pb2-banner', 'background')": ('linear-gradient(135deg,#232329,#17171c)', True), "((), '.pb2-banner', 'display')": ('grid', False), "((), '.pb2-banner', 'place-items')": ('center', False), "((), '.pb2-banner', 'color')": ('#9a9aa3', False), "((), '.pb2-banner', 'overflow')": ('hidden', False), "((), '.pb2-summary-row', 'display')": ('grid', False), "((), '.pb2-summary-row', 'grid-template-columns')": ('minmax(60px,76px) minmax(0,1fr) auto 34px', True), "((), '.pb2-summary-row', 'gap')": ('10px', False), "((), '.pb2-summary-row', 'align-items')": ('center', False), "((), '.pb2-summary-row', 'padding')": ('8px 0', False), "((), '.pb2-summary-row', 'border-bottom')": ('1px solid #232329', False), "((), '.pb2-summary-row', 'color')": ('#9a9aa3', False), "((), '.pb2-summary-row', 'font-size')": ('13px', False), "((), '.pb2-actions', 'display')": ('grid', True), "((), '.pb2-actions', 'gap')": ('10px', False), "((), '.pb2-actions', 'flex-wrap')": ('wrap', False), "((), '.pb2-actions', 'margin-top')": ('16px', False), "((), '.pb2-picker-tools', 'display')": ('flex', False), "((), '.pb2-picker-tools', 'gap')": ('8px', False), "((), '.pb2-picker-tools', 'flex-wrap')": ('wrap', False), "((), '.pb2-picker-tools', 'margin-top')": ('13px', False), "((), '.pb2-search', 'flex')": ('1 1 150px', False), "((), '.pb2-search', 'min-width')": ('0', False), "((), '.pb2-search', 'padding')": ('11px 15px', False), "((), '.pb2-search', 'border-radius')": ('999px', False), "((), '.pb2-search', 'border')": ('1px solid #2a2a30', False), "((), '.pb2-search', 'background')": ('#0a0a0c', False), "((), '.pb2-search', 'outline')": ('none', False), "((), '.pb2-search', 'color')": ('#EAE8EF', False), "((), '.pb2-search', 'min-height')": ('44px', False), "((), '.pb2-results', 'display')": ('grid', False), "((), '.pb2-results', 'grid-template-columns')": ('repeat(auto-fill,minmax(128px,1fr))', False), "((), '.pb2-results', 'gap')": ('10px', False), "((), '.pb2-results', 'max-height')": ('430px', False), "((), '.pb2-results', 'overflow')": ('auto', False), "((), '.pb2-results', 'padding')": ('2px', False), "((), '.pb2-results', 'scrollbar-width')": ('thin', False), "((), '.pb2-results', 'overscroll-behavior')": ('contain', False), "((), '.pb2-item', 'display')": ('grid', False), "((), '.pb2-item', 'gap')": ('5px', False), "((), '.pb2-item', 'text-align')": ('start', False), "((), '.pb2-item', 'background')": ('#16161c', True), "((), '.pb2-item', 'border')": ('1px solid #232329', False), "((), '.pb2-item', 'border-radius')": ('14px', False), "((), '.pb2-item', 'padding')": ('8px', False), "((), '.pb2-item', 'cursor')": ('pointer', False), "((), '.pb2-item', 'color')": ('#EAE8EF', False), "((), '.pb2-item', 'min-height')": ('44px', False), "((), '.pb2-item:hover', 'border-color')": ('var(--gold)', False), "((), '.pb2-thumb', 'aspect-ratio')": ('4/3', False), "((), '.pb2-thumb', 'border-radius')": ('10px', False), "((), '.pb2-thumb', 'background')": ('radial-gradient(220px 140px at 50% 30%,#34343e,#1a1a20 72%)', True), "((), '.pb2-thumb', 'display')": ('grid', False), "((), '.pb2-thumb', 'place-items')": ('center', False), "((), '.pb2-thumb', 'overflow')": ('hidden', False), "((), '.pb2-thumb-banner img', 'object-fit')": ('cover', False), "((), '.pb2-thumb-banner img', 'padding')": ('0', False), "((), '.pb2-thumb-bubble img', 'width')": ('100%', True), "((), '.pb2-thumb-bubble img', 'height')": ('100%', True), "((), '.pb2-thumb-bubble img', 'padding')": ('4px', True), "(('@media(max-width:860px)',), '.pb2-results', 'grid-template-columns')": ('repeat(3,minmax(0,1fr))', False), "(('@media(max-width:860px)',), '.pb2-results', 'max-height')": ('380px', False), "(('@media(max-width:860px)',), '.pb2-summary-row', 'grid-template-columns')": ('76px 1fr auto', False), "(('@media(min-width:1101px)',), '.pb2-results', 'max-height')": ('max(260px,calc(100dvh - 370px))', False), "(('@media(max-width:1100px)',), '.pb2-results', 'max-height')": ('max(240px,calc(100dvh - 230px))', False), "((), '.pb2-thumb', 'position')": ('relative', False), "(('@media(max-width:1100px)',), '.pb2-results', 'grid-template-columns')": ('repeat(3,minmax(0,1fr))', False), "((), '#view-profile .pb2-card', 'width')": ('100%', False), "((), '#view-profile .pb2-card', 'max-width')": ('560px', False), "((), '#view-profile .pb2-card', 'height')": ('auto', False), "((), '#view-profile .pb2-card', 'min-height')": ('0', False), "((), '#view-profile .pb2-card', 'border-radius')": ('7cqw', False), "((), '#view-profile .pb2-card', 'font-family')": ('Inter,Vazirmatn,"Noto Sans Arabic",system-ui,sans-serif', True), "((), '#view-profile .pb2-star-picker', 'grid-template-columns')": ('repeat(3,minmax(0,1fr))', False), "((), '#view-profile .pb2-card', 'box-shadow')": ('0 10px 28px #000a', False), "((), '.pb2-sort', 'flex')": ('1 1 130px', False), "((), '.pb2-sort', 'min-width')": ('0', False), "((), '.pb2-sort', 'padding')": ('11px 15px', False), "((), '.pb2-sort', 'border-radius')": ('999px', False), "((), '.pb2-sort', 'border')": ('1px solid #2a2a30', False), "((), '.pb2-sort', 'background')": ('#0a0a0c', False), "((), '.pb2-sort', 'color')": ('#EAE8EF', False), "((), '.pb2-sort', 'min-height')": ('44px', False), "((), '.pb2-sort', 'font')": ('inherit', False), "((), '.pb2-item', 'transition')": ('transform .16s var(--ease),opacity .16s var(--ease),background-color .16s ease,color .16s ease,border-color .16s ease', False), "((), '.pb2-item:active', 'transform')": ('scale(.96)', False), "(('@media(hover:hover)',), '.pb2-item:hover', 'transform')": ('translateY(-2px)', False), "((), '.pb2-sort', 'background-color')": ('#0a0a0c', True), "((), '.pb2-sort', 'appearance')": ('none', False), "((), '.pb2-sort', '-webkit-appearance')": ('none', False), "((), '.pb2-sort', 'padding-inline-end')": ('34px', True), "((), '.pb2-sort', 'background-image')": ('url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'12\' height=\'12\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%23c9c9d1\' stroke-width=\'2.5\'%3E%3Cpath d=\'m6 9 6 6 6-6\'/%3E%3C/svg%3E")', True), "((), '.pb2-sort', 'background-repeat')": ('no-repeat', True), "((), '.pb2-sort', 'background-position')": ('right 12px center', True), "((), '.pb2-actions', 'grid-template-columns')": ('repeat(2,minmax(0,1fr))', True), "((), '.pb2-search', 'background-image')": ('url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'16\' height=\'16\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%23a8a8b3\' stroke-width=\'2.2\' stroke-linecap=\'round\'%3E%3Ccircle cx=\'11\' cy=\'11\' r=\'7\'/%3E%3Cpath d=\'m21 21-4.3-4.3\'/%3E%3C/svg%3E")', False), "((), '.pb2-search', 'background-repeat')": ('no-repeat', False), "((), '.pb2-search', 'background-position')": ('left 12px center', False), "((), '.pb2-search', 'padding-inline-start')": ('36px', True), "((), '.pb2-thumb-bubble img', 'object-fit')": ('contain', False), "((), '.pb2-thumb', 'background-color')": ('#111114', False), "((), '.pb2-item', 'animation')": ('none', True), "((), '.pb2-thumb', 'contain')": ('size layout paint', False), "(('@media(hover:hover)',), '.pb2-item', 'transition')": ('transform .3s cubic-bezier(.22,1,.36,1),border-color .3s ease,box-shadow .3s ease', False), "((), '.pb2-search', 'transition')": ('border-color .3s ease,box-shadow .3s ease', False), "((), '.pb2-summary-row', 'transition')": ('background-color .25s ease', False), "(('@media(prefers-reduced-motion:reduce)',), '.pb2-item', 'transition')": ('none', True), "(('@media(prefers-reduced-motion:reduce)',), '.pb2-item', 'transform')": ('none', True), "((), '.pb2-picker-tools', 'min-width')": ('0', False), "(('@media(max-width:420px)',), '.pb2-search', 'flex')": ('1 1 100%', False), "(('@media(max-width:420px)',), '.pb2-sort', 'flex')": ('1 1 0', False), "(('@media(prefers-reduced-motion:reduce)',), '.pb2-item:hover', 'transform')": ('none', True), "(('@media(max-width:700px)',), '.pb2-search', 'font-size')": ('16px', True), "(('@media(max-width:700px)',), '.pb2-sort', 'font-size')": ('16px', True), "((), '.pb2-picker-tools', 'transition')": ('background-color .35s ease,border-color .35s ease,box-shadow .35s ease', False), "(('@media(prefers-reduced-motion:reduce)',), '.pb2-picker-tools', 'transition')": ('none', True)}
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

class V597(unittest.TestCase):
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
