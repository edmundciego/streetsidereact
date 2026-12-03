# Storefront and Admin Performance Record

**Updated:** December 3, 2026
**Scope:** Streetside React storefront and the Laravel admin app in `../base`.

This record separates shipped storefront work, local changes awaiting release, and production admin measurements. The storefront still has clear JavaScript and CSS opportunities in the supplied GTmetrix report. The admin dashboard already defers several expensive sections, and the production capture matches the user's report that it feels fast.

## React storefront

### Committed work

- **Initial loading and JavaScript:** The October performance work self-hosted and subsetted fonts, deferred authentication and chat panels, loaded social login and Firebase messaging on demand, and split module-specific screens. SSR requests were parallelized, analytics configuration cached, and the client bundle trimmed (`5c88721`, `b240e1e`, `d623d0e`).
- **Repeat visits and safe caching:** React Query reuse, category data reuse, a PWA/offline path, cache-first catalog reads, and guarded service-worker/SSR caching were added. Cookie-dependent HTML remains private and uncached (`4c45057`, `8fae695`, `47e8d7b`, `55cc085`).
- **Navigation and media:** Mobile scroll restoration and route prefetching, responsive image delivery, page-aware lazy loading, and server configuration cache work were added (`5c88721`, `e01c433`, `3cfbd33`).
- **Monitoring:** Vercel Analytics and Speed Insights are included in the app (`df4e790`). This measures visits; it does not itself improve load time.

### Local changes awaiting release

These are present in the `streetsidereact` working tree and are not committed or pushed:

- Landing-page sections and the hero module selector are dynamically loaded; the FAQ renders only when enabled, and the testimonials dynamic component is declared outside the page render.
- The authenticated Pusher notification connection is split into a separate chunk and loaded after a customer signs in. Firebase Messaging is also skipped for signed-out visitors.
- Phone-input CSS is loaded with the phone form instead of every route. The Flaticon font files receive a one-year immutable cache policy; the UIcons generator emits the used icon rules.
- Google Analytics queues its configuration immediately but waits until page load/idle to request `gtag.js`.
- The home performance Playwright spec now records long tasks and can optionally enforce local budgets.

Earlier local validation passed targeted ESLint and the homepage Playwright check. The full home performance spec passed before the last small refactor. These runs used the Next.js development server; they are functional checks, not production speed results. No production build or current before/after bundle comparison has been recorded for this pending batch.

### Supplied storefront baseline

The latest user-provided GTmetrix run reported a **1.71 MB** total payload, about **400 KB** of potentially unused JavaScript, **38 KB** of potentially unused CSS, **570 ms** of JavaScript execution, **five** long tasks, and **332** DOM elements. It also estimated **88 ms** from redirects, found one critical-request chain, one non-composited animation, three back/forward-cache failure reasons, and **940 B** of cache-policy savings. The two assets listed for that cache finding already had 31-day lifetimes.

Treat these as audit leads, not guaranteed savings. Confirm them against the production waterfall and coverage report. In particular, the 940 B cache finding is small, and those two listed scripts already have a long cache lifetime.

## Laravel admin in `base`

The current source defers order statistics and top-customer data from the initial dashboard response; the browser can fetch those sections afterward. The service combines ten order counters into one scan, caches expensive order statistics with per-key locks, uses an aggregate for top customers, and shares store hydration between ranking lists (`../base/app/Http/Controllers/Admin/DashboardController.php`, `../base/app/Services/Admin/AdminDashboardService.php`). Other dashboard work—user overview, rankings, and the commission chart—still runs synchronously. The user reports the admin now feels fast, so those remaining queries should be profiled only if a repeatable delay appears.

The `base` directory has no Git metadata. Its contents are the production code according to the user, but this workspace cannot attach the source observations to a `base` commit. No production commands, database queries, or tests were run for this record.

### Supplied production admin capture

| Request | TTFB | Total / navigation timing |
| --- | ---: | ---: |
| `/admin` document | 377 ms | DCL 3,890 ms; load 5,489 ms |
| `/admin/message/list` | 305 ms | 310 ms |
| `/admin/dashboard-stats/sections` | 260 ms | 267 ms |

The document capture included one redirect taking about 424 ms. A `POST /login_submit` returning `302` to `/admin` is the expected login navigation. The separate 503 for `/admin/business-settings/addon-activation` was marked as a refused speculative prefetch; the 2.75-second activation request went to the external license service. Neither is evidence that the ordinary dashboard API is slow.

## Release checklist

1. Keep a storefront baseline for the same production URL, device, and test conditions; compare repeated runs and record the median for LCP, CLS, total transfer, JavaScript transfer, and long tasks.
2. Before releasing the pending React batch, run the production build and the home performance Playwright spec. Record production bundle sizes and compare the landing page's network requests before and after.
3. Use browser Coverage to attribute the unused CSS and JavaScript. The local build includes about 11 KB of Swiper CSS on `/`; check whether the production landing page needs it before moving or trimming it.
4. For app-like navigation, compare first and repeat visits and watch for route data requests or redirects. The app emits `sixam:navigation-timing` events; in DevTools, listen with `window.addEventListener("sixam:navigation-timing", e => console.log(e.detail))`.
5. Keep the storefront and admin baselines separate. If admin latency returns, time the remaining synchronous dashboard queries before changing database code. Preserve private caching rules for cookie-dependent pages.

## Current status

The React optimization batch is local and uncommitted. The admin dashboard timing is a user-provided production capture, and the admin optimization notes describe the current `base` source. No commit, push, or deployment was performed for this document.
