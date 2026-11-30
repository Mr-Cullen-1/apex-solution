# Mobile performance, staging lab measurement (November 30, 2026)

**Scope.** Lab measurement of the staging deployment only. This is **not** Lighthouse and **not** PageSpeed Insights, so scores are not comparable with either, and it says nothing about real-user metrics (INP, CrUX). Production was not measured. Lighthouse could not be run because fetching it with `npx` was not permitted in this environment; no tool was added to the project.

## Method

Playwright Chromium from the local QA tools, mobile emulation (390×844, device scale factor 3, mobile user agent, touch), CPU 4× slowdown, "Slow 4G" network (150 ms latency, about 1.6 Mbit/s down), cache disabled, reduced motion. One warm-up load per page, then the median of three loads. Run twice: as deployed (the test GTM container and GA4 stream on) and with analytics requests blocked. The Vercel protection bypass header was sent only to the staging origin. The measuring script is not part of the repository.

## Result (first run, medians)

LCP and TBT in milliseconds, transferred size in KB, shown as "as deployed / analytics blocked". CLS was 0 on every page in both variants. All responses were HTTP 200.

| Page | LCP | TBT | Transferred |
|---|---|---|---|
| `/` | 2156 / 2228 | 439 / 229 | 504 / 388 |
| `/services` | 2280 / 2328 | 523 / 218 | 477 / 360 |
| `/services/cooling` | 3160 / 3296 | 428 / 287 | 524 / 407 |
| `/services/cooling/ac-repair` | 3168 / 3096 | 353 / 220 | 531 / 414 |
| `/blog` | 2348 / 2156 | 435 / 229 | 518 / 402 |
| `/blog/furnace-not-heating` | 2756 / 2452 | 373 / 193 | 480 / 364 |

TTFB was 0.49 to 0.63 s and FCP 2.2 to 2.5 s in this run.

## Observations

- **No layout shift.** CLS 0 on all measured pages.
- **Analytics cost.** The test GTM and GA4 add about 117 KB of JavaScript (about 300 KB against 183 KB) and roughly 150 to 300 ms of blocking time per page in the same run. Production analytics is currently off.
- **Service pages exceed 2.5 s LCP in this lab setting** (about 3.1 to 3.3 s). The LCP element is the hero photograph (`ac-cleaning-card.jpg`, about 62 KB, rendered 356×176 on a phone from a 1200×1800 portrait source). It is already preloaded (`preload` in `service-sections.tsx`; the HTML contains two image preload links and the image is not lazy). Page weight of 410 to 530 KB at 1.6 Mbit/s is itself about 2 to 2.6 s of transfer, so this lab profile is bandwidth-bound and pessimistic compared with typical 4G.
- **Tried and reverted.** Replacing `preload` with `loading="eager"` plus `fetchPriority="high"` on that image did not help. An interleaved comparison on the same deployment (six alternating rounds per page, the old form recreated by rewriting the HTML) gave a median LCP of 4728 / 4740 ms for the old form and 5120 / 5444 ms for the new form, so the change was reverted.

## Reliability of these numbers

The first run above and every later run on the same deployment measured the same bytes but very different times (FCP 2.2 to 2.5 s in the first run, 3.7 to 4.8 s later, with TBT up to three times higher). Machine and network load on the measuring computer dominate the absolute values, so use them only for ordering pages within one run and for same-minute comparisons such as the interleaved test. Do not quote them as a Core Web Vitals pass or fail.

## Not done

- No Lighthouse or PageSpeed Insights run, no real-device test, no field data (INP, CrUX). Repeat on PageSpeed Insights against the production URL after the production deployment, and again after real traffic exists (Search Console Core Web Vitals report).
- Candidate improvements, all untested: crop the service hero to a landscape asset (a phone shows only about a third of the portrait source), start the GTM load at idle or after the load event, and review the roughly 183 KB of first-party and framework JavaScript. Each should be measured in an interleaved comparison before it is kept.
