"""v659 audit Stage 3/5 (CSS/docs): touch hit areas, RTL spacing, docs.

Behavioural where CSS allows it: parse the actual declarations and
compute hit size = painted size + pseudo-element inset expansion,
instead of asserting a string merely exists somewhere.
"""
import pathlib, re, unittest

R = pathlib.Path(__file__).resolve().parent.parent


def rules(path):
    """(selector, {prop: value}) for every flat rule, comments stripped."""
    css = re.sub(r'/\*.*?\*/', '', (R / path).read_text(), flags=re.S)
    out = []
    for sel, body in re.findall(r'([^{}]+)\{([^{}]*)\}', css):
        decls = {}
        for d in body.split(';'):
            if ':' in d:
                k, v = d.split(':', 1)
                decls[k.strip()] = v.strip()
        out.append((sel.strip(), decls))
    return out


def merged(path, needle):
    """Declarations of the last rule with this exact selector
    (one entry of a comma list counts)."""
    hits = [d for s, d in rules(path)
            if needle in [x.strip() for x in s.split(',')]]
    assert hits, f'{needle} not found in {path}'
    out = {}
    for d in hits:
        out.update(d)
    return out


def px(v):
    return float(re.search(r'-?[\d.]+', v).group())


def inset_expand(decls):
    """(vertical, horizontal) px added by a pseudo inset, 0 if absent."""
    if 'inset' not in decls:
        return 0.0, 0.0
    vals = [px(x) for x in decls['inset'].replace('!important', '').split()]
    if len(vals) == 1:
        vals = vals * 4
    elif len(vals) == 2:
        vals = [vals[0], vals[1], vals[0], vals[1]]
    elif len(vals) == 3:
        vals = [vals[0], vals[1], vals[2], vals[1]]
    top, right, bottom, left = vals
    return -(top + bottom), -(left + right)


class TouchTargets(unittest.TestCase):
    def assert_pseudo_live(self, path, needle):
        d = merged(path, needle)
        self.assertIn(d.get('content'), ('""', "''"), needle)
        self.assertEqual(d.get('position'), 'absolute', needle)
        return d

    def test_shuffle_pseudo_generates_and_reaches_44(self):
        # P2-09: painted 40x44, pseudo inset -6px -2px -> 44x56 hit area.
        parent = merged('assets/styles-profile.css',
                        'body:not(.pb-compact) .pb2-shuffle')
        self.assertEqual(parent.get('position'), 'relative')
        d = self.assert_pseudo_live('assets/styles-profile.css',
                                    'body:not(.pb-compact) .pb2-shuffle::after')
        v, h = inset_expand(d)
        self.assertGreaterEqual(40 + h, 44)
        self.assertGreaterEqual(44 + v, 44)

    def test_audio_selector_32_to_44(self):
        sel = merged('assets/styles-views.css', '.audio-hybrid-sel')
        self.assertEqual(px(sel['height']), 32)  # painted size unchanged
        d = self.assert_pseudo_live('assets/styles-views.css',
                                    '.audio-hybrid-sel::after')
        self.assertGreaterEqual(32 + inset_expand(d)[0], 44)

    def test_summary_change_remove_44_without_overlap(self):
        change = self.assert_pseudo_live(
            'assets/styles-profile.css', '#pbSummary .pb2-summary-change::after')
        remove = self.assert_pseudo_live(
            'assets/styles-profile.css', '#pbSummary .pb2-summary-remove::after')
        self.assertGreaterEqual(36 + inset_expand(change)[0], 44)
        self.assertGreaterEqual(32 + inset_expand(remove)[0], 44)
        # 6px column gap split between the two expansions: no overlap.
        gap = px(merged('assets/styles-profile.css',
                        '#pbSummary .pb2-summary-actions')['gap'])
        change_bottom = -px(change['inset'].split()[2])
        remove_top = -px(remove['inset'].split()[0])
        self.assertLessEqual(change_bottom + remove_top, gap)

    def test_notice_close_36_to_44(self):
        d = self.assert_pseudo_live('assets/styles-profile.css', '.pb-inapp-x::after')
        v, h = inset_expand(d)
        self.assertGreaterEqual(36 + v, 44)
        self.assertGreaterEqual(36 + h, 44)

    def test_compact_search_close_38_to_44(self):
        d = self.assert_pseudo_live('assets/styles-views.css',
                                    '.pb2-search-close::after')
        v, h = inset_expand(d)
        self.assertGreaterEqual(38 + v, 44)
        self.assertGreaterEqual(38 + h, 44)


class RtlLetterSpacing(unittest.TestCase):
    def test_consolidated_reset_covers_all_four(self):
        found = [(s, d) for s, d in rules('assets/styles-views.css')
                 if '[dir="rtl"]' in s and d.get('letter-spacing') == '0']
        joined = ' '.join(s for s, _ in found)
        for sel in ('.badge', '.topbar .tab', '.ev-kicker', '.new-week-head h2'):
            self.assertIn(sel, joined)


class Docs(unittest.TestCase):
    def test_changelog_covers_618_to_656(self):
        have = {int(x) for x in re.findall(
            r'^- v(\d+):', (R / 'CHANGELOG.md').read_text(), re.M)}
        self.assertEqual([v for v in range(618, 657) if v not in have], [])

    def test_contributing_stamp_flow(self):
        s = (R / 'CONTRIBUTING.md').read_text()
        self.assertIn('stamp_assets.py --version', s)
        self.assertIn('stamp_assets.py --check', s)
        self.assertNotIn('bump every `?v=`', s)

    def test_tuple_comment_names_dual_price(self):
        head = (R / 'app.js').read_text()[:8000]
        self.assertIn('animated,dualPrice?]', head)
        self.assertNotIn('animated,info]', head)

    def test_performance_exact_kib(self):
        s = (R / 'docs/PERFORMANCE.md').read_text()
        self.assertIn('KiB', s)
        self.assertNotRegex(s, r'\| \d+ KB \|')


if __name__ == '__main__':
    unittest.main()
