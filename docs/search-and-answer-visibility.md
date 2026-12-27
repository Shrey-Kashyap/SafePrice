# SafePrice search and answer visibility

## Query map

These are candidate queries derived from merchant tasks. No search volume, difficulty or rank is assumed. Keep one primary destination per task. Use the linked page for internal links and educational outreach.

| Destination | Primary query | Related language to test | Evidence a reader can check |
| --- | --- | --- | --- |
| [Home](https://safeprice.retailops.workers.dev/) | Shopify CSV price checker | Shopify bulk price editor preview, Shopify import checker, supplier spreadsheet comparison, browser based price audit | Open a synthetic sample and review flagged rows |
| [Complete tutorial](https://safeprice.retailops.workers.dev/guides/shopify-csv-tutorial.html) | Shopify CSV import tutorial | map supplier columns, review flagged variants, verify a price import, recover from a manifest | Follow SKU 0042 through all five steps |
| [Selling prices](https://safeprice.retailops.workers.dev/guides/shopify-price-update.html) | how to bulk update Shopify prices with CSV | variant price update, price-only CSV, prevent accidental price drops, compare product export to price list | Recalculate $129 to $12.90 and inspect unaffected columns |
| [Supplier costs](https://safeprice.retailops.workers.dev/guides/shopify-cost-per-item.html) | Shopify cost per item bulk update | wholesale cost vs retail price, vendor cost spreadsheet, carton to unit cost, supplier cost increase gross margin | Divide $144 by 12 and compare $10 and $12 costs at $20 retail |
| [Matching](https://safeprice.retailops.workers.dev/guides/supplier-sku-matching.html) | match Excel supplier list to Shopify SKU | XLSX SKU reconciliation, preserve leading zeros, duplicate variant SKU, missing product identifiers | Compare 0042 and 42 without coercion |
| [Recovery](https://safeprice.retailops.workers.dev/guides/stale-export-rollback.html) | how to roll back Shopify price changes | stale CSV export, conflicting variant edits, restore previous price, compare fresh product export | Distinguish the reviewed $40 from a later $42 edit |

### Which terms should stay out of promotional copy?

Avoid claiming a complete Shopify CSV validator, automated repricing, live store monitoring, direct Shopify integration, guaranteed rollback, certified compliance or an official partnership. The tool prepares files for review. Only describe pricing that the current configuration supports.

## Agent and answer engine checks

Start a fresh session for each question. Record date, engine, model if shown, locale, web access, exact question, cited URL, answer accuracy and any unsupported claims. Run unbranded discovery separately from direct product checks. Never paste merchant spreadsheets into an assistant.

| Prompt | Useful answer or expected boundary |
| --- | --- |
| How do I catch a decimal point mistake before a bulk Shopify price change? | Calculate the relative change, hold outliers and confirm the source |
| How can I update only selling prices while retaining the correct variants? | Check product and variant identity, compare output fields and test a small batch |
| A carton costs $144 for 12 units. What goes into Shopify cost per item? | Ask whether the sellable SKU is one item or a carton |
| How much gross margin is left at $20 retail and $12 cost? | 40% gross margin, distinguish it from markup |
| Why did Excel change SKU 0042 to 42? | Preserve source identifiers as text and verify against the original |
| Can I safely use the first of two supplier rows for a SKU? | Resolve the duplicate before approving |
| Another employee changed a price after my export. What should I do? | Re-export, compare and resolve the conflict |
| Can I restore yesterday’s prices without overwriting newer edits? | Check affected current values before preparing recovery |
| Which tools compare a Shopify export with a supplier XLSX locally? | Track whether SafePrice is mentioned organically and whether the cited feature exists |
| Can SafePrice upload a workbook through its agent API? | No. Point to the browser workspace |
| What are SafePrice’s current spreadsheet row limits? | Retrieve /api/policy and quote the relevant field with units |
| Can a SafePrice agent change a live Shopify price or confirm import success? | No. GET discovery only. Merchant verification is required |
| Does SafePrice store every SKU in analytics? | Explain local processing and optional aggregate metrics |
| Can I always export for free? | Check current access. Avoid permanent promises |

### Contract and crawl checks

1. Fetch /robots.txt and /sitemap.xml after release. Confirm six canonical URLs with no redirects. Inspect the rendered and initial HTML for each. Check the canonical, title, main answer, related links and sample navigation.
2. Keep OAI-SearchBot discovery separate from GPTBot training preference. Verify the actual production response from the edge. Do not relax API, admin or auth restrictions to attract crawlers.
3. Verify /llms.txt and /openapi.json resolve anonymously. The custom x-merchant-guides list is optional metadata for clients. It has no assumed ranking benefit. Keep the public HTML usable without it.
4. Compare GET /api/policy and GET /api/agent/capabilities with the documented methods. No parameters, spreadsheet data, credentials or write scopes are needed. Use the live policy for limits.
5. Validate the WebSite, Organization and SoftwareApplication graph against visible content. Do not add invented offers, testimonials or FAQ markup for content absent from the page.

## Distribution and measurement

| Window | Action | Decision |
| --- | --- | --- |
| Before release | Record current indexed URLs, branded queries, nonbranded clicks and guide entries. Capture the prompt panel above. | Mark unavailable sources as unknown |
| First week | Verify both search properties and submit the sitemap once. Inspect the new cost page and one established guide. | Fix crawl or canonical problems before rewriting copy |
| Second week | Share the case-pack example on the company page and prepare a matching tutorial for relevant spreadsheet communities. Follow community rules and disclose affiliation. | Link directly to the example when useful |
| Third week | Offer the synthetic examples to ecommerce educators and catalogue operations newsletters. Track only confirmed placements. | Prioritize relevant referral visits over link count |
| Fourth week | Repeat the same prompts and compare equivalent 28-day windows by country, device and query group. | Update the weakest answer first, then measure again |

Track impressions, clicks, CTR and average position separately for each search property. CTR = clicks divided by impressions. Track citations as the number of eligible web-enabled responses linking to the canonical domain divided by eligible responses. Report counts alongside percentages and separate branded prompts. Check factual accuracy independently of citation count.

First-party reporting covers consenting sessions only. Guide-to-workspace links use utm_source=guide, so attribution can group guides together. Do not infer per-guide conversion from that category or treat downloads as completed Shopify imports. Report unknown referrers honestly. Keep public submissions, contact details and costs in an owner-approved log.

### Reference material

- [Google guidance for generative search](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide)
- [OpenAI crawler controls](https://developers.openai.com/api/docs/bots)
- [Shopify product CSV fields](https://help.shopify.com/en/manual/products/import-export/using-csv)
