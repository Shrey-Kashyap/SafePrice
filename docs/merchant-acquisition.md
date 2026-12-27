# SafePrice acquisition experiments

Start with Shopify operators who receive recurring supplier price lists. A single successful comparison is the first useful result. Do not require a sales call, email, payment or store connection to try the calculator.

## Evidence and product decisions

| Signal | Product response | What remains uncertain |
| --- | --- | --- |
| [Merchant discussion of messy files](https://community.shopify.com/t/anyone-else-is-drowning-in-messy-csv-files/743061) describes lost zeros and disrupted variant rows | Distinguish blank, duplicate, unmatched and possible scientific notation values during Review. Recommend going back to original identifiers. | A number that resembles scientific notation may be a real SKU. Never repair it automatically. |
| [Merchant report of lost images](https://community.shopify.com/t/how-to-update-product-prices-without-deleting-images-in-bulk-editing/25814/2) and [Shopify import rules](https://help.shopify.com/en/manual/products/import-export/import-products) | Price guide includes a manual check of images, blank cells and option values before import. | A report does not establish prevalence or cause. The app does not validate all Shopify product fields. |
| [Shopify cost per item](https://help.shopify.com/en/manual/products/import-export/using-csv) is a unit value. Suppliers may quote packs. | Test demand with a free pack calculator inside the cost guide. Compare its traffic with the other guides. | Pack-price demand is a hypothesis. The merchant must verify units, currency and expenses. |

[MarketingSkills free tools](https://github.com/coreyhaines31/marketingskills/tree/main/skills/free-tools) informed the calculator and adjacent next step. [SEO audit](https://github.com/coreyhaines31/marketingskills/tree/main/skills/seo-audit) and [Claude SEO](https://github.com/AgriciDaniel/claude-seo/tree/main/skills/seo) informed crawl checks, query intent and internal links. The calculator shares the canonical cost guide so two pages do not compete for the same query.

## How a merchant reaches the first result

1. A buyer searches for “calculate unit cost from case price” or follows an educational example. Link to https://safeprice.retailops.workers.dev/guides/shopify-cost-per-item.html#calculator.
2. The example shows 12 mugs costing 144 per carton and selling for 20 each. Unit cost is 12 and gross margin is 40%. Entering personal amounts stays in the browser. The calculator works without an email gate.
3. Choose **Check a supplier file** to open the workspace or **Try sample files** to explore templates. Only fixed campaign labels are in those links. Values never transfer into the workspace.
4. Match a supplier list to the Shopify export. Resolve flagged SKUs, then review a real comparison. Keep download and actual store import separate.

## Four small distribution experiments

| Channel | Asset and hook | Destination and next action | Decision |
| --- | --- | --- | --- |
| Organic search | Explain cost per unit versus pack price and show the calculation | Cost guide to workspace | If impressions appear without clicks, compare query wording with the title. If clicks appear without real scans, inspect first-use friction. |
| SafePrice LinkedIn page | Show a 12-pack quotation and ask what the sellable SKU represents | Calculator anchor. Share a synthetic example only. | Compare relevant comments and guide referrals with a SKU example over equal periods. |
| Shopify or spreadsheet communities | Answer a specific question about 0042 becoming 42. Show the Text import step first. | Matching guide only if links are allowed. Disclose connection to SafePrice. | Record confirmed posts and useful replies. Stop if the advice is unwelcome. |
| Ecommerce educators and agencies | Offer a sample worksheet for a multi-variant import lesson | Price update checklist or rollback exercise | Track accepted links and referred sessions. Skip paid or mandatory reciprocal links. |

No external submissions are represented by this plan.

## Measurement

Use the existing opt-in first-party events. Count distinct sessions, deduplicating retries. For each 28-day cohort display numerator and denominator beside every rate.

- **Calculator handoff sessions** have source guide and campaign cost_calculator. The calculator itself sends no tracking events. This measures consenting workspace arrivals, not calculator visits. An existing session can retain earlier attribution.
- **Activation** is a scan_complete event in real mode within that cohort. Divide activated sessions by handoff sessions. Count demo_start separately.
- **Export follow-through** is the share of activated sessions with a later real export_update event. A download cannot prove Shopify import success.
- **Friction** is the share of handoff sessions with upload_error, scan_error or stage_blocked. Review aggregate categories first. Do not collect spreadsheets, SKU values or calculator inputs.
- **Retention** cannot be inferred from rotating anonymous sessions. Ask for voluntary feedback about repeat use.

If a channel gets few visits, check indexing and distribution before changing the product. If upload failures dominate, improve file preparation guidance. If scans complete but exports stall, inspect fresh catalogue and confirmation steps. Prioritize a read-only variant comparison preview only after feedback confirms that manual checks are insufficient.
