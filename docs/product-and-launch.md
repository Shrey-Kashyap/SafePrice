# SafePrice product and launch plan

Proposed experiments, December 2026. Targets below are decision criteria, not historical results.

## Start with one recurring job

Recruit Shopify operators who receive a supplier spreadsheet at least monthly and still compare it manually. Prioritize stores with multiple variants per product. Ask who prepares the file, who approves it and who fixes mistakes. Agencies managing several catalogues are a second audience once the single-store workflow works.

**First promise** — Find the rows you should hold back before importing a supplier price list.

Use the [Northline walkthrough](../README.md#reproduce-the-demo) in every first session. Ask the participant to keep the small jacket at $129, change the medium to $135 and explain the fifth output row without prompting.

## Free alternatives and where they fit

| Existing option | Best use | What SafePrice must prove |
| --- | --- | --- |
| [Shopify product CSV](https://help.shopify.com/en/manual/products/import-export/using-csv) included with a store | A merchant already has an import-ready file | Show the impact of variant grouping and which fields the update carries forward before import |
| [Google Sheets XLOOKUP](https://support.google.com/docs/answer/12405947/) with a free personal account | Match an identifier to a price for a one-off comparison | Surface duplicates before choosing a match, preserve leading zeros and detect catalogue drift |
| [Matrixify Demo](https://apps.shopify.com/excel-export-import) with a 10-product cap | Trial a broader import or migration workflow | Earn a place as a supplier-file check before the merchant uses their preferred importer |
| [Platmart Bulk Price Editor](https://apps.shopify.com/fast-bulk-price-editor) with a free tier | Explore bulk price changes and promotions | Focus on reconciling two external files. Defer scheduling and direct store edits |

Check plan limits before recommending a tool. For a fair comparison, time the same synthetic task in Sheets and SafePrice. Record missed exceptions and unintended edits before comparing speed. Use synthetic data for hosted tools.

## Prioritized product experiments

1. **Review and repair.** Put the supplier row, affected variant, old value, proposed value and reason together. For conflicting costs show both source rows. Provide a downloadable exceptions list. On re-upload invalidate decisions for changed rows and recheck catalogue freshness. Test with duplicates, zero, no match and a changed price.
2. **Repeat uploads.** Extend mapping reuse with a preview of changed headers, units and currency. Require confirmation when a supplier switches from per-unit to case prices. Never carry forward old approvals automatically. Verify with reordered columns, mixed decimal conventions and missing headers.
3. **After import.** Let a merchant compare a fresh Shopify export against the approved file. Group results as matched, different and missing. Show the SKU and variant identity behind each mismatch. A download alone cannot establish import success.
4. **Agency handoff.** If at least three pilots need a second reviewer, test a local approval summary with counts, exclusions, timestamp and a file reference. Keep prices and identifiers out of shared summaries by default.

**Technical sequence.** Build regression fixtures for the three merchant stories first. Measure parsing, matching, rendering, memory and UI responsiveness independently at 1k, 10k and the largest supported row count. Move blocking work to a Web Worker and render only visible rows if profiling supports it. Prototype Rust/WASM only for a measured CPU bottleneck. Require identical CSV output, error classifications and SKU handling, then compare total elapsed time including startup and data transfer. Avoid rewriting the UI for a parser bottleneck.

## Launch gates and six-week pilot

| Timing | Owner and work | Decision |
| --- | --- | --- |
| Before public promotion | Engineering tests decimal error, conflicting costs and stale catalogue in a development store. Verify imported values and rollback against a fresh export. Product checks keyboard navigation and mobile review. | Stop for any unexpected field change, stale overwrite or failed rollback. Require 4 of 5 new testers to complete Northline unaided within five minutes. |
| Weeks 1–2 | Founder invites 10 consenting operators and observes five walkthroughs. Ask each to describe the last change they caught late. | If fewer than three bring a recurring workflow, narrow the audience before adding features. |
| Weeks 3–4 | Product publishes the three scenarios on the SafePrice LinkedIn page, one per post. Link to the matching sample or guide. Invite two Shopify agencies to try the wholesale-cost example. | Compare qualified sample completions per channel. If clicks do not become scans, fix the entry point first. |
| Weeks 5–6 | Founder follows up at the next supplier cycle. Ask returning users which task they would pay to repeat and who approves the purchase. | Seek three repeat users and two explicit pilot commitments before building paid team features. Extend the observation period for monthly cycles. |

### First three posts

- **Would you publish a 90% discount?** Show the two source cells, then the unchecked jacket. Invite readers to reproduce the four approved changes.
- **Which cost wins when the same SKU appears twice?** Show conflicting supplier rows. Ask operators how they resolve supplier disputes.
- **What changed while the file waited for approval?** Show a stale catalogue blocking export. Invite an agency to test its handoff process.

Start with the [company page](https://www.linkedin.com/company/safeprice-retailops/), GitHub and existing Shopify guides. Coordinate with the existing posting schedule to avoid duplicates. Use opt-in interviews and community posts where permitted. Defer paid traffic until merchants return for another upload.

### No-budget pilot toolkit

Use [OBS Studio](https://obsproject.com/help) for recording, [FFmpeg](https://ffmpeg.org/) for compression and captions, GitHub Issues for sanitized reproductions and a restricted spreadsheet for interview outcomes. Reuse the same fictional fixtures for every recording. Show source rows before the UI and end on the file preview. Keep subtitles visible and check legibility on a phone.

### Weekly scorecard

Track invitation → sample scan → correct review → export preview → second supplier cycle. Use a separate denominator at each step. Record observed outcomes manually in consented sessions. Report opt-in analytics separately and add events only after reviewing the telemetry allowlist. Never collect raw workbook values, filenames or SKU identifiers in analytics. Count confirmed imports only from explicit follow-up or a verified post-import comparison. Treat any unintended update as a release blocker.
