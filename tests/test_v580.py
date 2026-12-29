import re
import collections, pathlib, re, unittest
R = pathlib.Path(__file__).resolve().parents[1]
def read(p): return (R / p).read_text(encoding='utf-8')
TARGETS = {'.topbar .searchwrap', '.topbar #search', '.topbar #filterBtn',
           '.topbar-cart', '.topbar-cart .cart-count', '.topbar-cart svg'}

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

class V580(unittest.TestCase):
    def test_no_dead_topbar_search_cart_declarations(self):
        # Same proof as v578/v579: a declaration is dead when a later rule with
        # the exact same selector and at-rule context redeclares the same
        # property at equal-or-higher importance.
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

    def test_final_topbar_search_cart_values_kept(self):
        css = read('styles.css'); views = read('assets/styles-views.css')
        # live winners for search/filter/cart stay verbatim
        self.assertIn('.topbar .searchwrap{grid-area:search!important;min-width:0!important;width:100%!important}', css)
        self.assertIn('background-color:rgba(255,255,255,.06)!important', views)
        self.assertIn('.topbar-cart{width:40px!important;min-width:40px!important}', views)
        self.assertIn('.topbar-cart .cart-count{top:-2px;inset-inline-end:-2px}', views)
        self.assertIn('.topbar-cart svg{width:19px;height:19px;transform:translate(-1px,-.5px)!important}', views)
        self.assertIn('.topbar #filterBtn{width:88px!important;height:44px!important', css)

    def test_version(self):
        self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
        self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
        self.assertIn('platodex-version',read('app.js'))
        self.assertRegex(read('assets/app-views.js'),r'assets/app\-profile\.js\?h=[0-9a-f]{16}')
        self.assertRegex(read('assets/app-views.js'),r'assets/styles\-profile\.css\?h=[0-9a-f]{16}')

if __name__ == '__main__':
    unittest.main()
