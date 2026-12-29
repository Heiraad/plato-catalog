import re
import collections, pathlib, re, unittest
R = pathlib.Path(__file__).resolve().parents[1]
def read(p): return (R / p).read_text(encoding='utf-8')
TARGETS = {'.topbar .brand', '.topbar .brand>div', '.topbar .brand h1',
           '.brand h1', '.brandLogo', '.topbar .tabs::before',
           '.topbar .tab[data-view="catalog"]',
           '.topbar .tab[data-view="profile"]',
           'html[data-liquid-glass="on"] .topbar #langBtn'}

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


class V581(unittest.TestCase):
    def test_no_dead_topbar_brand_langbtn_declarations(self):
        # Same proof as v578-v580: a declaration is dead when a later rule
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

    def test_final_topbar_brand_langbtn_values_kept(self):
        css = read('styles.css'); views = read('assets/styles-views.css')
        # live winners for brand/logo/tabs-pseudo/lang pill stay verbatim
        self.assertIn('.brand h1{background:none!important;color:var(--text)!important}', views)
        self.assertIn('.brand h1{letter-spacing:.01em!important}', views)
        self.assertIn('.topbar .brand h1{font-size:29px!important}', views)
        self.assertIn('.brandLogo{width:var(--s6);height:var(--s6);}', css)
        self.assertIn('.brandLogo{background:transparent!important;border-radius:0!important}', views)
        self.assertIn('.topbar .tabs::before{display:none!important;content:none!important}', views)
        self.assertIn('.topbar .tab[data-view="profile"]{flex:1.45 1 0!important;min-width:0!important}', css)
        # liquid-glass lang pill winners live in the grouped v334 rule and
        # the v451 final guard, not the removed single-selector blocks
        self.assertIn('html[data-liquid-glass="on"] .topbar #langBtn,\nhtml[data-liquid-glass="on"] .topbar .topbar-cart,\nhtml[data-liquid-glass="on"] .topbar #filterBtn{\n background:linear-gradient(135deg,rgba(255,255,255,.18)', views)
        self.assertIn('-webkit-backdrop-filter:none!important;backdrop-filter:none!important}', views)

    def test_version(self):
        self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
        self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
        self.assertIn('platodex-version',read('app.js'))
        self.assertRegex(read('assets/app-views.js'),r'assets/app\-profile\.js\?h=[0-9a-f]{16}')
        self.assertRegex(read('assets/app-views.js'),r'assets/styles\-profile\.css\?h=[0-9a-f]{16}')

if __name__ == '__main__':
    unittest.main()
