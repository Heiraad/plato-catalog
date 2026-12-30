#!/usr/bin/env python3
"""Verify the hidden PlatoDex watermark (v637) in a downloaded profile picture (WebP carries the block layer only; PNG fallback carries all three).

Usage: python3 tools/verify_watermark.py plato-profile.png

Reads three layers: PNG tEXt metadata, the robust block-mean pixel
layer (survives metadata stripping / mild recompression / resize),
and the exact blue-LSB layer. Prints the embedded creation time.
"""
import datetime
import struct
import sys

from PIL import Image


def crc16(data):
    crc = 0xFFFF
    for b in data:
        crc ^= b << 8
        for _ in range(8):
            crc = ((crc << 1) ^ 0x1021) & 0xFFFF if crc & 0x8000 else (crc << 1) & 0xFFFF
    return crc


def check_payload(b):
    if len(b) != 10 or bytes(b[:4]) != b"PDX1":
        return None
    if crc16(b[:8]) != (b[8] << 8 | b[9]):
        return None
    mins = struct.unpack(">I", bytes(b[4:8]))[0]
    return datetime.datetime.fromtimestamp(mins * 60, datetime.timezone.utc)


def block_layer(img):
    px = img.load()
    w, h = img.size
    cols, rows, nbits = 40, 24, 80
    votes = [0] * nbits
    for r in range(rows):
        for c in range(cols):
            bw, bh = w / cols, h / rows
            x0, x1 = int((c + .25) * bw), int((c + .75) * bw)
            y0, y1 = int((r + .25) * bh), int((r + .75) * bh)
            total = n = 0
            for y in range(y0, y1):
                for x in range(x0, x1):
                    p = px[x, y]
                    if len(p) < 4 or p[3] > 200:
                        total += p[2]
                        n += 1
            if n < (x1 - x0) * (y1 - y0) / 2:
                continue
            m = (total / n) % 8
            votes[(r * cols + c) % nbits] += 1 if 2 < m < 6 else -1
    out = []
    for k in range(0, nbits, 8):
        byte = 0
        for i in range(8):
            byte = (byte << 1) | (1 if votes[k + i] > 0 else 0)
        out.append(byte)
    return check_payload(out)


def lsb_layer(img):
    px = img.load()
    w, h = img.size
    seed = 0x50445831

    def rnd():
        nonlocal seed
        seed = (seed + 0x6D2B79F5) & 0xFFFFFFFF
        t = seed
        t = ((t ^ (t >> 15)) * (t | 1)) & 0xFFFFFFFF
        t ^= (t + (((t ^ (t >> 7)) * (t | 61)) & 0xFFFFFFFF)) & 0xFFFFFFFF
        return ((t ^ (t >> 14)) & 0xFFFFFFFF) / 4294967296

    used, votes = set(), [0] * 80
    for _rep in range(5):
        for k in range(80):
            while True:
                pos = int(rnd() * w * h)
                if pos not in used:
                    break
            used.add(pos)
            p = px[pos % w, pos // w]
            if len(p) < 4 or p[3] > 200:
                votes[k] += 1 if p[2] & 1 else -1
    out = []
    for k in range(0, 80, 8):
        byte = 0
        for i in range(8):
            byte = (byte << 1) | (1 if votes[k + i] > 0 else 0)
        out.append(byte)
    return check_payload(out)


def main(path):
    img = Image.open(path).convert("RGBA")
    meta = img.info.get("PlatoDex")
    print("metadata tEXt:", meta or "(none / stripped)")
    for name, fn in (("block-mean layer", block_layer), ("LSB layer", lsb_layer)):
        when = fn(img)
        print(f"{name}:", f"PlatoDex watermark, created {when.isoformat()}" if when else "not found")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
