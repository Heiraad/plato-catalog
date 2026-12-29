import re
import collections, pathlib, re, unittest
R = pathlib.Path(__file__).resolve().parents[1]
def read(p): return (R / p).read_text(encoding='utf-8')
TARGETS = {'.quick-add', '.quick-add:hover', '.quick-add:active',
           '.quick-add.in-cart', '.new-week.is-compact .quick-add',
           '.new-week.is-compact .quick-add svg', '.new-week .quick-add'}

def rules():
    """(context, selectors, [(property, important)]) in eager load order."""
    out = []
    for fn in ('styles.css', 'assets/styles-views.css'):
        s = re.sub(r'/\*.*?\*/', lambda m: ' ' * len(m.group()), read(fn), flags=re.S)
        stack, i, pre_start = [], 0, 0
        while i < len(s):
            if s[i] == '{':
                pre = s[pre_start:i].strip()
                depth, j = 1, i + 1
                while j < len(s) and depth:
                    depth += (s[j] == '{') - (s[j] == '}'); j += 1
                body = s[i + 1:j - 1]
                if pre.startswith('@') and '{' in body:
                    stack.append((' '.join(pre.split()), j)); pre_start = i + 1; i += 1; continue
                if pre and '{' not in body and not any(x[0].startswith('@keyframes') for x in stack):
                    decls = []
                    for part in body.split(';'):
                        if ':' in part:
                            p, v = part.split(':', 1)
                            decls.append((p.strip().lower(), v.strip().lower().endswith('!important')))
                    sels, depth, cur = [], 0, ''
                    for c in pre:
                        depth += (c in '([') - (c in ')]')
                        if c == ',' and depth == 0:
                            sels.append(' '.join(cur.split())); cur = ''
                        else:
                            cur += c
                    sels.append(' '.join(cur.split()))
                    out.append((tuple(x[0] for x in stack), sels, decls))
                i = j; pre_start = j
                while stack and i >= stack[-1][1] - 1:
                    stack.pop()
                continue
            if s[i] == '}':
                if stack: stack.pop()
                i += 1; pre_start = i; continue
            i += 1
    return out


class V583(unittest.TestCase):
    def test_no_dead_quick_add_declarations(self):
        # Same proof as v578-v581: a declaration is dead when a later rule
        # with the exact same selector and at-rule context redeclares the
        # same property at equal-or-higher importance.
        rs = rules()
        killers = collections.defaultdict(list)
        for idx, (ctx, sels, decls) in enumerate(rs):
            for sel in sels:
                for di, (prop, imp) in enumerate(decls):
                    killers[(ctx, sel, prop)].append((idx, di, imp))
        dead = []
        for idx, (ctx, sels, decls) in enumerate(rs):
            if len(sels) != 1 or sels[0] not in TARGETS:
                continue
            for di, (prop, imp) in enumerate(decls):
                if any((ki > idx or (ki == idx and kd > di)) and (kimp or not imp)
                       for ki, kd, kimp in killers[(ctx, sels[0], prop)]):
                    dead.append((sels[0], ctx, prop))
        self.assertEqual(dead, [])

    def test_final_quick_add_values_kept(self):
        css = read('styles.css'); views = read('assets/styles-views.css')
        # live winners stay verbatim: beside-price 36px disc, flat no-blur
        # tap treatment, gold in-cart disc, compact new-week size and the
        # expanded touch target from ::after
        self.assertIn('.quick-add{top:auto;bottom:12px;inset-inline-end:12px;width:36px;height:36px;min-width:36px;min-height:36px;aspect-ratio:1;flex:none;border-radius:50%;border:1px solid rgba(255,255,255,.14);color:#d9d6ca;}', css)
        self.assertIn('.quick-add{background:rgba(20,20,24,.72)}', css)
        self.assertIn('.quick-add svg{width:15px;height:15px;display:block}', css)
        self.assertIn('.quick-add:focus-visible{outline:2px solid var(--gold);outline-offset:2px}', css)
        self.assertIn('-webkit-backdrop-filter:none!important;backdrop-filter:none!important;', views)
        self.assertIn('transition:transform .08s ease!important;will-change:auto!important}', views)
        self.assertIn('.quick-add:active{transform:scale(.92)!important}', views)
        self.assertIn('@media(hover:hover){.quick-add:hover{transform:none!important}}', views)
        self.assertIn('background:rgba(201,162,39,.9)!important;color:#1a1305!important;', views)
        self.assertIn('border:1px solid rgba(255,232,170,.75)!important;', views)
        self.assertIn('font-size:15px!important;line-height:1!important;', views)
        self.assertIn('.new-week.is-compact .quick-add{width:26px;height:26px;min-width:26px;min-height:26px;bottom:6px;inset-inline-end:6px}', views)
        self.assertIn('.new-week.is-compact .quick-add svg{width:11px;height:11px;transform:translate(-.5px,-.5px)}', views)
        self.assertIn('.quick-add::after{content:"";position:absolute;inset:-4px;border-radius:50%}', views)
        self.assertIn('.new-week.is-compact .quick-add::after{inset:-9px}', views)

    def test_version(self):
        self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
        self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
        self.assertIn('platodex-version',read('app.js'))
        self.assertRegex(read('assets/app-views.js'),r'assets/app\-profile\.js\?h=[0-9a-f]{16}')
        self.assertRegex(read('assets/app-views.js'),r'assets/styles\-profile\.css\?h=[0-9a-f]{16}')

if __name__ == '__main__':
    unittest.main()
