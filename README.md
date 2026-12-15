# SafePrice / Beta One
Public Cloudflare Worker: https://safeprice.retailops.workers.dev

## Quick start (reviewers)

SafePrice is a pre-import safety checker for Shopify price/cost CSV updates. It is not a Shopify API integration. Try the public beta above using the synthetic sample workflows before uploading anything.

Requires Node.js 24 and npm. To inspect and test the source locally:

```sh
git clone https://github.com/Shrey-Kashyap/SafePrice.git
cd SafePrice
npm ci
npm run ci
npx playwright install chromium
npm run test:browser
```

To run a local Cloudflare Worker with local storage (never add `--remote`):

```sh
npm run build
npx wrangler d1 migrations apply DB --local
npx wrangler dev --local
```

Open the localhost URL printed by Wrangler. The public beta flag enables the synthetic sample flow without payment or sign-in. OAuth, provider email and admin functionality require separate authorized configuration, not repository secrets. Use only a local or explicitly separate test database; do not execute the production deployment/migration scripts as a reviewer.

Suggested demo: load a synthetic sample from Sample files, map the SKU/price columns, scan, review warnings and complete the freshness/acknowledgement checks; preview the update and rollback CSVs. The application never imports into Shopify. Test imports independently with a development store before relying on live Shopify semantics.

The production browser app is in `public/`, Worker routes in `worker/`, D1 migrations in `drizzle/`, build scripts in `scripts/`, automated tests in `test/`, and design notes in `docs/`. The separate `development/` tree contains earlier experimental Rust/WASM and local mapping work; do not confuse it with enabled production features.

## Flag and deployment
`BETA_ONE` defaults to `"true"` in wrangler.jsonc. No expiry, payment, sign-in or commercial export quota while enabled; file size, validation and abuse limits remain. Set to `"false"` and redeploy to restore one real export per signed-in Google account, without consuming credits during Beta One. Checkout stays disabled in both modes until payment fulfillment is implemented and verified. This is not a switch that activates charging.

`npm run ci` builds both distributions, runs all unit and integration tests, and syntax-checks the Worker-facing JS. Integration tests use real in-memory SQLite, production SQL migrations, Worker HTTP requests, a D1-shaped adapter, and a mocked email provider; no customer data, real email or remote database is used. GitHub CI runs this command for push/PR. Wrangler custom build also runs it before deploy. Cloudflare Workers Builds production branch main applies remote migrations before publishing; the build token must have D1 edit privileges. If this fails, update the restricted build token or apply the migrations via Cloudflare and use an authorized deploy workflow. The existing dashboard build/deploy commands must not disable Wrangler custom builds. Use Node 24. Manual deployment: `npm run deploy` (requires authorized Wrangler login). Never run against a different D1 database.

## Admin setup
Use existing Google OAuth (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and the registered callback https://safeprice.retailops.workers.dev/auth/google/callback). Sign in; when the admin allowlist is unset, the footer displays your own Google subject ID. In the Worker runtime Settings > Variables and Secrets create secret `ADMIN_GOOGLE_SUBS` equal to that exact subject (comma-separated for multiple authorized admins). Do not use email or trust a client-supplied role. Recheck /admin after deployment. The Worker checks the allowlist on every admin page/API request and denies access by default. Remove a subject to revoke access. Dashboard variables are retained by keep_vars; repository flag is the source of truth for future deployments.

## Feedback delivery
The inbox stores submissions before trying email. Set runtime `FEEDBACK_EMAIL` to the owner's intended destination, `FEEDBACK_FROM` to an authorized Resend sender, and secret `RESEND_API_KEY` to a sending-only API key. Resend sender/domain verification may be required. No credentials or destination are included in source. If configuration is missing or delivery fails, feedback is still saved. Admin can retry; provider request uses the stable feedback ID as idempotency key, capped at five attempts. Provider retention of idempotency keys is finite, so delivery is best-effort, not exactly once. Email status marks provider acceptance, not inbox receipt. Test real delivery with a voluntary non-sensitive message after setup.

## Analytics and data
Analytics is explicit opt-in, pseudonymous, and resets session after 30 minutes inactivity. It records allowlisted workflow events and aggregate metadata only. No raw spreadsheet values, filenames, SKU IDs, prices, browser fingerprint, raw IP, or arbitrary error strings. The ephemeral Cloudflare rate-limit key is not stored by the app. Optional contact email and feedback are stored separately; warn users not to include sensitive data. Events and admin audit logs expire after 90 days; feedback/delivery records after 365 days; the daily cron performs cleanup. Access is restricted to authorized admins. Dashboard data is best-effort opt-in telemetry, not independent verification of imports or total site traffic; session duration is observed span, returning visitors are browser identifiers, and accounts count active sessions. The report downloads aggregate metrics only. Do not interpret opt-in reporting as all-user conversion. Existing browser file-size limit and safety checks are unchanged. No automatic Shopify write access or AI is enabled.

## Payments
PayPal and Paddle sandbox helpers are deliberately not routed. Merchant onboarding, secure fulfillment ledger, refunds, subscription lifecycle, and real sandbox E2E tests remain prerequisites.

## Release environments

Use a short-lived feature branch → `tst` (private validation) → `main` (production). See [the release runbook](docs/release-process.md) for setup, isolated database, Cloudflare Access, tests, release approval, and rollback. The test Worker remains denied until its Access configuration is complete.
