import re
import collections, pathlib, re, unittest
R = pathlib.Path(__file__).resolve().parents[1]
FILES = ['assets/styles-profile.css']
TARGETS = {'body.pb-compact .pb2-picker-tools', '.pb2-picker-tools', 'body.pb-compact .pb-bar .pb2-picker-tools', 'body.pb-compact .pb2-picker-tools.search-open', 'body.pb-compact #view-profile .pb-bar .pb2-picker-tools.search-open'}
EXPECTED = {"((), '.pb2-picker-tools', 'position')": ('sticky', False), "((), '.pb2-picker-tools', 'z-index')": ('33', False), "((), '.pb2-picker-tools', 'margin')": ('-21px -21px 0', False), "((), '.pb2-picker-tools', 'padding')": ('14px 21px 10px', False), "((), '.pb2-picker-tools', 'background')": ('rgba(14,14,18,.82)', True), "((), '.pb2-picker-tools', '-webkit-backdrop-filter')": ('blur(var(--glass-blur-lg,18px)) saturate(160%)', False), "((), '.pb2-picker-tools', 'backdrop-filter')": ('blur(var(--glass-blur-lg,18px)) saturate(160%)', False), "((), '.pb2-picker-tools', 'border-bottom')": ('1px solid rgba(255,255,255,.10)', False), "((), '.pb2-picker-tools', 'border-radius')": ('21px 21px 18px 18px', False), "((), '.pb2-picker-tools', 'box-shadow')": ('0 14px 28px rgba(0,0,0,.35)', False), "(('@media(min-width:861px)',), '.pb2-picker-tools', 'top')": ('calc(82px + var(--pb-tabs-h,50px) + 8px)', False), "(('@media(max-width:860px)',), '.pb2-picker-tools', 'top')": ('calc(var(--pb-preview-h,352px) + 13px + var(--pb-tabs-h,92px) + 8px)', False), "(('@media(max-width:860px)',), '.pb2-picker-tools', 'margin')": ('-14px -14px 0', False), "(('@media(max-width:860px)',), '.pb2-picker-tools', 'padding')": ('10px 14px 8px', False), "(('@media(max-width:860px)',), '.pb2-picker-tools', 'flex-wrap')": ('nowrap', False), "(('@media(max-width:860px)',), '.pb2-picker-tools', 'gap')": ('6px', False), "(('@media(max-width:1100px) and (max-height:560px)',), '.pb2-picker-tools', 'position')": ('static', False), "(('@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px)))',), '.pb2-picker-tools', 'background')": ('rgba(14,14,18,.94)', True), "(('@media(prefers-reduced-transparency:reduce)',), '.pb2-picker-tools', 'background')": ('#0e0e12', True), "(('@media(prefers-reduced-transparency:reduce)',), '.pb2-picker-tools', '-webkit-backdrop-filter')": ('none', False), "(('@media(prefers-reduced-transparency:reduce)',), '.pb2-picker-tools', 'backdrop-filter')": ('none', False), "((), '.pb2-picker-tools', 'box-sizing')": ('border-box', False), "((), '.pb2-picker-tools', 'min-width')": ('0', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools', 'top')": ('var(--pb-preview-h,340px)', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools', 'z-index')": ('36', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools', 'width')": ('148px', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools', 'height')": ('56px', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools', 'margin-inline-start')": ('auto', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools', 'margin-inline-end')": ('0', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools', 'margin-top')": ('-80px', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools', 'padding')": ('7px 6px', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools', 'background')": ('transparent', True), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools', '-webkit-backdrop-filter')": ('none', True), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools', 'backdrop-filter')": ('none', True), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools', 'border')": ('0', True), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools', 'box-shadow')": ('none', True), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools', 'border-radius')": ('0', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools', 'gap')": ('6px', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools', 'flex-wrap')": ('nowrap', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools', 'align-items')": ('center', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools', 'box-sizing')": ('border-box', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools.search-open', 'width')": ('100%', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools.search-open', 'margin-inline-start')": ('0', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools.search-open', 'margin-inline-end')": ('0', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools.search-open', 'padding')": ('2px 6px', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools.search-open', 'height')": ('48px', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools.search-open', 'background')": ('transparent', True), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools.search-open', '-webkit-backdrop-filter')": ('blur(var(--glass-blur-lg,18px)) saturate(160%)', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools.search-open', 'backdrop-filter')": ('blur(var(--glass-blur-lg,18px)) saturate(160%)', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools.search-open', 'border')": ('1px solid rgba(255,255,255,.16)', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools.search-open', 'border-radius')": ('14px', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools.search-open', 'box-sizing')": ('border-box', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools', 'border-inline-start')": ('0', True), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools', 'border-start-start-radius')": ('0', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools', 'border-end-start-radius')": ('0', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools.search-open', 'border-inline-start')": ('0', True), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools', 'transform')": ('translateX(15px)', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools.search-open', 'transform')": ('none', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools', 'background-image')": ('linear-gradient(rgba(255,255,255,.10),rgba(255,255,255,.10))', True), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools', 'background-size')": ('1px calc(100% - 16px)', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools', 'background-position')": ('left center', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb2-picker-tools', 'background-repeat')": ('no-repeat', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb-bar .pb2-picker-tools', 'position')": ('static', True), "(('@media(max-width:860px)',), 'body.pb-compact .pb-bar .pb2-picker-tools', 'transform')": ('none', True), "(('@media(max-width:860px)',), 'body.pb-compact .pb-bar .pb2-picker-tools', 'flex')": ('0 0 auto', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb-bar .pb2-picker-tools', 'width')": ('fit-content', True), "(('@media(max-width:860px)',), 'body.pb-compact .pb-bar .pb2-picker-tools', 'height')": ('48px', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb-bar .pb2-picker-tools', 'margin')": ('0', True), "(('@media(max-width:860px)',), 'body.pb-compact .pb-bar .pb2-picker-tools', 'padding')": ('4px 2px 4px 8px', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb-bar .pb2-picker-tools', 'gap')": ('6px', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb-bar .pb2-picker-tools', 'box-sizing')": ('border-box', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb-bar .pb2-picker-tools', 'align-items')": ('center', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb-bar .pb2-picker-tools', 'flex-wrap')": ('nowrap', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb-bar .pb2-picker-tools', 'background')": ('transparent', True), "(('@media(max-width:860px)',), 'body.pb-compact .pb-bar .pb2-picker-tools', 'background-image')": ('none', True), "(('@media(max-width:860px)',), 'body.pb-compact .pb-bar .pb2-picker-tools', 'border')": ('0', True), "(('@media(max-width:860px)',), 'body.pb-compact .pb-bar .pb2-picker-tools', 'border-radius')": ('0', False), "(('@media(max-width:860px)',), 'body.pb-compact .pb-bar .pb2-picker-tools', 'box-shadow')": ('none', True), "(('@media(max-width:860px)',), 'body.pb-compact .pb-bar .pb2-picker-tools', '-webkit-backdrop-filter')": ('none', True), "(('@media(max-width:860px)',), 'body.pb-compact .pb-bar .pb2-picker-tools', 'backdrop-filter')": ('none', True), "(('@media(max-width:860px)',), 'body.pb-compact .pb-bar .pb2-picker-tools', 'border-inline-start')": ('1px solid rgba(255,255,255,.10)', True), "(('@media(max-width:860px)',), 'body.pb-compact .pb-bar .pb2-picker-tools', 'padding-block')": ('3px', True), "(('@media(max-width:860px)',), 'body.pb-compact #view-profile .pb-bar .pb2-picker-tools.search-open', 'flex')": ('1 1 auto', True), "(('@media(max-width:860px)',), 'body.pb-compact #view-profile .pb-bar .pb2-picker-tools.search-open', 'width')": ('auto', True), "(('@media(max-width:860px)',), 'body.pb-compact #view-profile .pb-bar .pb2-picker-tools.search-open', 'min-width')": ('0', True)}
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

class V600(unittest.TestCase):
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
