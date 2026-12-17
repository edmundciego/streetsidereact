# Streetside Workspace Changelog

This log records meaningful work across the React storefront and the Base application, including its Builder addon. It records what is known to work and identifies what still needs verification. The detailed performance record is in [PERFORMANCE.md](PERFORMANCE.md).

**Status labels:** Local means present in the workspace; production confirmed means the user reported success on the live site; unverified means it has not been confirmed here. A successful checkout report does not by itself establish final settlement.

## 2026-12-16

### Shared React image initialization

**Local:** `CustomImageContainer` now initializes from its current image URL or existing placeholder. This removes the blank-wrapper-to-image state update on mount and lets the browser discover image URLs on the first render. The existing effect still syncs later `src` changes, and the error fallback remains unchanged. AI shopping product, store, and bundle cards use this shared component.

**Local checks:** TypeScript passed. Full `npm run lint` now exits successfully after correcting 33 pre-existing errors in seven files; existing lint warnings remain. `npm run test:e2e:production` completed the production build and passed all four desktop/mobile homepage and phone-input CSS checks. The fresh-server desktop run recorded 775 ms TTFB, 940 ms LCP, 0.0068 CLS, 872,566 transferred bytes, and 766,260 JavaScript bytes. Mobile recorded 652 ms TTFB, 1,312 ms LCP, 0 CLS, 887,436 transferred bytes, and 766,260 JavaScript bytes. These homepage samples do not render shopping result cards, so no controlled before/after timing for chatbot images is available.

**Unverified:** An earlier cold run exceeded the local TTFB budget at 3.5 s and recorded no LCP; the failure did not reproduce in the fresh production build and desktop/mobile rerun. The local test calls live backend endpoints during SSR, so backend latency can still affect cold timings. No production deployment or live chatbot-card test was performed.

## 2026-12-15

### AI shopping assistant presentation

**Local:** Assistant bubbles now render headings, bold/italic, ordered and unordered lists, and line breaks as safe React text; user messages remain plain text. The agent instructions favor concise card-aware replies grounded in tool results. Open-now store queries use the existing ranked listing path. Store cards show authoritative distance, explicit open/closed status, no-rating state, and minimum order; product cards show authoritative rating and store delivery estimate and remain keyboard-operable. Positive distances that round below 0.1 display “Less than 0.1” in the configured unit without changing distance calculations or ranking.

**Local checks:** React type-check passed. Local Playwright fixture checks passed for nearby/open-now results, both distance units, product search with price/rating/delivery estimate, meal recommendation, merchant comparison, no-rating results, no results, and multi-turn display. PHP syntax checks and a booted Laravel probe for open-now intent and measured distance formatting passed. Screenshots are in `/private/tmp/streetside-ai-chat-before.png` and `/private/tmp/streetside-ai-chat-after.png`.

**Unverified:** The Playwright cases use local fixture responses; no live OpenAI or staging conversation was sent. `php artisan test --filter=AiAssistantToolGatingTest` could not start because this workspace's PHPUnit install is missing `PHPUnit\Runner\Version`. No production deployment was performed.

### Website subscription feature plan

**Local:** Added the Website subscription implementation plan at [`base/Documentation/website-subscription-implementation-plan.md`](../base/Documentation/website-subscription-implementation-plan.md), where Base subscription administration and Builder behavior are documented. The plan records Admin/Base ownership, the React boundary, subscription and Builder integration points, staging sequence, and policy decisions. This is planning documentation only; no application code was changed and no tests were run.

**Unverified:** No implementation, staging test, or domain connection has been performed.

### Active AI shopping assistant model

**Local:** The active chatbot selects `gpt-6-luna` for `PlatformAssistantAgent`. `OpenAIEngine` now also selects `gpt-6-luna` on Chat Completions and sets `reasoning_effort: none`, keeping its existing `temperature: 0.3`, text/image messages, and response handling. The engine remains used by product autofill, rental vehicle AI, and customer-personalization generation.

**Local runtime evidence:** Laravel booted after restoring missing packages from the existing Composer lockfile. PHP syntax validation passed. Runtime calls with fake Chat Completions responses confirmed `OpenAIEngine::core()` sends Luna, `reasoning_effort: none`, `temperature: 0.3`, and text/image content, and that `OpenAICheckService` resolves the same model. `php artisan test --filter=OpenAITestPageTest` could not start because the installed PHPUnit package is missing `PHPUnit\Runner\Version`.

**Unverified:** No live API request was made because the local `openai.api_key` configuration is empty. Model access, real image handling, and staging behavior remain unverified; nothing was deployed.

## 2026-12-13

### Base Builder image upload errors

**Production evidence provided by the user:** The upload request returned HTTP 403 with Cloudflare's `cf-mitigated: challenge` header and an HTML response. This confirms Cloudflare returned a challenge page instead of the Builder endpoint's JSON response.

**Local:** The Builder media picker now blocks images over the backend's 2 MB limit before sending them, reports redirects and non-JSON HTTP responses clearly, and recognizes Cloudflare challenge responses with a concise 403 message. Source inspection confirmed the intro section image uses this shared picker and the media endpoint validates images at 2 MB. No tests were run.

