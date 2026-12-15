# AGENTS.md — SafePrice

## Purpose and scope
SafePrice is a Shopify price/cost CSV pre-import safety checker. Keep the original merchant workflow simple: upload, map, scan/review, confirm freshness, export update and rollback CSV. Shopify performs the actual import. Work on the production paths in public/, worker/, scripts/, drizzle/, test/ and docs/. development/ contains earlier experimental work, not the released AI/Rust feature set.

## Commands
- Node 24; install with `npm ci`.
- `npm run ci`: build, unit/integration tests, Worker and packaged JS syntax checks.
- `npx playwright install chromium` then `npm run test:browser`: headless browser regression tests.
- `npm run build`: Cloudflare distribution. For local serving use local Wrangler and local D1 only; see README.
- Never run remote migrations or deploy without the owner explicitly requesting production actions.

## Invariants
- Modify only approved price/cost cells. Preserve SKUs (including leading zeros), unrelated fields and row order.
- Fail closed on ambiguous mapping, invalid values, duplicate identifiers, stale catalogue checks, or missing required acknowledgement. Keep export access and authorization server checks intact.
- Never claim a CSV download is a successful Shopify import. Do not enable payment or direct Shopify writes without explicit implementation, verification and approval.
- Never commit credentials, .env/.dev.vars, private customer files, real analytics, employer data, or admin identities. Use synthetic fixtures; leave runtime secrets in Cloudflare.
- Keep telemetry opt-in, coarse and free of spreadsheet content; admin authorization must deny by default.
- Keep beta and TST isolation intact; public source does not mean a publicly reachable TST service. Do not use the production DB from test environments.

## Change and review workflow
Inspect current code and tests, identify the user-facing behavior and failure modes, implement the smallest coherent change, add regression coverage, then run CI and browser tests for affected flows. Document setup/behavior changes and test limitations. Use feature branches/PRs where practical; avoid changing production configuration for unrelated work. Report command results and remaining risks honestly. Do not invent evidence, telemetry, or customer validation.
