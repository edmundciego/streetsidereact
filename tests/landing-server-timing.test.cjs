const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const { appendServerTiming: appendLegacyServerTiming } = require("../src/utils/serverTiming.cjs");
const appendServerTiming = (res, name, durationMs) => {
  if (!res || res.headersSent) return;
  const existing = res.getHeader("Server-Timing");
  const metric = `${name};dur=${Math.max(0, durationMs).toFixed(1)}`;
  res.setHeader(
    "Server-Timing",
    [...(existing ? [existing] : []), metric].join(", "),
  );
};

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeResponse() {
  const headers = {};
  return {
    headers,
    getHeader(name) {
      return headers[name.toLowerCase()];
    },
    setHeader(name, value) {
      headers[name.toLowerCase()] = value;
    },
  };
}

function loadLanding({ loadServerConfig, fetchLanding }) {
  const source = fs.readFileSync(path.join(__dirname, "../pages/index.js"), "utf8");
  const serverFunction = source
    .slice(source.indexOf("export const getServerSideProps ="))
    .replace("export const getServerSideProps =", "getServerSideProps =");
  const sandbox = {
    AbortController,
    Date,
    performance,
    process: {
      env: {
        NEXT_PUBLIC_BASE_URL: "https://example.test",
        NEXT_CLIENT_HOST_URL: "https://www.example.test",
      },
    },
    loadServerConfig,
    fetchWithTimeoutRetry: fetchLanding,
    getApiContent: (value) => value?.content ?? value,
    getOrCreateServerSessionUuid: () => "test-session-id",
    checkMaintenanceMode: (config) => config?.maintenance === true,
    setPrivateSsrCache: (res) => res.setHeader("Cache-Control", "private, no-store"),
    appendServerTiming,
  };
  vm.runInNewContext(serverFunction, sandbox);
  return sandbox.getServerSideProps;
}

test("landing and config requests start together and report anonymous timings", async () => {
  const config = deferred();
  const landing = deferred();
  const calls = [];
  let landingParsed = false;
  const getProps = loadLanding({
    loadServerConfig: (options) => {
      calls.push({ type: "config", options });
      return config.promise;
    },
    fetchLanding: (url, options) => {
      calls.push({ type: "landing", url, options });
      return landing.promise;
    },
  });

  const res = makeResponse();
  const result = getProps({
    req: { cookies: { languageSetting: "sensitive-cookie-value" } },
    res,
  });

  assert.deepEqual(
    calls.map(({ type }) => type),
    ["landing", "config"],
    "independent requests should begin before either one is awaited",
  );
  assert.equal(calls[0].options.signal.aborted, false);

  landing.resolve({
    ok: true,
    json: async () => {
      landingParsed = true;
      return { title: "Home" };
    },
  });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(landingParsed, false, "response parsing waits until config is ready");

  config.resolve({
    config: { maintenance: false },
    durationMs: 12.3,
    source: "cache",
  });
  const props = await result;

  assert.equal(props.props.landingPageData.title, "Home");
  assert.match(res.headers["cache-control"], /private/);
  assert.match(res.headers["server-timing"], /config;dur=12\.3/);
  assert.match(res.headers["server-timing"], /landing;dur=/);
  assert.match(res.headers["server-timing"], /ssr-data;dur=/);
  assert.doesNotMatch(
    res.headers["server-timing"],
    /example|Home|sensitive-cookie-value|test-session-id/,
  );
});

test("maintenance redirects abort the unnecessary landing request", async () => {
  let landingSignal;
  const getProps = loadLanding({
    loadServerConfig: async () => ({
      config: { maintenance: true },
      durationMs: 3,
      source: "cache",
    }),
    fetchLanding: (_url, { signal }) => {
      landingSignal = signal;
      return new Promise((resolve, reject) => {
        signal.addEventListener("abort", () => reject(new Error("aborted")), {
          once: true,
        });
      });
    },
  });

  const res = makeResponse();
  const result = await getProps({ req: { cookies: {} }, res });

  assert.equal(result.redirect.destination, "/maintainance");
  assert.equal(landingSignal.aborted, true);
  assert.match(res.headers["cache-control"], /private/);
  assert.match(res.headers["server-timing"], /config;dur=3\.0/);
});

test("missing config redirects and aborts pending landing work", async () => {
  let landingSignal;
  const getProps = loadLanding({
    loadServerConfig: async () => ({
      config: null,
      durationMs: 5,
      source: "error",
    }),
    fetchLanding: (_url, { signal }) => {
      landingSignal = signal;
      return new Promise((resolve, reject) => {
        signal.addEventListener("abort", () => reject(new Error("aborted")), {
          once: true,
        });
      });
    },
  });

  const res = makeResponse();
  const result = await getProps({ req: { cookies: {} }, res });

  assert.equal(result.redirect.destination, "/500");
  assert.equal(landingSignal.aborted, true);
  assert.match(res.headers["server-timing"], /config;dur=5\.0/);
});

test("timings append to existing headers and skip sent responses", () => {
  const res = makeResponse();
  res.setHeader("Server-Timing", "existing;dur=2.0");
  appendLegacyServerTiming(res, { config_fetch: 12, invalid: NaN });
  assert.equal(
    res.getHeader("Server-Timing"),
    "existing;dur=2.0, config_fetch;dur=12.0",
  );
  res.headersSent = true;
  appendLegacyServerTiming(res, { later: 3 });
  assert.doesNotMatch(res.getHeader("Server-Timing"), /later/);
});
