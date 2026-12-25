# P0 recovery and merchant tutorial

## Merchant walkthrough
The Quick guide is a five-step interactive walkthrough: prepare source files, map supplier intent, inspect exceptions and emitted sibling variants, compare a fresh catalogue, then understand the manual Shopify import and recovery process. It uses synthetic examples and states that a download is not proof of import.

## Recovery manifest
After a reviewed real update download, the merchant can explicitly download a local JSON manifest containing the exact projected update and previous values. The manifest is user-held and may contain product identifiers and prices; it must be stored securely. It is not uploaded to SafePrice and does not prove store identity or import outcome. Sample-mode operations do not generate recovery manifests.

## Compare-and-generate
The merchant supplies the saved manifest and a new Shopify product export. The browser compares each touched product's complete variant set, title, SKU, options and target values. A changed value is restored only when the current value still equals the expected post-update value. A value already equal to its original value is a no-op. A third value, changed identity, missing/new variant or malformed group blocks the entire product. Safe product groups can be prepared in a narrow CSV using current values for sibling rows. No Shopify write or automatic import occurs.

## Visual direction
Evergreen #145B43 is reserved for primary actions and verified states; primary action text is white. Warm paper #F3F1E8 and off-white surfaces reduce sterile dashboard feel. Burnt orange marks attention; red is reserved for blockers. Tutorial transitions use small opacity/translate feedback and respect reduced-motion settings. The sample review is the primary landing action; the real-file action remains secondary.

## Validation
Core tests cover restoration, already-original no-ops, later third-value conflicts, new sibling variants and invalid manifests. Browser coverage exercises the five-step tutorial and local manifest/current-export recovery flow at a narrow mobile viewport. Production deployment and disposable Shopify development-store import validation remain separate release gates.
