import re
import collections, pathlib, re, unittest
R = pathlib.Path(__file__).resolve().parents[1]
FILES = ['styles.css', 'assets/styles-views.css']
TARGETS = {'.top-pill-text', 'html', '#view-catalog .resultbar', 'body', '#view-catalog .resultbar strong', '.grid', 'body:has(#installPrompt.show) #backTop', '*', '.resultbar strong', '.resultbar', '.layout', ':root'}
EXPECTED = {"((), ':root', '--glass-blur-sm')": ('14px', False), "((), ':root', '--glass-blur-md')": ('16px', False), "((), ':root', '--glass-blur-lg')": ('18px', False), "((), ':root', '--glass-blur-xl')": ('20px', False), "((), ':root', '--glass-blur-2xl')": ('24px', False), "((), ':root', '--glass-blur-hero')": ('28px', False), "((), ':root', '--bg')": ('#0a0a0c', False), "((), ':root', '--bg2')": ('#131318', False), "((), ':root', '--card')": ('#16161c', False), "((), ':root', '--card2')": ('#1c1c23', False), "((), ':root', '--line')": ('#2a2a33', False), "((), ':root', '--text')": ('#ececec', False), "((), ':root', '--muted')": ('#a3a3ad', False), "((), ':root', '--gold')": ('#b8a15a', False), "((), ':root', '--gold2')": ('#d8c690', False), "((), ':root', '--accent')": ('#8a8a93', False), "((), ':root', '--red')": ('#c8102e', False), "((), ':root', '--radius')": ('13px', False), "((), '*', 'box-sizing')": ('border-box', False), "((), 'html', 'scroll-behavior')": ('auto', False), "((), 'html', '-webkit-text-size-adjust')": ('100%', False), "((), 'html', 'text-size-adjust')": ('100%', False), "((), 'body', 'margin')": ('0', False), "((), 'body', 'background')": ('var(--bg)', False), "((), 'body', 'color')": ('var(--text)', False), "((), 'body', 'font')": ('15px/1.55 Inter,Vazirmatn,system-ui,sans-serif', False), "((), '.layout', 'display')": ('grid', False), "((), '.layout', 'grid-template-columns')": ('272px minmax(0,1fr)', False), "((), '.layout', 'gap')": ('var(--s4)', False), "((), '.layout', 'max-width')": ('1600px', False), "((), '.layout', 'margin')": ('0 auto', False), "((), '.layout', 'padding')": ('var(--s4)', False), "((), '.resultbar', 'display')": ('flex', False), "((), '.resultbar', 'gap')": ('12px', False), "((), '.resultbar', 'align-items')": ('baseline', False), "((), '.resultbar', 'flex-wrap')": ('wrap', False), "((), '.resultbar', 'margin')": ('0 0 var(--s3)', False), "((), '.resultbar strong', 'font-size')": ('var(--fs-lg)', False), "((), '.grid', 'display')": ('grid', False), "((), '.grid', 'grid-template-columns')": ('repeat(auto-fill,minmax(168px,1fr))', False), "((), '.grid', 'gap')": ('var(--s3)', False), "(('@media(max-width:860px)',), '.layout', 'grid-template-columns')": ('1fr', False), "(('@media(max-width:860px)',), '.layout', 'padding')": ('var(--s3)', False), "(('@media(max-width:860px)',), '.grid', 'grid-template-columns')": ('repeat(2,minmax(0,1fr))', True), "(('@media(max-width:860px)',), '.grid', 'gap')": ('8px', False), "(('@media(prefers-reduced-motion:reduce)',), '*', 'transition')": ('none', True), "(('@media(prefers-reduced-motion:reduce)',), '*', 'animation')": ('none', True), "(('@media(max-width:860px)',), 'html', 'overflow-x')": ('hidden', False), "(('@media(max-width:860px)',), 'body', 'overflow-x')": ('hidden', False), "(('@media(max-width:860px)',), '.layout', 'display')": ('block', False), "(('@media(prefers-reduced-motion:reduce)',), '*', 'scroll-behavior')": ('auto', True), "((), ':root', '--s1')": ('5px', False), "((), ':root', '--s2')": ('8px', False), "((), ':root', '--s3')": ('13px', False), "((), ':root', '--s4')": ('21px', False), "((), ':root', '--s5')": ('34px', False), "((), ':root', '--s6')": ('55px', False), "((), ':root', '--fs-xs')": ('12px', False), "((), ':root', '--fs-sm')": ('13px', False), "((), ':root', '--fs-base')": ('16px', False), "((), ':root', '--fs-lg')": ('21px', False), "((), ':root', '--fs-xl')": ('34px', False), "((), ':root', '--icon-sm')": ('13px', False), "((), ':root', '--icon')": ('21px', False), "((), ':root', '--icon-lg')": ('34px', False), "((), ':root', '--r-sm')": ('8px', False), "((), ':root', '--r-md')": ('13px', False), "((), ':root', '--r-lg')": ('21px', False), "((), 'body', 'font-size')": ('var(--fs-base)', False), "((), 'body', 'line-height')": ('1.55', False), "((), 'html', 'overflow-x')": ('clip', True), "((), 'body', 'overflow-x')": ('clip', True), "((), '.grid', 'align-items')": ('stretch', False), "((), ':root', '--ease')": ('cubic-bezier(.22,1,.36,1)', False), "((), ':root', '--ease-out')": ('cubic-bezier(.16,1,.3,1)', False), "(('@media(prefers-reduced-motion:reduce)',), 'html', 'scroll-behavior')": ('auto', True), "((), 'body', 'padding-bottom')": ('env(safe-area-inset-bottom)', False), "((), '.grid', 'padding-bottom')": ('76px', False), "((), '*', '-webkit-tap-highlight-color')": ('transparent', False), "((), 'html', 'scrollbar-gutter')": ('stable', False), "((), '.resultbar', 'min-width')": ('0', False), "(('@media(max-width:420px)',), '.layout', 'padding')": ('10px', False), "(('@media(prefers-reduced-motion:reduce)',), '*', 'animation-duration')": ('.01ms', True), "(('@media(prefers-reduced-motion:reduce)',), '*', 'animation-iteration-count')": ('1', True), "(('@media(prefers-reduced-motion:reduce)',), '*', 'transition-duration')": ('.01ms', True), "((), '.layout', 'min-height')": ('calc(100vh - 150px)', False), "((), 'body', 'font-synthesis-weight')": ('none', False), "(('@media(max-width:700px)',), '#view-catalog .resultbar', 'flex-wrap')": ('nowrap', False), "(('@media(max-width:700px)',), '#view-catalog .resultbar', 'gap')": ('8px', False), "(('@media(max-width:700px)',), '#view-catalog .resultbar', 'align-items')": ('center', False), "(('@media(max-width:700px)',), '#view-catalog .resultbar strong', 'white-space')": ('nowrap', False), "(('@media(max-width:700px)',), '#view-catalog .resultbar strong', 'font-size')": ('17px', False), "((), '#view-catalog .resultbar', 'min-height')": ('36px', False), "((), '.top-pill-text', 'position')": ('absolute', False), "((), '.top-pill-text', 'inset')": ('auto', False), "((), '.top-pill-text', 'z-index')": ('0', False), "((), '.top-pill-text', 'pointer-events')": ('none', False), "(('@media(forced-colors:active)',), '.top-pill-text', 'display')": ('none', True), "(('@media(max-width:560px)',), '#view-catalog .resultbar', 'flex-wrap')": ('wrap', False), "(('@media(max-width:560px)',), '#view-catalog .resultbar', 'min-height')": ('67px', False), "((), '.top-pill-text', 'left')": ('0', False), "((), '.top-pill-text', 'top')": ('0', False), "((), '.top-pill-text', 'overflow')": ('hidden', False), "((), '.top-pill-text', 'border-radius')": ('0', False), "((), '.top-pill-text', 'transform-origin')": ('0 0', False), "((), '.top-pill-text', 'will-change')": ('clip-path', False), "((), '#view-catalog .resultbar', 'display')": ('flex', False), "((), '#view-catalog .resultbar', 'flex-wrap')": ('nowrap', False), "((), '#view-catalog .resultbar', 'align-items')": ('center', False), "((), '#view-catalog .resultbar', 'gap')": ('12px', False), "((), '#view-catalog .resultbar', 'margin')": ('2px 0 12px', False), "((), '#view-catalog .resultbar strong', 'flex')": ('none', False), "((), '#view-catalog .resultbar strong', 'white-space')": ('nowrap', False), "((), '#view-catalog .resultbar strong', 'line-height')": ('1.2', False), "(('@media(max-width:700px)',), '#view-catalog .resultbar', 'min-height')": ('36px', False), "(('@media(max-width:380px)',), '#view-catalog .resultbar strong', 'font-size')": ('16px', False), "(('@media(min-width:561px) and (max-width:700px)',), '.grid', 'grid-template-columns')": ('repeat(3,minmax(0,1fr))', True), "(('@media(min-width:701px) and (max-width:860px)',), '.grid', 'grid-template-columns')": ('repeat(4,minmax(0,1fr))', True), "((), '.top-pill-text', 'background')": ('#F3F5F9', False), "((), '.top-pill-text', 'transform')": ('none', True), "(('@media print',), '.top-pill-text', 'display')": ('none', True), "((), 'body:has(#installPrompt.show) #backTop', 'bottom')": ('calc(96px + env(safe-area-inset-bottom))', False)}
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

class V591(unittest.TestCase):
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
