# Conversion release · implementation and verification

Base — Shrey-Kashyap/SafePrice main, 3df632602d3cb7edcc43e60296b43672323f5823. The archive tree matched e23ad7224e4f1e0ac837cbe64c8c42123ecdbd52. The earlier research baseline is historical. The open TST bootstrap PR (#13) and other branches remain untouched. No production changes, migrations, new project dependencies or deployment settings.

## Implementation

- Angular landing, workspace, upload, mapping, review, export and pricing templates explain file preparation, cost vs selling price, local processing and the end of a review. Existing engine-backed practice remains separate from real files.
- public/app.js manages modal visibility independently of stage, shows local reading and retry states, invalidates old download artifacts and offers the existing confirmed reset after real export. A new review starts from the landing page. public/review-view.js adds explanations only. Engine, threshold, export projection and claim rules remain unchanged.
- public/challenge.js and samples.js clarify a large discount and gate keyboard activation until ready. public/style.css adjusts responsive layout, labels carried variants, respects reduced motion and improves contrast. public/workflow.js describes download boundaries.
- worker/insights.js allows four new empty-detail events. No database change. Browser, insight schema and review helper tests cover the new paths. See [audit and screenshots](CONVERSION_UX_AUDIT.md) and [decisions](CONVERSION_DECISIONS.md).

## Optional funnel contract

All rows require opt-in and insights availability. Every event has an event UUID, random session and visitor UUIDs scoped to session storage, coarse source, campaign and device categories, mode, event name and exact details below. The Worker timestamps receipt. IDs rotate after 30 minutes of inactivity. Consent preference persists locally. Opt-out clears local IDs and stops future tracking. It does not delete earlier reports. Scheduled retention targets 90 days for events, one year for voluntary feedback. No production purge audit was performed.

Never send text from files, filenames, column names, products, suppliers, SKUs, amounts, credentials, full URLs or raw exceptions as metrics. Feedback text and optional email are submitted separately. Account, hosting requests and a random real-export request ID are operational. Saved mapping names and preferences remain in local storage. Downloads including manifests contain sensitive data and remain on the user's device.

| Event | Trigger | Required details |
|---|---|---|
| landing_view (new) | Visible landing panel when analytics starts or user returns home | none |
| landing_demo_click / demo_start | Sample CTA / synthetic fixture starts | none |
| landing_upload_click | Own-file route requested | none |
| operation_start (new) | First own input selected in a run, including an invalid file. Reset or sample separates runs | none |
| upload_ok / upload_error | Parsed input / failed input | kind, format, bytes, rows, columns / kind, code |
| scan_complete / scan_error | Successful engine result including sample / failed scan | target, ready, review, blocked, same, matched, unmatched, duplicates, ms / code |
| scan_finding | One category per scan | severity, reason code, rows |
| step_view | Stage transition or consent granted in workspace | stage |
| selection_changed / confirmation_changed | Row toggled / export acknowledgement toggled | selected count / confirmed boolean |
| freshness_ok / freshness_error | Comparison passed / failed | none / code |
| export_update / export_rollback | Local download initiated | rows |
| export_manifest / export_recovery (new) | Local manifest / reviewed recovery download initiated | none |
| workflow_reset | Confirmed reset | none |

Use distinct consenting sessions, ordered by event time. Deduplicate repeated views. Measure demo starts and own starts per landing session, sample scans per demo start, real scan errors per real scan attempt and first real review (real scan_complete followed by review step_view) per own start. Measure elapsed time from operation_start to first review. Report all-blocked reviews separately. Compare real export_update sessions with real reviews. For reviews with warnings, count confirmed acknowledgements as a proxy only. There is no proof of resolution, completed file save or Shopify success. For repeats count a second operation_start followed by a real review in the same session. Replacing a file within a run is a retry. Cross-session retention needs opt-in interviews. These definitions support analysis of events, not a new dashboard. Consent timing, dropped requests and multiple reviews limit attribution.

## Verification

Node 24, npm ci, npm run build, npm run ci (74 core, 15 integration, production build and syntax checks), npm run test:angular (5), npx tsc --noEmit -p tsconfig.app.json and git diff --check passed. Initial Angular bundle 263.80 kB raw. No dedicated lint or formatting scripts. npm run test:browser used PLAYWRIGHT_CHROMIUM_EXECUTABLE pointing to temporary Chromium because the system launcher lacked its binary. 29 passed. All inputs synthetic. Local API fixtures include guest access, analytics and claim responses. Separate Worker tests use SQLite. Local axe-core checks used WCAG 2 A, AA and 2.1 AA tags on landing, upload, sample results and export at 390 and 1440 px. No new runtime dependencies.

Production was inspected before implementation. No post-deploy check is possible until a separate release. No real Shopify import, authentication, merchant study, cross-browser or assistive-technology certification. Test on a development store with sibling edits before relying on recovery. Reset discards in-memory work. Save the matching manifest and previous values first.

## Follow-up verification · streamlined merchant flow

Base 884cef2a17edda30323b9b2a12af10f3b9684ee7 includes PR #36. The following results supersede its client measurements. Landing, workspace, sidebar, samples, pricing, tutorial and the four stage templates now prioritise the active decision. public/app.js, review-view.js, workflow.js and style.css control compact copy, conditional controls and tablet layouts. No change to the engine, export rules, Worker, consent, retention or event payloads. Planned prices remain available under Planned options. The production artifact test requires clear future-plan labelling.

npm run ci passed 74 core and 15 integration tests, production compilation and syntax checks. The initial Angular payload was 251.10 kB raw. npm run test:angular passed 5 checks. npx tsc --noEmit -p tsconfig.app.json passed. With the built Cloudflare output and temporary Chromium, node --test test/browser.e2e.mjs passed 31 tests, including two new checks for conditional controls and tablet row visibility. A temporary axe-core harness found no violations for WCAG 2 A, AA and 2.1 AA tags in five states at each of three widths. The earlier test and deployment limitations still apply. No merchant conversion or Shopify import outcome was measured.

## Current verification · merchant theme

The Angular theme, header, navigation and sample preview follow the updated [design system](../design-system/safeprice/MASTER.md). The static guides and operator console retain their own layouts. No new runtime dependencies. The initial Angular build measured 267.63 kB raw, 64.63 kB estimated transfer.

The production build, syntax checks, 74 core tests and 15 integration tests passed via npm run ci. Five Angular checks, TypeScript compilation and 36 browser tests passed. Five new viewport cases check navigation orientation, pointer access, first actions, preview placement, focus visibility, tabular numerals and page width. A failing 40px dismiss target was corrected and retested.

A separate temporary Chromium check covered 320, 390, 768, 820, 1280 and 1440px. Home, upload, review, export, mapping, samples, tutorial, pricing and privacy passed document-width checks. Axe-core reported no violations for the wcag2a, wcag2aa and wcag21aa tags across those 54 snapshots. See the [visual audit](CONVERSION_UX_AUDIT.md#current-merchant-theme--desktop-and-mobile). These local guest checks do not establish accessibility conformance, cross-browser parity, conversion lift or live Shopify behaviour.

## Guest flow verification

The client now opens a native login dialog only on request. It uses the existing provider in the same tab for an empty workspace and a separate tab during work. For up to five minutes after opening that tab, returning to the workspace refreshes the account and policy until signed in. Keep the original tab open. No spreadsheet persistence or server authorization changes.

The Cloudflare build, syntax checks, 74 core, 15 integration, 5 Angular and 40 browser tests passed, along with TypeScript compilation. New browser cases cover Skip, Escape, focus restoration, login unavailable, resuming partial uploads and the quota gate before and after simulated login. The provider and account transition were mocked. Live Google sign-in and Shopify import were not exercised.

The temporary Chromium walkthrough checked 11 views at 320, 390, 768, 820, 1280 and 1440px. All 66 passed document-width checks and returned no axe-core violations for wcag2a, wcag2aa and wcag21aa. This is limited automated coverage. See the [guest walkthrough](CONVERSION_UX_AUDIT.md#guest-flow-and-optional-login).
