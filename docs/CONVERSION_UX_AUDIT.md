# SafePrice visual audit · 26 December 2026

[Public site](https://safeprice.retailops.workers.dev/) before, built Cloudflare client with guest API fixtures after. Chromium, reduced motion, synthetic data only. The desktop and phone captures are viewports at 1440 × 900 and 390 × 844. The intermediate width is 820 × 940. The browser used the environment proxy for public pages and accepted its certificate in a disposable guest context. No login, store operation, feedback or real files.

| State | Desktop | Phone | Intermediate |
|---|---|---|---|
| Landing | [Live](conversion/live-1440-home.webp) / [Local](conversion/local-1440-home.webp) | [Live](conversion/live-390-home.webp) / [Local](conversion/local-390-home.webp) | [Live](conversion/live-820-home.webp) / [Local](conversion/local-820-home.webp) |
| Upload | [Live](conversion/live-1440-upload.webp) / [Local](conversion/local-1440-upload.webp) | [Live](conversion/live-390-upload.webp) / [Local](conversion/local-390-upload.webp) | [Live](conversion/live-820-upload.webp) / [Local](conversion/local-820-upload.webp) |
| Sample results | [Live](conversion/live-1440-review.webp) / [Local](conversion/local-1440-review.webp) | [Live](conversion/live-390-review.webp) / [Local](conversion/local-390-review.webp) | [Live](conversion/live-820-review.webp) / [Local](conversion/local-820-review.webp) |

## Observed findings and responses

| Evidence | Severity | Finding and consequence | Local result |
|---|---|---|---|
| Desktop landing | Medium | The sample is prominent but the singular supplier action understates preparation. A merchant learns about a second Shopify export late. | Both inputs and the later comparison are stated up front. Sample statistics still match the engine. |
| Phone landing and upload | Medium | Large stacked instructions and a sticky footer crowd out the second file status. | Shorter actions, compact file cards, inline explanations and a scrolling footer. On shorter phones Continue may need a scroll. |
| [Bad CSV live](conversion/live-390-error.webp) / [local](conversion/local-390-error.webp) | High | Invalid UTF-8 writes a decoder error outside the modal. A user sees no reason to replace the file. | A retry prompt appears under the affected input. |
| [Reopen live](conversion/live-390-reopen.webp) / [local](conversion/local-390-reopen.webp) | High | Upload from review shows an empty modal. | Both inputs appear. Escape keeps the current decisions. Replacing input invalidates the previous result. |
| Desktop review | Medium | A zero and a large percentage change share one generic engine reason. | Keep the reason and add row-specific verification steps. Detail costs a little more vertical space. |
| Phone review | High | First SKU below the fold, feedback overlaps content. | After declining metrics, the first amount and warning fit at 390 × 844. Feedback remains accessible in the header and below content. |
| [Export live](conversion/live-390-export.webp) / [local](conversion/local-390-export.webp) | High | The rightmost values and inclusion reason require horizontal scrolling. | Labelled mobile rows show previous value, file value and inclusion together. Desktop retains the table. |
| Source and local regression | High | Changing the input could leave the previous manifest downloadable for a different review. | Invalidate recovery actions with the report, selection or fresh file. Prompt users to save before reset. |

The live workflow also passed sample selection, Escape, Back and Forward in the checked paths. Live Angular main and stylesheet names matched the baseline build (main-IC4XNTMZ.js and styles-UD25RUHI.css). The public legacy/app.js SHA-256 matched main at 3df6326. This does not identify the deployed Worker revision or prove every asset is identical.

**Hypotheses** — the clearer file contract may improve qualified starts, and explaining exceptions may improve decisions. Screenshots show layout, not merchant comprehension or conversion lift. Observe real operators before drawing those conclusions.

Automated accessibility checks found a medium-severity footer contrast problem (3.6 to 1 for small text). The final stylesheet darkens the footer after the captures above. A second axe scan found no violations under the checked WCAG A/AA tags on the four sampled screens at both widths. This is a limited automated test, not a full accessibility assessment.

## Minimal-copy follow-up · main 884cef2

The public landing, upload and sample were rechecked in Chromium at 390 × 844, 820 × 940 and 1440 × 900. The earlier local screenshots above illustrate the merged baseline. New captures below show the proposed client with local guest fixtures.

| Screen | Before → after at 390 px | Verified finding and response |
|---|---|---|
| [Landing](conversion/min-390-home.webp) · [desktop](conversion/min-1440-home.webp) | 268 → 105 | Medium. Repeated selling points pushed the sample down. The first warning is now visible before scrolling. |
| [Upload](conversion/min-390-upload.webp) · [desktop](conversion/min-1440-upload.webp) | 82 → 48 | Medium. File types appeared multiple times. Keep them on the pickers with privacy and sourcing help adjacent. |
| [Mapping](conversion/min-390-map.webp) | 98 → 55 | Medium. The main action required scrolling. The practice preview and review button now fit together at 390 × 844. |
| [Review](conversion/min-390-review.webp) · [desktop](conversion/min-1440-review.webp) · [tablet](conversion/min-820-review.webp) | 161 → 126 | High. Duplicate warning text and inactive controls crowded out decisions. The first two flagged amounts now fit on the phone. |
| [Export](conversion/min-390-export.webp) · [tablet](conversion/min-820-export.webp) | 219 → 76 | High. Tablet columns clipped the inclusion reason. Labelled rows show it inline. Unavailable recovery controls no longer compete with the update action. |

Count method — locally build both revisions. With reduced motion and the same guest fixtures, split trimmed Chromium innerText on whitespace for #landing, #uploadDialog, #mapStage, #report and #exportStage. Use the empty upload dialog and default sample with its two preselected rows. Count full panels including numbers, symbols and labels, excluding collapsed content and shared navigation. The combined count fell from 828 to 410. This is a measure of rendered text, not reading time. Real exports retain additional safety guidance. At intermediate widths cards take more vertical space, especially on large reports. Filters and paging remain available.

## Current merchant theme · desktop and mobile

These built-client captures supersede the earlier visual treatments. Synthetic guest data only.

| State | Desktop | Phone | Tablet |
|---|---|---|---|
| Start | [1440](conversion/web-1440-home.webp) | [390](conversion/web-390-home.webp) | |
| Upload | [1440](conversion/web-1440-upload.webp) | [390](conversion/web-390-upload.webp) | |
| Practice review | [1440](conversion/web-1440-review.webp) | [390](conversion/web-390-review.webp) | [820](conversion/web-820-review.webp) |

The first action and example now sit alongside each other on desktop. On phones all navigation destinations fit in one row and both actions precede the sample. The previous layout repeated the logo text at small sizes and left the import warning awkwardly wrapped. The new heading groups the timing phrase together. Review keeps identity, amounts and explanations together even when the table collapses. Visual checks also caught a missing symbol in Samples and a hard-to-recognise privacy link. The example now uses a line icon and privacy links have underlines.

## Guest flow and optional login

Built client with synthetic catalogue data. These screenshots supersede the earlier theme captures.

| Screen | Desktop | Phone |
|---|---|---|
| Start | [1440](conversion/flow-1440-home.webp) | [390](conversion/flow-390-home.webp) |
| Log in | [1440](conversion/flow-1440-login.webp) | [390](conversion/flow-390-login.webp) |
| Choose files | | [390](conversion/flow-390-upload.webp) |
| Review | [1440](conversion/flow-1440-review.webp) | [390](conversion/flow-390-review.webp) |

| Merchant action | What happens |
|---|---|
| Open SafePrice | Start with a sample or check files. No login prompt or beta badge. |
| Choose Log in | Continue with Google, skip, close or press Escape. Only continuing starts authentication. |
| Check my files | Choose Shopify CSV and supplier CSV or Excel. Instructions and file handling are available below the fields. |
| Close and resume | Reopening targets the missing file. With both loaded, go directly to Match columns. |
| Match columns | Inspect the mapped values, adjust pricing if needed and run the review. |
| Review | Check zeroes and flagged changes. Ready rows start selected. Blocked rows stay excluded. |
| Preview export | Check the variant footprint, supply a fresh export for real data, then acknowledge risks. If login is required, Skip keeps the review and leaves the gate in place. |
| Download | Save the update and previous values. Shopify import remains a separate step. |

At 390px, whitespace-separated visible words changed from 100 to 81 on the landing page, 48 to 42 on upload, 126 to 120 on sample review and 76 to 65 on sample export. Text counts describe density only. Usability and conversion still need merchant testing.
