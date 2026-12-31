#!/usr/bin/env python3
"""Stage 1 (v656 audit P1-01, P2-01/02/06/07) shop behavioural tests.

Executes the real inline script from assets/shop/index.html in a Node vm
with DOM/Telegram/fetch stubs, and the real sw.js with service-worker
stubs. Covers: checkout/packBuy gated until config settles (loaded or
failed-with-warning), fetch timeouts, selPack re-resolved from fresh
packData on config load, in-handler shopOpen/stock/price rechecks,
friend-link overflow warning (deep-link format unchanged), honest max-cart
split capacity, rts stale-rate parsing, config validation parity, and the
SW exclusion of assets/shop/config.json query variants from the core cache.

Run: python3 -m unittest tests.test_v657_shop -v
Skips (rather than fails) when node is not available.
"""
import os
import pathlib
import re
import shutil
import subprocess
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOP = os.path.join(ROOT, "assets", "shop", "index.html")
SW = os.path.join(ROOT, "sw.js")

HARNESS = r"""
'use strict';
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const shopHtml = fs.readFileSync(process.argv[2], 'utf8');
const swCode = fs.readFileSync(process.argv[3], 'utf8');
const m = shopHtml.match(/<script>([\s\S]*?)<\/script>/);
assert(m, 'inline shop script found');
const shopCode = m[1];
let passed = 0;
function ok(cond, msg) { assert(cond, msg); passed++; console.log('ok - ' + msg); }
const flush = async () => { for (let i = 0; i < 12; i++) await new Promise(r => setImmediate(r)); };
const jsonRes = (data, status = 200) => ({ ok: status < 300, status, json: async () => data });
function deferred() { let resolve, reject; const promise = new Promise((res, rej) => { resolve = res; reject = rej; }); return { promise, resolve, reject }; }

class El {
  constructor(id) {
    this.id = id; this.value = ''; this.textContent = ''; this.innerHTML = '';
    this.disabled = false; this.hidden = false; this.style = {}; this.dataset = {};
    this.attrs = {}; this._cls = new Set();
    const cls = this._cls;
    this.classList = {
      add: (...c) => c.forEach(x => cls.add(x)),
      remove: (...c) => c.forEach(x => cls.delete(x)),
      toggle: (c, f) => { if (f === undefined ? !cls.has(c) : f) cls.add(c); else cls.delete(c); return cls.has(c); },
      contains: c => cls.has(c),
    };
  }
  setAttribute(k, v) { this.attrs[k] = v; }
  getAttribute(k) { return this.attrs[k]; }
  addEventListener() {}
  querySelectorAll() { return []; }
  querySelector() { return new El('child'); }
  focus() {}
}

const CATALOG = {
  types: ['Badge', 'Hype'],
  items: [10001, 10002, 10003, 10004, 10005, 10006].map((id, i) =>
    [id, 'Item ' + (i + 1), 0, 100, 0, 0, 'x' + id + '.png', 0, 0]),
};
const BASE_Q = 'lang=en&usd=50000&usdt=50000&coin1000_sell=200000&pip_sell=20000&shop_open=1';
const SIMPLE_CFG = { mode: 'auto', shop_open: true, rates: { foreign_markup: 10 },
  packs: [{ cat: 'pips', amount: 10, price: 200000, stock: true },
          { cat: 'coins', amount: 1000, price: 200000, stock: true }] };

function makeShop(opts = {}) {
  const els = new Map();
  const getEl = id => { if (!els.has(id)) els.set(id, new El(id)); return els.get(id); };
  const calls = { links: [], sendData: [], alerts: [], fetches: [], closes: 0 };
  const storage = new Map(Object.entries(opts.storage || {
    exq_cart: '{"10001:c":1}', exq_platoId: '"abc123"',
  }));
  const fetchStub = (url, o) => {
    calls.fetches.push({ url: String(url), opts: o || {} });
    if (String(url).includes('data/items.json')) return Promise.resolve(jsonRes(opts.catalog || CATALOG));
    if (String(url).startsWith('config.json')) return opts.config(url, o);
    return Promise.reject(new Error('unexpected fetch ' + url));
  };
  const ctx = {
    console, setTimeout, clearTimeout, URL, URLSearchParams, btoa, AbortController,
    document: { getElementById: getEl, querySelectorAll: () => [], addEventListener: () => {}, documentElement: {} },
    localStorage: { getItem: k => storage.has(k) ? storage.get(k) : null, setItem: (k, v) => storage.set(k, String(v)) },
    location: { search: '?' + (opts.search || BASE_Q) },
    fetch: fetchStub,
    alert: msg => calls.alerts.push(String(msg)),
    window: {},
  };
  if (opts.tg !== 'none') {
    const webApp = {
      ready() {}, expand() {}, setHeaderColor() {}, setBackgroundColor() {},
      initData: 'test', initDataUnsafe: opts.tg === 'send' ? {} : { query_id: 'q1' },
      openTelegramLink: u => calls.links.push(u),
      sendData: d => calls.sendData.push(d),
      close: () => { calls.closes += 1; },
      HapticFeedback: { selectionChanged() {}, notificationOccurred() {} },
    };
    ctx.window = { Telegram: { WebApp: webApp } };
    ctx.Telegram = { WebApp: webApp };
  }
  vm.createContext(ctx);
  vm.runInContext(shopCode, ctx);
  return { ctx, els, calls, run: code => vm.runInContext(code, ctx) };
}
const startOf = link => link.split('?start=')[1];

async function scenarioConfigRace() {
  const d = deferred();
  const s = makeShop({ config: () => d.promise });
  await flush(); // catalog in, config still pending
  ok(s.els.get('checkout').disabled === true, 'checkout disabled while config pending');
  ok(s.els.get('checkout').textContent.includes('Loading prices'), 'checkout shows config-loading text');
  s.els.get('checkout').onclick();
  ok(s.calls.links.length === 0, 'checkout handler blocked before config settles');
  ok(s.els.get('toast').textContent.includes('Loading prices'), 'blocked checkout explains why');
  s.run("selectPack(packData().find(p => p.cat === 'pips' && p.amount === 10))");
  ok(s.run('selPack.price') === 200000, 'pack snapshot starts at query price');
  ok(s.els.get('packBuy').disabled === true, 'packBuy disabled while config pending');
  s.els.get('packBuy').onclick();
  ok(s.calls.links.length === 0, 'packBuy handler blocked before config settles');
  const cfgFetch = s.calls.fetches.find(f => f.url.startsWith('config.json'));
  const catFetch = s.calls.fetches.find(f => f.url.includes('data/items.json'));
  ok(cfgFetch.opts.signal instanceof AbortSignal, 'config fetch carries an abort signal (timeout)');
  ok(catFetch.opts.signal instanceof AbortSignal, 'catalog fetch carries an abort signal (timeout)');
  d.resolve(jsonRes({ mode: 'auto', shop_open: true,
    rates: { pip_sell: 30000, coin1000_sell: 200000, foreign_markup: 10 },
    packs: [{ cat: 'pips', amount: 10, price: 345000, stock: true },
            { cat: 'coins', amount: 1000, price: 200000, stock: true }] }));
  await flush();
  ok(s.run('selPack.price') === 345000, 'selPack re-resolved from fresh packData on config load');
  ok(s.els.get('packTotal').innerHTML.includes('7.59'), 'open pack sheet shows fresh price');
  ok(s.els.get('packBuy').disabled === false, 'packBuy enabled after config loads');
  ok(s.els.get('checkout').disabled === false, 'checkout enabled after config loads');
  s.els.get('packBuy').onclick();
  ok(s.calls.links.length === 1 && startOf(s.calls.links[0]).startsWith('p2_en_pips_10_1_') && /^[A-Za-z0-9_-]{1,64}$/.test(startOf(s.calls.links[0])),
     'pack deep link format unchanged');
  s.run('resetSending()');
  s.els.get('checkout').onclick();
  ok(s.calls.links.length === 2 && startOf(s.calls.links[1]).startsWith('c2_en_') && /^[A-Za-z0-9_-]{1,64}$/.test(startOf(s.calls.links[1])),
     'cart deep link format unchanged');
  await new Promise(r => setTimeout(r, 1100));
  ok(s.calls.closes >= 1, 'mini app closes after deep-link order so bot payment shows');
}

async function scenarioConfigFailure() {
  const s = makeShop({ config: () => Promise.resolve(jsonRes({}, 500)) });
  await flush();
  ok(s.run('configState') === 'failed', 'config failure settles as failed');
  ok(s.els.get('checkout').disabled === false, 'checkout enabled on query fallback after config failure');
  ok(s.els.get('rates').innerHTML.includes('Final price in bot'),
     'config failure warning is visible in rates');
  s.els.get('checkout').onclick();
  ok(s.calls.links.length === 1, 'checkout proceeds on fallback after failed config');
}

async function scenarioHandlerRechecks() {
  const s = makeShop({ config: () => Promise.resolve(jsonRes(SIMPLE_CFG)) });
  await flush();
  s.run("selectPack(packData().find(p => p.cat === 'pips' && p.amount === 10))");
  s.run('shopOpen = false'); // closed after the sheet rendered; button state is stale
  s.els.get('packBuy').onclick();
  ok(s.calls.links.length === 0 && s.els.get('toast').textContent.includes('Closed'),
     'packBuy rechecks shopOpen in-handler');
  s.els.get('checkout').onclick();
  ok(s.calls.links.length === 0, 'checkout rechecks shopOpen in-handler');
  s.run('shopOpen = true; calcPack(); calcCheckout()');
  s.run("configPacks = [{cat:'pips', amount:10, price:200000, stock:false}]");
  s.els.get('packBuy').onclick();
  ok(s.calls.links.length === 0 && s.run('selPack.stock') === false,
     'packBuy rechecks stock in-handler and refreshes snapshot');
  s.run("configPacks = [{cat:'pips', amount:10, price:211000, stock:true}]");
  s.els.get('packBuy').onclick();
  ok(s.calls.links.length === 0 && s.run('selPack.price') === 211000,
     'packBuy stops on moved price and shows the fresh one first');
  s.els.get('packBuy').onclick();
  ok(s.calls.links.length === 1, 'packBuy proceeds at the displayed fresh price');
}

async function scenarioFriendOverflow() {
  const longLink = 'https://platoapp.com/invite/abcdefghijklmnopqrstuvwxyz0123456789';
  const s = makeShop({ config: () => Promise.resolve(jsonRes(SIMPLE_CFG)) });
  await flush();
  s.els.get('friendLink').value = 'https://platoapp.com/a';
  s.run('calcCheckout()');
  ok(!s.els.get('friendHint').classList.contains('warn'), 'short friend link fits, no warning');
  s.els.get('friendLink').value = longLink;
  s.run('calcCheckout()');
  ok(s.els.get('friendHint').textContent.includes('Bot will ask for link'), 'cart friend-overflow warning shown');
  ok(s.els.get('friendHint').classList.contains('warn'), 'friend-overflow hint is styled as warning');
  ok(s.els.get('checkout').disabled === false, 'friend overflow warns but does not block the order');
  s.els.get('checkout').onclick();
  const start = startOf(s.calls.links[0]);
  ok(start.length <= 64 && !start.includes('.f'), 'overflow order sends bare start within 64 chars');
  s.run('resetSending()');
  s.run("selectPack(packData().find(p => p.cat === 'pips' && p.amount === 10))");
  s.els.get('packFriendLink').value = longLink;
  s.run('calcPack()');
  ok(s.els.get('packFriendHint').textContent.includes('Bot will ask for link'), 'pack friend-overflow warning shown');
  ok(s.els.get('packBuy').disabled === false, 'pack friend overflow warns but does not block');
  s.els.get('packBuy').onclick();
  ok(startOf(s.calls.links[1]).length <= 64, 'pack overflow order within 64 chars');
  ok(s.run("['fa','en','ar'].every(l => I18N[l].friendOverflow && I18N[l].configLoading && I18N[l].configFailed)"),
     'friend-overflow/config strings exist in fa/en/ar');
}

async function scenarioMaxCartSplit() {
  const storage = { exq_cart: JSON.stringify(Object.fromEntries(
      [10001, 10002, 10003, 10004, 10005, 10006].map(id => [id + ':c', 1]))),
    exq_platoId: '"abcdefgh1234"' };
  const deep = makeShop({ storage, config: () => Promise.resolve(jsonRes(SIMPLE_CFG)) });
  await flush();
  ok(deep.run("cartStart(activeEntries(), 'abcdefgh1234', '').bare.length") > 64,
     'max cart bare deep link exceeds 64 chars (fixture sanity)');
  deep.run('calcCheckout()');
  ok(deep.els.get('checkout').disabled === true, 'unorderable deep-link cart disables checkout up front');
  ok(deep.els.get('checkout').textContent.includes('Remove or split it'), 'split capacity stated on the button');
  deep.els.get('checkout').onclick();
  ok(deep.calls.links.length === 0 && deep.els.get('toast').textContent.includes('Remove or split it'),
     'split toast still guards the handler');
  const send = makeShop({ storage, tg: 'send', search: BASE_Q + '&src=kb', config: () => Promise.resolve(jsonRes(SIMPLE_CFG)) });
  await flush();
  send.run('calcCheckout()');
  ok(send.els.get('checkout').disabled === false, 'same cart is orderable via sendData (no 64 cap)');
  send.els.get('checkout').onclick();
  ok(send.calls.sendData.length === 1 && JSON.parse(send.calls.sendData[0]).items.length === 6,
     'sendData carries the full 6-kind cart');
}

async function scenarioStaleRate() {
  const now = Math.floor(Date.now() / 1000);
  const stale = makeShop({ search: BASE_Q + '&mode=auto&rts=' + (now - 3600),
    config: () => Promise.resolve(jsonRes(SIMPLE_CFG)) });
  await flush();
  ok(stale.run('R.rts') === now - 3600, 'rts parsed with timestamp cap, not zeroed by rate cap');
  ok(stale.els.get('rates').innerHTML.includes('Old rates; refresh'), 'stale-rate warning fires');
  const repro = makeShop({ search: BASE_Q + '&mode=auto&rts=1790000000',
    config: () => Promise.resolve(jsonRes(SIMPLE_CFG)) });
  await flush();
  ok(repro.run('R.rts') === 1790000000, 'audit repro rts=1790000000 survives parsing');
  const fresh = makeShop({ search: BASE_Q + '&mode=auto&rts=' + (now - 60),
    config: () => Promise.resolve(jsonRes(SIMPLE_CFG)) });
  await flush();
  ok(!fresh.els.get('rates').innerHTML.includes('Old rates; refresh'), 'fresh rates show no stale warning');
}

async function scenarioConfigValidation() {
  const search = BASE_Q + '&shop_item_markup=10&rare_item_markup=5&shop_item_pip=111&coin1000=333';
  const cfg = { mode: 'manual', shop_open: true,
    rates: { usd: 0, usdt: 0, shop_item_markup: 5000, rare_item_markup: 1000,
             foreign_markup: 0, pip_sell: 0, coin1000_sell: 123456,
             shop_item_pip: 2000000000, rare_item_pip: '222', coin1000: true, pip: -5 },
    packs: [
      { cat: 'pips', amount: 10.5, price: 100, stock: true },
      { cat: 'pips', amount: 10, price: 0, price_usdt: 0, stock: true },
      { cat: 'pips', amount: 10, price: 999, stock: true },
      { cat: 'coins', amount: 1000, price: -5, stock: true },
      { cat: 'coins', amount: 2000, stock: true },
      { cat: 'coins', amount: '3000', price: '123', stock: true },
      { cat: 'gems', amount: 1, price: 1, stock: true },
      { cat: 'pips', amount: 50, price: 10000000000000, stock: true },
    ] };
  const s = makeShop({ search, config: () => Promise.resolve(jsonRes(cfg)) });
  await flush();
  ok(s.run('R.shop_item_markup') === 10, 'config markup above 1000 rejected, query kept');
  ok(s.run('R.rare_item_markup') === 1000, 'config markup at cap 1000 accepted');
  ok(s.run('R.foreign_markup') === 0, 'v662 config zero markup honoured');
  ok(s.run('R.pip_sell') === 0, 'config zero sell rate is authoritative admin state');
  ok(s.run('R.coin1000_sell') === 123456, 'valid config rate applied');
  ok(s.run('R.shop_item_pip') === 111, 'config rate above 1e9 rejected');
  ok(s.run('R.rare_item_pip') === 222, 'numeric-string config rate accepted');
  ok(s.run('R.coin1000') === 333, 'boolean config rate rejected');
  ok(s.run('R.usd') === 50000 && s.run('R.usdt') === 50000, 'config zero usd/usdt do not overwrite');
  const packs = JSON.parse(s.run('JSON.stringify(configPacks)'));
  assert.deepStrictEqual(packs, [
    { cat: 'pips', amount: 10, price: 0, price_usdt: 0, stock: true },
    { cat: 'coins', amount: 2000, price: 247000, price_usdt: 0, stock: true },
    { cat: 'coins', amount: 3000, price: 123, price_usdt: 0, stock: true },
  ]);
  passed++; console.log('ok - packs: integer amounts, dedupe first-wins, explicit 0 honoured, ' +
    'invalid price/cat dropped, missing price from sell rates');
  s.run('selectPack(configPacks[0])');
  ok(s.els.get('packBuy').disabled === true &&
     s.els.get('packBuy').textContent.includes('No price'),
     'explicit zero-price pack is not buyable at a recomputed price');
}

async function scenarioFetchTimeout() {
  const s = makeShop({ config: () => Promise.resolve(jsonRes(SIMPLE_CFG)) });
  await flush();
  s.ctx.fetch = (url, o) => new Promise((_, rej) =>
    o.signal.addEventListener('abort', () =>
      rej(Object.assign(new Error('aborted'), { name: 'AbortError' }))));
  let err = null;
  try { await s.run("fetchWithTimeout('config.json?t=1', {cache:'no-store'}, 20)"); }
  catch (e) { err = e; }
  ok(err && err.name === 'AbortError', 'fetchWithTimeout aborts a hung fetch at the deadline');
}

async function scenarioServiceWorker() {
  const handlers = {};
  let cacheOpens = 0; const puts = [];
  const cache = { match: async () => undefined,
    put: async k => { puts.push(String(k && k.url || k)); },
    delete: async () => true, keys: async () => [] };
  const ctx = {
    console, setTimeout, clearTimeout, URL, Headers, Response, Request,
    location: new URL('https://heiraad.github.io/plato-catalog/sw.js'),
    registration: { scope: 'https://heiraad.github.io/plato-catalog/' },
    navigator: {},
    caches: { open: async () => { cacheOpens++; return cache; },
              keys: async () => [], match: async () => undefined },
    fetch: async () => new Response('ok', { headers: { 'content-type': 'text/html' } }),
    addEventListener: (name, fn) => { handlers[name] = fn; },
  };
  ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(swCode, ctx);
  const dispatch = url => {
    let responded = null;
    handlers.fetch({
      request: { method: 'GET', url, mode: 'cors', destination: '',
                 headers: new Headers(), credentials: 'same-origin' },
      respondWith(p) { responded = p; },
      waitUntil(p) { Promise.resolve(p).catch(() => {}); },
      clientId: '',
    });
    return responded;
  };
  const base = 'https://heiraad.github.io/plato-catalog/';
  for (const u of ['assets/shop/config.json?t=111', 'assets/shop/config.json?t=222',
                   'assets/shop/config.json']) {
    ok(dispatch(base + u) === null, 'SW bypasses shop config variant ' + u);
  }
  ok(cacheOpens === 0 && puts.length === 0, 'shop config never touches the core cache');
  const asset = dispatch(base + 'assets/logo-icon-192.png');
  ok(asset !== null, 'SW still handles ordinary assets');
  await asset;
  const data = dispatch(base + 'data/items.json');
  ok(data !== null, 'SW still handles catalog data');
  await data;
}

(async () => {
  await scenarioConfigRace();
  await scenarioConfigFailure();
  await scenarioHandlerRechecks();
  await scenarioFriendOverflow();
  await scenarioMaxCartSplit();
  await scenarioStaleRate();
  await scenarioConfigValidation();
  await scenarioFetchTimeout();
  await scenarioServiceWorker();
  console.log(passed + ' behavioural checks passed');
  process.exit(0); // shop timers (toast/sending/timeout) would otherwise linger
})().catch(e => { console.error(e); process.exit(1); });
"""


@unittest.skipUnless(shutil.which("node"), "node not available")
class TestV657Shop(unittest.TestCase):
    def test_shop_and_sw_behaviour(self):
        with tempfile.NamedTemporaryFile(
            "w", suffix=".cjs", delete=False, encoding="utf-8"
        ) as f:
            f.write(HARNESS)
            harness = f.name
        try:
            r = subprocess.run(
                ["node", harness, SHOP, SW],
                capture_output=True, text=True, timeout=60,
            )
        finally:
            os.unlink(harness)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("behavioural checks passed", r.stdout)

    def test_syntax(self):
        html = pathlib.Path(SHOP).read_text(encoding="utf-8")
        script = re.findall(r"<script>(.*?)</script>", html, re.S)[-1]
        with tempfile.NamedTemporaryFile(
            "w", suffix=".js", delete=False, encoding="utf-8"
        ) as f:
            f.write(script)
            shop_js = f.name
        try:
            for path in (shop_js, SW):
                r = subprocess.run(
                    ["node", "--check", path],
                    capture_output=True, text=True, timeout=30,
                )
                self.assertEqual(r.returncode, 0, path + ": " + r.stderr)
        finally:
            os.unlink(shop_js)


if __name__ == "__main__":
    unittest.main()
