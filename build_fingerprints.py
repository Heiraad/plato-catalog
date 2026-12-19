#!/usr/bin/env python3
"""Build compact visual fingerprints for assistant photo search.

Downloads item preview images from platocdn into a resumable local cache
(.cache/fingerprints, keyed by image uri hash, so weekly refresh only
fetches new/changed images) and writes data/fingerprints.bin:

  header: magic 'PLFP', version u8, record size u8, count u32 LE,
          catalog fingerprint 16 ascii bytes
  record (64 bytes, aligned with data/items.json item order):
          4x4 spatial average RGB grid (48 bytes, alpha-weighted,
          transparent pixels ignored), dHash 8 bytes, aHash 8 bytes

The assistant lazy-loads this file only for find-by-photo; initial page
load is untouched. Matching lives in assets/assistant.js and must stay
in sync with the feature math here.
"""
import argparse
import concurrent.futures
import hashlib
import io
import json
import os
import struct
import sys
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ITEMS = os.path.join(HERE, "data", "items.json")
OUT = os.path.join(HERE, "data", "fingerprints.bin")
CACHE = os.path.join(HERE, ".cache", "fingerprints")
RECORD = 64
MAGIC = b"PLFP"


def cache_path(uri):
    return os.path.join(CACHE, hashlib.sha256(uri.encode()).hexdigest()[:24] + ".img")


def fetch(uri, retries=3):
    path = cache_path(uri)
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return path
    url = "https://profile.platocdn.com/" + uri
    last = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(
                url, headers={"User-Agent": "plato-catalog-fingerprints/1.0"})
            with urllib.request.urlopen(req, timeout=25) as r:
                data = r.read()
            if len(data) < 100:
                raise ValueError(f"tiny response {len(data)}")
            tmp = path + f".tmp{os.getpid()}"
            with open(tmp, "wb") as f:
                f.write(data)
            os.replace(tmp, path)
            return path
        except Exception as e:  # noqa: BLE001 - resumable batch, report at end
            last = e
            time.sleep(1.5 * (attempt + 1))
    raise RuntimeError(f"{uri}: {last}")


def features(image_bytes):
    """64-byte record from raw image bytes. Keep in sync with assistant.js."""
    from PIL import Image

    im = Image.open(io.BytesIO(image_bytes))
    im.seek(0)  # first frame for animated previews
    im = im.convert("RGBA")
    # 4x4 alpha-weighted average RGB grid
    small = im.resize((4, 4), Image.LANCZOS)
    px = list(small.getdata())
    grid = bytearray()
    for r, g, b, a in px:
        if a < 16:
            grid += bytes((0, 0, 0))
        else:
            # un-premultiply-ish: resize already blends alpha into RGB
            grid += bytes((r, g, b))
    # luminance with transparent treated as mid-grey so shape still hashes
    def lum(p):
        r, g, b, a = p
        if a < 16:
            return 128
        return int(0.299 * r + 0.587 * g + 0.114 * b)

    dh = im.resize((9, 8), Image.LANCZOS)
    dp = [lum(p) for p in dh.getdata()]
    dhash = 0
    for y in range(8):
        for x in range(8):
            dhash = (dhash << 1) | (1 if dp[y * 9 + x] > dp[y * 9 + x + 1] else 0)
    ah = im.resize((8, 8), Image.LANCZOS)
    ap = [lum(p) for p in ah.getdata()]
    avg = sum(ap) / len(ap)
    ahash = 0
    for v in ap:
        ahash = (ahash << 1) | (1 if v >= avg else 0)
    rec = bytes(grid) + struct.pack(">QQ", dhash, ahash)
    assert len(rec) == RECORD
    return rec


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--workers", type=int, default=12)
    ap.add_argument("--shard",default="0/1")
    ap.add_argument("--limit", type=int, default=0, help="debug: first N items")
    args = ap.parse_args()

    data = json.load(open(ITEMS))
    items = data["items"][: args.limit or None]
    fingerprint = (data["meta"].get("catalog_fingerprint") or "")[:16]
    os.makedirs(CACHE, exist_ok=True)

    uris = [it[6] for it in items]
    shard_i, shard_n = (int(x) for x in args.shard.split("/"))
    todo = [u for u in dict.fromkeys(uris)
            if int(hashlib.sha256(u.encode()).hexdigest()[:8], 16) % shard_n == shard_i
            and not (os.path.exists(cache_path(u)) and os.path.getsize(cache_path(u)) > 0)]
    print(f"items={len(items)} unique_images={len(set(uris))} to_download={len(todo)}",
          flush=True)
    failed = []
    done = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as ex:
        futs = {ex.submit(fetch, u): u for u in todo}
        for fut in concurrent.futures.as_completed(futs):
            done += 1
            try:
                fut.result()
            except Exception as e:  # noqa: BLE001
                failed.append(str(e))
            if done % 1000 == 0:
                print(f"downloaded {done}/{len(todo)} failed={len(failed)}", flush=True)
    if failed:
        print(f"FAILED {len(failed)} downloads, first: {failed[:5]}", file=sys.stderr)
        return 1

    if shard_n > 1:
        print(f"shard {shard_i}/{shard_n} done, cache only")
        return 0
    def record_for(it):
        with open(cache_path(it[6]), "rb") as f:
            return features(f.read())
    records = [None] * len(items)
    bad = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as ex:
        futs = {ex.submit(record_for, it): i for i, it in enumerate(items)}
        for fut in concurrent.futures.as_completed(futs):
            i = futs[fut]
            try:
                records[i] = fut.result()
            except Exception as e:  # noqa: BLE001
                bad.append((items[i][0], str(e)))
                records[i] = bytes(RECORD)
    if bad:
        print(f"BAD images {len(bad)}: {bad[:5]}", file=sys.stderr)
        return 1

    header = MAGIC + bytes((1, RECORD)) + struct.pack("<I", len(records)) \
        + fingerprint.encode().ljust(16, b" ")[:16]
    tmp = OUT + ".tmp"
    with open(tmp, "wb") as f:
        f.write(header)
        for rec in records:
            f.write(rec)
    os.replace(tmp, OUT)
    print(f"wrote {OUT} records={len(records)} bytes={os.path.getsize(OUT)} "
          f"catalog_fingerprint={fingerprint}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
