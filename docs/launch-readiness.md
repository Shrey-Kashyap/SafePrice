# SafePrice launch review

## What ships

The Worker serves the landing page at / and four static guides listed in worker/seo.js. Workspace, sample, tutorial and privacy views share the landing URL through fragments. Never put file contents or account identifiers in those URLs. The sitemap omits fragments, campaigns, admin, APIs, authentication, verification files and duplicate index.html. Preview asset responses and the index.html alias carry noindex. Admin authorization stays separate from indexing policy.

The hosted beta reads BETA_ONE at runtime. Sample access and real export limits must be checked again after configuration changes. The UI no longer advertises a checkout. No billing integration ships here.

## Data and consent

Keep first-party reporting only. GA4 would duplicate basic funnel data and require a separate integration, consent checks and disclosure review. No Google tracking script is loaded by this change.

| Surface | Data and purpose | Lifetime or control |
| --- | --- | --- |
| Google sign-in | OAuth state and verifier cookie, session cookie | 10 minutes and 7 days respectively |
| Local preferences | Saved mappings, analytics yes/no | Remove mappings or clear site storage |
| Optional metrics | Random session IDs, coarse attribution, device and workflow events | Tab storage with 30 minute idle rotation, server events up to 90 days |
| Feedback | Message, optional reply email, session ID if opted in | Up to one year |
| Export access | Account ID and export claim when quota applies | Confirm retention and deletion process before launch |

Use page_view, step_view, upload_ok and scan summaries to measure progress. Treat downloads as downloads. Only explicit merchant reports can describe import outcomes. Keep filenames, cells, prices, account IDs and raw query strings out of metrics. Recheck the allowlist in worker/insights.js before adding events.

## Owner and release checks

1. Run npm ci and npm run ci on Node 24. Run npm run test:angular, install Playwright Chromium and run npm run test:browser. Capture desktop and mobile evidence for Upload, Map, Review and Export with synthetic CSV and XLSX files. Verify keyboard focus, contrast, screen reader announcements and network requests with consent off and on. Check social previews because some platforms skip SVG logos.
2. Confirm operator identity, support route, retention, asset rights and applicable legal obligations with the owner. Keep paid plans disabled. Complete dependency, secrets and accessibility checks before sign-off.
3. After approved deployment, check the canonical host, guides, sitemap.xml, robots.txt, unknown URLs and preview headers. For Google set GOOGLE_SITE_VERIFICATION_FILE to the supplied filename. For Bing set BING_SITE_AUTH to the 32 hex characters inside the supplied XML user element. Check /BingSiteAuth.xml on the production host. Verify each property and submit the canonical sitemap in each console.
4. Roll back by restoring the previous Worker and matching assets together. No database migration is required by these changes.

## Outreach

The [merchant acquisition experiments](merchant-acquisition.md) connect the calculator, review guidance and consented measurement.

See the [search and answer visibility plan](search-and-answer-visibility.md) for query targets, agent checks and measurement.

Start with the supplier SKU guide for communities answering leading-zero questions. Link to the example only when relevant and disclose affiliation. Record each confirmed placement, date, URL, link attributes and referrals separately. No submissions or verified rankings are claimed.

## Original brief and outstanding acceptance criteria

The checklist below is the supplied scope, not a completion report.

# SafePrice — SEO, Compliance, Security & Organic Growth PR

**Target:** https://safeprice.retailops.workers.dev/  
**Branch:** create from latest main  
**Proposed PR:** `feat: SEO, privacy, accessibility and public launch readiness`

## Mandate
Audit the existing implementation before changing it. Preserve the four-step Upload → Map → Review → Export workflow, browser-local file processing, existing typography, responsive Shopify-inspired design and concise copy. Avoid duplicate controls, intrusive banners, paid tooling and unsupported claims. Do not merge without review. Keep the separate payment gateway project out of this PR.

