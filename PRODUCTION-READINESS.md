# GenZTyping.games production readiness

**Assessment date** December 28, 2026

**Verdict** Ready to deploy to a preview environment. The production build is prepared and verified locally. Public launch on `genztyping.games` still needs a hosting project, domain setup, and a smoke test on the hosted URL.

The configured domain returned `NXDOMAIN` for public A, AAAA, and NS lookups during this audit. No hosting project or DNS records were changed. Use a provider preview URL first and connect the domain when it resolves. [Public DNS lookup](https://dns.google/resolve?name=genztyping.games&type=A)

## Changes made

- Moved 119 source files out of the deployed `public/` tree. The local archive at `game-exports/production-source-assets/` retains the original asset packs, thumbnail masters, WAV previews, and earlier image variants. Vercel excludes the source archive and QA artifacts from its upload. [Vercel exclusion rules](https://vercel.com/docs/deployments/vercel-ignore)
- Reused the responsive WebP thumbnails across the menu, catalog, and game guides. Menu images load lazily. The site logo is lossless WebP, and Altitude Rush’s three fonts use WOFF2 with the same glyph sets. Font and library notices remain in the build.
- Converted 38 WAV game cues to FLAC and compared the decoded PCM samples against every original. This saved 2,690,899 bytes across the audio packs. The three existing Ogg music files were copied unchanged.
- Configured long-lived caching for content-hashed JS, CSS, and fonts, with one-hour caching for game art and sound under stable URLs. Both hosting configs set `X-Content-Type-Options` and `Referrer-Policy`. The build includes a branded, non-indexable 404 page and preserves seven legacy game routes with permanent redirects. [Vercel cache rules](https://vercel.com/docs/caching/cache-control-headers), [Cloudflare Pages headers](https://developers.cloudflare.com/pages/configuration/headers/), [Cloudflare Pages 404 behavior](https://developers.cloudflare.com/pages/configuration/serving-pages/)
- Pinned deployment to Node 24 and applied scoped overrides to Astro’s SVGO selector dependencies. The live npm audit went from three moderate and two high package findings to zero. Astro stayed on 7.5.3. The selector override follows the dependency versions proposed upstream and should be removed when the patched SVGO release is available through Astro. [Upstream SVGO update](https://github.com/svg/svgo/pull/2357)

## Download measurements

The static build went from **112.2 MiB to 8.75 MiB**, a **92% reduction** in deployment size. The original source packs were shipped to the host, while browsers downloaded only assets they requested. The table measures that browser traffic separately.

| Route or action | Before | After | Reduction |
| --- | ---: | ---: | ---: |
| Homepage, 1440 px | 578 KiB | 370 KiB | 36% |
| Homepage, 390 px | 578 KiB | 351 KiB | 39% |
| Digit Strike, through first Start | 4,954 KiB | 2,825 KiB | 43% |
| Number Rush, through first Start | 4,137 KiB | 3,160 KiB | 24% |
| Digit Drop, through first Start | 4,141 KiB | 3,125 KiB | 25% |
| Save the Penguin, through first Start | 711 KiB | 524 KiB | 26% |
| Altitude Rush, through first Start | 766 KiB | 375 KiB | 51% |

These are cold Edge sessions at device pixel ratio 1, including HTML and completed resource bodies. The local HTTP fixture serves uncompressed responses. Start measurements cover initial requests that finished after pressing Start. Later music or interaction requests can add bytes. A hosted CDN can compress text responses, and real timings depend on the network and device.

The three Phaser games share a 1.48 MiB minified engine chunk, approximately 366 KiB in a local Brotli level 5 encoding. The homepage and game menus leave it unloaded until a Phaser game starts. This is the remaining Vite chunk-size warning. Save the Penguin and Altitude Rush use Canvas directly.

## Verification

| Check | Result |
| --- | --- |
| Clean lockfile install and production build | Passed on Node 24.24.0 |
| TypeScript and unit tests | Passed, 12 unit tests |
| Full Chromium gameplay and site suite | 30 automated browser cases passed in Edge, plus the payload measurement run |
| Final clean build browser checks | Edge passed the catalog and theme checks. Firefox and WebKit passed narrow layout and theme smoke checks. Firefox decoded the FLAC cue samples at their original lengths. |
| Asset and route integrity | 402 local HTML and CSS references resolved, 12 sitemap routes matched their canonical URLs, and the release includes `404.html` and seven legacy redirects |
| Canonical origin override | The alternate `SITE_URL` build produced matching canonicals, robots sitemap location, and sitemap URLs |
| Live npm dependency audit | Zero findings on the patched clean lockfile |
| Hosted TLS, CDN, and DNS | Pending a hosted preview and custom domain setup |

The browser suite exercised all five games, desktop and mobile layouts, keypad and touch controls, pause and replay, saved results, dark mode, settings, and the audio cues. The installed Windows WebKit build lacks `AudioContext`, so the WebKit smoke check covers layout and theme only. Test audio on an actual iPhone or Mac, and check physical Num Lock, regional keypad behavior, and audio latency on hardware before public launch.

## Deploy the build

Use the verified `dist/` directory for a static upload, or build from source using the checked-in configuration. The site runs entirely in the browser.

| Source deployment setting | Value |
| --- | --- |
| Project root | This project directory |
| Framework preset | Astro |
| Node | 24.x, tested with 24.24.0 |
| Install command | `npm ci` |
| Build command | `npm run build` |
| Output directory | `dist` |
| Canonical origin | `https://genztyping.games`, or set `SITE_URL` to the final HTTPS origin before building |

The repository configuration is ready for a Vercel source deployment. An existing Cloudflare Pages project can serve the static output and read its generated routing files. This workspace has no Git repository yet, so a deployment through a connected Git provider requires importing the source into a repository. [Astro on Vercel](https://vercel.com/docs/frameworks/frontend/astro), [Vercel Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions), [Cloudflare Pages Astro settings](https://developers.cloudflare.com/pages/framework-guides/deploy-an-astro-site/)

The default `node` on the local machine is 22.14.0. The release was built using an isolated Node 24.24.0 install. Select Node 24 when rebuilding locally or on a host.

### Before promoting the preview

1. Open the provider preview. Check the homepage, every game’s direct URL, My Stats, and `/privacy/` on desktop and a phone. Start a game with audio, complete a round, and reload My Stats to confirm persistence.
2. Confirm a legacy game URL sends a `308` to its current path, a missing path returns `404`, and `/robots.txt` points to the expected `/sitemap.xml`.
3. Verify the host serves JS and CSS with correct content types and compression, hashed `/_astro/` files with immutable caching, and FLAC game cues as audio. Check first-load performance on a real mobile connection.
4. Connect the custom domain, verify HTTPS and the final canonical host, and smoke-test again before promoting public traffic. Scores and settings belong to the browser origin, so progress created on a preview URL or localhost is separate from progress on the production domain.
