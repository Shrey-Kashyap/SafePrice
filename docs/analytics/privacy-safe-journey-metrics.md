# SafePrice privacy-safe product analytics

## Purpose

Measure product adoption and workflow friction so the beta can improve the actual merchant journey. These metrics describe what happened in the product, not who the merchant is.

## Consent and identifiers

- Analytics is off until the visitor explicitly opts in.
- A random UUID identifies one browser session only. It is stored in sessionStorage and expires after 30 minutes of inactivity.
- A separate random event ID deduplicates event ingestion.
- No persistent visitor identifier is used to link separate sessions.
- No account identity is joined to product analytics.
- Revoking consent clears the active session identifier and stops subsequent events.
- Source, campaign and device are coarse allow-listed values. Raw referrer URLs, query strings, user agents and IP addresses are not stored.
- The Cloudflare IP header may be used transiently by rate limiting; it is not included in analytics records.

## Events collected

| Journey area | Event | What it tells us |
|---|---|---|
| Entry | page_view, landing_upload_click, landing_demo_click | Which entry point visitors used |
| Intent | task_intent | Price, cost or unsure intent selected |
| Navigation | workspace_open, step_view | Which workflow stages were reached |
| Upload | upload_ok, upload_error | File kind, CSV/XLSX format, size/row/column counts, and bounded error category |
| Mapping | mapping_changed, template_saved, template_used, template_error | Which mapping controls were changed and whether saved mappings were used |
| Processing | action_attempt, scan_complete, scan_error | Which action was attempted and whether the scan completed |
| Findings | scan_finding | Aggregate row counts by safe reason code and severity (e.g. duplicate SKU, missing SKU, invalid value) |
| Selection | selection_changed, confirmation_changed | Number of rows selected and whether the review acknowledgement was checked |
| Freshness | freshness_ok, freshness_error | Whether the fresh-catalogue comparison passed |
| Export | export_update, export_rollback, export_error | Whether an update or previous-values CSV was downloaded; not whether Shopify imported it |
| Friction | stage_blocked, action_failed | Where a prerequisite blocked progress and which bounded failure category occurred |
| Recovery | stage_recovered | Whether a later action successfully moved the workflow forward |
| Feedback | feedback_open, feedback_sent | Whether the feedback flow was opened or submitted |

Event details are validated against strict enums and numeric bounds by the Worker. Free-form exception messages are never sent.

## Admin diagnostics

The private admin workspace separates:

- Attempts: which actions visitors tried, split between sample and real workflows.
- Blockers: stage and missing prerequisite that prevented progress.
- Failures: action and bounded technical category.
- Recoveries: whether a later step succeeded after friction.
- Scan findings: aggregated counts by reason and severity; no row identity or values.
- Session timeline: a sequence of bounded events for one anonymous session.

The funnel counts distinct sessions reaching each milestone. A download is not an import, and a client-reported event is not an independently verified Shopify outcome.

## Explicitly not collected

- Names, emails, account IDs or exact user identity.
- IP addresses, precise location or full user-agent strings.
- Filenames, file contents, spreadsheet cells, product titles, SKUs, handles or prices.
- Raw error messages, stack traces or arbitrary text.
- Shopify credentials, access tokens or store-specific secrets.
- Cross-session browsing history or persistent visitor profiles.

Feedback is a separate, deliberate submission. It may contain text and an optional reply address, and is not copied into analytics events.

## Retention and operations

Analytics events, sessions, visitor records and admin audit entries are purged after 90 days. Feedback and its delivery records are retained for up to 365 days. Expired authentication sessions are purged. Admin access is protected by the existing allow-listed Google subject check. Analytics endpoints retain origin validation, strict schemas and rate limiting.

## Interpretation cautions

- Metrics include only visitors who opt in; they are not a census of all traffic.
- Sample and real-file workflows must be read separately.
- A missing event can mean the visitor declined analytics, lost connectivity, closed the tab before a keepalive request completed, or did not perform the action.
- stage_recovered records a successful next action, not proof that a merchant's business problem was fully resolved.
- A CSV download does not prove a Shopify import or successful store update.
