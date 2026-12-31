# SafePrice merchant acquisition playbook

## First decision

Keep the existing SafePrice page, logo and organization name. Use **SafePrice | Shopify CSV Price & Cost Checker** on the website and the same product description in profiles. Suggested LinkedIn tagline, pending approval, is “Check supplier prices and costs against Shopify CSVs before import.” Keep the existing page URL and organization ID. Another [SafePrice listing](https://apps.shopify.com/safeprice) promotes scheduled price edits. Never imply that listing is ours. Track mistaken referrals and support questions separately. Review the name before investing in paid promotion if confusion persists.

The initial customer is a merchant or catalog operator who already has a Shopify export and a supplier workbook. The best first action is a sample check. A download does not establish that Shopify imported a file. Avoid targeting scheduled discounts, live inventory sync, automatic store changes or general price tracking.

## Which page should answer each search?

These are hypotheses derived from the product and public merchant questions. Volumes, rankings and conversion rates are unknown. Each guide below lives under /guides/ with an .html extension. Fragments are shareable sections on the same canonical page.

| Priority and destination | Queries to group together | Proof and next step | Distribution experiment |
| --- | --- | --- | --- |
| 1 · shopify-price-update#blank-columns | update Shopify prices only CSV, overwrite blank columns, keep variants when changing prices | Show empty vs omitted Vendor. Review decimal errors, then try a sample. | Answer a relevant question about preserving fields. Compare guide visits with the general tutorial. |
| 1 · supplier-sku-matching#duplicate-lookup | Excel supplier price list Shopify, duplicate SKU Excel lookup, SKU leading zeros | Give a case-sensitive exact match count and an ambiguous row. Invite a sample check. | Publish a two-row example on LinkedIn. Offer a reproducible synthetic worksheet on GitHub after verifying it. |
| 1 · shopify-cost-per-item#calculator | case pack cost calculator, Shopify cost per item, gross margin from wholesale price | Calculate $144 / 12 and $20 retail. Send users to #margin-vs-markup for the distinction, then check supplier costs. | Share a calculation, invite readers to change the pack size and compare results. |
| 2 · stale-export-rollback#three-prices | undo Shopify price import, rollback CSV, fresh export conflict | Walk through $40, $44 and $46. Review conflicts before restoring any row. | Offer a checklist for agency handoffs. No automatic undo claim. |
| 2 · shopify-csv-tutorial#trial-batch | import supplier spreadsheet Shopify, verify bulk price import, Shopify CSV test batch | Keep one size unchanged as a control, then re-export. | Share a short screen recording with before and after rows. |
| Product · / | SafePrice CSV checker, Shopify price and cost checker, check Shopify supplier CSV | Explain the two input files, review and manual import. | Link from verified profiles and the project README. |

Avoid separate pages for spelling variants, locations or every possible retailer. If two pages repeatedly appear for one query, inspect the actual intent before changing titles. Keep the calculator on the cost guide while it answers both the calculation and its operational use.

## Release and discovery checklist

1. Check the final production response for /, all five guides, /robots.txt and /sitemap.xml. Confirm 200 responses without login or a challenge. Inspect raw HTML for the visible answer, one canonical, one description, social metadata and one JSON-LD graph. Check preview domains and admin still return noindex. Review Cloudflare bot events for the relevant paths before changing any security rules.
2. In Google Search Console and Bing Webmaster Tools verify the exact HTTPS host and submit /sitemap.xml. Inspect all six canonical URLs individually. Record discovered, crawled, indexed and selected canonical separately. If a page is excluded, record the actual reason. A site search alone cannot prove exclusion.
3. Inspect the rendered HTML in Search Console. Check schema with the Schema.org validator and supported features with Google's Rich Results Test. Check the LinkedIn Post Inspector on one guide and the homepage. Existing previews use the logo SVG. If a client drops it, prepare a tested 1200 × 630 PNG with a readable sample row before changing the preview URL.
4. Maintain OAI-SearchBot access to public guides independently of training preferences. Do not expose private routes. Keep the existing llms.txt accurate. It is a convenience, not a prerequisite for AI citations. Avoid synthetic ratings, invented authors, false dates and offers. Search engines may select different snippets.
5. For a future domain move, map every path to its equivalent. Check DNS, TLS, Worker routing, authentication callbacks, allowed origins and session behavior first. Update canonical, social, schema, sitemap, robots, llms.txt, docs and profile links together. Test permanent redirects preserving path and query on public GET pages. Keep the old host serving redirects. Verify both properties and monitor errors.

## Four weeks of distribution

Use these ideas in existing LinkedIn slots to avoid double publishing. Each external contribution requires a suitable audience and the owner's posting authorization. Drafts below are unpublished. Do not bulk message merchants.

| Week | Owned work | Third-party work | Decision |
| --- | --- | --- | --- |
| 1 | Establish index coverage and record a baseline. Validate price and SKU examples on synthetic data. | Publish one original price post and one SKU post on different days. | If indexed pages get no impressions, inspect query fit and links before rewriting snippets. |
| 2 | Confirm the calculator on mobile. Verify the sample route. | Publish the margin example. Review recent merchant questions and answer only those with a directly applicable solution. | Compare calculator visits and sample starts with week 1. Report counts with rates. |
| 3 | Prepare a downloadable synthetic case with inputs, expected decisions and limitations in the public repo. | Offer a distinct reconciliation tutorial to one relevant agency newsletter if invited. Disclose ownership. | Record referral visits and qualified questions. Avoid paid ranking links and reciprocal linking schemes. |
| 4 | Review query/page pairs, referral quality and missing answers. | Turn the most useful question into a worked case for the company page. | Expand a topic only when repeated queries or support questions reveal a gap. |

### Draft A · LinkedIn company page

A supplier changes one price. Why did the vendor disappear?

With Shopify overwrite enabled, an empty Vendor cell can clear a value. Omitting that column leaves the vendor alone. Keep the identifiers and dependent columns required for your products. Try a small batch and re-export it before continuing.

We put the checklist in [SafePrice’s price guide](https://safeprice.retailops.workers.dev/guides/shopify-price-update.html?utm_source=linkedin&utm_medium=organic_social&utm_campaign=csv_checks&utm_content=vendor#blank-columns).

### Draft B · LinkedIn company page

Excel found a price for 00124. It found the wrong one.

In this example the supplier lists 00124 twice, at $12 and $18. A first-match lookup can return a perfectly plausible number. Count exact matches first. Zero means investigate, one means check the variant and unit, two means pause.

[Try the formula](https://safeprice.retailops.workers.dev/guides/supplier-sku-matching.html?utm_source=linkedin&utm_medium=organic_social&utm_campaign=csv_checks&utm_content=lookup#duplicate-lookup).

### Draft C · LinkedIn company page

A $144 case contains 12 items. You sell each at $20. Is your margin 40% or 66.7%?

Each unit costs $12 and earns $8 before other expenses. Divide $8 by the selling price for 40% gross margin. Divide it by cost for 66.7% markup. Now change the case size to ten. Margin drops to 28%.

[Run your own numbers](https://safeprice.retailops.workers.dev/guides/shopify-cost-per-item.html?utm_source=linkedin&utm_medium=organic_social&utm_campaign=csv_checks&utm_content=case#calculator).

### Community response pattern

Use only for a current question where the details fit. Read the venue's rules first. Do not paste identical replies across threads. The [merchant question about unrelated fields](https://community.shopify.com/t/can-i-change-product-prices-via-csv-without-affecting-other-properties/290296/11) is research context, not an invitation to revive an old thread.

> I work on SafePrice, a CSV checker. For a price-only change I would start with a fresh Shopify export. Keep the existing product and option values, then match only the new prices from your supplier. Check for multiple supplier rows per SKU first. A blank field can clear data when you overwrite matching products. Test one product with two sizes, leave one price unchanged and export again to compare both. Are the supplier rows keyed by variant SKU or by a parent product code?

Link to [Shopify's CSV instructions](https://help.shopify.com/en/manual/products/import-export/using-csv) when discussing required fields. Include a product link only if the venue permits it and it adds a necessary example. Never pose as a customer or manufacture reviews.

## Measurement and iteration

- Record weekly per landing page and channel. Use a consistent time zone and exclude known testing where existing controls permit. Capture impressions, clicks, CTR, average position, referral visits, sample starts, completed reviews and qualified enquiries where available. Mark missing data unavailable. Use only consented aggregate events. Never log supplier names, files, SKU values, prices or account identities.
- CTR = clicks / impressions. Sample start rate = visits with a sample start / eligible visits. Completion rate = started visits reaching review / started visits. Only calculate rates when the denominator is known and the same population is measured. Do not divide consented events by total search clicks.
- Compare equal 28-day windows by device, country and branded versus problem searches. Start with queries containing Shopify plus CSV, supplier, SKU, margin, cost or rollback. Separate SafePrice name searches from general questions. For positions 4–20 with substantial impressions, compare CTR to similar pages at similar positions. Change one element, annotate the date and wait for recrawl. Small samples are directional.
- If impressions grow without clicks, inspect the competing snippets and page promise. If clicks grow without starts, check mobile usability, example relevance and the next action. If starts grow without completed reviews, examine the workflow before buying traffic.
- Monthly AI check in fresh web-enabled sessions. Ask “How can I change Shopify prices without clearing other fields?”, “How do I match Excel supplier SKUs with leading zeros?” and “How do I undo a Shopify price import after another edit?” Record date, product, locale, prompt, cited URLs and whether the answer identifies the correct SafePrice. Count brand mentions, correct links and wrong-product mentions separately. Repeat the same prompts. These observations are samples, not market share.
- Proposed next resource if questions justify it: a public test set with 12 synthetic variants, including duplicate SKUs, ambiguous supplier rows, decimal errors, unit mismatches and newer store edits. Publish expected outcomes and actual reviewed results, including misses. Distinguish human checks from automatic flags. Do not claim merchant incidence from synthetic data.

## References

[Google snippets](https://developers.google.com/search/docs/appearance/snippet) · [Google AI search guidance](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) · [Google spam policies](https://developers.google.com/search/docs/essentials/spam-policies) · [OpenAI crawlers](https://developers.openai.com/api/docs/bots) · [LinkedIn Page name changes](https://www.linkedin.com/help/linkedin/answer/a566295)

## Check unbranded recommendations with Doxa

Use [Doxa preview 1](https://github.com/maximally0/doxa/releases/tag/v0.1.0-preview.1) locally. From the repository root, run `doxa init docs/doxa/safeprice.json` once. Save the workspace ID from `doxa list`. The profile uses US English and three buyer questions. The free-tool question tests buyer wording, without assuming export access is free.

Connect a provider in Doxa or import genuine answer captures. For Codex, replace WORKSPACE_ID below. Review the estimate before confirming usage.

```sh
doxa scan WORKSPACE_ID --providers codex
doxa scan WORKSPACE_ID --providers codex --confirm
doxa answers WORKSPACE_ID
```

Keep captures private. Record the date, model, search setting, prompt, suggestion and cited URL for each completed answer. Check that the product matches safeprice.retailops.workers.dev. Exclude namesakes and failed requests. Count explicit recommendations separately from mentions and citations. Check any claim of free export or direct store access against the live app. After publication and recrawl, repeat with the same questions, region and provider. Compare only questions completed in both runs.
