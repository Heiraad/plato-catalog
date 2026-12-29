import re
import collections, pathlib, re, unittest
R = pathlib.Path(__file__).resolve().parents[1]
FILES = ['assets/styles-profile.css']
TARGETS = {'#view-profile .pb2-name-row', '#view-profile .pb2-banner', '#pbColorPop .pb2-color.active .pb2-color-dot', '#view-profile .pb2-stars.pb2-stars-animating', '.pb2-panel:not([hidden])', '#view-profile .pb2-avatarImg', '#clearProfile', '#view-profile .pb2-starskin-img', '#view-profile .pb2-frame', '#view-profile .pb2-preview-wrap', '.pb2-identity-tools', '.pb2-item-name', '#pbSummary .pb2-summary-remove::after', '.pb2-setvalue-pill', '#view-profile .pb2-stars'}
EXPECTED = {"((), '.pb2-identity-tools', 'display')": ('grid', True), "((), '.pb2-identity-tools', 'grid-template-columns')": ('1fr', True), "((), '.pb2-identity-tools', 'gap')": ('8px', True), "(('@media(min-width:861px)',), '#view-profile .pb2-preview-wrap', 'top')": ('82px', True), "(('@media(max-width:860px)',), '#view-profile .pb2-preview-wrap', 'top')": ('0', True), "(('@media(max-width:860px)',), '#view-profile .pb2-preview-wrap', 'width')": ('100%', True), "((), '#view-profile .pb2-name-row', 'flex-wrap')": ('nowrap', True), "((), '#view-profile .pb2-stars', 'flex')": ('none', False), "((), '.pb2-panel:not([hidden])', 'animation')": ('panelIn175 .26s cubic-bezier(.22,1,.36,1) both', True), "((), '#view-profile .pb2-frame', 'filter')": ('drop-shadow(0 0 14px rgba(255,255,255,.16))', True), "((), '#view-profile .pb2-starskin-img', 'background')": ('transparent', True), "((), '#view-profile .pb2-starskin-img', 'border-radius')": ('0', False), "((), '#view-profile .pb2-starskin-img', 'box-shadow')": ('none', True), "(('@media(max-width:860px)',), '#view-profile .pb2-preview-wrap', 'max-width')": ('100%', True), "(('@media(max-width:860px)',), '#view-profile .pb2-preview-wrap', 'padding-top')": ('8px', False), "(('@media(max-width:860px)',), '#view-profile .pb2-preview-wrap', 'background')": ('var(--bg)', False), "(('@media(max-width:860px)',), '#view-profile .pb2-preview-wrap', 'box-shadow')": ('-14px 0 0 0 var(--bg),14px 0 0 0 var(--bg)', False), "((), '.pb2-setvalue-pill', 'max-width')": ('calc(100% - 20px)', False), "((), '.pb2-setvalue-pill', 'overflow')": ('visible', False), "((), '.pb2-setvalue-pill', 'text-overflow')": ('clip', False), "((), '.pb2-item-name', 'line-height')": ('1.3', False), "((), '.pb2-item-name', 'height')": ('36px', False), "((), '.pb2-item-name', 'min-height')": ('36px', False), "((), '.pb2-item-name', 'padding-bottom')": ('0', False), "((), '.pb2-item-name', 'max-height')": ('36px', False), "((), '.pb2-item-name', 'overflow')": ('hidden', False), "((), '.pb2-item-name', 'font-size')": ('min(12px,var(--fit,12px))', False), "((), '.pb2-item-name', '-webkit-line-clamp')": ('3', False), "((), '.pb2-item-name', 'overflow-wrap')": ('anywhere', False), "((), '.pb2-setvalue-pill', 'transition')": ('background-color .35s ease,border-color .35s ease,box-shadow .35s ease', False), "((), '.pb2-setvalue-pill', 'background')": ('rgba(5,6,10,.62)', True), "((), '.pb2-setvalue-pill', '-webkit-backdrop-filter')": ('blur(var(--glass-blur-md,16px)) saturate(1.6)', False), "((), '.pb2-setvalue-pill', 'backdrop-filter')": ('blur(var(--glass-blur-md,16px)) saturate(1.6)', False), "((), '.pb2-setvalue-pill', 'border')": ('1px solid rgba(255,255,255,.30)', False), "((), '.pb2-setvalue-pill', 'box-shadow')": ('inset 0 1px 0 rgba(255,255,255,.28),0 6px 18px rgba(0,0,0,.28)', False), "((), '.pb2-setvalue-pill', 'color')": ('#fff', False), "((), '.pb2-setvalue-pill', 'text-shadow')": ('0 1px 6px rgba(0,0,0,.55)', False), "((), '.pb2-setvalue-pill', 'padding')": ('6px 10px', False), "((), '.pb2-setvalue-pill', 'line-height')": ('1', False), "(('@media(forced-colors:active)',), '.pb2-setvalue-pill', 'background')": ('Canvas', False), "(('@media(forced-colors:active)',), '.pb2-setvalue-pill', 'color')": ('CanvasText', False), "(('@media(forced-colors:active)',), '.pb2-setvalue-pill', 'border-color')": ('CanvasText', False), "(('@media(forced-colors:active)',), '.pb2-setvalue-pill', '-webkit-backdrop-filter')": ('none', False), "(('@media(forced-colors:active)',), '.pb2-setvalue-pill', 'backdrop-filter')": ('none', False), "(('@media(forced-colors:active)',), '.pb2-setvalue-pill', 'text-shadow')": ('none', False), "(('@media(prefers-reduced-motion:reduce)',), '.pb2-setvalue-pill', 'transition')": ('none', True), "((), '#view-profile .pb2-stars', 'position')": ('relative', False), "((), '#view-profile .pb2-stars.pb2-stars-animating', 'overflow')": ('visible', True), "((), '#view-profile .pb2-stars.pb2-stars-animating', 'will-change')": ('auto', False), "((), '#view-profile .pb2-starskin-img', 'flex')": ('none', False), "((), '#view-profile .pb2-starskin-img', 'transition')": ('opacity .32s ease,transform .32s cubic-bezier(.22,1,.36,1)', False), "((), '#view-profile .pb2-starskin-img', 'transition-delay')": ('var(--d,0ms)', False), "((), '#view-profile .pb2-starskin-img', 'transform-origin')": ('center', False), "(('@media(prefers-reduced-motion:reduce)',), '#view-profile .pb2-starskin-img', 'transition')": ('none', True), "((), '#view-profile .pb2-name-row', 'isolation')": ('isolate', False), "((), '#view-profile .pb2-stars', '--pb-star-size')": ('4.75cqw', False), "((), '#view-profile .pb2-stars', '--pb-star-gap')": ('.25cqw', False), "((), '#view-profile .pb2-stars', 'width')": ('calc(var(--pb-star-size)*5 + var(--pb-star-gap)*4)', False), "((), '#view-profile .pb2-stars', 'height')": ('var(--pb-star-size)', False), "((), '#view-profile .pb2-stars', 'overflow')": ('visible', True), "((), '#view-profile .pb2-starskin-img', 'width')": ('var(--pb-star-size)', True), "((), '#view-profile .pb2-starskin-img', 'height')": ('var(--pb-star-size)', True), "((), '#view-profile .pb2-name-row', 'overflow')": ('visible', False), "(('@media(min-width:561px) and (max-width:860px)',), '#view-profile .pb2-preview-wrap', 'width')": ('100%', True), "(('@media(min-width:561px) and (max-width:860px)',), '#view-profile .pb2-preview-wrap', 'max-width')": ('520px', True), "(('@media(min-width:561px) and (max-width:860px)',), '#view-profile .pb2-preview-wrap', 'margin-inline')": ('auto', True), "(('@media(max-height:500px) and (max-width:860px)',), '#view-profile .pb2-preview-wrap', 'width')": ('min(300px,100%)', True), "(('@media(max-height:500px) and (max-width:860px)',), '#view-profile .pb2-preview-wrap', 'margin-inline')": ('auto', True), "((), '#pbColorPop .pb2-color.active .pb2-color-dot', 'transform')": ('scale(1.18)', False), "((), '.pb2-setvalue-pill', 'gap')": ('4px', False), "((), '.pb2-setvalue-pill', 'font-size')": ('clamp(9.5px,2.9vw,12px)', False), "((), '.pb2-setvalue-pill', 'letter-spacing')": ('-.01em', False), "((), '#pbColorPop .pb2-color.active .pb2-color-dot', 'box-shadow')": ('0 0 0 1.5px rgba(238,214,136,.55),0 4px 12px rgba(0,0,0,.35)', False), "((), '#view-profile .pb2-frame', 'width')": ('37.52cqw', True), "((), '#view-profile .pb2-frame', 'height')": ('37.52cqw', True), "((), '#view-profile .pb2-frame', 'margin-top')": ('-13.64cqw', True), "((), '#view-profile .pb2-frame', 'margin-bottom')": ('0.31cqw', True), "((), '#view-profile .pb2-frame', 'max-width')": ('100%', False), "((), '#view-profile .pb2-avatarImg', 'width')": ('69.64%', True), "((), '#view-profile .pb2-avatarImg', 'height')": ('69.64%', True), "((), '#view-profile .pb2-banner', 'height')": ('36cqw', True), "((), '#view-profile .pb2-name-row', 'width')": ('max-content', False), "((), '#view-profile .pb2-name-row', 'max-width')": ('100%', False), "((), '#view-profile .pb2-name-row', 'margin-top')": ('-.39cqw', True), "((), '#view-profile .pb2-name-row', 'margin-inline')": ('auto', True), "((), '#view-profile .pb2-name-row', 'justify-content')": ('center', True), "((), '#pbSummary .pb2-summary-remove::after', 'inset')": ('-3px 0 -9px', True), "((), '#clearProfile', 'grid-area')": ('clear', False), "((), '#clearProfile', 'height')": ('44px', True), "((), '#clearProfile', 'min-height')": ('44px', True), "((), '#clearProfile', 'margin-top')": ('2px', True), "((), '#clearProfile', 'padding')": ('0 12px', True), "((), '#clearProfile', 'color')": ('#ff8f8f', True), "((), '#clearProfile', 'border-color')": ('rgba(255,92,92,.42)', True), "((), '#clearProfile', 'background')": ('linear-gradient(135deg,rgba(255,255,255,.055),rgba(255,255,255,.015) 42%,rgba(0,0,0,.16)),linear-gradient(180deg,rgba(18,18,22,.92),rgba(10,10,13,.96))', True), "((), '#clearProfile', 'font-size')": ('13px', False), "((), '#clearProfile', 'font-weight')": ('600', False), "((), '#clearProfile', 'opacity')": ('1', False), "((), '#clearProfile', 'gap')": ('8px', False), "(('@media(max-width:380px)',), '#clearProfile', 'gap')": ('6px', False), "((), '#clearProfile', 'border')": ('1px solid rgba(255,255,255,.11)', True), "((), '#clearProfile', 'box-shadow')": ('inset 0 1px 0 rgba(255,255,255,.10),inset 1px 0 0 rgba(255,255,255,.035),inset 0 -1px 0 rgba(0,0,0,.42),0 8px 20px rgba(0,0,0,.22)', True), "((), '#clearProfile', '-webkit-backdrop-filter')": ('blur(var(--glass-blur-md,16px)) saturate(1.25)', False), "((), '#clearProfile', 'backdrop-filter')": ('blur(var(--glass-blur-md,16px)) saturate(1.25)', False), "((), '#clearProfile', 'transition')": ('border-color .16s ease,box-shadow .16s ease', False), "(('@media(prefers-reduced-transparency:reduce)',), '#clearProfile', 'background')": ('#121216', True), "(('@media(prefers-reduced-transparency:reduce)',), '#clearProfile', '-webkit-backdrop-filter')": ('none', False), "(('@media(prefers-reduced-transparency:reduce)',), '#clearProfile', 'backdrop-filter')": ('none', False), "((), '#pbSummary .pb2-summary-remove::after', 'content')": ("''", False), "((), '#pbSummary .pb2-summary-remove::after', 'position')": ('absolute', False)}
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

class V599(unittest.TestCase):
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
