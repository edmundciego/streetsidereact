const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function worker() {
  const listeners = {};
  const stores = new Map();
  const calls = [];
  let handler = async (request) => new Response(request.headers.get('latitude') || 'no-location');
  const cacheFor = (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const entries = stores.get(name);
    return {
      async match(request) { return entries.get(typeof request === 'string' ? request : request.url)?.clone(); },
      async put(request, response) { entries.set(request.url, response.clone()); },
      async delete(request) { return entries.delete(request.url); },
      async keys() { return Array.from(entries.keys(), (url) => new Request(url)); },
      async add(url) { entries.set(url, new Response('offline')); },
    };
  };
  const caches = {
    async open(name) { return cacheFor(name); },
    async keys() { return [...stores.keys()]; },
    async delete(name) { return stores.delete(name); },
    async match(request) {
      for (const name of stores.keys()) {
        const response = await cacheFor(name).match(request);
        if (response) return response;
      }
    },
  };
  const self = { location: { origin: 'https://www.streetsideapp.com' }, clients: { claim: async () => {} }, skipWaiting() {}, addEventListener(type, cb) { listeners[type] = cb; } };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public/sw.js'), 'utf8'), {
    self, caches, URL, Request, Response, Date, Promise,
    fetch: (request) => { calls.push(request); return handler(request); },
  });
  return {
    calls, stores,
    setFetch(fn) { handler = fn; },
    async dispatch(request) {
      let result;
      const pending = [];
      let dispatching = true;
      listeners.fetch({ request, respondWith(promise) { result = promise; }, waitUntil(promise) { assert.ok(dispatching, 'waitUntil registered during event dispatch'); pending.push(promise); } });
      dispatching = false;
      if (!result) return null;
      const response = await result;
      await Promise.all(pending);
      return response;
    },
    async activate() {
      let promise;
      listeners.activate({ waitUntil(value) { promise = value; } });
      await promise;
    },
  };
}

const request = (path, headers = {}, options = {}) => new Request(`https://base.streetsideapp.com${path}`, { headers, ...options });

test('anonymous nearby requests retain exact location and query variants, including missing coordinates', async () => {
  const w = worker();
  const a = request('/api/v1/stores/latest?limit=10', { latitude: '17.100001', longitude: '-88.1', zoneid: '[1]' });
  const b = request('/api/v1/stores/latest?limit=10', { latitude: '17.100002', longitude: '-88.1', zoneid: '[1]' });
  const missing = request('/api/v1/stores/latest?limit=10', { zoneid: '[1]' });
  assert.equal(await (await w.dispatch(a)).text(), '17.100001');
  assert.equal(await (await w.dispatch(b)).text(), '17.100002');
  assert.equal(await (await w.dispatch(missing)).text(), 'no-location');
  w.setFetch(async () => { throw Error('offline'); });
  assert.equal(await (await w.dispatch(a)).text(), '17.100001');
  assert.equal(await (await w.dispatch(b)).text(), '17.100002');
  assert.equal(await (await w.dispatch(missing)).text(), 'no-location');
  assert.equal(await w.dispatch(request('/api/v1/stores/latest?limit=11', { latitude: '17.100001', longitude: '-88.1', zoneid: '[1]' })).catch(() => null), null);
  assert.equal(w.calls[0].url, a.url, 'synthetic keys are never sent to the network');
});

test('language, module and zone do not share cached data', async () => {
  const w = worker();
  w.setFetch(async (req) => new Response(['x-localization', 'moduleid', 'zoneid'].map((key) => req.headers.get(key)).join('/')));
  const headers = { 'x-localization': 'en', moduleid: '1', zoneid: '[1]' };
  const variants = [headers, { ...headers, 'x-localization': 'es' }, { ...headers, moduleid: '2' }, { ...headers, zoneid: '[2]' }];
  for (const variant of variants) await w.dispatch(request('/api/v1/module', variant));
  w.setFetch(async () => { throw Error('offline'); });
  for (const variant of variants) {
    const result = await w.dispatch(request('/api/v1/module', variant));
    assert.equal(await result.text(), `${variant['x-localization']}/${variant.moduleid}/${variant.zoneid}`);
  }
});

test('authorization, ambient credentials, unknown endpoints and writes bypass the cache', async () => {
  const w = worker();
  for (const req of [
    request('/api/v1/stores/latest', { authorization: 'Bearer test' }),
    request('/api/v1/stores/latest', {}, { credentials: 'include' }),
    request('/api/v1/stores/latest', { guestid: '1' }),
    request('/api/v1/stores/latest', {}, { method: 'POST' }),
    request('/api/v1/stores/recommended'),
    request('/api/v1/items/recently-viewed'),
    request('/api/v1/customer/photo.png'),
    request('/api/v1/categories/items/1'),
    new Request('https://unknown.example/api/v1/stores/latest'),
    new Request('https://www.streetsideapp.com/api/v1/stores/latest'),
  ]) assert.equal(await w.dispatch(req), null, `${req.method} ${req.url}`);
  assert.equal(w.stores.size, 0);
});

test('no-store and private responses are not retained, including after a revalidation', async () => {
  for (const directive of ['no-store', 'private', 'no-cache']) {
    const w = worker();
    const req = request('/api/v1/config');
    assert.equal(await (await w.dispatch(req)).text(), 'no-location');
    w.setFetch(async () => new Response('new', { headers: { 'cache-control': directive } }));
    await w.dispatch(req);
    w.setFetch(async () => { throw Error('offline'); });
    assert.equal(await w.dispatch(req).catch(() => null), null, directive);
  }
});

test('activation removes obsolete runtime caches and preserves unrelated caches', async () => {
  const w = worker();
  w.stores.set('streetside-runtime-v1-catalog', new Map());
  w.stores.set('unrelated-cache', new Map());
  w.stores.set('streetside-runtime-v20-catalog', new Map());
  await w.activate();
  assert.deepEqual([...w.stores.keys()], ['unrelated-cache']);
});

test('catalog cache remains bounded as coordinates change', async () => {
  const w = worker();
  for (let i = 0; i < 65; i++) await w.dispatch(request('/api/v1/stores/latest', { latitude: `17.${i}`, longitude: '-88' }));
  const keys = [...w.stores.get('streetside-runtime-v2-catalog').keys()];
  assert.equal(keys.length, 120, '60 data entries plus their metadata');
});
