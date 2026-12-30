import re
import collections, pathlib, re, unittest
R = pathlib.Path(__file__).resolve().parents[1]
FILES = ['styles.css', 'assets/styles-views.css']
TARGETS = {'[dir="rtl"] body', '#view-catalog .data-sync', '[dir="rtl"] .topbar .langSel', '.tab', '.langSel', '.ghost.small', '.badge.new', '#scrim', '.brand', '#dAudio', '.price.pips', '.lang-menu button', '.tabs', '.badge', '.topbar.hide', '.searchwrap', '[dir="rtl"] .topbar #langSel', '.report-actions', '#view-catalog #activeFilters', '.report-card'}
EXPECTED = {"((), '.report-card', 'scroll-padding-top')": ('80px', False), "((), '.brand', 'display')": ('flex', False), "((), '.brand', 'gap')": ('10px', False), "((), '.brand', 'align-items')": ('center', False), "((), '.searchwrap', 'flex')": ('1', False), "((), '.searchwrap', 'display')": ('flex', False), "((), '.searchwrap', 'gap')": ('8px', False), "((), '.searchwrap', 'min-width')": ('220px', False), "((), '.tabs', 'display')": ('flex', False), "((), '.tabs', 'gap')": ('6px', False), "((), '.tab', 'padding')": ('9px 14px', False), "((), '.tab', 'border-radius')": ('999px', False), "((), '.tab', 'border')": ('1px solid transparent', False), "((), '.tab', 'background')": ('transparent', False), "((), '.tab', 'cursor')": ('pointer', False), "((), '.tab', 'color')": ('var(--muted)', False), "((), '.price.pips', 'color')": ('#4db2ff', True), "((), '.badge', 'font-size')": ('10px', False), "((), '.badge', 'font-weight')": ('800', False), "((), '.badge', 'letter-spacing')": ('.06em', False), "((), '.badge', 'line-height')": ('1.2', False), "((), '.badge', 'padding')": ('2px 7px', False), "((), '.badge', 'border-radius')": ('999px', False), "((), '.badge', 'background')": ('#3a3a40', True), "((), '.badge', 'color')": ('#d8d8de', True), "((), '.badge', 'text-transform')": ('uppercase', False), "((), '.badge.new', 'background')": ('#3a3a40', False), "((), '.badge.new', 'color')": ('#d8d8de', False), "((), '.ghost.small', 'padding')": ('8px 13px', False), "((), '.ghost.small', 'font-size')": ('12px', False), "(('@media(max-width:860px)',), '#scrim', 'position')": ('fixed', False), "(('@media(max-width:860px)',), '#scrim', 'inset')": ('0', False), "(('@media(max-width:860px)',), '#scrim', 'background')": ('#04060cb8', False), "(('@media(max-width:860px)',), '#scrim', 'z-index')": ('85', True), "(('@media(max-width:860px)',), '.tabs', 'order')": ('2', True), "(('@media(max-width:860px)',), '.tabs', 'width')": ('100%', False), "(('@media(max-width:860px)',), '.tabs', 'overflow')": ('auto', False), "(('@media(max-width:860px)',), '.tab', 'flex')": ('1 0 auto', False), '((), \'[dir="rtl"] body\', \'font-family\')': ('Vazirmatn,"Noto Sans Arabic",Inter,system-ui,sans-serif', False), "(('@media(max-width:860px)',), '.searchwrap', 'order')": ('1', True), "(('@media(max-width:860px)',), '.searchwrap', 'flex-basis')": ('100%', True), "(('@media(max-width:860px)',), '.tabs', 'flex-basis')": ('auto', False), "(('@media(max-width:860px)',), '.tabs', 'display')": ('flex', False), "(('@media(max-width:860px)',), '.tabs', 'overflow-x')": ('auto', False), "(('@media(max-width:860px)',), '.tabs', 'scrollbar-width')": ('none', False), "(('@media(max-width:860px)',), '.tab', 'padding')": ('7px 8px', False), "(('@media(max-width:860px)',), '.tab', 'font-size')": ('13px', False), "(('@media(max-width:860px)',), '.tab', 'white-space')": ('nowrap', False), "(('@media(max-width:860px)',), '.brand', 'display')": ('none', True), "(('@media(max-width:860px)',), '.searchwrap', 'flex')": ('1', False), "(('@media(max-width:860px)',), '.langSel', 'order')": ('3', True), "((), '.langSel', 'min-height')": ('44px', False), "((), '.langSel', 'padding')": ('8px 13px', False), "((), '.langSel', 'border-radius')": ('999px', False), "((), '.langSel', 'border')": ('1px solid var(--line)', False), "((), '.langSel', 'background')": ('var(--card)', False), "((), '.langSel', 'color')": ('var(--text)', False), "((), '.langSel', 'cursor')": ('pointer', False), "((), '.langSel', 'font-weight')": ('600', False), "((), '.tab', 'min-height')": ('44px', False), "((), '.ghost.small', 'min-height')": ('44px', False), "((), '.tab', 'white-space')": ('normal', False), "((), '.tab', 'text-align')": ('center', False), "(('@media(max-width:860px)',), '.langSel', 'min-height')": ('44px', False), "(('@media(max-width:860px)',), '.langSel', 'padding')": ('8px', False), "(('@media(max-width:860px)',), '.tabs', 'flex')": ('1', True), "(('@media(max-width:860px)',), '.langSel', 'flex')": ('1', True), "((), '.topbar.hide', 'transform')": ('translateY(-110%)', False), "((), '.langSel', 'text-align')": ('center', False), "((), '.langSel', 'text-align-last')": ('center', False), "((), '.langSel', 'padding-inline')": ('13px', False), "((), '.langSel', 'padding-left')": ('34px', True), "((), '.langSel', 'padding-right')": ('34px', True), "((), '.topbar.hide', 'visibility')": ('hidden', False), '((), \'[dir="rtl"] .topbar .langSel\', \'background-position\')': ('left 11px center', True), '((), \'[dir="rtl"] .topbar .langSel\', \'padding\')': ('6px 14px 6px 28px', True), '((), \'[dir="rtl"] .topbar .langSel\', \'text-align\')': ('right', True), '((), \'[dir="rtl"] .topbar .langSel\', \'text-align-last\')': ('right', True), '((\'@media(max-width:1100px)\',), \'[dir="rtl"] .topbar .langSel\', \'padding\')': ('5px 13px 5px 26px', True), "((), '.tab', 'transition')": ('transform .16s var(--ease),opacity .16s var(--ease),background-color .16s ease,color .16s ease,border-color .16s ease', False), "((), '.topbar.hide', 'transition')": ('transform .34s cubic-bezier(.22,1,.36,1),visibility 0s .34s', True), "(('@media(prefers-reduced-motion:reduce)',), '.topbar.hide', 'transition')": ('none', True), "(('@media(min-width:861px)',), '.topbar.hide', 'transform')": ('none', True), "(('@media(min-width:861px)',), '.topbar.hide', 'visibility')": ('visible', True), '((\'@media(max-width:420px)\',), \'[dir="rtl"] .topbar #langSel\', \'padding-inline\')': ('8px 22px', True), '((\'@media(max-width:420px)\',), \'[dir="rtl"] .topbar #langSel\', \'background-position\')': ('left 8px center', True), "((), '#dAudio', 'display')": ('grid', False), "((), '#dAudio', 'gap')": ('6px', False), "((), '#dAudio', 'margin')": ('8px 0', False), '((\'@media(max-width:860px)\',), \'[dir="rtl"] .topbar #langSel\', \'padding-inline\')': ('10px 22px', True), '((\'@media(max-width:860px)\',), \'[dir="rtl"] .topbar #langSel\', \'background-position\')': ('left 8px center', True), "(('@media(max-width:700px)',), '#view-catalog .data-sync', 'flex')": ('1 1 auto', False), "(('@media(max-width:700px)',), '#view-catalog .data-sync', 'min-width')": ('0', False), "(('@media(max-width:700px)',), '#view-catalog .data-sync', 'white-space')": ('nowrap', False), "(('@media(max-width:700px)',), '#view-catalog .data-sync', 'overflow')": ('hidden', False), "(('@media(max-width:700px)',), '#view-catalog .data-sync', 'text-overflow')": ('ellipsis', False), "(('@media(max-width:700px)',), '#view-catalog .data-sync', 'font-size')": ('11px', False), "(('@media(max-width:700px)',), '#view-catalog .data-sync', 'text-align')": ('end', False), "(('@media(max-width:700px)',), '#view-catalog #activeFilters', 'flex')": ('1 1 auto', False), "(('@media(max-width:700px)',), '#view-catalog #activeFilters', 'min-width')": ('0', False), "(('@media(max-width:700px)',), '#view-catalog #activeFilters', 'flex-wrap')": ('nowrap', False), "(('@media(max-width:700px)',), '#view-catalog #activeFilters', 'overflow')": ('hidden', False), "((), '.ghost.small', 'position')": ('relative', False), "(('@media(max-width:560px)',), '#view-catalog .data-sync', 'order')": ('3', False), "(('@media(max-width:560px)',), '#view-catalog .data-sync', 'flex')": ('1 1 100%', False), "(('@media(max-width:560px)',), '#view-catalog .data-sync', 'text-align')": ('end', False), "(('@media(max-width:560px)',), '#view-catalog #activeFilters', 'order')": ('2', False), "((), '#view-catalog #activeFilters', 'flex')": ('0 1 auto', False), "((), '#view-catalog #activeFilters', 'min-width')": ('0', False), "((), '#view-catalog .data-sync', 'margin-inline-start')": ('auto', False), "((), '#view-catalog .data-sync', 'flex')": ('0 1 auto', False), "((), '#view-catalog .data-sync', 'min-width')": ('0', False), "((), '#view-catalog .data-sync', 'white-space')": ('nowrap', False), "((), '#view-catalog .data-sync', 'overflow')": ('hidden', False), "((), '#view-catalog .data-sync', 'text-overflow')": ('ellipsis', False), "((), '#view-catalog .data-sync', 'text-align')": ('end', False), "((), '#view-catalog .data-sync', 'line-height')": ('1.2', False), "(('@media(max-width:380px)',), '#view-catalog .data-sync', 'font-size')": ('10.5px', False), "((), '.topbar.hide', 'pointer-events')": ('none', True), "(('@media(min-width:861px)',), '.topbar.hide', 'pointer-events')": ('auto', True), "(('@media(max-width:700px)',), '#view-catalog #activeFilters', 'overflow-x')": ('auto', False), "(('@media(max-width:700px)',), '#view-catalog #activeFilters', 'overflow-y')": ('hidden', False), "(('@media(max-width:700px)',), '#view-catalog #activeFilters', 'scrollbar-width')": ('none', False), "(('@media(max-width:700px)',), '#view-catalog #activeFilters', 'padding-block')": ('3px', False), "(('@media(max-width:700px)',), '#view-catalog #activeFilters', 'margin-block')": ('-3px', False), "(('@media(max-width:700px)',), '#view-catalog #activeFilters', 'scroll-padding-inline')": ('4px', False), "((), '.lang-menu button', 'touch-action')": ('pan-y', False), "((), '.lang-menu button', 'min-width')": ('76px', False), "((), '.lang-menu button', 'min-height')": ('44px', False), "((), '.lang-menu button', 'border')": ('0', False), "((), '.lang-menu button', 'border-radius')": ('11px', False), "((), '.lang-menu button', 'background')": ('transparent', False), "((), '.lang-menu button', 'color')": ('#EAE8EF', False), "((), '.lang-menu button', 'font')": ('inherit', False), "((), '.lang-menu button', 'font-weight')": ('800', False), "((), '.lang-menu button', 'cursor')": ('pointer', False), "((), '.report-card', 'width')": ('min(560px,100%)', False), "((), '.report-card', 'max-height')": ('min(92dvh,760px)', False), "((), '.report-card', 'overflow')": ('auto', False), "((), '.report-card', 'background')": ('#14141b', False), "((), '.report-card', 'border')": ('1px solid rgba(255,255,255,.14)', False), "((), '.report-card', 'border-radius')": ('22px', False), "((), '.report-card', 'padding')": ('0 20px 20px', False), "((), '.report-card', 'color')": ('#EAE8EF', False), "((), '.report-card', 'box-shadow')": ('0 24px 60px rgba(0,0,0,.55)', False), "((), '.report-actions', 'display')": ('grid', False), "((), '.report-actions', 'flex-wrap')": ('wrap', False), "((), '.report-actions', 'gap')": ('10px', False), "((), '.report-actions', 'margin-top')": ('16px', False), "(('@media(max-width:520px)',), '.report-card', 'padding')": ('0 16px 16px', False), "(('@media(max-width:520px)',), '.report-card', 'border-radius')": ('20px', False), "(('@media(prefers-reduced-motion:reduce)',), '.report-card', 'animation')": ('none', True), "(('@media(prefers-reduced-motion:reduce)',), '.report-card', 'transition')": ('none', True), "((), '.report-card', 'animation')": ('reportIn .28s cubic-bezier(.22,1,.36,1) both', False), "((), '.report-actions', 'grid-template-columns')": ('1fr 1fr', False)}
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

class V592(unittest.TestCase):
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
