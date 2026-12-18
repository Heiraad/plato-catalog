#!/usr/bin/env python3
"""Lightweight browser E2E smoke: real headless Chrome, zero dependencies.

Serves the repo locally, loads key routes with --dump-dom (JS executed),
and asserts the rendered DOM. Catches boot crashes, broken data loading,
and dead routes that unit tests cannot. Set CHROME_BIN to override the
browser binary; exits 2 (skip) when no Chrome/Chromium is available
unless E2E_REQUIRED=1 (CI), where a missing browser is a failure.
"""
import functools
import glob
import http.server
import os
import shutil
import subprocess
import sys
import threading

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def find_chrome():
    for cand in (os.environ.get("CHROME_BIN"), "google-chrome",
                 "google-chrome-stable", "chromium", "chromium-browser",
                 "chrome-headless-shell"):
        if cand and shutil.which(cand):
            return shutil.which(cand)
        if cand and os.path.isfile(cand) and os.access(cand, os.X_OK):
            return cand
    # Local audit-engine / puppeteer browser caches (not present in CI,
    # where google-chrome is preinstalled and found above).
    home = os.path.expanduser("~")
    for pattern in (
        os.path.join(home, "workspace/custom-skills/web_chess_engine_audit/"
                           "tools/browsers/**/chrome-headless-shell"),
        os.path.join(home, ".cache/puppeteer/**/chrome-headless-shell"),
        os.path.join(home, ".cache/puppeteer/**/chrome"),
    ):
        for cand in sorted(glob.glob(pattern, recursive=True)):
            if os.path.isfile(cand) and os.access(cand, os.X_OK):
                return cand
    return None


def dump_dom(chrome, url):
    cmd = [chrome, "--headless=new", "--disable-gpu", "--no-sandbox",
           "--virtual-time-budget=8000",
           # external CDN/fonts must not hang or flake the smoke test
           "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
           "--dump-dom", url]
    r = subprocess.run(cmd, capture_output=True, text=True, timeout=90)
    return r.stdout


def main():
    chrome = find_chrome()
    if not chrome:
        print("E2E smoke: no Chrome/Chromium found")
        return 1 if os.environ.get("E2E_REQUIRED") == "1" else 2

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    handler = functools.partial(Quiet, directory=ROOT)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{port}/"

    checks = [
        # (route, must-contain markers, must-not-contain)
        ("", ["PLATO CATALOG", 'id="grid"'], ["Loading…"]),
        ("#profile", ["Profile Builder"], []),
        ("#events", ["Events"], []),
        ("#item=32060", [], ["Item not found"]),
    ]
    failures = []
    try:
        for route, want, ban in checks:
            dom = dump_dom(chrome, base + route)
            if len(dom) < 2000:
                failures.append(f"{route or '/'}: DOM too small ({len(dom)}B)")
                continue
            for marker in want:
                if marker not in dom:
                    failures.append(f"{route or '/'}: missing {marker!r}")
            for marker in ban:
                if marker in dom:
                    failures.append(f"{route or '/'}: unexpected {marker!r}")
            # catalog route must actually render item cards, not just shell
            if route == "" and dom.count("quick-add") < 10:
                failures.append("catalog: fewer than 10 item cards rendered")
            print(f"E2E {route or '/'}: {len(dom)}B DOM")
    finally:
        srv.shutdown()

    if failures:
        print("E2E smoke FAILED:")
        for f in failures:
            print(" -", f)
        return 1
    print("E2E smoke passed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
