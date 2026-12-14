# Beta One acquisition design

## Positioning hypothesis
For Shopify catalog operators who receive supplier price or cost spreadsheets, SafePrice is a pre-import price-update safety checker. It complements existing bulk editors rather than promising to replace them. Its proposed combination of local spreadsheet processing, SKU matching, price deviation review, fresh-export verification and update/rollback CSVs is the message to validate, not a claim of market uniqueness. Shopify performs the actual import; test with sample data or a development store first.

## First-visit decisions
- Show the job and risk immediately. Use a real synthetic example from the runnable demo, not fabricated social proof.
- Offer a primary "Check my price update" action and a secondary "See sample risks" action. The latter needs no customer file and demonstrates the same review flow.
- Give trust information at the point of decision: browser-local spreadsheet handling, no Shopify credentials, and free public beta when the server confirms the flag.
- Progressively disclose the workbench, guidance, pricing and legal details. Keep feedback optional with an email field for a requested response.
- Do not claim zero risk, guaranteed compatibility, direct Shopify integration, AI-powered checks, testimonials, scarcity, or paid-feature availability.

## Measuring the pilot
With explicit analytics consent only, the admin Traffic tab groups distinct sessions by coarse source/campaign/device. It separately counts landing upload-intent clicks, landing sample-intent clicks, real scans and real update downloads. Downloads are not confirmed imports. Actions before consent are not collected or reconstructed. This is observational data, not a randomized A/B test or total traffic report; visitors may skip steps, and returning sessions can differ.

Use the existing allowlisted campaign names for separate promotion experiments:
- X: `?utm_source=x&utm_campaign=x_safety` (risky prices and stale export)
- X: `?utm_source=x&utm_campaign=x_productivity` (matching a supplier list)
- X: `?utm_source=x&utm_campaign=x_margin` (cost/price review)
- Reddit: `?utm_source=reddit&utm_campaign=reddit` (only where community rules allow links)

Compare real scan and real download sessions with total consented sessions; use sample interest as a learning signal, not paid demand. Discuss concrete pain points with merchants and invite them to describe their last actual workflow. Prioritize recurring failures in mapping, matching, freshness checks or export; do not store customer spreadsheets or expand collection merely to optimize clicks.

For the pilot, consider asking: What triggered your last supplier price update? How often does that happen? What made it risky or time-consuming? What did you do to check or recover? What would make using a separate tool worthwhile?

## Human-first activation and AI search discovery
- The landing page keeps the real-file action prominent and offers an optional three-check risk challenge. Its decisions use the shared synthetic fixture and current validation/prepare-export logic. No reward depends on exporting or overriding a warning.
- The Sample files tab exposes four examples (selling price, cost, markup and deliberate risks). Try-example stays in explicitly labelled sample mode; downloads are synthetic CSV/XLSX. Loading a sample over real files requires confirmation, and exiting an in-app sample clears its data and price settings. A manually uploaded file is treated as a real-file workflow because its origin cannot reliably be inferred.
- The four existing workbench steps now describe the next action and distinguish unlocked navigation from completed checks. These hints do not grant export access; the existing freshness, acknowledgement and access checks remain authoritative.
- Three publicly linked static guides answer specific merchant questions with synthetic examples, official Shopify references, explicit limitations, per-page canonical URLs, and links to the appropriate next step. They appear in the sitemap, and the existing wildcard robots policy already permits OAI-SearchBot. We do not need invented AI markup or keyword-stuffed pages. Public access and eligibility do not guarantee citation or inclusion in AI search. Guides do not run analytics scripts.
- With explicit analytics consent, the app categorizes direct ChatGPT/Perplexity referrals and clicks arriving via guide CTAs in coarse allowlisted categories. Events capture challenge start/check reveal/completion/real CTA, sample template selection/download/exit. No private URLs, filenames, SKU data, or actual prices are recorded. Guide traffic is not a visit counter or proof of ChatGPT recommendations. Interpret distinct consented sessions and events separately.
- Review observed activation against the prior baseline; the name "risk challenge" is educational, not an estimate of financial loss, and we do not claim verified time savings.
