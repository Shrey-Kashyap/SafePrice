# Settings and interaction audit

This map describes the browser workflow implemented by `public/index.html` and `public/app.js`. Spreadsheet contents remain in memory and are not persisted by these settings.

## Configuration to output map

| Control | Initial value and state source | Validation and saved state | Calculation and review impact | Export impact |
|---|---|---|---|---|
| Shopify destination (`target`) | HTML default `price`; changed directly in the mapping stage | Only `price` or `cost`; in-memory workspace state | Selects selling price vs Cost per item scan target, review heading, row labels and engine destination | Determines the Shopify field emitted by the update and rollback CSV |
| Supplier SKU column (`sku`) | Auto-detected from supplier headers by `mapping()`; otherwise blank | Must select a valid column distinct from value column; in-memory | SKU matching, duplicate and missing SKU checks, review rows | Determines which supplier rows map to catalogue products |
| Supplier value column (`price`) | Auto-detected from supplier headers by `mapping()`; otherwise blank | Must select a valid column distinct from SKU; in-memory | Raw supplier value normalization and proposed value calculation | Source value for the chosen destination field |
| Review threshold (`threshold`) | HTML default 30%; in-memory mapping control | Integer or decimal value from 1 to 10000; change invalidates the existing review | Determines rows flagged for review and preselection status | A review invalidated by a changed threshold cannot be exported without a new scan |
| Price input type (`priceMode`) | Browser preference `safeprice.price-settings.v1`, fallback `retail`; advanced-dialog draft | Enum `retail` or `cost`; markup must be 0..10000. Save writes browser localStorage | `cost` normalizes supplier cost and applies markup using `withMarkup`; incompatible cost destination is blocked | Changes proposed values before update/rollback CSV generation |
| Markup (`markup`) | Browser preference, fallback 25%; advanced-dialog draft | Finite numeric value 0..10000; saved with advanced settings | Applied only when input type is cost; feeds every proposed price | Export values derive from the confirmed markup used by the scan |
| Supplier price format (`locale`) | Browser preference, fallback `plain`; advanced-dialog draft | Enum `plain`, `us`, `eu`; saved with advanced settings | Controls `normalizePrice` interpretation of supplier values | Normalized values flow into review and both export files |
| Currency prefix (`currency`) | Browser preference, fallback none; advanced-dialog draft | Empty, $, €, or £; saved with advanced settings | Removed/handled during price normalization | Does not add currency metadata to the CSV; it affects parsing only |

## Popup and expandable interaction audit

| Interaction | Merchant purpose | Initial values and storage | Close, cancel and reopen behaviour |
|---|---|---|---|
| Upload dialog | Enter or replace the two files without losing the workspace context | Selected files and parsed catalogue/supplier are held in browser memory | Closing hides the upload stage but retains parsed files; reset/page reload clears them. Reopen resumes the missing file or mapping action |
| Excel worksheet and header row | Select the supplier worksheet and identify its header row | Worksheet defaults to the first sheet; header row is suggested by `detectHeader`; current selection and parsed sheet remain in memory | Changing either control invalidates the current report and rereads the supplier sheet; closing upload keeps the selected sheet while the workspace remains loaded |
| Risk challenge dialog | Teach merchants to identify risky sample updates before uploading their own files | Challenge step and answers are held in the challenge controller; no merchant file is read | Close/reopen or restart follows the challenge controller; choosing the full sample review explicitly loads sample data and may request confirmation before replacing real files |
| Sample-file expanders | Download example catalogue/supplier files for offline inspection | Static examples generated from the bundled sample fixtures | Read-only; expanding or downloading does not change the active merchant review |
| Advanced price settings | Confirm parsing and markup rules before scanning | Opens from current active values; edits stay in a separate draft; Save commits to `safeprice.price-settings.v1` in localStorage | Cancel discards draft; close icon, backdrop and Escape warn before discarding; reopening restores confirmed values. Storage failure leaves the draft intact |
| Reusable supplier mapping | Save/reuse supplier column and destination preferences | Explicit Save mapping writes a versioned template to `safeprice.mapping.v1` in localStorage | Applying a template is immediate and invalidates the current review; closing the dialog does not undo a saved template |
| Preview supplier rows | Inspect the source sheet before scanning | Reads the currently parsed supplier file | Read-only; close/reopen does not modify mapping or file state |
| Confirmation dialog | Confirm destructive sample/reset actions | Message and action are supplied by the initiating workflow | Continue commits the requested action; Cancel or dismissal leaves the current workspace intact |
| Feedback dialog | Submit merchant feedback | Existing category/message/reply-email fields; submission goes through the existing feedback API | Failed submissions retain entered fields and retry identity; successful submission resets the form. Duplicate submissions are disabled while sending |
| Import-outcome follow-up | Record whether a merchant tested an exported CSV in Shopify | One optional selection in the export stage; sent through existing outcome telemetry | Not a pricing setting; changing it does not recalculate the review or rewrite the CSV |
| Login dialog | Authenticate for account-gated export | Account state comes from the account endpoint | Dismissal preserves the in-memory review; authentication resumes the existing workflow |
| File-location and file-handling expanders | Explain where Shopify/supplier files come from and how browser-side processing works | Static guidance; no values are stored | Read-only |
| Review-results expander | Explain Ready, Review required, Blocked and Unchanged statuses | Static guidance beside the current report | Read-only; does not change filters or selected rows |
| Pricing plan expanders | Explain current plan and planned options | Static plan content | Read-only; no checkout or access change |
| Privacy, terms and refunds expanders | Make data handling, legal limitations and support disclosures accessible without cluttering the workflow | Static legal content; analytics consent is separately stored by the existing telemetry module | Expand/collapse is informational; changing analytics consent affects telemetry only |
| Shopify CSV guides expander | Offer optional public help articles | Static links | Read-only |

## Invalidation and export safety

- Mapping changes to destination, SKU column, value column or threshold call the existing review invalidation path.
- Confirmed advanced settings changes call the same invalidation path. The next scan reads the committed controls, not the abandoned draft.
- The scan creates the report and approved-row set. Review checkbox changes clear prepared export artifacts and require the existing freshness/confirmation checks again.
- Export preparation uses the report, approved IDs, current catalogue and fresh catalogue through `prepareExports`. The update and rollback CSVs are generated from that prepared pair.
- Settings do not alter unrelated catalogue fields or user row selections. A new scan intentionally rebuilds the review and ready-row preselection.
- The advanced settings preference contains only four parsing/calculation options. It never stores uploaded files, SKUs, supplier values or catalogue rows.

## UX decisions

- Frequently used destination, column mapping and review threshold remain in the mapping stage.
- Parsing and markup controls remain in the Advanced price settings dialog to keep first-time mapping compact.
- Advanced settings use explicit Save and Cancel. Informational preview and expandable guidance remain read-only and do not gain Save buttons.
- The review shows a concise active-settings summary so merchants can verify the configuration used for the current scan.
- The feedback launcher is a 48px circular icon control. It is hidden while dialogs or important lower-screen actions are active and respects reduced-motion settings.
- The footer exposes only the current-year copyright line. Required terms, privacy, hosting and licensing disclosures remain in their existing accessible locations. Repository licensing files and attribution are untouched.

## Verification status

The source-level mapping above is based on the current implementation. Browser execution, screenshots, full test-suite results and visual checks must be recorded after the branch is built and exercised in Chromium; they are not inferred from this document.
