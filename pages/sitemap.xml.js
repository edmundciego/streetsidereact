// /sitemap.xml (QA HS-RW-106 / 108): the site's main pages plus the active
// rental vehicles and providers. No-Index items are left out. Built on
// request and cached for an hour.
import fetchWithTimeoutRetry from "utils/fetchWithTimeoutRetry";

const STATIC_PATHS = [
  "/",
  "/home",
  "/about-us",
  "/help-and-support",
  "/privacy-policy",
  "/terms-and-conditions",
  "/refund-policy",
  "/cancellation-policy",
  "/shipping-policy",
];
const PAGE_SIZE = 50;
const MAX_PAGES = 40;
const PAGE_CONCURRENCY = 3;
const REQUEST_TIMEOUT_MS = 3000;
const SITEMAP_CACHE_TTL_MS = 60 * 60 * 1000;

let cachedSitemap = null;
let cachedSitemapAt = 0;
let sitemapRequest = null;

const escapeXml = (value) =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const content = (body) => body?.content ?? body;
const isNoIndex = (item) => Number(item?.meta_data?.meta_index) === 0;

const getJson = async (url, headers) => {
  try {
    const res = await fetchWithTimeoutRetry(url, {
      headers,
      timeoutMs: REQUEST_TIMEOUT_MS,
      retries: 0,
    });
    return res.ok ? content(await res.json()) : null;
  } catch {
    return null;
  }
};

// Fetch the first page to discover the page count, then continue with a small
// bounded batch. This keeps sitemap generation from waiting on 80 serial API
// round trips while avoiding an unbounded request burst.
const getAll = async (url, headers) => {
  const sep = url.includes("?") ? "&" : "?";
  const firstPage = await getJson(
    `${url}${sep}offset=1&limit=${PAGE_SIZE}`,
    headers
  );
  const firstRows = Array.isArray(firstPage?.data) ? firstPage.data : [];
  const lastPage = Math.min(
    MAX_PAGES,
    Math.max(1, Number(firstPage?.pagination?.last_page) || 1)
  );
  if (!firstRows.length || lastPage === 1) return firstRows;

  const remainingPages = Array.from(
    { length: lastPage - 1 },
    (_, index) => index + 2
  );
  const items = [...firstRows];
  for (let start = 0; start < remainingPages.length; start += PAGE_CONCURRENCY) {
    const pageBodies = await Promise.all(
      remainingPages.slice(start, start + PAGE_CONCURRENCY).map((page) =>
        getJson(`${url}${sep}offset=${page}&limit=${PAGE_SIZE}`, headers)
      )
    );
    pageBodies.forEach((body) => {
      if (Array.isArray(body?.data)) items.push(...body.data);
    });
  }
  return items;
};

const rentalPaths = async (baseUrl, headers) => {
  const config = await getJson(`${baseUrl}/api/v1/config`, headers);
  const lat = config?.default_location?.lat;
  const lng = config?.default_location?.lng;
  if (lat == null || lng == null) return [];
  const zone = await getJson(
    `${baseUrl}/api/v1/config/get-zone-id?lat=${lat}&lng=${lng}`,
    headers
  );
  if (!zone?.zone_id) return [];
  const zoned = { ...headers, zoneId: zone.zone_id };
  const modules = await getJson(`${baseUrl}/api/v1/module`, zoned);
  const list = Array.isArray(modules) ? modules : modules?.data ?? [];
  const rental = list.find((m) => m?.module_type === "rental");
  if (!rental) return [];
  const rentalHeaders = {
    ...zoned,
    moduleId: String(rental.id),
    module_id: String(rental.id),
  };
  const [vehicles, providers] = await Promise.all([
    getAll(
      `${baseUrl}/api/v1/rental/vehicle/search?driven_by=any`,
      rentalHeaders
    ),
    getAll(`${baseUrl}/api/v1/rental/provider/latest`, rentalHeaders),
  ]);
  return [
    ...vehicles
      .filter((v) => (v?.slug || v?.id) && !isNoIndex(v))
      .map((v) => `/rental/vehicle/${v.slug || v.id}`),
    ...providers
      .filter((p) => (p?.slug || p?.id) && !isNoIndex(p))
      .map((p) => `/rental/provider/${p.slug || p.id}`),
  ];
};

const buildSitemap = async (baseUrl, site, headers) => {
  const dynamic = baseUrl ? await rentalPaths(baseUrl, headers) : [];
  const paths = [...new Set([...STATIC_PATHS, ...dynamic])];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths
  .map((path) => `  <url><loc>${escapeXml(`${site}${path}`)}</loc></url>`)
  .join("\n")}
</urlset>`;
};

const getSitemap = async (baseUrl, site, headers) => {
  const now = Date.now();
  if (cachedSitemap && now - cachedSitemapAt < SITEMAP_CACHE_TTL_MS) {
    return cachedSitemap;
  }
  if (sitemapRequest) return sitemapRequest;

  sitemapRequest = buildSitemap(baseUrl, site, headers);
  try {
    const xml = await sitemapRequest;
    cachedSitemap = xml;
    cachedSitemapAt = Date.now();
    return xml;
  } finally {
    sitemapRequest = null;
  }
};

export const getServerSideProps = async ({ res }) => {
  const baseUrl = (process.env.NEXT_PUBLIC_BASE_URL || "").replace(/\/+$/, "");
  const site = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_CLIENT_HOST_URL ||
    ""
  ).replace(/\/+$/, "");
  const headers = {
    "X-software-id": 33571750,
    "X-server": "server",
    origin: process.env.NEXT_CLIENT_HOST_URL,
  };

  const xml = await getSitemap(baseUrl, site, headers);

  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader(
    "Cache-Control",
    "public, s-maxage=3600, stale-while-revalidate=86400"
  );
  res.write(xml);
  res.end();
  return { props: {} };
};

const Sitemap = () => null;
export default Sitemap;
