#!/usr/bin/env python3
"""Shared helpers for the catalog data pipeline (build/update/seo).

Only stdlib. The important contract here is atomic multi-file writes:
every payload is staged to a temp file in its destination directory and
re-read/validated BEFORE any destination is replaced, and a failure
during the replace phase rolls already-replaced files back to their
previous bytes. A failed build therefore never leaves half-new data.
"""
import hashlib
import json
import os
import re
import tempfile
from datetime import datetime, timedelta, timezone

TEHRAN = timezone(timedelta(hours=3, minutes=30), "Asia/Tehran")
HERE = os.path.dirname(os.path.abspath(__file__))
HEALTH_PATH = os.path.join(HERE, "data", "health.json")
# One URI contract for every pipeline stage: a relative CDN path made of
# plain segments only. No scheme, host, query, fragment, dot segment,
# empty segment, whitespace or markup characters can reach the site data.
_URI_RE = re.compile(
    r"[A-Za-z0-9][A-Za-z0-9_.-]*(?:/[A-Za-z0-9][A-Za-z0-9_.-]*)*")


_HYPE_NAME_RE = re.compile(r"(\d+) Hype")


def merge_hype_rows(rows):
    """Merge Platopedia's split Hype purchase rows by denomination.

    Source publishes each denomination twice (Coins row + Pips row) and
    two identical 100 Hype Daily Quest rows priced 500 Coins. The site
    shows one dual-currency card per denomination instead: Coins stays
    primary, Pips becomes price_pips (tuple index 9), and the Daily
    Quest duplicates are dropped because 500 is not a buy price for
    100 Hype (the buy rows are 250 Coins / 1 Pip). Ambiguous groups
    fail loudly rather than guessing a price.
    """
    if not isinstance(rows, list):
        return rows
    groups = {}
    for row in rows:
        if not isinstance(row, dict) or row.get("type") != "Hype":
            continue
        if "Daily Quest" in (row.get("info") or ""):
            continue
        if _HYPE_NAME_RE.fullmatch(row.get("name") or ""):
            groups.setdefault(row["name"], []).append(row)
    merged = {}
    skip_ids = set()
    for name, group in groups.items():
        if len(group) == 1 and group[0].get("price_pips") is not None:
            continue  # already merged (baseline/local catalog round-trip)
        coins = [r for r in group if r.get("currency") == "Coins"]
        pips = [r for r in group if r.get("currency") == "Pips"]
        if len(group) != 2 or len(coins) != 1 or len(pips) != 1:
            raise ValueError(f"ambiguous Hype denomination {name}: "
                             f"{[r.get('id') for r in group]}")
        coin, pip = coins[0], pips[0]
        if coin.get("price_pips") is not None or pip.get("price_pips") is not None:
            raise ValueError(f"ambiguous dual Hype price: {name}")
        row = dict(coin)
        row["price_pips"] = pip["price"]
        row["info"] = f"{name} for Coins or Pips"
        merged[coin["id"]] = row
        skip_ids.add(pip["id"])
    out = []
    for row in rows:
        if isinstance(row, dict) and row.get("type") == "Hype" \
                and "Daily Quest" in (row.get("info") or ""):
            continue
        if isinstance(row, dict) and row.get("id") in skip_ids:
            continue
        out.append(merged.get(row.get("id"), row)
                   if isinstance(row, dict) else row)
    return out


def safe_uri(uri):
    # fullmatch, not match+$: in Python "$" also matches just before a
    # trailing newline, so "a.webp\n" used to pass as a safe uri.
    return (isinstance(uri, str) and 0 < len(uri) <= 300
            and ".." not in uri and _URI_RE.fullmatch(uri) is not None)


def now_tehran():
    return datetime.now(TEHRAN)


def iso_now():
    return now_tehran().isoformat(timespec="seconds")


def sha256_hex(data):
    if isinstance(data, str):
        data = data.encode("utf-8")
    return hashlib.sha256(data).hexdigest()


def image_fingerprint(uri):
    """Short fingerprint binding visual metadata to one exact image uri."""
    return sha256_hex(uri or "")[:16]


def canonical_json(obj):
    return json.dumps(obj, separators=(",", ":"), ensure_ascii=False,
                      sort_keys=True)


def fingerprint_of(obj):
    return sha256_hex(canonical_json(obj))[:16]