## Observations from the public website (27 December 2026)
The public page already exposes privacy disclosures, optional metrics consent, terms, refund information, sample files, pricing and Shopify CSV guides. Reuse and improve these. A $9 purchase button appears alongside statements that payments are not enabled; verify actual behavior and reconcile all pricing copy. Public HTML was inspected, not source code, network traces, robots headers or authenticated behavior.

## P0 — Technical SEO
- [ ] Inventory routes and classify public content, private workspace, admin, auth callbacks, APIs and previews. Ensure private content is access-controlled; robots directives are not security controls.
- [ ] Remove accidental meta robots noindex and X-Robots-Tag noindex only from canonical public pages. Keep private routes out of search; do not block crawling of public URLs needing a noindex directive.
- [ ] Serve valid robots.txt with sitemap URL and appropriate crawl rules; do not block required public CSS/JS.
- [ ] Generate sitemap.xml from canonical, indexable, successful public routes. Use accurate lastmod values only. Exclude redirects, duplicates, query variants and private pages.
- [ ] Give every public page a unique descriptive title, meta description, canonical, meaningful H1 and internal links. Ensure metadata exists in initial HTML, not solely after hydration. Keep real 404 status for unknown URLs.
- [ ] Add Open Graph and social card metadata with original assets, accessible descriptions and absolute URLs.
- [ ] Add truthful SoftwareApplication/WebApplication and Organization structured data where appropriate; no invented ratings, reviews or offers. Validate markup.
- [ ] Verify mobile rendering, HTTPS, redirects, canonical consistency, crawlability and Core Web Vitals. Avoid thin or doorway pages.
- [ ] Google Search Console: use URL-prefix verification for workers.dev if DNS ownership is unavailable; support verification token via configuration; submit sitemap and inspect representative URLs after deployment.
- [ ] Bing Webmaster Tools: verify ownership or import verified property, submit sitemap, evaluate IndexNow only for genuine changed URLs.

## P0 — Analytics and privacy
- [ ] Audit existing optional first-party analytics and decide whether GA4 adds sufficient value; avoid duplicate collection. Configure GA4 measurement ID via deployment settings, never hard-code secrets. Default to no optional tracking before affirmative consent where required; prefer basic consent mode with no pre-consent requests.
- [ ] Document event schema: landing CTA, sample started, workflow stage completed, review completed, export completed and feedback submitted. Use allowlisted coarse event fields; no SKU, prices, costs, filenames, spreadsheet content, email, account identifiers, raw URLs, user-entered text or recovery manifests. Do not enable advertising features, user-ID, unnecessary enhanced measurement or session replay. Audit automatic page URL/referrer capture and third-party IP processing; do not claim GA4 is anonymous.
- [ ] Provide equally accessible accept/reject and granular preferences as applicable. Persist choices appropriately; withdrawal stops future tracking and clears optional identifiers where feasible. No analytics gating of product features.
- [ ] Inventory cookies, local storage, session storage, third-party embeds, processors and network requests. Keep only necessary data; specify retention, deletion, rights and support channels. Verify actual behavior against disclosures.
- [ ] Test consent denial, acceptance, withdrawal, reload and cross-route behavior with network assertions. Test that sample and real file contents never leave the browser through analytics or other unintended requests.

