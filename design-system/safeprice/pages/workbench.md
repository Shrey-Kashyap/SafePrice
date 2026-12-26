# Workbench page rules

The workbench is the product, not a marketing dashboard.

## Information architecture
1. Upload: current Shopify catalogue and supplier file.
2. Map: identify supplier SKU and target value columns.
3. Review: inspect every row, distinguish ready/review/blocked/unchanged.
4. Verify & export: compare against a fresh catalogue, acknowledge import notes, download update and previous-values CSVs.

## Readiness checklist
- Derive status from the actual workflow state; do not persist stale completion flags.
- Recompute after source files, mapping, target, threshold, selected rows, freshness file or acknowledgement changes.
- Each action opens the real corresponding stage and respects maxStep/resolveStep gates.
- Checklist is explanatory only. It never bypasses existing validation or export checks.
- Explicitly state that downloaded files have not been imported.

## Data presentation
- Prices use tabular numerals and clear currency/locale context.
- Keep SKU, current value, proposed value, delta and row status distinct.
- Preserve variant identity and carried-forward variant rows.
- Review/blocked statuses include explanatory text; never colour alone.
- Large tables scroll inside their region, not at page level.

## Onboarding
- Task-first prompt is optional and skippable.
- Selling-price and cost intents preselect the matching target only; do not infer additional data or trigger an export.
- “Quick guide” opens the tutorial without starting an update.
- No signup wall before a user can understand the workflow.

## Motion and accessibility
- Animate only meaningful state changes; avoid animation in table data.
- Focus the next stage heading after navigation.
- Respect reduced motion and keyboard navigation.
- Touch targets should be at least 44px high.
