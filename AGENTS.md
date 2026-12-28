# AGENTS.md — SafePrice

## Start every code change with the graph
Before editing, run `npm run impact -- reviewHint "Explore sample files" "future-plan"` from the checkout, replacing the example terms with the affected symbol first, then actual selectors, labels, routes and previous names. Use Node 24 and uv (uvx installs the pinned Graphify tool in isolation). This refreshes the code-only graph, queries it and searches tracked files including integration and browser tests. Repeat for distinct entry points. Read the relevant callers and tests before choosing changes.

If local Graphify is unavailable, inspect the SafePrice code graph workflow artifact for the matching revision, then search source and tests for exact strings. If no matching graph is accessible, report that limitation and use direct source, import and test searches until a fresh graph is available. Never rely on graph coverage alone. Check both public/ and src/app/ templates, Worker, scripts, docs and test/ as relevant. Include old strings in removal searches. See docs/code-graph.md.

After editing, check both intended presence and absence, and ambiguous accessible names. Run targeted tests plus npm run ci, npm run test:angular and npm run test:browser for UI changes. Verify latest GitHub checks on the final commit. Treat skipped, cancelled and pending checks as unverified. Report any gaps.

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

## Organic discovery on public pages
For changes to guides, landing copy, or public metadata, start with the merchant question and check the answer against the current app and Shopify documentation. Use a worked example when it clarifies a decision. Keep import responsibility, file support and recovery limits explicit.

- Maintain one canonical page per task. Keep guide links crawlable in static HTML. Verify links from the homepage, in-article examples, public/llms.txt and public/openapi.json against the built site.
- Use visible headings, bylines, answers and source links for structured data. Keep the breadcrumb trail and link destinations aligned. Avoid invented dates, pricing, testimonials, keyword lists and duplicate pages for query variations.
- Run the SEO and agent tests on built output and the Chromium crawl with JavaScript disabled. Separate local checks from production evidence. Use docs/merchant-search-plan.md to track actual query impressions, citations, referrals and sample use.

The review follows [Marketing Skills](https://github.com/coreyhaines31/marketingskills) for audit and schema, [Ramp Stack](https://github.com/rampstackco/claude-skills/tree/main/skills/seo-aeo-geo) for answer structure and [OPC Skills](https://github.com/ReScienceLab/opc-skills/tree/main/.agents/skills/seo-geo) for source checks. Validate suggestions against current search documentation and SafePrice behavior.
