import re
import collections, pathlib, re, unittest
R = pathlib.Path(__file__).resolve().parents[1]
def read(p): return (R / p).read_text(encoding='utf-8')
TARGETS = {'.card', '.card:active', '.card:hover', '.card:hover .thumb img',
           '.card .name', '.card .sub', '.card .price', '.card .body',
           '.card .thumb', '.card .badges', '.card-wrap', '.card-wrap>.card',
           '.new-week .card', '.new-week .card .thumb', '.new-week .card .body',
           '.new-week-row .card-wrap', '.new-week.is-compact .card .name',
           '.new-week.is-compact .card .sub', '.new-week.is-compact .card .price',
           '.new-week.is-compact .card .badge', '.new-week.is-compact .card .badges',
           '.new-week.is-compact .card .price img.curIcon'}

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


class V584(unittest.TestCase):
    def test_no_dead_card_declarations(self):
        # Same proof as v578-v583: a declaration is dead when a later rule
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

    def test_final_card_values_kept(self):
        css = read('styles.css'); views = read('assets/styles-views.css')
        # live winners stay verbatim: card radius/transition, thumb ratio,
        # body padding token, name fit size and 42px box, 52px price block,
        # visible content-visibility, tap scale and compact new-week sizes
        self.assertIn('.card{border-radius:var(--r-md)}', css)
        self.assertIn('transition:transform .16s var(--ease),opacity .16s var(--ease),background-color .16s ease,color .16s ease,border-color .16s ease', css)
        self.assertIn('.card .thumb{aspect-ratio:4/3', css)
        self.assertIn('.card .body{padding:var(--s3)}', css)
        self.assertIn('content-visibility:visible;contain-intrinsic-size:none;min-width:0', css)
        self.assertIn('.card:active{transform:scale(.985)}', css)
        self.assertIn('font-size:min(15px,var(--fit,15px));line-height:1.3;', views)
        self.assertIn('height:42px;min-height:42px;max-height:42px;padding-bottom:0;', views)
        self.assertIn('.card .price{flex-direction:column;align-items:flex-start;justify-content:center;height:52px;min-height:52px;gap:4px;line-height:1.15}', views)
        self.assertIn('.new-week.is-compact .card .price{height:38px;min-height:38px;gap:3px}', views)

    def test_version(self):
        self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
        self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
        self.assertIn('platodex-version',read('app.js'))
        self.assertRegex(read('assets/app-views.js'),r'assets/app\-profile\.js\?h=[0-9a-f]{16}')
        self.assertRegex(read('assets/app-views.js'),r'assets/styles\-profile\.css\?h=[0-9a-f]{16}')

if __name__ == '__main__':
    unittest.main()