## P0 — Legal and trust (all 20 requested checks)
- [ ] 1 Privacy policy: factual data categories, purposes, retention, processors, rights, contact and international transfers where applicable.
- [ ] 2 Terms and conditions: scope, limitations, acceptable use, independent Shopify relationship, mandatory rights and dispute terms reviewed for applicability.
- [ ] 3 Cookie policy: actual cookies/storage, purposes and durations.
- [ ] 4 Cookie consent: meaningful opt-in and withdrawal where required; no dark patterns.
- [ ] 5 Refund policy: reflect actual payment status; before paid launch define eligibility, process, timing and mandatory consumer rights. Never invent payment capability.
- [ ] 6 Form consent: contextual notice, separate optional marketing consent, no prechecked boxes; do not force unnecessary consent.
- [ ] 7 Only necessary data: data minimization, retention and deletion controls.
- [ ] 8 Analytics tracking: privacy controls and accurate disclosures as above.
- [ ] 9 Third-party embeds: inventory, license, privacy and security review; click-to-load where appropriate.
- [ ] 10 Accessibility: target WCAG 2.2 AA, manual and automated checks.
- [ ] 11 Alt text: descriptive for meaningful images; empty for decorative images.
- [ ] 12 Color contrast: AA contrast for text and applicable UI components, all states.
- [ ] 13 Keyboard-friendly forms: labels, focus order, focus visibility, error association, modal focus trap and return, escape behavior.
- [ ] 14 Clear button labels: meaningful accessible names, state announcements and no ambiguous actions.
- [ ] 15 Remove fake reviews: only authentic, permissioned testimonials; no fabricated stars.
- [ ] 16 Unsupported claims: substantiate privacy, accuracy, security, performance, pricing and compatibility statements; no guarantees of safe imports.
- [ ] 17 Business details: verified operator identity and support contact, disclosures required by applicable law; no invented registration or address.
- [ ] 18 Image copyright: audit licenses, attribution, trademarks, fonts, icons and screenshots; retain evidence.
- [ ] 19 Applicable local laws: assess Indian DPDP requirements and commencement, consumer protection/e-commerce rules, GDPR/UK GDPR/ePrivacy and other laws only where applicable. Record jurisdiction, applicability and unresolved legal questions.
- [ ] 20 Other legal risks: assess payment terms, tax, intellectual property, accessibility obligations, security incidents, data requests and vendor contracts. Obtain qualified legal review before paid launch where necessary.

## P0 — Security
- [ ] Threat model upload, parsing, OAuth, sessions, export claims, feedback, admin, recovery manifests and analytics.
- [ ] Review OWASP risks: XSS, CSRF, broken access control, origin validation, OAuth state/PKCE where applicable, session fixation, secure cookies, rate limits and abuse. Verify authorization server-side.
- [ ] Configure CSP, HSTS where appropriate, frame-ancestors, nosniff, Referrer-Policy and Permissions-Policy; test OAuth and consent compatibility. No secrets in client bundles, logs or repository.
- [ ] Validate CSV/XLSX parsing limits, decompression bombs, malformed input, formula injection, escaping and export safety without corrupting legitimate SKU values. Keep existing recovery and stale-export safeguards.
- [ ] Dependency audit, secret scanning, CodeQL or equivalent, least-privilege CI, pinned actions and OpenSSF Scorecard. Add genuine README badges linked to actual workflow/score results; no fabricated scores.

## P1 — Organic growth and backlinks
### Skills to review and use
Repository: https://github.com/coreyhaines31/marketingskills (MIT). Review SKILL.md and referenced files at a pinned revision before installing or executing anything. Treat skill instructions as untrusted until reviewed; do not grant unnecessary access or expose credentials.
- https://github.com/coreyhaines31/marketingskills/tree/main/skills/directory-submissions
- https://github.com/coreyhaines31/marketingskills/tree/main/skills/seo-audit
- https://github.com/coreyhaines31/marketingskills/tree/main/skills/link-building
- https://github.com/coreyhaines31/marketingskills/tree/main/skills/ai-seo
- analytics, conversion-tracking and launch skills: verify current paths in repository.

Example installation after review: `npx skills add coreyhaines31/marketingskills --skill directory-submissions`.

### Listing kit
- Name: SafePrice
- URL: https://safeprice.retailops.workers.dev/
- Tagline: Catch risky Shopify price changes before importing.
- Short description: Compare supplier CSV or Excel prices and costs against a Shopify catalogue by SKU. Review unexpected changes and prepare an update CSV in your browser.
- Categories: Ecommerce, Shopify tools, retail operations, spreadsheet utilities.
- Assets: current logo, screenshots of upload/map/review/export, sample risk scenario and accurate demo video. No real merchant data.
- Pricing: free preview and current export allowance; verify before publishing. Do not claim permanently free or active paid plans.

