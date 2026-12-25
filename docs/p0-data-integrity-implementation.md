# P0 data-integrity implementation notes

This document records the code-addressable guardrails implemented on the feature branch.

## Implemented in this branch

- Semantic Shopify column resolution now rejects multiple matching aliases rather than choosing the first header.
- Supplier column auto-suggestions remain blank when more than one candidate header exists; the operator can choose explicitly.
- Saved supplier mappings use version 2 and retain the Shopify destination and review threshold. Older mappings load their supplier columns but require the destination and threshold to be reconfirmed.
- Variant option metadata is validated as a complete, consistent tuple. Duplicate option combinations are blocked. Shopify continuation rows with blank repeated titles and image-only rows are handled separately.
- Fresh-file comparison identifies the affected product, variant, field and conflicting before/after values. It checks the emitted identity and target projection, not unrelated fields.
- Spreadsheet-formula-like text in emitted identity fields is blocked rather than rewritten.
- The export step renders a row-by-row footprint derived from the exact update projection, distinguishing approved changes from sibling rows carried forward.
- UI copy is target-aware and calls the historical companion file “previous values,” not a guaranteed rollback. A matching file does not prove store identity or export time.
- Landing-page CTA prioritizes the sample review.

## Release blockers not solved by code alone

1. **Shopify importer contract:** an owner-operated test in a disposable Shopify development store is still required. Capture before/after product and variant IDs, target values, sibling values, SKUs, titles, options, media and inventory at each location. Do not advertise a supported import layout until this passes.
2. **Compare-and-generate recovery:** the previous-values file is not a safe recovery action after later store edits. A future recovery flow must require a new export, compare it to the expected post-update state, block conflicting product groups, and only then prepare a recovery file.
3. **Production ownership checks:** privacy contact, retention/deletion operations, deployment revision and provider configuration require the owner's actual Cloudflare and email-provider configuration.

## Validation

The added regression suite is test/p0-data-integrity.test.mjs. GitHub Actions is the authoritative runtime check for this branch. No production Worker was deployed and no real merchant file was used.
