const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

function loadPolicy() {
  const source = read("src/utils/ssrCache.js").replaceAll("export const", "const");
  return vm.runInNewContext(`${source}\n({ PRIVATE_CACHE_CONTROL, setPrivateSsrCache })`);
}

test("server responses are private and cannot be stored", () => {
  const { PRIVATE_CACHE_CONTROL, setPrivateSsrCache } = loadPolicy();
  const headers = new Map();
  setPrivateSsrCache({ setHeader: (name, value) => headers.set(name, value) });
  assert.equal(PRIVATE_CACHE_CONTROL, "private, no-store");
  assert.equal(headers.get("Cache-Control"), PRIVATE_CACHE_CONTROL);
  assert.doesNotThrow(() => setPrivateSsrCache(undefined));
});

test("theme cookie is read whether it is first or after another cookie", () => {
  const app = read("pages/_app.js");
  const parser = app.match(/const getThemeFromCookieHeader = [\s\S]*?\n};/);
  assert.ok(parser, "expected the app's theme cookie parser");
  const getTheme = vm.runInNewContext(`${parser[0]}\ngetThemeFromCookieHeader`);
  assert.equal(getTheme("themeMode=dark; languageSetting=en"), "dark");
  assert.equal(getTheme("languageSetting=en; themeMode=dark; other=1"), "dark");
  assert.equal(getTheme("languageSetting=en; themeMode=light"), "light");
  assert.equal(getTheme("otherThemeMode=dark"), null);
  assert.equal(getTheme("themeMode=invalid"), null);
});

test("cookie-dependent middleware redirects cannot be stored", () => {
  const { PRIVATE_CACHE_CONTROL } = loadPolicy();
  const source = read("middleware.js")
    .replace(/^import .*;\n/gm, "")
    .replace("export function middleware", "function middleware")
    .replace("export const config", "const config");
  const NextResponse = {
    redirect: (url) => ({ url: String(url), headers: new Headers(), redirected: true }),
    next: () => ({ headers: new Headers(), redirected: false }),
  };
  const middleware = vm.runInNewContext(`${source}\nmiddleware`, {
    NextResponse, PRIVATE_CACHE_CONTROL, URL,
  });
  const request = (url, cookies = {}) => ({
    url,
    nextUrl: new URL(url),
    cookies: { get: (name) => cookies[name] == null ? undefined : { value: cookies[name] } },
  });
  for (const req of [
    request("https://example.com/store", { selectedModule: "2" }),
    request("https://example.com/store?module=2&module_id=1"),
    request("https://example.com/store?module_id=1"),
    request("https://example.com/rental/cart?module=2", { "cart-list": "0" }),
  ]) {
    const response = middleware(req);
    assert.equal(response.redirected, true);
    assert.equal(response.headers.get("Cache-Control"), PRIVATE_CACHE_CONTROL);
  }
  const normal = middleware(request("https://example.com/"));
  assert.equal(normal.redirected, false);
  assert.equal(normal.headers.get("Cache-Control"), null);
});
