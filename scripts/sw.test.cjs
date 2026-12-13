'use strict';
// Runs sw.js against fake caches and network: install, offline pages, versioned assets, on-use photos,
// pass-through of outside requests, version cleanup and the emergency switch.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const SCOPE = 'https://barry3687.github.io/blanktime/';
const source = fs.readFileSync(path.join(__dirname, '../sw.js'), 'utf8');
const { collect } = require('./build-sw.cjs');

function world(code = source) {
  const stores = new Map(), listeners = {}, served = [];
  let online = true, claimed = false, skipped = false;
  const keyOf = input => typeof input === 'string' ? new URL(input, SCOPE).href : input.url;
  class FakeCache {
    constructor() { this.rows = new Map(); }
    async put(request, response) { this.rows.set(keyOf(request), response); }
    async match(request, options = {}) {
      const key = keyOf(request);
      if (this.rows.has(key)) return this.rows.get(key).clone();
      if (options.ignoreSearch) { const bare = key.split('?')[0]; for (const [k, v] of this.rows) if (k.split('?')[0] === bare) return v.clone(); }
      return undefined;
    }
    async addAll(requests) { for (const r of requests) { const res = await network(r); if (!res.ok) throw Error('addAll failed ' + r.url); await this.put(r, res); } }
  }
  const caches = {
    async open(name) { if (!stores.has(name)) stores.set(name, new FakeCache()); return stores.get(name); },
    async keys() { return [...stores.keys()]; },
    async delete(name) { return stores.delete(name); },
    async match(request, options) { for (const cache of stores.values()) { const hit = await cache.match(request, options); if (hit) return hit; } return undefined; }
  };
  const version = new Map();
  async function network(request) {
    const url = keyOf(request);
    if (!online) throw new TypeError('Failed to fetch');
    served.push(url);
    const body = 'net:' + url.replace(SCOPE, '') + ':' + (version.get(url.split('?')[0]) || 1);
    const res = new Response(body, { status: url.includes('missing') ? 404 : 200 });
    Object.defineProperty(res, 'type', { value: 'basic' });
    return res;
  }
  const self = {
    location: new URL('sw.js', SCOPE), addEventListener: (type, fn) => { listeners[type] = fn; },
    skipWaiting() { skipped = true; }, clients: { async claim() { claimed = true; } }
  };
  vm.runInNewContext(code, { self, caches, fetch: network, Request, Response, URL, console });
  async function lifecycle(type) { const waits = []; listeners[type]({ waitUntil: p => waits.push(p) }); await Promise.all(waits); }
  async function request(url, { mode = 'no-cors', destination = '', method = 'GET', headers = {} } = {}) {
    let response = null; const waits = [];
    const req = { url: new URL(url, SCOPE).href, mode, destination, method, headers: new Headers(headers) };
    listeners.fetch({ request: req, respondWith: p => { response = p; }, waitUntil: p => waits.push(p) });
    if (!response) return { passed: true };
    const res = await response; await Promise.all(waits); return { passed: false, text: await res.text() };
  }
  return { stores, served, version, lifecycle, request, setOnline(v) { online = v; }, get claimed() { return claimed; }, get skipped() { return skipped; } };
}

