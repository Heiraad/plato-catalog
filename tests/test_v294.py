#!/usr/bin/env python3
"""v294/v295: Android Chrome autofill accessory bar on Username/Bio.
Single-line textarea never gets the manual-filling fallback
(key/card/location); Enter/Done blurs, newlines stripped."""
import os
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def read(name):
    with open(os.path.join(ROOT, name), encoding="utf-8") as f:
        s=f.read()
    if name=='assets/app-views.js':
        with open(os.path.join(ROOT,'assets/app-profile.js'),encoding='utf-8') as f:s+=f.read()
    if name=='assets/styles-views.css':
        with open(os.path.join(ROOT,'assets/styles-profile.css'),encoding='utf-8') as f:s+=f.read()
    return s


class AutofillBarTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.index = read("index.html")
        cls.views = read("assets/app-views.js")
        cls.css = read("assets/styles-views.css")

    def test_username_search_type(self):
        self.assertIn(
            '<textarea rows="1" enterkeyhint="done" id="pbUsername" '
            'name="plato-display-name" '
            'autocomplete="plato-display-name" autocapitalize="off" '
            'autocorrect="off" spellcheck="false" data-1p-ignore '
            'data-lpignore="true" data-form-type="other" '
            'placeholder="Username"', self.index)

    def test_bio_search_type_no_forced_capitalize(self):
        self.assertIn(
            '<textarea rows="1" enterkeyhint="done" id="pbBio" '
            'name="plato-profile-bio" '
            'autocomplete="plato-profile-bio" autocorrect="off" '
            'spellcheck="false" data-1p-ignore data-lpignore="true" '
            'data-form-type="other"', self.index)
        bio = self.index[self.index.index('id="pbBio"'):]
        bio = bio[:bio.index(">")]
        self.assertNotIn("autocapitalize", bio)

    def test_empty_username_placeholder_rule_kept(self):
        self.assertIn('placeholder="Username" data-i18n-ph="username"',
                      self.index)
        self.assertNotIn('id="pbUsername" value=', self.index)

    def test_single_line_textarea_look(self):
        self.assertIn("#pbUsername,#pbBio{height:44px", self.css)
        self.assertIn("resize:none;white-space:nowrap", self.css)
        self.assertIn("</textarea></label>", self.index)

    def test_newlines_stripped(self):
        self.assertIn("const uv=pbCleanText(e.target.value);", self.views)  # v532 bidi/control strip incl newlines
        self.assertIn(r"replace(/[\r\n]+/g,' ')", self.views)

    def test_enter_blurs(self):
        self.assertIn(
            "el.addEventListener('keydown',e=>{if(e.key==='Enter')"
            "{e.preventDefault();el.blur()}})", self.views)


if __name__ == "__main__":
    unittest.main()
