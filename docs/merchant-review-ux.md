# Merchant review UX — beta discovery hypotheses

Goal: first-time merchants understand the checker, reach a credible sample result without providing files, and can review the correct SKU without accidentally changing selection.

## Implemented candidate
- Put the synthetic sample review alongside the real-file CTA. Keep the interactive risk challenge available.
- Explain where the two files come from at the upload step, without adding a mandatory dialog.
- Show three raw supplier rows for the selected SKU/value columns. These are not normalized or validated results; the scan still performs validation.
- Make status totals clickable, add literal case-insensitive SKU search (no SKU telemetry), and keep a global selected count independent of filters/pagination.
- Display percent change against current values; zero bases and blocked rows do not receive misleading percentages.
- Keep existing price/cost, export, acknowledgement, account, freshness and rollback gates. No new dependency or paid service.

## Validate with merchants before more work
| Hypothesis | Ask / observe | Evidence to collect |
|---|---|---|
| Sample-first reduces uncertainty | Ask tester to reach the sample scan without guidance | Time to first result; completion |
| File preparation help reduces friction | Ask tester to identify and obtain the two exports | Upload errors and points of confusion |
| Mapping preview makes selection understandable | Give a synthetic sheet with misleading headers | Correct mapping and confidence |
| Search and selection summary improve review | Ask tester to find SKU 001 and check selected changes | Accuracy, time, mistaken approval |
| Export handoff is comprehensible | Ask tester what occurs after download | Correctly identifies manual import and rollback limits |

Existing opt-in aggregate funnel events may help evaluate scan/drop-off. Never treat sample runs as real imports or opt-in counts as all users. No new telemetry is added for search queries or spreadsheet content.

Future experiments (not implemented): per-row warning explanations, margin preview when cost is present, optional reusable supplier mapping improvements, and actual dev-store import acceptance. Prioritize after three real merchants/agencies complete a sample-led session. Do not infer validated demand from these hypotheses.

For this release, target main directly with owner approval; private TST provisioning is deferred. All repository CI and browser checks must be green before merging. Smoke test production using synthetic data after deployment.