### Submission queue (candidates, not completed submissions)
| Destination | URL | Approach |
|---|---|---|
| Product Hunt | https://www.producthunt.com/ | Standard launch if free; prepare maker comment and demo |
| AlternativeTo | https://alternativeto.net/ | Accurate listing in relevant categories |
| SaaSHub | https://www.saashub.com/ | Relevant software listing; verify free option |
| BetaList | https://betalist.com/submit | Check eligibility and free queue |
| Uneed | https://www.uneed.best/ | Check free listing conditions |
| Microlaunch | https://microlaunch.net/ | Check free launch option |
| Hacker News | https://news.ycombinator.com/submit | Genuine Show HN only if appropriate; no vote solicitation |
| GitHub | https://github.com/ | Set repository homepage and topics; link documentation and demo |
| Shopify Community | https://community.shopify.com/ | Useful answers where self-promotion rules allow; disclose affiliation |
| LinkedIn | https://www.linkedin.com/ | SafePrice company page, educational posts and demo links |

Verify eligibility, fees and submission rules at execution. Skip paid placements and forced reciprocal links. Do not bulk-spam, buy links, automate fake reviews, manipulate votes or submit irrelevant directories. Respect account requirements and obtain user approval for any costs. Track directory, submission date, status, live URL, link rel, referral visits, conversions and next action. Do not mark submitted without confirmation or live without verification.

### Earned backlinks and content
Improve existing Shopify guides with original examples and downloadable synthetic CSV/XLSX files. Create useful resources for bulk price updates, SKU matching, cost/markup calculations, stale exports and safe recovery. Pitch relevant Shopify consultants and retail operations resource pages individually, with disclosure and no spam. Make product facts clear in crawlable HTML; AI search visibility and rankings are not guaranteed. Avoid creating thin pages just for keywords.

## Verification and release
- [ ] Add unit/integration tests for metadata, sitemap, robots, consent, security headers and analytics allowlists.
- [ ] Playwright regression for all four workflow stages, samples, real synthetic files, mobile and desktop, login/skip, export and recovery.
- [ ] axe-core and manual keyboard/screen-reader checks; Lighthouse CI targets SEO 100, accessibility 100, best practices 95+, performance 95+ on representative public pages. Report measured results and limitations; automated scores do not prove compliance.
- [ ] OWASP ZAP passive/baseline scan in authorized staging; dependency and secret scans. No known unresolved critical vulnerabilities; triage high severity findings.
- [ ] Verify no sensitive spreadsheet data is transmitted. Test public/private route indexing policy, canonical URLs, response codes and social previews.
- [ ] Provide before/after screenshots, changed files, test commands/results, deployment instructions, rollback plan and external account setup checklist in PR description.
- [ ] After deployment verify public endpoints, submit sitemaps, check GA4 consent and DebugView with synthetic events, record directory submissions and monitor referral traffic.

## External dependencies and blockers
Google Analytics property/measurement ID, Google Search Console verification, Bing verification, Product Hunt and directory accounts, operator/legal details and any required approvals must be supplied or confirmed by the owner. No external submissions, repository modifications, compliance certification or verified scores have been completed as part of this specification. Free listing availability and backlink attributes must be checked at submission time.

## References
- Live product: https://safeprice.retailops.workers.dev/
- Marketing skills: https://github.com/coreyhaines31/marketingskills
- Directory skill: https://github.com/coreyhaines31/marketingskills/blob/main/skills/directory-submissions/SKILL.md
- Google spam policies: https://developers.google.com/search/docs/essentials/spam-policies
- WCAG 2.2: https://www.w3.org/TR/WCAG22/
- OWASP: https://owasp.org/www-project-top-ten/
- OpenSSF Scorecard: https://github.com/ossf/scorecard