**Unverified:** The specific Cloudflare security feature or WAF rule that challenged the request has not been identified. No Cloudflare rule was changed; deployment and a follow-up upload have not been confirmed.

## 2026-12-09

### Base vendor tax report

**Production error reported:** The user supplied production log entries dated 2026-12-10 showing that the vendor tax report failed while Laravel tried to load the missing Service module report class.

**Local:** Changed the report controller to resolve Rental and Service report services only when their respective tabs or exports are requested. Missing addon services now return an unavailable response for the affected tab rather than preventing ordinary order reports from loading. PHP syntax and isolated controller checks for the order report, export and missing services passed.

**Unverified:** The change has not been deployed or exercised against production data. The local workspace lacks the Service module and the referenced Rental tax report service, so those addon report flows require their corresponding implementations and separate verification.

### Base vendor Builder entry

**User report:** Builder opened before the social sign-in changes; afterward it redirected to the Business page. After the user selected the store, Builder showed an access-denied error and remained on the page; the user also reported that the Website builder switch was missing from Store Setup. On 2026-12-09 the user reported enabling the admin Vendor website builder setting and refreshing without resolving the issue. After guidance about the separate admin and store switches, the user reported that the issue was fixed, without specifying the exact setting changes. The user prefers Builder access to be a paid feature rather than freely available to every vendor. Comparing the pre-social and social-era Builder archives shows the vendor route provider is identical, but does not establish which Base code or settings were running in production.

**Local proposal:** Direct Builder links select the only eligible approved store when the vendor is at Business level, or show a store picker when several are eligible. This addresses one possible cause and is not yet established as necessary for the reported redirect. Store selection retains the existing ownership, approval, feature and role checks; Builder operations do not automatically switch stores. The supplied Builder guide documents `/vendor-panel/builder` as the vendor entry point. At the user's direction, the proposed entry changes were moved into `base/Modules/Builder`; the earlier edits to Base's vendor middleware and vendor routes and the standalone Base picker files were removed locally.

- Local PHP syntax checks and isolated checks of the addon entry middleware, store selection and picker controller passed. The local Composer installation is incomplete, so the full Laravel flow has not been run here.
- **Unverified:** Deployment and the signed-in production flow, including selection for vendors with multiple eligible stores.

## 2026-12-04

### PlaceToPay on Builder storefronts

**Production confirmed:** The user moved the checkout changes to production and reported that PlaceToPay works on the Meated storefront.

- Builder's Base checkout adapter recognizes the `placetoPay` gateway as a digital payment method and uses the existing payment redirect flow.
- The local Base payment trait maps the gateway to its application route. The production trait may already have contained this mapping from an earlier fix.
- Local files: `base/app/Builder/CheckoutProvider.php` and `base/app/Traits/Payment/PaymentTrait.php`. Both passed PHP syntax checks. This change required no migration or frontend build.
- **Unverified:** A separately confirmed payment settlement and the full success, cancellation, failure, and recovery flows.

### Builder customer social sign-in

**Production confirmed:** The user reported that Google and Apple sign-in work on the Meated storefront after deploying the Builder updates and configuring Apple. The user ran the Builder social identity migration successfully in production.

- Customer login and signup share the Builder social sign-in flow. The implementation validates provider responses and links customer identities within the storefront scope.
- The Builder uses the storefront's connected HTTPS domain for its Apple return URL. The Apple web client ID is read from the existing shared Base settings.
- Main local files: `base/Modules/Builder/app/Services/SocialLoginSettings.php`, `SocialAuthService.php`, `SocialProviderVerifier.php`, and `base/Modules/Builder/resources/js/hooks/useSocialAuth.js`.
- Migration reported as run: `base/Modules/Builder/database/migrations/2026_12_03_000001_create_builder_social_identities_table.php`.
- **Unverified:** First-time signup and repeat login across all storefronts, Facebook sign-in, and native iOS Apple sign-in. The native app client ID should be checked against the customer app's actual Bundle ID.
- **Follow-up:** Builder currently ignores the name Apple supplies on first authorization and can use the email prefix for a new customer's name. Existing customers can edit their profile. The React Apple flow also needs a separate name-handling review.

### Workspace changelog

**Local when recorded:** Added agent instructions linking to this log and configured the React repository to allow the two documentation files. No commit or push was performed when this entry was written.

## 2026-12-03 and earlier

### Storefront and admin performance

**User-reported improvement:** Navigation on the React storefront felt faster, and the user reported that the Base admin felt fast. The user also observed that performance differed between machines.

- React work included route prefetching, deferred optional work, improved caching, and image loading changes. The later optimization batch is present in local commit `1b29889`; its deployment status was not independently checked for this log.
- Vercel Analytics and Speed Insights were added to the React application. The user reported Analytics working; Speed Insights was not independently confirmed working.
- Base dashboard source includes deferred dashboard sections and cached or aggregated statistics. The available production timings are individual captures, not a controlled before-and-after benchmark.
- See [PERFORMANCE.md](PERFORMANCE.md) for the recorded changes, measurements, and remaining audit leads.
