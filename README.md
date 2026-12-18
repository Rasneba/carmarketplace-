# NATA CARS

Mobile-first automotive marketplace built with Next.js, React, and PostgreSQL. The supplied NATA mark is used in the site header, footer, dashboards, and PWA icons. Legacy `elm` storage/session identifiers are intentionally retained so existing browser drafts, favorites, and sessions remain compatible.

## Persistent behavior

- Public home, catalog, search, sitemap, and vehicle details read approved listings and sellers from PostgreSQL.
- Anonymous favorites stay in local storage. Signing in merges them into the signed account; account favorites survive reloads and sign-out does not delete the server copy.
- Buyer inquiries, dealer inventory edits, availability, saved responses, and admin moderation decisions are persisted with server-enforced role/ownership checks.
- New listings start pending. Public visibility requires both an approved listing and an approved seller.
- Uploaded photo bytes are private in PostgreSQL and served through an actor-authorized, `private, no-store` route.
- Seller phone/WhatsApp fields are not serialized into public vehicle props. Call/WhatsApp actions save a follow-up preference with the inquiry; they do not place calls or send external messages.
- Seller drafts remain in browser localStorage/IndexedDB. Database persistence does not provide email, SMS, WhatsApp, or other external delivery.

## Local setup

Requirements: Node.js 22+ and a PostgreSQL database (Neon works with TLS).

```bash
npm install
cp .env.example .env.local
# Edit .env.local with the real DATABASE_URL and a long random AUTH_SECRET.
npm run db:migrate
npm run dev
```

`npm run db:migrate` creates the configured schema, applies `db/migrations/001_initial.sql`, and inserts the illustrative catalog/users without overwriting existing IDs. `npm run db:seed` runs only the non-destructive seed. Back up important data before running schema changes. The default schema is `elm`; set `DB_SCHEMA` to another lowercase PostgreSQL identifier if needed.

| Command | Purpose |
| --- | --- |
| `npm run db:check` | Test the configured connection without printing the connection string. |
| `npm run db:migrate` | Apply the initial schema and non-destructive illustrative seed. |
| `npm run db:seed` | Re-run only the non-destructive seed. |
| `npm run db:test` | Run isolated integration workflows against in-memory PGlite; never uses the configured external database. |
| `npm run typecheck` | Run TypeScript checks. |
| `npm run build` | Create the optimized production build. |

PGlite is for local/integration tests only. Use PostgreSQL for shared or deployed persistence.

## Vercel / Neon deployment

1. Push the active Git branch to GitHub and use the existing Vercel Git auto-deployment integration.
2. In Vercel Project Settings → Environment Variables, configure `DATABASE_URL`, `DB_SCHEMA`, `NEXT_PUBLIC_SITE_URL`, and a long random `AUTH_SECRET` for the appropriate environments.
3. The signed customer/dealer/admin demo is **disabled by default in production**. For an explicitly demo-only deployment, set both `ENABLE_DEMO_AUTH=true` and `ENABLE_DEMO_LISTINGS=true`. These roles are not production-strength identity; replace them with a real identity provider before handling real users or sensitive documents.
4. Run `npm run db:migrate` once from a trusted machine/environment that can reach Neon. A Git push/Vercel build does **not** automatically migrate or seed the database.
5. Redeploy after changing environment variables, then verify public catalog data and each authorized workspace.

Keep credentials in `.env.local` (gitignored) or Vercel's secret environment variables, never in source or chat. Rotate the database credential after the initial setup and whenever it may have been exposed.

## Photo limits and storage

Each submission accepts 1–8 WebP/JPEG/PNG photos, at most 2.5 MB per compressed photo and 4 MB compressed total. The route checks MIME types and file signatures. This deliberate Vercel-compatible limit stores bytes in PostgreSQL; larger production media workloads should move to direct-to-blob uploads with authorized playback and lifecycle rules.

## Validation

```bash
npm run typecheck
npm run db:test
npm test -- --workers=1
```

The default Playwright configuration resets only the disposable `.cache/playwright-pglite` database, migrates/seeds it, and starts an isolated dev server. It does not use `.env.local`'s external database. Run runners sequentially; do not share one `test-results` directory concurrently.

For production checks, build and start the compiled app with the intended environment, then run against that server:

```bash
PWA_PRODUCTION=1 PLAYWRIGHT_BASE_URL=http://127.0.0.1:3000 \
  npx playwright test tests/authorization.spec.ts tests/workflows.spec.ts \
  tests/performance.spec.ts tests/pwa.spec.ts --workers=1
```

Install Playwright Chromium with `npx playwright install chromium`, or set `CHROME_PATH` to an existing compatible browser.
