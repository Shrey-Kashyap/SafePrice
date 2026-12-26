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
