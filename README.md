# Ethiopia Luxury Motors

A responsive automotive-marketplace demonstration built with Next.js 16, React 19, and TypeScript. It includes a public vehicle catalog, detailed listings, URL-based search, local favorites, an eight-step seller draft workflow, role-checked dealer/admin demos, and a public-only offline service worker.

**This is a functional demo, not a production marketplace.** Vehicle data, identities, prices, contact details, and documents are illustrative. See [Demo limits](#demo-limits) before deploying or entering real information.

## Run locally

Requirements: Node.js 22 (recommended), npm, and a modern browser.

```bash
npm ci
npm run dev
```

Open <http://localhost:3000>. The development server binds to `0.0.0.0` so it can also be used through a workspace preview.

Use **Sign in → Explore the demo** to choose a Customer, Dealer, or Administrator session. No password is required for these demo roles. The email/password form intentionally does not create or authenticate a real account.

### Useful commands

```bash
npm run typecheck       # TypeScript without emitting files
npm run build           # Optimized production build
npm start               # Serve the production build on port 3000
npm test                # Development Playwright suite
npm run test:responsive # Eleven routes at eight viewport widths
npm run screenshots     # Capture the routes used by the visual review
```

Playwright uses its configured Chromium executable. Set `CHROME_PATH=/path/to/chromium` if the browser is installed elsewhere. The development configuration reuses an existing server on port 3000 or starts one automatically.

## Production build

```bash
npm run build
npm start
```

Demo authentication and demo listing submission are disabled in production by default. A real deployment must connect an identity provider, authorization policy, database, private document storage, and messaging provider rather than enabling the demo endpoints as a substitute.

For an **isolated local production test only**, the following explicitly enables the demo guards with a test-only secret:

```bash
AUTH_SECRET=local-pwa-test-secret-only \
ENABLE_DEMO_AUTH=true \
ENABLE_DEMO_LISTINGS=true \
npm run start -- -p 3001
```

Do not use that secret or expose these demo capabilities on a public deployment.

## Verification

The Playwright specs cover:

- **Responsive layout:** 11 routes at 320, 360, 375, 390, 430, 768, 1024, and 1440px; exact document/viewport width equality, browser errors, screenshots, and vehicle-price/fixed-bar clearance.
- **Authorization:** anonymous/customer/dealer/admin page and API matrices, invalid input, wrong-role messaging, logout, no-store responses, and same-origin `next` sanitization.
- **Workflows:** navigation, favorites, search/filter/sort, gallery and inquiry validation, seller upload/draft recovery/cover identity, registration messaging, and dealer/admin actions.
- **Keyboard and targets:** skip link, focus traps/restoration, searchable-select keyboard behavior, immediate Escape interruption, fixed-bar clearance, and 44×44px visible targets, including open dialogs.
- **Accessibility:** axe-core WCAG A/AA-tagged scans of public/private pages and open mobile/desktop dialogs. Automated scans do not replace manual screen-reader and usability testing.
- **Readability:** essential-text size floors at all eight required widths.
- **Production performance:** a cache-disabled, throttled 390×844 load measuring LCP/CLS, image priority/lazy loading, AVIF/WebP responses, font loading, and script transfer.
- **Production PWA:** service-worker control, offline homepage/fallback, Chromium manifest/installability errors, and verification that account/API/workspace URLs are not placed in public Cache Storage.

Run the development checks sequentially (the configuration uses one worker):

```bash
npx playwright test tests/authorization.spec.ts tests/workflows.spec.ts
npx playwright test tests/keyboard.spec.ts tests/accessibility.spec.ts
npx playwright test tests/responsive.spec.ts tests/readability.spec.ts
```

After building and starting the isolated production server on port 3001:

```bash
PWA_PRODUCTION=1 PLAYWRIGHT_BASE_URL=http://127.0.0.1:3001 \
  npx playwright test tests/performance.spec.ts tests/pwa.spec.ts
```

The final local production run measured approximately **968ms LCP** and **0.0038 CLS** under the test's 150ms-latency/1.6Mbps-down/750Kbps-up conditions. These are observations from this environment, not guaranteed field metrics. Performance and PWA specs skip unless `PWA_PRODUCTION=1` is set.

Screenshots, contact sheets, and JSON reports are written under `artifacts/`; test output is written under `test-results/`. Both directories are gitignored.

## Offline and installation behavior

The service worker uses network-first caching for eligible public navigations and cache-first caching for public static assets/images. API routes, authenticated requests, account/login/sell/favorites pages, and dealer/admin workspaces bypass the public cache. Uncached offline navigations receive the offline page.

The account page handles `beforeinstallprompt` and `appinstalled`, and provides Android/iOS manual instructions. Service workers and installation require HTTPS or localhost. Automated tests verify the manifest, Chromium installability, service worker, and offline behavior; OS-specific installation prompts and home-screen launching still require a manual device/browser check.

## Demo limits

- Inquiries are validated but return `delivered: false`; no message is sent.
- Dealer/admin mutations are role-checked and validated but return `persisted: false`; changes last only for the current client session.
- Seller uploads are validated and discarded. Submission returns `published: false, retained: false`.
- Favorites use localStorage key `elm-public-favorites`.
- Seller drafts use IndexedDB database `elm-private-listing-drafts` and localStorage key `elm-private-listing-draft-v1`.
- Demo sessions are signed, HTTP-only cookies that expire after two hours. They are not real identities or production-strength authorization.
- Phone, WhatsApp, email, seller, dealership, document, and vehicle details are non-routable demonstration data. No payments, real messaging, secure document review, or ownership verification is implemented.
- Public vehicle imagery is provisional demo content. Confirm its provenance and licensing before production use. Manrope and Newsreader are self-hosted with their license files in `app/fonts/`.

## Project map

- `app/` — routes, layouts, global styles, local fonts, metadata, and API endpoints.
- `components/` — storefront, search, gallery, seller wizard, dashboards, dialogs, and PWA UI.
- `lib/` — demo vehicles, signed demo sessions, validation/navigation helpers, and photo-draft storage.
- `public/` — provisional imagery, icons, manifest-related assets, and `sw.js`.
- `tests/` — Playwright regression, accessibility, authorization, performance, and PWA specs.
- `scripts/` — screenshot and labeled contact-sheet utilities.
