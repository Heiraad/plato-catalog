"""Audit-list alignment (2026-12-26, owner list): docs, workflow
coverage, live verification, item count and security guards must all
match the post-v538 architecture (lazy Profile Builder in
assets/app-profile.js + assets/styles-profile.css).

No runtime behaviour changes here: these tests pin the coverage so a
future split/rename cannot silently drop a file from syntax checks,
live fingerprints or the docs again. CI/deploy already syntax-check
`*.js assets/*.js`; refresh.yml's explicit list is older, so the
node --check below (run by every workflow's unittest step) is what
guarantees the lazy builder is syntax-checked there too.
"""
import hashlib
import json
import pathlib
import re
import shutil
import subprocess
import unittest

import build_seo
import update_catalog

R = pathlib.Path(__file__).resolve().parent.parent


def read(p):
    return (R / p).read_text(encoding="utf-8")


RUNTIME_JS = ["app.js", "assets/app-views.js", "assets/app-profile.js",
              "sw.js"]
RUNTIME_CSS = ["styles.css", "assets/styles-views.css",
               "assets/styles-profile.css"]


class RuntimeFileCoverage(unittest.TestCase):
    def test_every_shipped_js_syntax_checks(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node not available")
        files = sorted(str(p.relative_to(R))
                       for p in list(R.glob("*.js"))
                       + list((R / "assets").glob("*.js")))
        # The lazy builder must be in the set, not just the eager pair.
        self.assertIn("assets/app-profile.js", files)
        for f in files:
            proc = subprocess.run([node, "--check", f], cwd=R,
                                  capture_output=True, text=True)
            self.assertEqual(proc.returncode, 0, f"{f}: {proc.stderr}")

    def test_version_refs_cover_lazy_pair(self):
        index = read("index.html")
        version = re.search(r'platodex-version" content="v(\d+)"', index)
        self.assertIsNotNone(version)
        v = version.group(1)
        for name in ("app.js", "assets/app-views.js", "styles.css",
                     "assets/styles-views.css"):
            self.assertRegex(index, re.escape(name) + r"\?v=\d+&h=[0-9a-f]{16}", name)
        views = read("assets/app-views.js")
        self.assertRegex(views, r"assets/app-profile\.js\?h=[0-9a-f]{16}")
        self.assertRegex(views, r"assets/styles-profile\.css\?h=[0-9a-f]{16}")
        sw = read("sw.js")
        self.assertIn(f"VERSION='v{v}'", sw)
        # v573 audit B1: profile pair is idle-warmed/runtime-cached,
        # never install-precached and never OPTIONAL-preserved
        # (v544 version-mismatch guard); it is only trim-protected.
        required = sw.split("const REQUIRED=")[1].split("];")[0]
        optional = sw.split("const OPTIONAL=")[1].split("];")[0]
        profile = sw.split("const PROFILE=")[1].split("];")[0]
        for name in ("assets/app-profile.js",
                     "assets/styles-profile.css"):
            self.assertNotIn(name, required, name)
            self.assertNotIn(name, optional, name)
            self.assertIn(name, profile, name)
        self.assertIn("...REQUIRED,...PROFILE,...OPTIONAL", sw)

    def test_verify_live_fingerprints_lazy_pair(self):
        expected = update_catalog.expected_live_fingerprints()
        for name, key in (("assets/app-profile.js",
                           "app_profile_js_sha256"),
                          ("assets/styles-profile.css",
                           "styles_profile_css_sha256")):
            want = hashlib.sha256((R / name).read_bytes()).hexdigest()
            self.assertEqual(expected.get(key), want, name)
        # CLI overrides exist for the refresh workflow to pass through.
        src = read("update_catalog.py")
        self.assertIn("--expect-app-profile-js-sha256", src)
        self.assertIn("--expect-styles-profile-css-sha256", src)
        # verify_live actually fetches and compares them.
        self.assertIn('"assets/app-profile.js", '
                      '"assets/styles-profile.css"', src)

    def test_docs_name_the_lazy_pair(self):
        for doc in ("README.md", "CONTRIBUTING.md",
                    "docs/PERFORMANCE.md"):
            text = read(doc)
            self.assertIn("app-profile.js", text, doc)
        self.assertIn("styles-profile.css", read("README.md"))
        self.assertIn("styles-profile.css", read("docs/PERFORMANCE.md"))
        # Dev-check instructions must cover every JS file, not the
        # pre-v538 explicit list.
        self.assertIn("assets/*.js", read("README.md"))
        self.assertIn("assets/*.js", read("CONTRIBUTING.md"))


class ItemCountSync(unittest.TestCase):
    def test_count_generated_from_meta_everywhere(self):
        meta = json.loads(read("data/items.json"))["meta"]
        count = meta["count"]
        pretty = f"{count:,}"
        for name in ("README.md", "index.html", "manifest.webmanifest"):
            text = read(name)
            for found in re.findall(r"(?<![\d,])[\d,]+ items\b", text):
                self.assertEqual(found, f"{pretty} items",
                                 f"{name}: stale count {found!r}")
        self.assertIn(f'data-count="{count}"', read("index.html"))

    def test_count_sync_rewrites_all_shapes(self):
        writes = dict((p, new) for p, _old, new
                      in build_seo._count_writes(str(R), 99999))
        readme = writes[str(R / "README.md")]
        self.assertIn("Explore 99,999 items", readme)
        self.assertIn("99,999 items by name", readme)
        self.assertNotIn("12,318", readme)
        index = writes[str(R / "index.html")]
        self.assertIn('id="search" data-count="99999"', index)
        self.assertNotIn("12,318", index)
        # Regression: pbStars data-count is the profile star count,
        # not the catalog total; count sync must leave it at 0.
        self.assertIn('id="pbStars" data-count="0"', index)


class SecurityGuards(unittest.TestCase):
    def test_csp_stays_strict(self):
        index = read("index.html")
        csp = re.search(r'Content-Security-Policy" content="([^"]+)"',
                        index)
        self.assertIsNotNone(csp)
        csp = csp.group(1)
        self.assertIn("default-src 'self'", csp)
        self.assertIn("object-src 'none'", csp)
        script_src = re.search(r"script-src ([^;]+)", csp).group(1)
        self.assertNotIn("'unsafe-inline'", script_src)
        self.assertNotIn("'unsafe-eval'", csp)
        # External hosts are an explicit allowlist, incl. analytics.
        for host in ("profile.platocdn.com", "images.weserv.nl",
                     "static.cloudflareinsights.com",
                     "cloudflareinsights.com"):
            self.assertIn(host, csp)

    def test_no_dynamic_code_execution(self):
        for name in RUNTIME_JS:
            src = read(name)
            self.assertNotIn("eval(", src, name)
            self.assertNotIn("new Function", src, name)
            self.assertNotIn("document.write", src, name)

    def test_escaping_and_share_validation_present(self):
        app = read("app.js")
        self.assertIn("const esc=", app)
        self.assertIn("function sanitizeProfile", app)
        self.assertIn("function validateItemsData", app)
        # Storage is failure-tolerant (private mode / cleared data).
        self.assertIn("catch{return d}", app)
        self.assertIn("catch{return false}", app)
        views = read("assets/app-views.js")
        # Shared profile/cart hashes are length-capped + validated.
        self.assertIn("hash.length>4096", views)
        self.assertIn("slotType[k]===typeName(it)", views)
        self.assertIn("6+16384", app)  # cart hash cap

    def test_security_doc_states_limits_and_privacy(self):
        sec = read("SECURITY.md")
        for needle in ("Cloudflare", "localStorage", "weserv",
                       "not a penetration test"):
            self.assertIn(needle, sec)


if __name__ == "__main__":
    unittest.main()
