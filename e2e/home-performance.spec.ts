import { expect, test } from "@playwright/test";

// Measure a cold network visit; disk/SW caches and video recording skew budgets.
test.use({ video: "off", serviceWorkers: "block" });

type ResourceMetric = {
  name: string;
  initiatorType: string;
  durationMs: number;
  transferBytes: number;
  encodedBytes: number;
};

type PagePerformance = {
  navigation: {
    responseStartMs: number;
    domContentLoadedMs: number;
    loadEventEndMs: number;
  } | null;
  lcp: {
    startTimeMs: number;
    size: number;
    url: string;
    element: string;
  } | null;
  cumulativeLayoutShift: number;
  longTaskCount: number;
  longTaskDurationMs: number;
  longTasks: Array<{
    startTimeMs: number;
    durationMs: number;
    attribution: string[];
  }>;
  phoneInputStylesRequested: boolean;
  resourceCount: number;
  transferBytes: number;
  scriptCount: number;
  scriptTransferBytes: number;
  largestResources: ResourceMetric[];
};

const globallyUnnecessaryThirdPartyPatterns = [
  /(^|\.)fonts\.googleapis\.com$/i,
  /(^|\.)accounts\.google\.com$/i,
  /(^|\.)appleid\.cdn-apple\.com$/i,
];

