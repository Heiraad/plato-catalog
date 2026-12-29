import re
import collections, pathlib, re, unittest
R = pathlib.Path(__file__).resolve().parents[1]
FILES = ['styles.css', 'assets/styles-views.css']
TARGETS = {'.cart-note', '.cart-totals', '.cart-import-row', '.cart-import-row .price', '.cart-main strong', '.cart-open', '.cart-import-row strong', '.cart-row.leaving', '.cart-import-row .dup', '.cart-total-row', '.cart-main', '.cart-import-list', '.cart-remove', '.cart-actions>*', '.cart-total-row>span', '.cart-row', '.cart-count'}
EXPECTED = {"((), '.cart-count', 'position')": ('absolute', False), "((), '.cart-count', 'top')": ('-4px', False), "((), '.cart-count', 'inset-inline-end')": ('-4px', False), "((), '.cart-count', 'min-width')": ('22px', False), "((), '.cart-count', 'height')": ('22px', False), "((), '.cart-count', 'padding')": ('0 5px', False), "((), '.cart-count', 'border-radius')": ('999px', False), "((), '.cart-count', 'background')": ('var(--red)', False), "((), '.cart-count', 'color')": ('#fff', False), "((), '.cart-count', 'font-size')": ('12px', False), "((), '.cart-count', 'font-weight')": ('800', False), "((), '.cart-count', 'display')": ('grid', True), "((), '.cart-count', 'place-items')": ('center', True), "((), '.cart-count', 'border')": ('2px solid var(--bg)', False), "((), '.cart-row', 'display')": ('block', True), "((), '.cart-row', 'gap')": ('8px', False), "((), '.cart-row', 'align-items')": ('center', False), "((), '.cart-open', 'flex')": ('1 1 auto', False), "((), '.cart-open', 'display')": ('grid', False), "((), '.cart-open', 'gap')": ('12px', False), "((), '.cart-open', 'align-items')": ('center', False), "((), '.cart-open', 'text-align')": ('start', False), "((), '.cart-open', 'background')": ('var(--card)', False), "((), '.cart-open', 'border')": ('1px solid var(--line)', False), "((), '.cart-open', 'border-radius')": ('14px', False), "((), '.cart-open', 'padding')": ('10px', False), "((), '.cart-open', 'cursor')": ('pointer', False), "((), '.cart-open', 'color')": ('inherit', False), "((), '.cart-open', 'min-width')": ('0', False), "((), '.cart-main', 'display')": ('grid', False), "((), '.cart-main', 'gap')": ('3px', False), "((), '.cart-main', 'min-width')": ('0', False), "((), '.cart-main strong', 'white-space')": ('normal', False), "((), '.cart-main strong', 'overflow')": ('hidden', False), "((), '.cart-main strong', 'text-overflow')": ('ellipsis', False), "((), '.cart-remove', 'align-self')": ('center', False), "((), '.cart-remove', 'min-width')": ('44px', False), "((), '.cart-totals', 'margin-top')": ('14px', False), "((), '.cart-totals', 'border-top')": ('1px solid var(--line)', False), "((), '.cart-totals', 'padding-top')": ('12px', False), "((), '.cart-totals', 'display')": ('grid', False), "((), '.cart-totals', 'gap')": ('9px', False), "((), '.cart-total-row', 'display')": ('flex', False), "((), '.cart-total-row', 'justify-content')": ('flex-start', True), "((), '.cart-total-row', 'align-items')": ('center', False), "((), '.cart-total-row', 'gap')": ('10px', True), "((), '.cart-note', 'color')": ('var(--muted)', False), "((), '.cart-note', 'font-size')": ('12px', False), "((), '.cart-note', 'margin')": ('0', False), "((), '.cart-row', 'transition')": ('transform .16s var(--ease),opacity .16s var(--ease),background-color .16s ease,color .16s ease,border-color .16s ease', False), "((), '.cart-row.leaving', 'opacity')": ('0', False), "((), '.cart-row.leaving', 'transform')": ('translateX(28px)', False), "((), '.cart-row.leaving', 'transition')": ('transform .3s cubic-bezier(.22,1,.36,1),opacity .3s ease', True), "((), '.cart-count', 'aspect-ratio')": ('1', False), "((), '.cart-count', 'line-height')": ('1', False), "((), '.cart-row', 'animation')": ('none', True), "((), '.cart-open', 'transition')": ('border-color .3s ease,transform .3s cubic-bezier(.22,1,.36,1)', False), "((), '.cart-import-list', 'display')": ('flex', True), "((), '.cart-import-list', 'gap')": ('6px', False), "((), '.cart-import-list', 'max-height')": ('min(46dvh,360px)', False), "((), '.cart-import-list', 'overflow-y')": ('auto', False), "((), '.cart-import-list', 'margin-bottom')": ('12px', False), "((), '.cart-import-row', 'display')": ('grid', False), "((), '.cart-import-row', 'justify-content')": ('space-between', False), "((), '.cart-import-row', 'gap')": ('10px', False), "((), '.cart-import-row', 'align-items')": ('center', False), "((), '.cart-import-row', 'background')": ('var(--card)', False), "((), '.cart-import-row', 'border')": ('1px solid var(--line)', False), "((), '.cart-import-row', 'border-radius')": ('10px', False), "((), '.cart-import-row', 'padding')": ('8px 10px', False), "((), '.cart-import-row', 'font-size')": ('13px', False), "((), '.cart-import-row strong', 'min-width')": ('0', False), "((), '.cart-import-row strong', 'overflow')": ('visible', False), "((), '.cart-import-row strong', 'text-overflow')": ('clip', False), "((), '.cart-import-row strong', 'white-space')": ('normal', False), "((), '.cart-import-row .dup', 'color')": ('var(--muted)', False), "((), '.cart-import-row .dup', 'font-size')": ('11px', False), "((), '.cart-import-row .dup', 'flex')": ('none', False), "((), '.cart-main strong', 'unicode-bidi')": ('isolate', False), "((), '.cart-import-row strong', 'unicode-bidi')": ('isolate', False), "((), '.cart-import-row strong', 'flex')": ('1 1 auto', False), "((), '.cart-import-row strong', 'text-align')": ('start', False), "((), '.cart-import-row .price', 'flex')": ('none', False), "((), '.cart-import-row .price', 'white-space')": ('nowrap', False), "((), '.cart-import-list', 'flex-direction')": ('column', False), "((), '.cart-import-list', 'overflow-x')": ('hidden', False), "((), '.cart-import-list', 'overscroll-behavior')": ('contain', False), "((), '.cart-import-list', '-webkit-overflow-scrolling')": ('touch', False), "((), '.cart-import-list', 'padding')": ('2px', False), "((), '.cart-import-list', 'padding-inline-end')": ('4px', False), "((), '.cart-import-list', 'scroll-padding-block')": ('6px', False), "((), '.cart-import-list', 'box-sizing')": ('border-box', False), "((), '.cart-import-row', 'flex')": ('none', False), "((), '.cart-import-row', 'width')": ('100%', False), "((), '.cart-import-row', 'min-height')": ('58px', False), "((), '.cart-import-row', 'box-sizing')": ('border-box', False), "((), '.cart-import-row strong', 'display')": ('block', False), "((), '.cart-import-row strong', '-webkit-line-clamp')": ('unset', False), "((), '.cart-import-row strong', '-webkit-box-orient')": ('vertical', False), "((), '.cart-import-row strong', 'line-height')": ('1.3', False), "((), '.cart-import-row .dup', 'white-space')": ('normal', False), "((), '.cart-import-row .price', 'margin')": ('0', True), "((), '.cart-import-row .price', 'display')": ('inline-flex', False), "((), '.cart-import-row .price', 'align-items')": ('center', False), "((), '.cart-import-row .price', 'gap')": ('5px', False), "((), '.cart-import-row .price', 'unicode-bidi')": ('isolate', False), "((), '.cart-totals', 'position')": ('static', True), "((), '.cart-totals', 'bottom')": ('0', False), "((), '.cart-totals', 'background')": ('transparent', True), "((), '.cart-totals', 'z-index')": ('2', False), "((), '.cart-import-row', 'grid-template-columns')": ('52px minmax(0,1fr) auto', False), "((), '.cart-import-row strong', 'overflow-wrap')": ('anywhere', False), "((), '.cart-import-row .dup', 'line-height')": ('1.25', False), "((), '.cart-row', 'width')": ('100%', True), "((), '.cart-row', 'box-sizing')": ('border-box', False), "((), '.cart-open', 'width')": ('100%', False), "((), '.cart-open', 'box-sizing')": ('border-box', False), "((), '.cart-main', 'flex')": ('1 1 auto', False), "((), '.cart-remove', 'flex')": ('none', False), "((), '.cart-remove', 'width')": ('44px', False), "((), '.cart-remove', 'height')": ('44px', False), "((), '.cart-remove', 'border-radius')": ('50%', False), "((), '.cart-remove', 'display')": ('grid', False), "((), '.cart-remove', 'place-items')": ('center', False), "((), '.cart-remove', 'padding')": ('0', False), "((), '.cart-totals', 'box-sizing')": ('border-box', False), "((), '.cart-totals', 'width')": ('100%', False), "((), '.cart-totals', 'padding-inline')": ('2px', False), "((), '.cart-total-row', 'box-sizing')": ('border-box', False), "((), '.cart-total-row', 'width')": ('100%', False), "((), '.cart-total-row', 'padding-inline-end')": ('2px', False), "((), '.cart-row', 'grid-template-columns')": ('minmax(0,1fr) 44px', False), "((), '.cart-open', 'grid-template-columns')": ('64px minmax(0,1fr)', False), "((), '.cart-main', 'text-align')": ('start', False), "((), '.cart-main strong', 'display')": ('-webkit-box', False), "((), '.cart-main strong', '-webkit-line-clamp')": ('2', False), "((), '.cart-main strong', '-webkit-box-orient')": ('vertical', False), "((), '.cart-main strong', 'line-height')": ('1.25', False), "((), '.cart-main strong', 'overflow-wrap')": ('anywhere', False), "((), '.cart-remove', 'min-height')": ('44px', False), "((), '.cart-remove', 'justify-self')": ('center', False), "((), '.cart-totals', 'padding')": ('14px 2px 0', False), "((), '.cart-total-row', 'min-height')": ('24px', False), "((), '.cart-total-row', 'padding')": ('0', False), "((), '.cart-total-row>span', 'display')": ('inline-flex', False), "((), '.cart-total-row>span', 'align-items')": ('center', False), "((), '.cart-total-row>span', 'gap')": ('8px', True), "((), '.cart-total-row>span', 'min-width')": ('0', False), "((), '.cart-actions>*', 'width')": ('100%', False), "((), '.cart-actions>*', 'min-width')": ('0', False), "((), '.cart-actions>*', 'min-height')": ('48px', True), "((), '.cart-actions>*', 'border-radius')": ('999px', False), "((), '.cart-actions>*', 'display')": ('inline-flex', False), "((), '.cart-actions>*', 'align-items')": ('center', False), "((), '.cart-actions>*', 'justify-content')": ('center', False), "((), '.cart-actions>*', 'text-align')": ('center', False), "((), '.cart-actions>*', 'padding')": ('10px 14px', False), "((), '.cart-actions>*', 'line-height')": ('1.2', False), "(('@media(max-width:380px)',), '.cart-open', 'grid-template-columns')": ('56px minmax(0,1fr)', False), "(('@media(max-width:380px)',), '.cart-open', 'gap')": ('10px', False), "(('@media(max-width:380px)',), '.cart-open', 'padding')": ('9px', False), "(('@media(max-width:380px)',), '.cart-actions>*', 'padding-inline')": ('8px', False), "((), '.cart-row', 'position')": ('relative', True), "((), '.cart-total-row', 'padding-inline')": ('2px', True), "((), '.cart-actions>*', 'height')": ('48px', False), "((), '.cart-actions>*', 'padding-block')": ('8px', True)}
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

class V586(unittest.TestCase):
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
