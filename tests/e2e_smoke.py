#!/usr/bin/env python3
"""Lightweight browser E2E smoke: real headless Chrome, zero dependencies.

Serves the repo locally, loads key routes with --dump-dom (JS executed),
and asserts the rendered DOM. Catches boot crashes, broken data loading,
and dead routes that unit tests cannot. Set CHROME_BIN to override the
browser binary; exits 2 (skip) when no Chrome/Chromium is available
unless E2E_REQUIRED=1 (CI), where a missing browser is a failure.
"""
import functools
import html
import http.server
import json
import os
import re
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
    return None


def dump_dom(chrome, url):
    cmd = [chrome, "--headless=new", "--disable-gpu", "--no-sandbox",
           "--virtual-time-budget=8000",
           # external CDN/fonts must not hang or flake the smoke test
           "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
           "--dump-dom", url]
    r = subprocess.run(cmd, capture_output=True, text=True, timeout=90)
    if r.returncode != 0:
        raise RuntimeError(f"chrome exited {r.returncode}: {r.stderr[-500:]}")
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

    with open(os.path.join(ROOT, "data", "items.json"),
              encoding="utf-8") as f:
        catalog = json.load(f)
    # Pick live data, never a hardcoded id/type/event that a refresh can
    # legitimately remove. Prefer a plain ASCII name for DOM matching.
    item = next((i for i in catalog["items"]
                 if i[1].isascii() and "<" not in i[1] and "&" not in i[1]),
                catalog["items"][0])
    total = f"{catalog['meta']['count']:,}"
    type_name = catalog["types"][item[2]]
    type_slug = re.sub(r"[^a-z0-9]+", "-", type_name.lower()).strip("-")
    with open(os.path.join(ROOT, "data", "events.json"),
              encoding="utf-8") as f:
        events = json.load(f).get("events", [])
    event_marker = (html.escape(events[0]["title"], quote=False)
                    if events else "Events")
    checks = [
        # (route, must-contain markers, must-not-contain)
        ("", ["PLATO CATALOG", 'id="grid"', f"{total} items",
              "skip-link", "Content-Security-Policy",
              "object-src 'none'", "base-uri 'self'"],
         ["Loading…", "adaptive-toggle", "warnExpToggle", "motionExpToggle",
          "filterSheetToggle"]),
        # data-view/Username are static shell: the JS-only proof is
        # below (view unhidden, tab selected, picker tiles rendered).
        ("#profile", ['id="view-profile"', "Username"],
         ["adaptive-toggle"]),
        ("#events", ['data-view="events"', event_marker], []),
        # Real state, not shell ids: the drawer must show this item.
        (f"#item={item[0]}",
         [f'id="dName" dir="auto">{html.escape(item[1], quote=False)}<',
                              f"#{item[0]}"],
         ["Item not found"]),
        (f"#type={type_slug}",
         [html.escape(type_name.replace("Game - ", ""), quote=False)], []),
        ("#assistant", ["PLATO CATALOG"], ["assistantBtn", "pbAssistantBtn", "Smart Set Assistant"]),
        (f"#cart={item[0]}", ["PLATO CATALOG"], []),
        ("#profile?share=1&user=Test", ["Username"], []),
        ("categories/banner.html", ["Plato Banner items"], []),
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
            if route == "#profile" or route.startswith("#profile?"):
                sec = re.search(r'<section id="view-profile"[^>]*>', dom)
                if not sec or "hidden" in sec.group(0):
                    failures.append("profile: view-profile still hidden "
                                    "(JS view switch did not run)")
                tab = re.search(r'<button[^>]*id="tab-profile"[^>]*>', dom)
                if not tab or 'aria-selected="true"' not in tab.group(0):
                    failures.append("profile: tab-profile not selected")
                if dom.count("pb2-item") < 10:
                    failures.append("profile: fewer than 10 picker tiles "
                                    "rendered (profile JS/data dead)")
            if route.startswith("#item="):
                tag = re.search(r'<div id="drawer"[^>]*>', dom)
                if not tag or "hidden" in tag.group(0):
                    failures.append("item: drawer is not open")
            if route.startswith("#type="):
                rc = re.search(r'id="resultCount"[^>]*>([^<]*)<', dom)
                if not rc or rc.group(1).strip() == f"{total} items":
                    failures.append("type filter did not narrow")
                if dom.count("quick-add") < 10:
                    failures.append("type filter: fewer than 10 cards")
            print(f"E2E {route or '/'}: {len(dom)}B DOM")
    finally:
        srv.shutdown(); srv.server_close()

    if failures:
        print("E2E smoke FAILED:")
        for f in failures:
            print(" -", f)
        return 1
    print("E2E smoke passed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
