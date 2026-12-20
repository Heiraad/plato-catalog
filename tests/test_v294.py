#!/usr/bin/env python3
"""v294: Android Chrome autofill accessory bar on Username/Bio.
type=search drops the manual-filling fallback (key/card/location);
native search decoration hidden; Enter/Done blurs."""
import os
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def read(name):
    with open(os.path.join(ROOT, name), encoding="utf-8") as f:
        return f.read()


class AutofillBarTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.index = read("index.html")
        cls.views = read("assets/app-views.js")
        cls.css = read("assets/styles-views.css")

    def test_username_search_type(self):
        self.assertIn(
            '<input type="search" enterkeyhint="done" id="pbUsername" '
            'name="plato-display-name" maxlength="24" '
            'autocomplete="plato-display-name" autocapitalize="off" '
            'autocorrect="off" spellcheck="false" data-1p-ignore '
            'data-lpignore="true" data-form-type="other" '
            'placeholder="Username"', self.index)

    def test_bio_search_type_no_forced_capitalize(self):
        self.assertIn(
            '<input type="search" enterkeyhint="done" id="pbBio" '
            'name="plato-profile-bio" maxlength="80" '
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

    def test_native_search_decoration_hidden(self):
        self.assertIn("#pbUsername::-webkit-search-cancel-button", self.css)
        self.assertIn("#pbBio::-webkit-search-decoration", self.css)

    def test_enter_blurs(self):
        self.assertIn(
            "el.addEventListener('keydown',e=>{if(e.key==='Enter')"
            "{e.preventDefault();el.blur()}})", self.views)


if __name__ == "__main__":
    unittest.main()
