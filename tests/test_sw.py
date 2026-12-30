#!/usr/bin/env python3
"""Service-worker behaviour tests (sw.js), run through a Node mock harness.

The harness loads the real sw.js in a vm with mocked Cache Storage, fetch
and service-worker globals, then drives fetch/install/activate events:
home-shell fallback only for the home path, network-first exact pages for
categories, a self-contained offline page, one verified CORS image cache
(opaque responses are never stored), content-type guards on every stored
response, the atomic install / runtime-cache-preserving activate,
saveData-aware optional warming (copy, never download), a fresh
manifest on install, WARM_OPTIONAL language fonts, no-cors 404 /
CORS-failure handling, and trim() protected-entry + byte caps.

Run: python3 -m unittest discover -s tests -v
Skips (rather than fails) when node is not available.
"""
import os
import shutil
import subprocess
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SW_PATH = os.path.join(ROOT, "sw.js")

HARNESS = r"""
'use strict';
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const code = fs.readFileSync(process.argv[2], 'utf8');
const version = (code.match(/const VERSION='([^']+)'/) || [])[1];
assert(version, 'VERSION found in sw.js');
const CORE = 'plato-catalog-' + version;
const IMG = 'plato-catalog-runtime-images-v1';
const CORS_IMG = 'plato-catalog-runtime-images-cors-v1';
const FONT = 'plato-catalog-runtime-fonts-v1';
const ORIGIN = 'https://heiraad.github.io';
const SCOPE = ORIGIN + '/plato-catalog/';
const CAT = SCOPE + 'categories/badge.html';
const CDN = 'https://profile.platocdn.com/badges/x.png';
const ASSET_H_TOP=(()=>{const ah=(code.match(/const ASSET_H=(\{[^}]*\});/)||[])[1];return ah?new Function('return '+ah)():{}})();
const SHELL_MARK='<meta name="platodex-version" content="'+version+'">'+['styles.css','assets/styles-views.css','app.js','assets/app-views.js'].map(p=>p+'?v='+version.slice(1)+'&h='+ASSET_H_TOP[p]).join(' ');
const listConst = name => {
  const m = code.match(new RegExp('const ' + name + '=(\\[[^\\]]*\\])'));
  assert(m, name + ' list found in sw.js');
  const ah=(code.match(/const ASSET_H=(\{[^}]*\});/)||[])[1];const ASSET_H=ah?new Function('return '+ah)():{};const assetUrl=p=>p+'?h='+ASSET_H[p];return new Function('VERSION','ASSET_H','assetUrl','return '+m[1])(version,ASSET_H,assetUrl);
};
const REQUIRED = listConst('REQUIRED');
const OPTIONAL = listConst('OPTIONAL');
const DEFERRED = listConst('DEFERRED');
const PROFILE = listConst('PROFILE');
let passed = 0;
function ok(cond, msg) { assert(cond, msg); passed++; console.log('ok - ' + msg); }
async function bodyIs(res, expected, msg) {
  const t = await res.text();
  ok(t.startsWith(expected), msg + ' (got ' + JSON.stringify(t.slice(0, 90)) + ')');
}

class FakeResponse {
  constructor(body = '', init = {}) {
    this._body = body == null ? '' : (typeof Blob!=='undefined'&&body instanceof Blob?'':String(body)); this._blob=(typeof Blob!=='undefined'&&body instanceof Blob)?body:null;
    this.status = init.status !== undefined ? init.status : 200;
    this.ok = this.status >= 200 && this.status < 300;
    this.headers = new Headers(init.headers || {});
    this.type = init.type || 'default';
    this.url = init.url || '';
    this.redirected = false;
  }
  clone() {
    return new FakeResponse(this._blob||this._body, {
      status: this.status, type: this.type, url: this.url,
      headers: Object.fromEntries(this.headers.entries()),
    });
  }
  async text() { return this._blob?await this._blob.text():this._body; }
  async json() { return JSON.parse(await this.text()); }
  async blob() { return this._blob||new Blob([this._body]); }
  static error() {
    const r = new FakeResponse('', { status: 0 });
    r.type = 'error'; r.ok = false; return r;
  }
}
const html = (body, init = {}) => new FakeResponse(body+SHELL_MARK, {
  headers: { 'content-type': 'text/html; charset=utf-8' }, ...init,
});
const opaque = body => new FakeResponse(body, { status: 0, type: 'opaque' });
/* v536 G2: harness bodies for JSON slots must be shape-valid, like the
   real data files, or the SW correctly refuses to cache them. */
const ITEMS_JSON = JSON.stringify({meta:{count:1,coins:1,pips:0,dual:0,
  animated:0,visual_known:1,visual_unknown:0,images_present:0,images_missing:1,
  image_base:'https://profile.platocdn.com/',
  audio_base:'https://game-assets-prod.platocdn.com/'},types:['Badge'],hues:['red'],
  items:[['1','One',0,0,0,0,'',0,0]]}); /* v537 G5: harness fixture is builder-valid */
const jsonBodyFor = u =>
  u.endsWith('data/items.json') ? ITEMS_JSON
  : u.endsWith('data/events.json') ? '{"events":[]}'
  : u.endsWith('data/profile-assets.json')
    ? '{"banner":{},"frame":{},"bubble":{},"badge":{}}'
  : u.endsWith('data/id-colors.json') ? '[["Red","#ff0000"]]'
  : u.endsWith('manifest.webmanifest')
    ? '{"name":"PlatoDex","icons":[{"src":"assets/logo-icon-192.png"}]}'
  : '{}';
const typedOk = req => {
  const u = req.url;
  const type = u.endsWith('.css') || u.includes('.css?') ? 'text/css'
    : u.endsWith('.js') || u.includes('.js?') ? 'text/javascript'
    : u.endsWith('.json') || u.endsWith('.webmanifest') ? 'application/json'
    : u.endsWith('.woff2') ? 'font/woff2'
    : /\.(?:png|jpe?g|webp)$/.test(u) ? 'image/png'
    : 'text/html; charset=utf-8';
  const rel=u.replace(SCOPE,'').split('?')[0];
  const body = (u.endsWith('.json') || u.endsWith('.webmanifest'))
    ? jsonBodyFor(u)
    : (ASSET_H_TOP[rel]||rel==='index.html')
      ? fs.readFileSync(require('path').join(require('path').dirname(process.argv[2]),rel),'utf8') : 'OK';
  return new FakeResponse(body, { headers: { 'content-type': type } });
};
const corsImg = (body, init = {}) => new FakeResponse(body, {
  type: 'cors', headers: { 'content-type': 'image/png' }, ...init,
});

class FakeRequest {
  constructor(input, init = {}) {
    if (typeof input === 'string') {
      this.url = new URL(input, SCOPE).href;
      this.method = 'GET'; this.mode = 'cors'; this.destination = '';
      this.credentials = 'same-origin'; this.headers = new Headers();
    } else {
      this.url = input.url; this.method = input.method; this.mode = input.mode;
      this.destination = input.destination; this.credentials = input.credentials;
      this.headers = new Headers(input.headers);
    }
    if (init.method) this.method = init.method;
    if (init.mode) this.mode = init.mode;
    if (init.cache) this.cache = init.cache;
    if (init.credentials) this.credentials = init.credentials;
    if (init.headers) this.headers = new Headers(init.headers);
  }
  clone() { return new FakeRequest(this); }
}

class FakeCache {
  constructor(store, fetchFn) { this.store = store; this.fetchFn = fetchFn; }
  keyOf(req, ignoreSearch = false) {
    const u = new URL(typeof req === 'string' ? new URL(req, SCOPE).href : req.url);
    if (ignoreSearch) u.search = '';
    u.hash = '';
    return u.href;
  }
  async match(req, opts = {}) {
    if (opts.ignoreSearch) {
      const want = this.keyOf(req, true);
      for (const [key, val] of this.store) {
        const ku = new URL(key); ku.search = '';
        if (ku.href === want) return val.clone();
      }
      return undefined;
    }
    const v = this.store.get(this.keyOf(req));
    return v ? v.clone() : undefined;
  }
  async put(req, res) { this.store.set(this.keyOf(req), res.clone()); }
  async add(req) {
    const r = await this.fetchFn(req);
    if (!r.ok) throw new Error('cache.add failed');
    await this.put(req, r);
  }
  async addAll(reqs) { /* atomic, like the real Cache.addAll */
    const got = [];
    for (const req of reqs) {
      const r = await this.fetchFn(req);
      if (!r.ok) throw new Error('cache.addAll failed');
      got.push([req, r]);
    }
    for (const [req, r] of got) await this.put(req, r);
  }
  async keys() { return [...this.store.keys()].map(url => new FakeRequest(url)); }
  async delete(req) { return this.store.delete(this.keyOf(req)); }
}

function makeEnv(seed, handlerRef, opts = {}) {
  const listeners = {}, stores = new Map(), fetchCalls = [];
  for (const [name, entries] of Object.entries(seed || {})) {
    const m = new Map();
    for (const [url, res] of Object.entries(entries)) {
      m.set(new URL(url, SCOPE).href, res.clone());
    }
    stores.set(name, m);
  }
  const fetchFn = async (req, init) => {
    const r = (req instanceof FakeRequest && !init) ? req : new FakeRequest(req, init || {});
    fetchCalls.push(r.url);
    if (!handlerRef.fn) throw new Error('offline');
    return handlerRef.fn(r);
  };
  const caches = {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      return new FakeCache(stores.get(name), fetchFn);
    },
    async keys() { return [...stores.keys()]; },
    async delete(name) { return stores.delete(name); },
    async match(req, opts = {}) {
      for (const m of stores.values()) {
        const hit = await new FakeCache(m, fetchFn).match(req, opts);
        if (hit) return hit;
      }
      return undefined;
    },
  };
  const self = {
    location: new URL(SCOPE + 'sw.js'),
    registration: { scope: SCOPE },
    skipped: false, claimed: false,
    navigator: { connection: { saveData: !!opts.saveData } },
    crypto: require('crypto').webcrypto,
    addEventListener: (t, f) => { listeners[t] = f; },
    skipWaiting: async () => { self.skipped = true; },
    clients: { claim: async () => { self.claimed = true; } },
  };
  const sandbox = {
    self, location: self.location, caches, fetch: fetchFn,
    Request: FakeRequest, Response: FakeResponse, Headers, URL, console, crypto: require('crypto').webcrypto, AbortController, setTimeout, clearTimeout,
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'sw.js' });

  async function dispatch(type, event) {
    listeners[type](event);
    if (event.responsePromise) event.response = await event.responsePromise;
    await Promise.allSettled(event.waits || []);
    return event;
  }
  function lifecycle(type) {
    const e = { waits: [], waitUntil(p) { this.waits.push(Promise.resolve(p)); } };
    return dispatch(type, e);
  }
  function fetchEvent(url, init = {}) {
    const req = new FakeRequest(url);
    Object.assign(req, { mode: 'navigate', destination: 'document' }, init);
    if (init.headers) req.headers = new Headers(init.headers);
    const e = {
      request: req, waits: [],
      respondWith(p) { this.responsePromise = Promise.resolve(p); },
      waitUntil(p) { this.waits.push(Promise.resolve(p)); },
    };
    return dispatch('fetch', e);
  }
  function message(data) {
    const e = { data, waits: [],
      waitUntil(p) { this.waits.push(Promise.resolve(p)); } };
    return dispatch('message', e);
  }
  return { self, stores, fetchCalls, fetchEvent, lifecycle, message };
}

const offline = () => { throw new Error('offline'); };

(async () => {
  /* --- uncached category online: network page, never the home shell --- */
  {
    const h = { fn: req => html(req.url === CAT ? 'CATEGORY' : 'OTHER') };
    const env = makeEnv({ [CORE]: { 'index.html': html('HOME') } }, h);
    let e = await env.fetchEvent(CAT);
    await bodyIs(e.response, 'CATEGORY', 'uncached category online serves the category page');
    ok(env.stores.get(CORE).has(CAT), 'category page cached under its exact URL');
    h.fn = offline;
    e = await env.fetchEvent(CAT);
    await bodyIs(e.response, 'CATEGORY', 'cached category served offline (exact page)');
    e = await env.fetchEvent(CAT + '?utm=x');
    await bodyIs(e.response, 'CATEGORY', 'query variant of a cached category served offline');
  }

  /* --- uncached category/other offline: self-contained offline page --- */
  {
    const env = makeEnv({ [CORE]: { 'index.html': html('HOME') } }, { fn: offline });
    for (const url of [CAT, SCOPE + 'categories/', SCOPE + 'nope.html']) {
      const e = await env.fetchEvent(url);
      const t = await e.response.text();
      ok(e.response.status === 503, 'offline uncached ' + url + ' -> 503');
      ok((e.response.headers.get('content-type') || '').includes('text/html'),
         'offline page is HTML for ' + url);
      ok(t.includes('offline') && !t.includes('HOME'),
         'offline page, not home shell, for ' + url);
      ok(t.includes('href="/plato-catalog/"'),
         'offline page links to the scope-root home for ' + url);
      ok(!t.includes('<link') && !t.includes('src='),
         'offline page is self-contained (no external/relative assets) for ' + url);
    }
  }

  /* --- home paths keep the shell fallback; home is stale-while-revalidate --- */
  {
    const h = { fn: offline };
    const env = makeEnv({ [CORE]: { 'index.html': html('HOME-OLD') } }, h);
    for (const url of [SCOPE, SCOPE + 'index.html', SCOPE.slice(0, -1)]) {
      const e = await env.fetchEvent(url);
      await bodyIs(e.response, 'HOME-OLD', 'home shell fallback for ' + url);
    }
    h.fn = () => html('HOME-NEW');
    let e = await env.fetchEvent(SCOPE);
    await bodyIs(e.response, 'HOME-OLD', 'home serves shell immediately (SWR)');
    h.fn = offline;
    e = await env.fetchEvent(SCOPE + 'index.html');
    await bodyIs(e.response, 'HOME-NEW', 'home shell revalidated in the background');
  }

  /* --- category network-first: fresh wins, 404 is real, 5xx uses exact --- */
  {
    const h = { fn: () => html('CAT-NEW') };
    const env = makeEnv(
      { [CORE]: { 'index.html': html('HOME'), [CAT]: html('CAT-OLD') } }, h);
    let e = await env.fetchEvent(CAT);
    await bodyIs(e.response, 'CAT-NEW', 'category is network-first, not stale cache');
    h.fn = () => html('SERVER ERROR', { status: 500 });
    e = await env.fetchEvent(CAT);
    await bodyIs(e.response, 'CAT-NEW', 'category 5xx falls back to the exact cached page');
  }
  {
    const h = { fn: () => html('NOT FOUND', { status: 404 }) };
    const env = makeEnv({ [CORE]: { 'index.html': html('HOME') } }, h);
    let e = await env.fetchEvent(CAT);
    ok(e.response.status === 404, 'category 404 returned as-is online');
    await bodyIs(e.response, 'NOT FOUND', 'category 404 body is not replaced');
    h.fn = offline;
    e = await env.fetchEvent(CAT);
    ok(e.response.status === 503, '404 category page was not cached as a page');
  }

  /* --- data and assets keep their existing behaviour --- */
  {
    const env = makeEnv(
      { [CORE]: { 'data/items.json': new FakeResponse(ITEMS_JSON,
          { headers: { 'content-type': 'application/json' } }),
                  'assets/logo-icon-192.png': corsImg('LOGO') } },
      { fn: offline });
    let e = await env.fetchEvent(SCOPE + 'data/items.json',
      { mode: 'cors', destination: '' });
    await bodyIs(e.response, ITEMS_JSON, 'cached data served offline');
    e = await env.fetchEvent(SCOPE + 'data/details.json',
      { mode: 'cors', destination: '' });
    ok(e.response.status === 503, 'uncached data offline -> 503');
    await bodyIs(e.response, '{"error":"offline"}', 'uncached data offline -> JSON error');
    e = await env.fetchEvent(SCOPE + 'assets/logo-icon-192.png',
      { mode: 'no-cors', destination: 'image' });
    await bodyIs(e.response, 'LOGO', 'cached asset served cache-first offline');
    e = await env.fetchEvent(CAT, { method: 'POST' });
    ok(!e.responsePromise, 'non-GET requests are not intercepted');
  }

  /* --- CORS CDN images: separate cache, opaque never answers CORS --- */
  {
    const h = { fn: () => corsImg('CORS-PNG') };
    const env = makeEnv({ [IMG]: { [CDN]: opaque('OPAQUE') } }, h);
    let e = await env.fetchEvent(CDN, { mode: 'cors', destination: 'image' });
    await bodyIs(e.response, 'CORS-PNG',
      'CORS request ignores the opaque cache entry and fetches readable pixels');
    ok(env.stores.get(IMG) && env.stores.get(IMG).get(CDN).headers.get('x-cache-bytes'),
       'CORS image stored in the single runtime cache');
    ok(env.stores.get(IMG).size === 1,
       'legacy opaque entry replaced, not duplicated, by the CORS copy');
    const calls = env.fetchCalls.length;
    h.fn = offline;
    e = await env.fetchEvent(CDN, { mode: 'cors', destination: 'image' });
    await bodyIs(e.response, 'CORS-PNG', 'CORS image served from its cache offline');
    ok(env.fetchCalls.length === calls, 'CORS cache hit needs no network');
  }
  {
    const env = makeEnv({}, { fn: offline });
    const e = await env.fetchEvent(CDN, { mode: 'cors', destination: 'image' });
    ok(e.response.type === 'error' && e.response.status === 0,
       'CORS request uncached fails cleanly offline');
    await bodyIs(e.response, '', 'opaque body is never served to a CORS request');
  }
  {
    /* no-cors images are verified with a CORS-readable fetch before
       caching, so an opaque error can never be replayed as the image. */
    const h = { fn: () => corsImg('VERIFIED') };
    const env = makeEnv({ [IMG]: { [CDN]: corsImg('CORS-PNG') } }, h);
    let e = await env.fetchEvent(CDN, { mode: 'no-cors', destination: 'image' });
    await bodyIs(e.response, 'CORS-PNG',
      'no-cors request reuses the verified CORS copy (one cache, no double download)');
    h.fn = offline;
    e = await env.fetchEvent(CDN, { mode: 'no-cors', destination: 'image' });
    await bodyIs(e.response, 'CORS-PNG', 'verified image served from cache offline');
  }
  {
    const h = { fn: () => opaque('OPAQUE-404') };
    const env = makeEnv({}, h);
    let e = await env.fetchEvent(CDN, { mode: 'no-cors', destination: 'image' });
    await bodyIs(e.response, 'OPAQUE-404', 'unverifiable opaque response still served online');
    ok(!env.stores.has(IMG) || env.stores.get(IMG).size === 0,
       'opaque response is never cached');
    h.fn = offline;
    e = await env.fetchEvent(CDN, { mode: 'no-cors', destination: 'image' });
    const t = await e.response.text();
    ok(t.includes('Offline'), 'opaque error is not replayed offline');
  }
  {
    const h = { fn: () => corsImg('NOPE', { status: 404 }) };
    const env = makeEnv({}, h);
    let e = await env.fetchEvent(CDN, { mode: 'cors', destination: 'image' });
    ok(e.response.status === 404, 'CORS image 404 returned as-is');
    ok(!env.stores.has(IMG) || env.stores.get(IMG).size === 0,
       'CORS image 404 is not cached');
    h.fn = offline;
    e = await env.fetchEvent(CDN, { mode: 'cors', destination: '' });
    ok(e.response.type === 'error',
       'uncached CORS fetch offline rejects (caller fallback preserved)');
    e = await env.fetchEvent(CDN,
      { mode: 'cors', destination: 'image', credentials: 'include' });
    ok(!e.responsePromise, 'credentialed CORS image bypasses the runtime cache');
    e = await env.fetchEvent('https://profile.platocdn.com/badges/y.png',
      { mode: 'no-cors', destination: 'image' });
    ok((await e.response.text()).includes('Offline'),
       'uncached no-cors image offline keeps the placeholder');
  }

  /* --- install stays atomic; activate keeps every runtime cache --- */
  {
    const env = makeEnv({}, { fn: typedOk });
    await env.lifecycle('install');
    ok(env.self.skipped, 'install skipWaiting after the atomic core precache');
    ok(env.stores.get(CORE).size >= 9, 'required core precached (install icon + default avatar runtime-cache on use)');
    /* v573 audit B1: profile pair is not install-precached. */
    ok(!env.fetchCalls.some(u => u.includes('app-profile') || u.includes('styles-profile')),
       'install does not download the lazy profile pair (B1)');
    ok(PROFILE.every(u => !env.stores.get(CORE).has(SCOPE + u)),
       'install does not store the lazy profile pair (B1)');
    /* Idle warm / first open runtime-caches the exact versioned pair. */
    for (const u of PROFILE) {
      const e = await env.fetchEvent(SCOPE + u, { mode: 'no-cors', destination: u.endsWith('.css') || u.includes('.css?') ? 'style' : 'script' });
      ok(e.response && e.response.ok, 'profile pair served on demand: ' + u);
    }
    await new Promise(r => setTimeout(r, 0));
    ok(PROFILE.every(u => env.stores.get(CORE).has(SCOPE + u)),
       'profile pair runtime-cached after first load (offline after warm)');
  }
  {
    const env = makeEnv({}, {
      fn: req => { if (req.url.includes('app.js')) throw new Error('boom');
                   return typedOk(req); },
    });
    const e = await env.lifecycle('install');
    let rejected = false;
    try { await e.waits[0]; } catch (err) { rejected = true; }
    ok(rejected && !env.self.skipped,
       'one failed required file fails install (old worker keeps serving)');
    ok(!env.stores.has(CORE), 'failed install leaves no partial core cache');
  }
  {
    const env = makeEnv({
      'plato-catalog-v0-old': { 'index.html': html('OLD') },
      [CORE]: { 'index.html': html('HOME') },
      [IMG]: { [CDN]: opaque('OPAQUE') },
      [CORS_IMG]: { [CDN]: corsImg('CORS-PNG') },
      [FONT]: { 'https://fonts.gstatic.com/x.woff2': corsImg('FONT') },
    }, { fn: typedOk });
    await env.lifecycle('activate');
    ok(!env.stores.has('plato-catalog-v0-old'), 'activate deletes the old core cache');
    ok(env.stores.has(IMG) && !env.stores.has(CORS_IMG) && !env.stores.has(FONT),
       'activate keeps the image cache, purges legacy CORS/font caches');
    ok(env.self.claimed, 'activate claims clients');
  }

  /* --- content-type guards: a 200 HTML error page poisons nothing --- */
  {
    const h = { fn: () => html('ERROR PAGE') };
    const env = makeEnv({}, h);
    let e = await env.fetchEvent(SCOPE + 'data/items.json',
      { mode: 'cors', destination: '' });
    await bodyIs(e.response, 'ERROR PAGE', 'wrong-type data still served online');
    ok(!env.stores.get(CORE) || env.stores.get(CORE).size === 0,
       'HTML response is not cached as JSON data');
    h.fn = offline;
    e = await env.fetchEvent(SCOPE + 'data/items.json',
      { mode: 'cors', destination: '' });
    ok(e.response.status === 503, 'poisoned data entry never replayed offline');
  }
  {
    /* pre-poisoned cache entry is ignored and refetched */
    const env = makeEnv(
      { [CORE]: { 'data/items.json': html('POISON') } },
      { fn: () => new FakeResponse(ITEMS_JSON,
          { headers: { 'content-type': 'application/json' } }) });
    const e = await env.fetchEvent(SCOPE + 'data/items.json',
      { mode: 'cors', destination: '' });
    await bodyIs(e.response, ITEMS_JSON, 'poisoned cached data is refetched');
  }
  {
    const h = { fn: () => new FakeResponse('NOT AN IMAGE',
      { type: 'cors', headers: { 'content-type': 'text/html' } }) };
    const env = makeEnv({}, h);
    const e = await env.fetchEvent(CDN, { mode: 'cors', destination: 'image' });
    await bodyIs(e.response, 'NOT AN IMAGE', 'wrong-type CDN body served online');
    ok(!env.stores.has(IMG) || env.stores.get(IMG).size === 0,
       'non-image CDN response is not cached as an image');
  }
  {
    /* redirected navigation must not store another page under this key */
    const env = makeEnv({ [CORE]: { 'index.html': html('HOME') } },
      { fn: () => html('OTHER PAGE', { url: SCOPE + 'categories/frame.html' }) });
    const e = await env.fetchEvent(CAT);
    await bodyIs(e.response, 'OTHER PAGE', 'redirected page served as-is online');
    ok(!env.stores.get(CORE).has(CAT),
       'redirected page not stored under the requested category key');
  }
  {
    /* arbitrary same-origin paths are served, never stored */
    const env = makeEnv({}, { fn: () => html('RANDOM') });
    const url = SCOPE + 'some/random/path?x=1';
    const e = await env.fetchEvent(url, { mode: 'cors', destination: '' });
    await bodyIs(e.response, 'RANDOM', 'arbitrary same-origin fetch served');
    ok(!env.stores.get(CORE) || env.stores.get(CORE).size === 0,
       'arbitrary same-origin response is not runtime-cached');
  }


  /* --- no-cors: a readable 404 is final; CORS failure falls back --- */
  {
    const h = { fn: () => corsImg('NOPE', { status: 404 }) };
    const env = makeEnv({}, h);
    const e = await env.fetchEvent(CDN, { mode: 'no-cors', destination: 'image' });
    ok(e.response.status === 404, 'no-cors image 404 returned as-is');
    await bodyIs(e.response, 'NOPE', 'no-cors 404 body is not replaced');
    ok(env.fetchCalls.length === 1,
       'no-cors 404 needs one fetch only (no opaque retry)');
    ok(!env.stores.has(IMG) || env.stores.get(IMG).size === 0,
       'no-cors 404 is never cached');
  }
  {
    const h = { fn: req => {
      if (req.mode === 'cors') throw new Error('no CORS');
      return opaque('OPAQUE-FALLBACK');
    } };
    const env = makeEnv({}, h);
    const e = await env.fetchEvent(CDN, { mode: 'no-cors', destination: 'image' });
    await bodyIs(e.response, 'OPAQUE-FALLBACK',
      'CORS verification failure serves the original no-cors response');
    ok(env.fetchCalls.length === 2, 'fallback retries as the original request');
    ok(!env.stores.has(IMG) || env.stores.get(IMG).size === 0,
       'unverified fallback response is never cached');
  }

  /* --- install: the manifest is fresh, never a stale copied one --- */
  {
    const old = {};
    for (const u of REQUIRED) old[u] = typedOk(new FakeRequest(u));
    old['manifest.webmanifest'] = new FakeResponse('{"name":"OLD-MANIFEST","icons":[{"src":"assets/logo-icon-192.png"}]}',
      { headers: { 'content-type': 'application/manifest+json' } });
    const h = { fn: req => req.url.endsWith('manifest.webmanifest')
      ? new FakeResponse('{"name":"NEW-MANIFEST","icons":[{"src":"assets/logo-icon-192.png"}]}',
          { headers: { 'content-type': 'application/manifest+json' } })
      : typedOk(req) };
    const env = makeEnv({ 'plato-catalog-v0-old': old }, h);
    await env.lifecycle('install');
    const stored = env.stores.get(CORE).get(SCOPE + 'manifest.webmanifest');
    ok(stored && (await stored.text()) === '{"name":"NEW-MANIFEST","icons":[{"src":"assets/logo-icon-192.png"}]}',
       'install fetches a fresh manifest (stale copy never shadows it)');
    ok(env.fetchCalls.some(u => u.endsWith('manifest.webmanifest')),
       'manifest was actually requested at install');
  }

  /* --- activate warming: OPTIONAL fetched, DEFERRED copy-only;
         saveData downloads nothing but still copies OPTIONAL over --- */
  const warmSeed = () => {
    const old = { 'index.html': html('OLD') };
    for (const u of OPTIONAL) old[u] = typedOk(new FakeRequest(u));
    for (const u of DEFERRED) old[u] = new FakeResponse('OLD-DEFERRED',
      { headers: { 'content-type': u.endsWith('.png') ? 'image/png' : 'font/woff2' } });
    return { 'plato-catalog-v0-old': old, [CORE]: { 'index.html': html('HOME') } };
  };
  {
    const env = makeEnv(warmSeed(), { fn: typedOk });
    await env.lifecycle('activate');
    for (const u of OPTIONAL) {
      ok(env.stores.get(CORE).has(new URL(u, SCOPE).href),
         'activate warms OPTIONAL ' + u);
      ok(!env.fetchCalls.some(c => c === new URL(u, SCOPE).href),
         'OPTIONAL copied from old cache, not refetched: ' + u);
    }
    for (const u of DEFERRED) {
      const hit = env.stores.get(CORE).get(new URL(u, SCOPE).href);
      ok(hit && (await hit.text()) === 'OLD-DEFERRED',
         'activate copies DEFERRED from old cache: ' + u);
      ok(!env.fetchCalls.some(c => c === new URL(u, SCOPE).href),
         'DEFERRED never downloaded at activate: ' + u);
    }
    ok(!env.stores.has('plato-catalog-v0-old'),
       'old cache deleted after warming copies are safe');
  }
  {
    const env = makeEnv(warmSeed(), { fn: typedOk }, { saveData: true });
    await env.lifecycle('activate');
    ok(env.fetchCalls.length === 0,
       'saveData activate downloads nothing (got ' + env.fetchCalls + ')');
    for (const u of [...OPTIONAL, ...DEFERRED]) {
      ok(env.stores.get(CORE).has(new URL(u, SCOPE).href),
         'saveData still copies ' + u + ' from the old cache');
    }
    ok(!env.stores.has('plato-catalog-v0-old'),
       'saveData old cache deleted only after copies are safe');
  }

  /* --- WARM_OPTIONAL message: active-language fonts only --- */
  {
    const fa = ['assets/fonts/vazirmatn-arabic.woff2',
                'assets/fonts/vazirmatn-latin.woff2'];
    const env = makeEnv(
      { [CORE]: { [fa[0]]: new FakeResponse('CACHED',
          { headers: { 'content-type': 'font/woff2' } }) } },
      { fn: typedOk });
    await env.message({ type: 'WARM_OPTIONAL', lang: 'fa' });
    ok(env.fetchCalls.length === 6 && /* v630: PROFILE pair + profile data + OPTIONAL(events) + fa font, maskable not warmed */
       env.fetchCalls.includes(SCOPE + fa[1]),
       'WARM_OPTIONAL fa fetches OPTIONAL files + uncached fa font (v454)');
    ok(env.stores.get(CORE).has(SCOPE + fa[1]), 'warmed fa font stored');
    const kept = env.stores.get(CORE).get(SCOPE + fa[0]);
    ok((await kept.text()) === 'CACHED', 'cached fa font not refetched');
    await env.message({ type: 'WARM_OPTIONAL', lang: 'xx' });
    await env.message({ type: 'WARM_OPTIONAL', lang: 'en' });
    ok(env.fetchCalls.length === 7,
       'WARM_OPTIONAL en fetches Inter once (v645 not precached), unknown nothing');
    await env.message({ type: 'SKIP_WAITING' });
    ok(env.self.skipped, 'SKIP_WAITING message skips waiting');
  }
  {
    const env = makeEnv({}, { fn: typedOk }, { saveData: true });
    await env.message({ type: 'WARM_OPTIONAL', lang: 'fa' });
    ok(env.fetchCalls.length === 0, 'saveData WARM_OPTIONAL downloads nothing');
    ok(!env.stores.has(CORE) || env.stores.get(CORE).size === 0,
       'saveData WARM_OPTIONAL stores nothing');
  }
  {
    const env = makeEnv({}, { fn: () => html('ERROR PAGE') });
    await env.message({ type: 'WARM_OPTIONAL', lang: 'es' });
    ok(!env.stores.get(CORE) ||
       !env.stores.get(CORE).has(SCOPE + 'assets/fonts/inter-latin-ext.woff2'),
       'wrong-type font response is not warmed into the cache');
  }

  /* --- trim: protected core entries are never evicted --- */
  {
    const seed = {};
    const protectedUrls = [...REQUIRED, ...PROFILE, ...OPTIONAL, ...DEFERRED]
      .map(u => new URL(u, SCOPE).href);
    for (const u of protectedUrls) seed[u] = typedOk(new FakeRequest(u));
    for (let i = 0; i < 145; i++) {
      seed[SCOPE + 'assets/old-' + i + '.png'] = corsImg('OLD' + i);
    }
    const env = makeEnv({ [CORE]: seed }, { fn: () => corsImg('TRIGGER') });
    const trigger = SCOPE + 'assets/trigger.png';
    const e = await env.fetchEvent(trigger,
      { mode: 'no-cors', destination: 'image' });
    await bodyIs(e.response, 'TRIGGER', 'trim trigger asset served');
    const store = env.stores.get(CORE);
    ok(store.size <= 140, 'core trimmed to its entry cap (got ' + store.size + ')');
    ok(protectedUrls.every(u => store.has(u)),
       'trim never evicts a protected core entry');
    ok(store.has(trigger), 'trim keeps the newest entry');
    ok(!store.has(SCOPE + 'assets/old-0.png'),
       'trim evicts the oldest unprotected entries first');
  }

  /* --- trim: byte cap evicts oldest images past 60 MiB --- */
  {
    const mib = { headers: { 'content-type': 'image/png',
                             'content-length': '1048576' } };
    const seed = {};
    for (let i = 0; i < 301; i++) {
      seed['https://profile.platocdn.com/x/' + i + '.png'] =
        corsImg('IMG' + i, mib);
    }
    const tiny = { headers: { 'content-type': 'image/png',
                              'content-length': '1024' } };
    const env = makeEnv({ [IMG]: seed }, { fn: () => corsImg('NEW', tiny) });
    /* Byte scan is periodic (every 25 puts, phase is an internal
       detail): drive 25 negligible-size puts so a scan must run,
       and the cap must hold whenever in the cycle it ran. */
    let trigger, e;
    for (let i = 0; i < 25; i++) {
      trigger = 'https://profile.platocdn.com/x/new' + i + '.png';
      e = await env.fetchEvent(trigger, { mode: 'cors', destination: 'image' });
    }
    await bodyIs(e.response, 'NEW', 'byte-trim trigger image served');
    const store = env.stores.get(IMG);
    let total = 0;
    for (const r of store.values()) {
      total += Number(r.headers.get('content-length')) || 0;
    }
    ok(total <= 60 * 1024 * 1024 + 25 * 1024,
       'image cache trimmed to the byte cap (got ' + total + ')');
    ok(store.has(trigger), 'byte trim keeps the newest image');
    ok(!store.has('https://profile.platocdn.com/x/0.png'),
       'byte trim evicts the oldest images first');
  }

  {
    /* No content-length: real body size decides, so 70 x 1 MiB
       headerless images still trim to the cap (a 250 KB guess
       would see only ~17 MiB and evict nothing). */
    const big = 'x'.repeat(1024 * 1024);
    const seed = {};
    for (let i = 0; i < 70; i++) {
      seed['https://profile.platocdn.com/y/' + i + '.png'] = corsImg(big);
    }
    const env = makeEnv({ [IMG]: seed }, { fn: () => corsImg('SMALL') });
    let trigger;
    for (let i = 0; i < 25; i++) {
      trigger = 'https://profile.platocdn.com/y/new' + i + '.png';
      await env.fetchEvent(trigger, { mode: 'cors', destination: 'image' });
    }
    const store = env.stores.get(IMG);
    ok(store.size <= 85,
       'headerless byte trim evicted to the cap (got ' + store.size + ')');
    ok(store.has(trigger), 'headerless byte trim keeps the newest image');
    ok(!store.has('https://profile.platocdn.com/y/0.png'),
       'headerless byte trim evicts the oldest first');
  }

  console.log('SW-HARNESS-PASS ' + passed + ' assertions');
})().catch(err => { console.error(err); process.exit(1); });
"""


class ServiceWorkerTests(unittest.TestCase):
    def test_sw_behaviour_with_node_harness(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node not available for the sw.js harness")
        with tempfile.TemporaryDirectory() as tmp:
            harness = os.path.join(tmp, "sw_harness.js")
            with open(harness, "w", encoding="utf-8") as f:
                f.write(HARNESS)
            proc = subprocess.run(
                [node, harness, SW_PATH],
                capture_output=True, text=True, timeout=60,
            )
        self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)
        self.assertIn("SW-HARNESS-PASS", proc.stdout)


if __name__ == "__main__":
    unittest.main()
