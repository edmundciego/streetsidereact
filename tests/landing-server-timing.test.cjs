const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const { appendServerTiming } = require("../src/utils/serverTiming.cjs");

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

function makeResponse() {
  const headers = {};
  return {
    headers,
    getHeader(name) { return headers[name.toLowerCase()]; },
    setHeader(name, value) { headers[name.toLowerCase()] = value; },
  };
}

function loadLanding(fetch) {
  const source = fs.readFileSync(path.join(__dirname, "../pages/index.js"), "utf8");
  const serverFunction = source.slice(source.indexOf("export const getServerSideProps ="))
    .replace("export const getServerSideProps =", "getServerSideProps =");
  const sandbox = {
    fetch, AbortController, Date, process: { env: { NEXT_PUBLIC_BASE_URL: "https://example.test" } },
    getApiContent: (value) => value,
    checkMaintenanceMode: (config) => config.maintenance,
    setPrivateSsrCache: (res) => res.setHeader("Cache-Control", "private, no-store"),
    appendServerTiming,
  };
  vm.runInNewContext(serverFunction, sandbox);
  return sandbox.getServerSideProps;
}

test("landing fetches and parses independently, returning anonymous timings", async () => {
  const config = deferred();
  const landing = deferred();
  const calls = [];
  const getProps = loadLanding((url) => {
    calls.push(url);
    return url.endsWith("/config") ? config.promise : landing.promise;
  });
  const res = makeResponse();
  const result = getProps({ req: { cookies: { languageSetting: "sensitive-cookie-value" } }, res });
  assert.equal(calls.length, 2);
  let landingParsed = false;
  landing.resolve({ json: async () => { landingParsed = true; return { title: "Home" }; } });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(landingParsed, true, "landing body should not wait for config");
  config.resolve({ json: async () => ({ maintenance: false }) });
  const props = await result;
  assert.equal(props.props.landingPageData.title, "Home");
  assert.match(res.headers["cache-control"], /private/);
  assert.match(res.headers["server-timing"], /config_fetch;dur=\d+\.\d/);
  assert.match(res.headers["server-timing"], /landing_body;dur=\d+\.\d/);
  assert.doesNotMatch(res.headers["server-timing"], /example|Home|sensitive-cookie-value/);
});

test("maintenance redirects without waiting for landing and aborts it", async () => {
  let landingSignal;
  const getProps = loadLanding((url, options) => {
    if (url.endsWith("/config")) return Promise.resolve({ json: async () => ({ maintenance: true }) });
    landingSignal = options.signal;
    return new Promise((resolve, reject) => options.signal.addEventListener("abort", () => reject(new Error("aborted"))));
  });
  const res = makeResponse();
  const result = await getProps({ req: { cookies: {} }, res });
  assert.equal(result.redirect.destination, "/maintainance");
  assert.equal(landingSignal.aborted, true);
  assert.match(res.headers["cache-control"], /private/);
});

test("upstream failures propagate and cancel pending landing work", async () => {
  let landingSignal;
  const getProps = loadLanding((url, options) => {
    if (url.endsWith("/config")) return Promise.reject(new Error("config unavailable"));
    landingSignal = options.signal;
    return new Promise((resolve, reject) => options.signal.addEventListener("abort", () => reject(new Error("aborted"))));
  });
  const res = makeResponse();
  await assert.rejects(getProps({ req: { cookies: {} }, res }), /config unavailable/);
  assert.equal(landingSignal.aborted, true);
  assert.match(res.headers["server-timing"], /config_fetch;dur=/);
});

test("timings append to existing headers and skip sent responses", () => {
  const res = makeResponse();
  res.setHeader("Server-Timing", "existing;dur=2.0");
  appendServerTiming(res, { config_fetch: 12, invalid: NaN });
  assert.equal(res.getHeader("Server-Timing"), "existing;dur=2.0, config_fetch;dur=12.0");
  res.headersSent = true;
  appendServerTiming(res, { later: 3 });
  assert.doesNotMatch(res.getHeader("Server-Timing"), /later/);
});