(async () => {
  const precache = collect();
  assert.ok(precache.includes('./') && precache.includes('index.html') && precache.some(u => u.startsWith('cloud/vendor/supabase-js')), 'pages and the self-hosted SDK are precached');
  assert.ok(!precache.some(u => /\.(webp|mp3)$/.test(u.split('?')[0])), 'scenery photos and sound wait until used');
  assert.ok(precache.some(u => u.endsWith('tex-chtml.js')) && precache.some(u => u.endsWith('.woff2')), 'formulas render offline');
  assert.ok(!/cdn\.jsdelivr|https:\/\/cdn/.test(fs.readFileSync(path.join(__dirname, '../cloud/client.js'), 'utf8')), 'no external CDN for sign-in');
  assert.equal(/const VERSION = "pending"/.test(source), false, 'sw.js was generated');
  const sdk = await import(require('node:url').pathToFileURL(path.join(__dirname, '../cloud/vendor/supabase-js-2.119.2.esm.js')).href);
  assert.equal(typeof sdk.createClient, 'function', 'self-hosted SDK loads as a module');

  const w = world();
  await w.lifecycle('install');
  const name = [...w.stores.keys()].find(n => n.startsWith('blanktime-precache-'));
  assert.ok(name && w.skipped, 'install precaches and takes over');
  assert.equal(w.stores.get(name).rows.size, precache.length);
  w.stores.set('blanktime-precache-old', { rows: new Map(), async match() {} });
  await w.lifecycle('activate');
  assert.ok(!w.stores.has('blanktime-precache-old') && w.stores.has(name) && w.claimed, 'old versions removed, current kept');

  // Pages: network first and always fresh online; offline falls back, ignoring query strings (callbacks, chapters).
  w.version.set(SCOPE + 'index.html', 2);
  assert.match((await w.request('index.html', { mode: 'navigate' })).text, /index\.html:2/);
  w.setOnline(false);
  assert.match((await w.request('index.html', { mode: 'navigate' })).text, /index\.html:2/, 'offline uses the last page seen');
  assert.match((await w.request('?code=abc', { mode: 'navigate' })).text, /net:/, 'root with a query opens offline');
  assert.match((await w.request('modules/learning/chapters/lesson.html?chapter=ch01&v=x', { destination: 'iframe' })).text, /lesson\.html/);
  assert.match((await w.request('modules/pomodoro/index.html?v=daytime-theme1', { destination: 'iframe' })).text, /pomodoro\/index\.html/);
  assert.match((await w.request('cloud/config.json')).text, /config\.json/, 'cloud settings available offline');

  // Versioned assets: served from cache, no network even online.
  w.setOnline(true); const before = w.served.length;
  const asset = precache.find(u => u.startsWith('assets/app.js'));
  assert.match((await w.request(asset)).text, /app\.js/); assert.equal(w.served.length, before, 'versioned asset from cache');
  w.setOnline(false);
  assert.match((await w.request('assets/app.js?v=next-version')).text, /app\.js/, 'offline with an unseen version falls back to another copy');

  // Photos: fetched on first use, then available offline.
  w.setOnline(true);
  await w.request('modules/pomodoro/assets/098c904bee574904.webp');
  w.setOnline(false);
  assert.match((await w.request('modules/pomodoro/assets/098c904bee574904.webp')).text, /webp/, 'a photo seen once works offline');
  await assert.rejects(w.request('modules/pomodoro/assets/36cd83894d35be17.webp'), /Failed to fetch/, 'unseen photo is simply unavailable offline');
  w.setOnline(true);

  // Never handled: other sites, writes, partial media requests, test pages.
  for (const [url, options] of [['https://example.supabase.co/rest/v1/x', {}], ['https://api.open-meteo.com/v1/forecast', {}], ['index.html', { method: 'POST' }], ['modules/pomodoro/assets/rain.mp3', { headers: { range: 'bytes=0-' } }], ['scripts/weekly-browser.test.html', { mode: 'navigate' }]])
    assert.equal((await w.request(url, options)).passed, true, 'not intercepted: ' + url);

  // Emergency switch: caches deleted, nothing intercepted.
  const off = world(source.replace('const DISABLED = false;', 'const DISABLED = true;'));
  off.stores.set('blanktime-runtime-v1', { rows: new Map(), async match() {} });
  await off.lifecycle('install'); await off.lifecycle('activate');
  assert.equal([...off.stores.keys()].filter(n => n.startsWith('blanktime-')).length, 0, 'disabled worker deletes its caches');
  assert.equal((await off.request('index.html', { mode: 'navigate' })).passed, true, 'disabled worker passes requests through');
  console.log('PASS: precache list (' + precache.length + ' entries, photos on use, self-hosted SDK), install and version cleanup, fresh pages online and cached offline, versioned assets from cache, on-use photos, outside/partial/test requests untouched, emergency switch.');
})().catch(error => { console.error(error); process.exitCode = 1; });
