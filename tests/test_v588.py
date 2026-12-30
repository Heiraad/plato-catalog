import re
import collections, pathlib, re, unittest
R = pathlib.Path(__file__).resolve().parents[1]
FILES = ['styles.css', 'assets/styles-views.css']
TARGETS = {'.offline-bar', '.install-prompt-icon', '.install-prompt-copy strong', '.install-prompt-handle', '.install-prompt-close', '[dir="rtl"] .install-prompt', '.install-prompt-action', '.install-prompt', '.install-prompt-copy', '.install-prompt-copy span'}
EXPECTED = {"((), '.offline-bar', 'position')": ('fixed', False), "((), '.offline-bar', 'top')": ('auto', False), "((), '.offline-bar', 'z-index')": ('65', False), "((), '.offline-bar', 'padding')": ('10px 16px', False), "((), '.offline-bar', 'text-align')": ('center', False), "((), '.offline-bar', 'background')": ('rgba(42,33,16,.96)', False), "((), '.offline-bar', 'color')": ('#f3dfae', False), "((), '.offline-bar', 'border-bottom')": ('1px solid rgba(216,198,144,.45)', False), "((), '.offline-bar', 'font-size')": ('13px', False), "((), '.offline-bar', 'font-weight')": ('700', False), "((), '.offline-bar', 'left')": ('50%', False), "((), '.offline-bar', 'bottom')": ('calc(18px + env(safe-area-inset-bottom))', False), "((), '.offline-bar', 'transform')": ('translateX(-50%)', False), "((), '.offline-bar', 'width')": ('max-content', False), "((), '.offline-bar', 'max-width')": ('calc(100vw - 24px)', False), "((), '.offline-bar', 'border')": ('1px solid rgba(216,198,144,.45)', False), "((), '.offline-bar', 'border-radius')": ('999px', False), "((), '.offline-bar', 'box-shadow')": ('0 10px 30px rgba(0,0,0,.45)', False), "((), '.offline-bar', 'pointer-events')": ('none', False), "((), '.install-prompt', 'position')": ('fixed', False), "((), '.install-prompt', 'left')": ('50%', False), "((), '.install-prompt', 'bottom')": ('calc(12px + env(safe-area-inset-bottom))', False), "((), '.install-prompt', 'z-index')": ('130', False), "((), '.install-prompt', 'width')": ('min(92vw,400px)', False), "((), '.install-prompt', 'box-sizing')": ('border-box', False), "((), '.install-prompt', 'display')": ('grid', False), "((), '.install-prompt', 'grid-template-columns')": ('40px minmax(0,1fr) auto 44px', False), "((), '.install-prompt', 'align-items')": ('center', False), "((), '.install-prompt', 'gap')": ('10px', False), "((), '.install-prompt', 'padding')": ('18px 10px 10px 12px', False), "((), '.install-prompt', 'border')": ('1px solid rgba(232,197,106,.38)', False), "((), '.install-prompt', 'border-radius')": ('20px', False), "((), '.install-prompt', 'background')": ('linear-gradient(135deg,rgba(8,9,13,.96),rgba(18,15,9,.94))', False), "((), '.install-prompt', 'color')": ('#EAE8EF', False), "((), '.install-prompt', 'box-shadow')": ('0 18px 48px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.08)', False), "((), '.install-prompt', '-webkit-backdrop-filter')": ('blur(var(--glass-blur-md,16px)) saturate(115%)', False), "((), '.install-prompt', 'backdrop-filter')": ('blur(var(--glass-blur-md,16px)) saturate(115%)', False), "((), '.install-prompt', 'opacity')": ('0', False), "((), '.install-prompt', 'transform')": ('translate(-50%,18px)', False), "((), '.install-prompt', 'transition')": ('transform .26s cubic-bezier(.22,1,.36,1),opacity .22s ease', False), "((), '.install-prompt', 'touch-action')": ('none', False), "((), '.install-prompt', 'user-select')": ('none', False), "((), '.install-prompt', '-webkit-user-select')": ('none', False), '((), \'[dir="rtl"] .install-prompt\', \'padding\')': ('18px 12px 10px 10px', False), "((), '.install-prompt-handle', 'position')": ('absolute', False), "((), '.install-prompt-handle', 'top')": ('6px', False), "((), '.install-prompt-handle', 'left')": ('50%', False), "((), '.install-prompt-handle', 'width')": ('36px', False), "((), '.install-prompt-handle', 'height')": ('4px', False), "((), '.install-prompt-handle', 'border-radius')": ('999px', False), "((), '.install-prompt-handle', 'background')": ('rgba(255,255,255,.28)', False), "((), '.install-prompt-handle', 'transform')": ('translateX(-50%)', False), "((), '.install-prompt-icon', 'width')": ('40px', False), "((), '.install-prompt-icon', 'height')": ('40px', False), "((), '.install-prompt-icon', 'border-radius')": ('11px', False), "((), '.install-prompt-icon', 'display')": ('block', False), "((), '.install-prompt-copy', 'min-width')": ('0', False), "((), '.install-prompt-copy', 'display')": ('grid', False), "((), '.install-prompt-copy', 'gap')": ('1px', False), "((), '.install-prompt-copy', 'line-height')": ('1.25', False), "((), '.install-prompt-copy strong', 'font-size')": ('14px', False), "((), '.install-prompt-copy strong', 'letter-spacing')": ('.01em', False), "((), '.install-prompt-copy span', 'font-size')": ('12.5px', False), "((), '.install-prompt-copy span', 'color')": ('#c9c6bb', False), "((), '.install-prompt-copy span', 'overflow-wrap')": ('anywhere', False), "((), '.install-prompt-action', 'min-height')": ('40px', False), "((), '.install-prompt-action', 'padding')": ('0 14px', False), "((), '.install-prompt-action', 'border')": ('0', False), "((), '.install-prompt-action', 'border-radius')": ('999px', False), "((), '.install-prompt-action', 'background')": ('linear-gradient(145deg,#f3d98b,#d9ae4a)', False), "((), '.install-prompt-action', 'color')": ('#1a1305', False), "((), '.install-prompt-action', 'font')": ('inherit', False), "((), '.install-prompt-action', 'font-size')": ('13.5px', False), "((), '.install-prompt-action', 'font-weight')": ('900', False), "((), '.install-prompt-action', 'cursor')": ('pointer', False), "((), '.install-prompt-close', 'width')": ('44px', False), "((), '.install-prompt-close', 'height')": ('44px', False), "((), '.install-prompt-close', 'min-width')": ('44px', False), "((), '.install-prompt-close', 'min-height')": ('44px', False), "((), '.install-prompt-close', 'padding')": ('0', False), "((), '.install-prompt-close', 'border')": ('1px solid rgba(255,255,255,.14)', False), "((), '.install-prompt-close', 'border-radius')": ('50%', False), "((), '.install-prompt-close', 'background')": ('rgba(255,255,255,.055)', False), "((), '.install-prompt-close', 'color')": ('#e8e5da', False), "((), '.install-prompt-close', 'font')": ('inherit', False), "((), '.install-prompt-close', 'font-size')": ('15px', False), "((), '.install-prompt-close', 'display')": ('grid', False), "((), '.install-prompt-close', 'place-items')": ('center', False), "((), '.install-prompt-close', 'cursor')": ('pointer', False), "(('@media(max-width:380px)',), '.install-prompt', 'grid-template-columns')": ('38px minmax(0,1fr) auto 44px', False), "(('@media(max-width:380px)',), '.install-prompt', 'gap')": ('8px', False), "(('@media(max-width:380px)',), '.install-prompt-icon', 'width')": ('38px', False), "(('@media(max-width:380px)',), '.install-prompt-icon', 'height')": ('38px', False), "(('@media(max-width:380px)',), '.install-prompt-action', 'padding')": ('0 11px', False), "(('@media(max-width:380px)',), '.install-prompt-close', 'width')": ('44px', False), "(('@media(max-width:380px)',), '.install-prompt-close', 'height')": ('44px', False), "(('@media(max-width:380px)',), '.install-prompt-close', 'min-width')": ('44px', False), "(('@media(max-width:380px)',), '.install-prompt-close', 'min-height')": ('44px', False), "(('@media(prefers-reduced-motion:reduce)',), '.install-prompt', 'transition')": ('opacity .01s ease', False), "(('@media(prefers-reduced-data:reduce)',), '.install-prompt', '-webkit-backdrop-filter')": ('none', False), "(('@media(prefers-reduced-data:reduce)',), '.install-prompt', 'backdrop-filter')": ('none', False), "(('@media(prefers-reduced-data:reduce)',), '.install-prompt', 'background')": ('#0b0b0e', False), "((), '.install-prompt-copy strong', 'line-height')": ('1.2', False), "((), '.install-prompt-copy span', 'line-height')": ('1.3', False), "(('@media(max-width:380px)',), '.install-prompt', 'padding')": ('18px 8px 10px 10px', False), '((\'@media(max-width:380px)\',), \'[dir="rtl"] .install-prompt\', \'padding\')': ('18px 10px 10px 8px', False), "((), '.install-prompt-action', 'position')": ('relative', False)}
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

class V588(unittest.TestCase):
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
