import re
import collections, pathlib, re, unittest
R = pathlib.Path(__file__).resolve().parents[1]
FILES = ['styles.css', 'assets/styles-views.css']
TARGETS = {'.pb2-colors', '#pbColorName', '#view-profile .pb2-stars', '.pb2-skin-pop .pb2-starskin-btn', '#pbStarSkinPop', '#view-profile .pb2-starskin-img', '.pb2-color.active', '#pbColorSearch', '.pb2-color', '.pb2-color-grid', '.pb2-star-btn'}
EXPECTED = {"((), '.pb2-skin-pop .pb2-starskin-btn', 'position')": ('relative', False), "((), '#pbColorName', 'flex')": ('1', False), "((), '#pbColorName', 'overflow')": ('hidden', False), "((), '#pbColorName', 'text-overflow')": ('ellipsis', False), "((), '#pbColorName', 'white-space')": ('nowrap', False), "((), '.pb2-star-btn', 'background')": ('#16161a', False), "((), '.pb2-star-btn', 'border')": ('1px solid #2a2a30', False), "((), '.pb2-star-btn', 'color')": ('#ffcf3f', False), "((), '.pb2-star-btn', 'border-radius')": ('999px', False), "((), '.pb2-star-btn', 'padding')": ('4px 2px', False), "((), '.pb2-star-btn', 'cursor')": ('pointer', False), "((), '.pb2-star-btn', 'font-size')": ('14px', False), "((), '.pb2-star-btn', 'min-height')": ('44px', False), "((), '.pb2-colors', 'display')": ('block', False), "((), '.pb2-colors', 'gap')": ('8px', False), "((), '.pb2-colors', 'flex-wrap')": ('wrap', False), "((), '.pb2-colors', 'max-height')": ('none', False), "((), '.pb2-colors', 'overflow')": ('visible', False), "((), '.pb2-colors', 'padding')": ('0', False), "((), '.pb2-color', 'width')": ('auto', False), "((), '.pb2-color', 'height')": ('auto', False), "((), '.pb2-color', 'border-radius')": ('14px', False), "((), '.pb2-color', 'border')": ('1px solid #232329', False), "((), '.pb2-color', 'cursor')": ('pointer', False), "((), '.pb2-color', 'padding')": ('10px 5px 8px', False), "((), '.pb2-color.active', 'outline')": ('none', False), "((), '.pb2-color.active', 'outline-offset')": ('2px', False), "((), '.pb2-star-btn', 'letter-spacing')": ('0', False), "((), '.pb2-star-btn', 'white-space')": ('nowrap', False), "((), '.pb2-star-btn', 'overflow')": ('visible', False), "((), '#pbColorName', 'font-weight')": ('700', False), "((), '.pb2-colors', 'grid-template-columns')": ('repeat(auto-fill,minmax(40px,1fr))', False), "((), '.pb2-colors', 'justify-content')": ('start', False), "((), '.pb2-colors', 'width')": ('100%', False), "((), '.pb2-colors', 'box-sizing')": ('border-box', False), "((), '.pb2-colors', 'overflow-y')": ('auto', False), "((), '.pb2-colors', 'overflow-x')": ('hidden', False), "((), '.pb2-color', 'max-width')": ('none', False), "((), '.pb2-color', 'aspect-ratio')": ('auto', False), "((), '.pb2-color', 'justify-self')": ('stretch', False), "((), '.pb2-color', 'box-sizing')": ('border-box', False), "((), '.pb2-star-btn', 'display')": ('grid', False), "((), '.pb2-star-btn', 'place-items')": ('center', False), "((), '.pb2-star-btn', 'height')": ('48px', False), "((), '.pb2-star-btn', 'font-weight')": ('800', False), "((), '.pb2-color-grid', 'display')": ('grid', False), "((), '.pb2-color-grid', 'grid-template-columns')": ('repeat(4,minmax(0,1fr))', False), "((), '.pb2-color-grid', 'gap')": ('8px', False), "((), '.pb2-color', 'min-height')": ('74px', False), "((), '.pb2-color', 'display')": ('grid', False), "((), '.pb2-color', 'justify-items')": ('center', False), "((), '.pb2-color', 'align-content')": ('start', False), "((), '.pb2-color', 'gap')": ('7px', False), "((), '.pb2-color', 'background')": ('#111114', False), "((), '.pb2-color.active', 'border-color')": ('var(--gold2)', False), "((), '.pb2-color.active', 'box-shadow')": ('0 0 0 2px #c9a22766', False), "(('@media(max-width:420px)',), '.pb2-color-grid', 'grid-template-columns')": ('repeat(4,minmax(0,1fr))', False), "(('@media(max-width:420px)',), '.pb2-color', 'min-height')": ('70px', False), "(('@media(max-width:420px)',), '.pb2-color', 'padding')": ('9px 3px 7px', False), "((), '.pb2-color', 'min-width')": ('0', False), "(('@media(min-width:861px)',), '.pb2-color-grid', 'grid-template-columns')": ('repeat(auto-fill,minmax(72px,1fr))', False), "((), '#view-profile .pb2-stars', 'gap')": ('0.25cqw', True), "((), '#view-profile .pb2-starskin-img', 'width')": ('4.75cqw', True), "((), '#view-profile .pb2-starskin-img', 'height')": ('4.75cqw', True), "((), '#view-profile .pb2-stars', 'margin-inline-start')": ('1cqw', True), "((), '#view-profile .pb2-starskin-img', 'margin')": ('0', True), "((), '#view-profile .pb2-stars', 'align-items')": ('center', True), "((), '.pb2-skin-pop .pb2-starskin-btn', 'width')": ('100%', False), "((), '.pb2-skin-pop .pb2-starskin-btn', 'justify-content')": ('flex-start', False), "((), '.pb2-skin-pop .pb2-starskin-btn', 'border-radius')": ('14px', False), "((), '.pb2-skin-pop .pb2-starskin-btn', 'padding')": ('5px 12px', False), "((), '.pb2-skin-pop .pb2-starskin-btn', 'font-size')": ('13px', False), "((), '#pbStarSkinPop', 'max-height')": ('none', True), "((), '#pbStarSkinPop', 'overflow-y')": ('auto', False), "((), '#pbStarSkinPop', 'overflow-x')": ('hidden', False), "((), '#pbStarSkinPop', 'overscroll-behavior')": ('auto', False), "((), '#pbStarSkinPop', '-webkit-overflow-scrolling')": ('touch', False), "((), '#pbStarSkinPop', 'touch-action')": ('pan-y', False), "((), '#pbStarSkinPop', 'scrollbar-width')": ('thin', False), "((), '#pbStarSkinPop', 'scrollbar-color')": ('#3a3a42 transparent', False), "((), '.pb2-star-btn', 'transition')": ('transform .16s var(--ease),opacity .16s var(--ease),background-color .16s ease,color .16s ease,border-color .16s ease', False), "((), '.pb2-color', 'transition')": ('transform .16s var(--ease),opacity .16s var(--ease),background-color .16s ease,color .16s ease,border-color .16s ease', False), "((), '#pbColorSearch', 'position')": ('sticky', False), "((), '#pbColorSearch', 'top')": ('0', False), "((), '#pbColorSearch', 'z-index')": ('3', False), "((), '#pbColorSearch', 'background')": ('#111114', True), "((), '#pbColorSearch', 'background-image')": ('url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'16\' height=\'16\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%23a8a8b3\' stroke-width=\'2.2\' stroke-linecap=\'round\'%3E%3Ccircle cx=\'11\' cy=\'11\' r=\'7\'/%3E%3Cpath d=\'m21 21-4.3-4.3\'/%3E%3C/svg%3E")', False), "((), '#pbColorSearch', 'background-repeat')": ('no-repeat', False), "((), '#pbColorSearch', 'background-position')": ('left 12px center', False), "((), '#pbColorSearch', 'padding-inline-start')": ('36px', True), "((), '#pbStarSkinPop', 'overflow')": ('visible', True), "((), '#pbStarSkinPop', '-webkit-mask-image')": ('none', True), "((), '#pbStarSkinPop', 'mask-image')": ('none', True), "((), '.pb2-skin-pop .pb2-starskin-btn', 'min-height')": ('40px', False), "((), '.pb2-skin-pop .pb2-starskin-btn', 'height')": ('40px', False), "((), '#pbColorSearch', 'box-shadow')": ('0 -14px 0 #0a0a0c,0 10px 0 #0a0a0c', False), "(('@media(prefers-reduced-motion:reduce)',), '#pbStarSkinPop', 'animation')": ('none', True), "(('@media(hover:hover)',), '.pb2-color', 'transition')": ('transform .25s cubic-bezier(.22,1,.36,1),border-color .25s ease,box-shadow .25s ease,background-color .25s ease', False), "(('@media(hover:hover)',), '.pb2-star-btn', 'transition')": ('transform .25s cubic-bezier(.22,1,.36,1),border-color .25s ease,box-shadow .25s ease,background-color .25s ease', False), "((), '.pb2-color.active', 'transition')": ('border-color .3s ease,box-shadow .3s ease,background-color .3s ease,transform .25s cubic-bezier(.22,1,.36,1)', False), "((), '#pbColorSearch', 'transition')": ('border-color .3s ease,box-shadow .3s ease', False), "(('@media(prefers-reduced-motion:reduce)',), '#pbStarSkinPop', 'transition')": ('none', True), "(('@media(max-width:700px)',), '#pbColorSearch', 'font-size')": ('16px', True)}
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

class V596(unittest.TestCase):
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