def _stage_bytes(path, data):
    """Write raw bytes to a temp file beside path, fsync, return temp path."""
    directory = os.path.dirname(os.path.abspath(path))
    os.makedirs(directory, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=directory,
                               prefix="." + os.path.basename(path) + ".",
                               suffix=".tmp")
    owned = False
    try:
        if hasattr(os, "fchmod"):  # POSIX only; Windows has no fchmod
            os.fchmod(fd, 0o644)  # mkstemp is 0600; site files must be readable
        f = os.fdopen(fd, "wb")
        owned = True
        with f:
            f.write(data)
            f.flush()
            os.fsync(f.fileno())
    except BaseException:
        if not owned:
            try:
                os.close(fd)
            except OSError:
                pass
        _unlink(tmp)
        raise
    return tmp


def _stage(path, text):
    """Write UTF-8 text to a temp file beside path, fsync, return temp path."""
    return _stage_bytes(path, text.encode("utf-8"))


def _unlink(path):
    try:
        os.unlink(path)
    except OSError:
        pass


def atomic_write_many(writes):
    """Atomically replace several files, all-or-nothing as far as possible.

    writes: list of (path, text, validator) where validator(text) may raise
    to reject the staged content. All files are staged and validated
    before the first replace; if a replace fails midway, files already
    replaced are rolled back from in-memory copies of their old bytes
    (or removed if they did not exist before).
    """
    paths = [os.path.abspath(path) for path, _text, _v in writes]
    if len(set(paths)) != len(paths):
        # Two staged payloads for one destination would make the
        # backup/rollback bookkeeping lie about the previous bytes.
        raise ValueError("atomic_write_many: duplicate destination path")
    staged = []          # (tmp, path)
    backups = {}         # path -> old bytes or None
    replaced = []
    try:
        for path, text, validator in writes:
            tmp = _stage(path, text)
            staged.append((tmp, path))
            with open(tmp, encoding="utf-8") as f:
                staged_text = f.read()
            if staged_text != text:
                raise IOError(f"staged write corrupted for {path}")
            if validator is not None:
                validator(staged_text)
        for _tmp, path in staged:
            if os.path.exists(path):
                with open(path, "rb") as f:
                    backups[path] = f.read()
            else:
                backups[path] = None
        for tmp, path in staged:
            os.replace(tmp, path)
            replaced.append(path)
        for directory in {os.path.dirname(os.path.abspath(p))
                          for _t, p in staged}:
            try:  # make the renames themselves durable
                dfd = os.open(directory, os.O_RDONLY)
                try:
                    os.fsync(dfd)
                finally:
                    os.close(dfd)
            except OSError:
                pass
    except BaseException as exc:
        # Free staged-but-unreplaced temp files first: on ENOSPC the
        # rollback staging below needs that space to succeed at all.
        for tmp, path in staged:
            if path not in replaced:
                _unlink(tmp)
        rollback_errors = []
        for path in replaced:  # roll back to previous bytes
            old = backups.get(path)
            try:
                if old is None:
                    _unlink(path)
                else:
                    tmp = _stage_bytes(path, old)
                    os.replace(tmp, path)
            except OSError as rollback_exc:
                rollback_errors.append(f"{path}: {rollback_exc}")
        if rollback_errors and hasattr(exc, "add_note"):
            exc.add_note("rollback also failed for " +
                         "; ".join(rollback_errors))
        raise
    finally:
        for tmp, _path in staged:
            _unlink(tmp)


def _json_validator(text):
    json.loads(text)


def atomic_write_json(path, payload, indent=None):
    if indent is None:
        text = json.dumps(payload, separators=(",", ":"), ensure_ascii=False)
    else:
        text = json.dumps(payload, indent=indent, ensure_ascii=False) + "\n"
    atomic_write_many([(path, text, _json_validator)])


def read_json(path, default=None):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


HEALTH_SECTIONS = ("catalog", "events", "build", "seo", "profile")


def merged_health(section, values, path=HEALTH_PATH):
    """Return the health dict with one section merged in, unwritten.

    Callers that must replace a data file and its health section
    together (build_profile_assets.py) stage both payloads in one
    atomic_write_many instead of writing data first and health second.
    """
    if section not in HEALTH_SECTIONS:
        raise ValueError(f"unknown health section: {section!r}")
    if not isinstance(values, dict):
        raise ValueError("health values must be an object")
    health = read_json(path, default={})
    if not isinstance(health, dict):
        health = {}
    health["version"] = 1
    health["updated_at"] = iso_now()
    entry = dict(values)
    entry.setdefault("checked_at", iso_now())
    health[section] = entry
    return health


def update_health(section, values, path=HEALTH_PATH):
    """Merge one section into data/health.json (best-effort status file).

    Health format (version 1): top-level sections "catalog", "events",
    "build", "seo", "profile", each a dict with at least
    status/checked_at. The file is committed so a stale or failed
    refresh is visible in the repo, and
    `update_catalog.py --check-stale` turns it into an exit code.
    """
    health = merged_health(section, values, path=path)
    atomic_write_json(path, health, indent=1)
    return health
