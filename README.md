<p align="center"><img src="public/SafePrice.svg" width="86" alt="SafePrice logo"></p>

# SafePrice

**Check Shopify price and cost changes before you import them.**

A supplier sends a workbook. A jacket that sells for **$129.00** now reads **$12.90**. The SKU matches and the price is a valid number. Would you catch the 90% drop before it went live?

SafePrice compares a Shopify product export with a supplier price list, flags changes that need a decision and prepares update and rollback CSVs. You decide what goes into Shopify.

[Open SafePrice](https://safeprice.retailops.workers.dev/) · [Watch or download the demo](docs/demo/demo.mp4) · [Follow SafePrice on LinkedIn](https://www.linkedin.com/company/safeprice-retailops/) · [Roadmap](#product-roadmap)

## Watch the jacket price check

[![SafePrice review showing the 90% jacket discount and a zero-price bottle held for review](docs/demo/53.jpg)](docs/demo/demo.mp4)

**84 seconds · narrated and captioned · fictional store**  
[MP4](docs/demo/demo.mp4) · [Text transcript](docs/demo/transcript.md) · [Shopify catalogue CSV](docs/demo/01-northline-shopify-catalogue.csv) · [Supplier Excel workbook](docs/demo/01-northline-supplier.xlsx)

## Reproduce the demo

Download the two files above using GitHub’s **Download raw file** control. Keep the originals unchanged.

| Video | Step | What to check |
| --- | --- | --- |
| 0:21 | Upload | Choose selling prices. Add the Northline Shopify CSV and supplier XLSX. Supplier CSVs also work. |
| 0:32 | Map | Match **Item Code** to **Variant SKU**. Choose **New Selling Price (USD)** and set the review threshold to 30%. |
| 0:42 | Review | Expect 4 ready, 2 for review, 1 blocked and 1 unchanged. Leave the jacket and zero-price bottle unchecked. The unmatched lamp stays blocked. |
| 1:03 | Export | Keep the four intended changes. Use the unchanged sample catalogue for the demo freshness check. Preview the update and save the rollback alongside it. |

<details>
<summary>See the column mapping and export preview</summary>

![Mapping supplier item codes and selling prices to Shopify fields](docs/demo/36.jpg)

![Four approved updates and one carried-forward jacket variant at its original price](docs/demo/73.jpg)

</details>

**Why are there five preview rows for four changes?** The small sage jacket shares a product with another size. SafePrice carries its original $129 price forward while the medium changes to $135. Count approved changes separately from rows in the file.

## Shopify CSV troubleshooting

| Merchant question | Worked example |
| --- | --- |
| [Which rows should I test first?](https://safeprice.retailops.workers.dev/guides/shopify-csv-tutorial.html#trial-batch) | Test two products and keep one size unchanged. |
| [What selling price gives me a 30% gross margin?](https://safeprice.retailops.workers.dev/guides/shopify-cost-per-item.html#target-margin) | Calculate a $20 selling price from a $14 cost. |
| [Is a 20% price cut reversed by a 20% increase?](https://safeprice.retailops.workers.dev/guides/shopify-price-update.html#price-vs-discount) | See why a 20% increase leaves a discounted $50 item at $48. |
| [What if Excel returns a price for a duplicate SKU?](https://safeprice.retailops.workers.dev/guides/supplier-sku-matching.html#duplicate-lookup) | Count exact matches before accepting a lookup result. |
| [What if only some Shopify prices changed after import?](https://safeprice.retailops.workers.dev/guides/stale-export-rollback.html#partial-import) | Separate original prices from later edits before restoring a product. |

## When to use it

- **Merchants** can review a seasonal price list for unusual discounts, zeroes and missing SKUs.
- **Operations teams** can update supplier costs while keeping retail prices out of the cost update.
- **Agencies** can check a fresh catalogue for intervening changes before handing files to a client.

For a real run, export a **fresh** Shopify catalogue at the final check. If a relevant price or variant changed, reconcile it and scan again. Keep a full backup and test the CSV in a development store. Shopify handles the import. A rollback CSV contains previous values and requires a separate review and import. [Shopify’s CSV rules](https://help.shopify.com/en/manual/products/import-export/using-csv) explain why omitted and blank fields behave differently.

Spreadsheet processing runs in the browser. Optional usage metrics exclude spreadsheet contents. The repository’s Beta One configuration allows use without payment or sign-in. File limits and validation still apply.

## Product roadmap

These are proposed milestones. Each one needs merchant testing before release.

| Priority | Merchant outcome | How we’ll check it |
| --- | --- | --- |
| Next | Understand a blocked row and fix the source file | Find the supplier row, see the cause and rescan without losing unrelated decisions |
| Then | Repeat a supplier update with confidence | Detect a changed header or currency before reusing a mapping |
| Later | Check what Shopify actually applied | Compare a new export with the approved changes and isolate discrepancies |

[Product decisions, alternatives and self-service launch plan](docs/product-and-launch.md)

## Admin integrations

[Import a requested follow-up into self-hosted Sellbird](integrations/sellbird/README.md) from the admin Feedback tab. This optional workflow runs locally and sends no messages.

## Run locally

Use Node.js 24 and npm.

```sh
git clone https://github.com/Shrey-Kashyap/SafePrice.git
cd SafePrice
npm ci
npm run build
npx wrangler d1 migrations apply DB --local
npx wrangler dev --local
```

Open the local URL printed by Wrangler. Use synthetic data and local D1 only. Run `npm run ci`, then `npx playwright install chromium` and `npm run test:browser` for browser coverage.

The Angular UI lives in `src/app/`. The Cloudflare build packages it with browser code from `public/`. Worker routes live in `worker/` and D1 migrations in `drizzle/`. Rust/WASM experiments in `development/` are separate from the production workflow.

[Operations and configuration](docs/operations.md) · [Report a bug](https://github.com/Shrey-Kashyap/SafePrice/issues)

When reporting an issue, include the step, browser and expected result. Replace real catalogue rows with fictional examples before sharing.