test("homepage reports load metrics without global auth or hosted-font requests", async ({
  page,
  baseURL,
}, testInfo) => {
  const thirdPartyHosts = new Set<string>();
  const observedUrls: string[] = [];
  const responseStatusCounts = new Map<number, number>();
  let serviceWorkerResponseCount = 0;
  const appOrigin = new URL(baseURL ?? "http://localhost:3000").origin;
  const appHost = new URL(appOrigin).host;

  page.on("request", (request) => {
    const requestUrl = new URL(request.url());
    if (requestUrl.host !== appHost) {
      thirdPartyHosts.add(requestUrl.host);
      observedUrls.push(request.url());
    }
  });
  page.on("response", (response) => {
    responseStatusCounts.set(
      response.status(),
      (responseStatusCounts.get(response.status()) ?? 0) + 1
    );
    if (response.fromServiceWorker()) serviceWorkerResponseCount += 1;
  });

  const coldRunId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  await page.route("**/*", async (route) => {
    const assetUrl = new URL(route.request().url());
    const isLocalAsset =
      assetUrl.origin === appOrigin &&
      (assetUrl.pathname.startsWith("/_next/static/") ||
        assetUrl.pathname.startsWith("/fonts/") ||
        assetUrl.pathname === "/_next/image");

    if (isLocalAsset) {
      assetUrl.searchParams.set("__pw_perf_run", coldRunId);
      await route.continue({
        url: assetUrl.toString(),
        headers: {
          ...route.request().headers(),
          "cache-control": "no-cache",
        },
      });
      return;
    }

    await route.continue();
  });

  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Storage.clearDataForOrigin", {
    origin: baseURL ?? "http://localhost:3001",
    storageTypes: "all",
  });
  await cdp.send("Network.clearBrowserCache");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Network.setBypassServiceWorker", { bypass: true });

  await page.addInitScript(() => {
    const windowWithPerf = window as typeof window & {
      __streetsideLcp?: PerformanceEntry[];
      __streetsideCls?: number;
      __streetsideLongTasks?: Array<{
        startTime: number;
        duration: number;
        attribution: string[];
      }>;
    };
    windowWithPerf.__streetsideLcp = [];
    windowWithPerf.__streetsideCls = 0;
    windowWithPerf.__streetsideLongTasks = [];

    if ("PerformanceObserver" in window) {
      try {
        new PerformanceObserver((list) => {
          windowWithPerf.__streetsideLcp?.push(...list.getEntries());
        }).observe({ type: "largest-contentful-paint", buffered: true });
      } catch {
        // Browsers without the LCP entry type still provide navigation and resource timing.
      }

      try {
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as Array<
            PerformanceEntry & { hadRecentInput?: boolean; value?: number }
          >) {
            if (!entry.hadRecentInput) {
              windowWithPerf.__streetsideCls =
                (windowWithPerf.__streetsideCls ?? 0) + (entry.value ?? 0);
            }
          }
        }).observe({ type: "layout-shift", buffered: true });
      } catch {
        // Browsers without layout-shift entries still provide the other metrics.
      }

      try {
        new PerformanceObserver((list) => {
          const entries = list.getEntries() as Array<
            PerformanceEntry & {
              attribution?: Array<{ name?: string; containerSrc?: string }>;
            }
          >;
          windowWithPerf.__streetsideLongTasks?.push(
            ...entries.map((entry) => ({
              startTime: entry.startTime,
              duration: entry.duration,
              attribution:
                entry.attribution?.flatMap((item) =>
                  [item.name, item.containerSrc].filter(
                    (value): value is string => Boolean(value)
                  )
                ) ?? [],
            }))
          );
        }).observe({ type: "longtask", buffered: true });
      } catch {
        // Browsers without the Long Tasks API still provide the other metrics.
      }
    }
  });

  const response = await page.goto("/", { waitUntil: "load" });
  expect(
    response,
    "the homepage should return a document response"
  ).not.toBeNull();
  expect(
    response!.status(),
    "the homepage should load successfully"
  ).toBeLessThan(400);
  expect(
    await page.locator('link[data-phone-input-styles="true"]').count(),
    "phone-input CSS should stay off the landing page until needed"
  ).toBe(0);

  // Let the browser paint the loaded document so the final LCP candidate is available.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      })
  );

  const metrics = await page.evaluate((): PagePerformance => {
    const navigation = performance.getEntriesByType("navigation")[0] as
      | PerformanceNavigationTiming
      | undefined;
    const resources = performance.getEntriesByType(
      "resource"
    ) as PerformanceResourceTiming[];
    const lcpEntries = (
      window as typeof window & { __streetsideLcp?: PerformanceEntry[] }
    ).__streetsideLcp;
    const cumulativeLayoutShift = (
      window as typeof window & { __streetsideCls?: number }
    ).__streetsideCls;
    const longTasks =
      (
        window as typeof window & {
          __streetsideLongTasks?: Array<{
            startTime: number;
            duration: number;
            attribution: string[];
          }>;
        }
      ).__streetsideLongTasks ?? [];
    const lcp = lcpEntries?.[lcpEntries.length - 1] as
      | (PerformanceEntry & { size?: number; url?: string; element?: Element })
      | undefined;
    const toResourceMetric = (
      entry: PerformanceResourceTiming
    ): ResourceMetric => ({
      name: entry.name,
      initiatorType: entry.initiatorType,
      durationMs: Math.round(entry.duration),
      transferBytes: entry.transferSize,
      encodedBytes: entry.encodedBodySize,
    });
    const scripts = resources.filter(
      (resource) => resource.initiatorType === "script"
    );

    return {
      navigation: navigation
        ? {
            responseStartMs: Math.round(navigation.responseStart),
            domContentLoadedMs: Math.round(navigation.domContentLoadedEventEnd),
            loadEventEndMs: Math.round(navigation.loadEventEnd),
          }
        : null,
      lcp: lcp
        ? {
            startTimeMs: Math.round(lcp.startTime),
            size: lcp.size ?? 0,
            url: lcp.url ?? "",
            element: lcp.element?.tagName.toLowerCase() ?? "",
          }
        : null,
      cumulativeLayoutShift: Number((cumulativeLayoutShift ?? 0).toFixed(4)),
      longTaskCount: longTasks.length,
      longTaskDurationMs: Math.round(
        longTasks.reduce((sum, entry) => sum + entry.duration, 0)
      ),
      longTasks: longTasks.map((entry) => ({
        startTimeMs: Math.round(entry.startTime),
        durationMs: Math.round(entry.duration),
        attribution: entry.attribution,
      })),
      phoneInputStylesRequested: resources.some((resource) =>
        resource.name.includes("/phone-input/style.css")
      ),
      resourceCount: resources.length,
      transferBytes: resources.reduce(
        (sum, resource) => sum + resource.transferSize,
        0
      ),
      scriptCount: scripts.length,
      scriptTransferBytes: scripts.reduce(
        (sum, resource) => sum + resource.transferSize,
        0
      ),
      largestResources: [...resources]
        .sort((left, right) => right.transferSize - left.transferSize)
        .slice(0, 10)
        .map(toResourceMetric),
    };
  });

  const report = {
    url: page.url(),
    ...metrics,
    responseStatusCounts: Object.fromEntries(responseStatusCounts),
    serviceWorkerResponseCount,
    thirdPartyHosts: [...thirdPartyHosts].sort(),
  };
  console.log("Homepage performance sample:", JSON.stringify(report, null, 2));
  await testInfo.attach("homepage-performance.json", {
    body: JSON.stringify(report, null, 2),
    contentType: "application/json",
  });

  if (process.env.PLAYWRIGHT_PERFORMANCE_BUDGETS === "1") {
    expect(
      metrics.navigation?.responseStartMs ?? Infinity,
      "TTFB budget: 1.5 s"
    ).toBeLessThanOrEqual(1_500);
    expect(
      metrics.lcp?.startTimeMs ?? Infinity,
      "LCP budget: 2.5 s"
    ).toBeLessThanOrEqual(2_500);
    expect(
      metrics.cumulativeLayoutShift,
      "CLS budget: 0.1"
    ).toBeLessThanOrEqual(0.1);
    expect(
      metrics.transferBytes,
      "homepage transfer budget: 1.8 MB"
    ).toBeLessThanOrEqual(1_800_000);
    expect(
      metrics.scriptTransferBytes,
      "homepage JavaScript budget: 900 KB"
    ).toBeLessThanOrEqual(900_000);
  }

  const globallyUnnecessaryRequests = observedUrls.filter((url) => {
    const host = new URL(url).hostname;
    return globallyUnnecessaryThirdPartyPatterns.some((pattern) =>
      pattern.test(host)
    );
  });
  expect(
    globallyUnnecessaryRequests,
    "social login SDKs and Google-hosted font CSS should only load when needed"
  ).toEqual([]);
});

test("phone-input CSS loads on demand for a phone form", async ({
  page,
  baseURL,
}) => {
  const phoneStyleResponses: number[] = [];
  page.on("response", (response) => {
    if (response.url().includes("/phone-input/style.css")) {
      phoneStyleResponses.push(response.status());
    }
  });

  const response = await page.goto("/track-order", { waitUntil: "load" });
  expect(response?.status() ?? 500).toBeLessThan(400);
  await expect(page.locator(".react-tel-input").first()).toBeVisible();
  await expect
    .poll(() => phoneStyleResponses, {
      message: `phone-input CSS should load from ${baseURL}/phone-input/style.css`,
    })
    .toContain(200);
});
