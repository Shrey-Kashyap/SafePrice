# Conversion decisions · 26 December 2026

**Primary beta user** — Shopify catalogue operators who regularly receive supplier sheets with exact SKUs. Their decision is whether to include a proposed selling price or cost, and what else the CSV would carry. Position SafePrice by RetailOps as an independent, browser-based check alongside spreadsheets and bulk editors. Confidence is high in the file comparison capability, moderate in this segment and low in willingness to pay. No market-size or conversion claim.

**Secondary** — agencies repeating the same task. Observe five opt-in operators over two supplier cycles, including agency handoffs. Ask them to explain a zero, a sibling row and a later edit without coaching. Measure unaided repeats and time to correct interpretation before investing in shared accounts. Use synthetic examples for recruiting. No outreach or prospect scoring.

| Candidate | Problem | Evidence | Impact | Effort | Risk | Decision |
|---|---|---|---|---|---|---|
| Two inputs and fresh check upfront | Surprise third file | Live landing and export | High | Low | Low | Ship |
| New interactive demo | Hard to assess value | Existing engine-backed challenge | Low | Medium | Drift | Retain, clarify why a flag matters |
| Upload feedback in dialog | Failure hidden behind modal | Live invalid CSV and source | High | Medium | Retry state | Ship |
| Contextual review and compact controls | Difficult to interpret zero vs threshold, first row below fold | Live phone scan | High | Medium | Selection errors | Ship without changing eligibility |
| Invalidate old recovery downloads | Wrong operation after edits | Source state lifecycle | High | Medium | Lost access after reset | Ship with save reminder |
| New tracking IDs | Unknown cross-session retention | Existing consented sessions | Low | Medium | Privacy | Reject, use session events |
| Agency dashboard and hosted jobs | Possible repeat demand | Hypothesis only | Unknown | High | Client isolation | Defer, retain local mappings |

Use a free sample for reciprocity, concrete file labels for cognitive fluency and one primary action per stage. Explain preventable mistakes without manufactured urgency. Keep warnings optional and blocks firm. End with explicit local recovery and repeat instructions. No automatic writes, guaranteed restoration, fabricated social proof or paid feature gates. Verify round trips on a development store before wider promotion.

The four supplied context papers inform these choices. Their older baseline predates current safeguards. Neither the master assessment nor prospect tracker was found in the repository or saved files.

## Follow-up after PR #36 · keep each decision simple

Minimal copy is a standing product goal alongside successful review, safe export and repeat use. A new sentence should help the merchant choose, verify or recover. Keep consequences visible before action. Put optional learning behind a named control. Preserve complete privacy and recovery guidance.

| Decision | Customer need | Evidence | Impact | Effort | Risk | Choice |
|---|---|---|---|---|---|---|
| One sample preview | Understand the check quickly | The landing repeated the same job in copy, illustration and benefits | High | Low | Less narrative | Keep the actual example and shortcuts. Remove the second explanation and decorative animation. |
| Show controls when useful | Focus on the next available action | One page of data still offered pagination. A sample offered an unavailable manifest. | High | Low | Lower discoverability | Show pagination on long reports, reset on active filters and matching downloads after export. Keep warning and acknowledgement gates. |
| Keep exceptions concrete | Recognise the reason without rereading generic rules | Zero and threshold flags had duplicate explanations | High | Low | Ambiguity | Keep specific causes, actions and the accessible engine reason. Preserve hard blocks. |
| Shorten repeat tasks | Rely on recognition and visible examples | Phone mapping hid the submit action below several paragraphs | Medium | Low | Less explanation | Keep a raw preview, settings and mappings together. Move learning to the guide. |

These apply cognitive fluency, progressive disclosure and recognition over recall. The sample still provides value before a commitment. Optional usage reporting stays after the work area with equal access to refusal. Check comprehension of zero, missing SKUs and carried variants alongside completion rates. A shorter interface alone does not prove higher conversion.

## Merchant theme

Use [Polaris colour values and familiar admin patterns](../design-system/safeprice/MASTER.md) in the existing Angular client. Keep the SafePrice identity, local fonts, CSP and standalone file flow. The dark header separates account actions from the price decision. A restrained serif introduces the task. System sans and aligned numerals keep comparisons legible. On small screens the active tab and both entry actions remain visible without swiping. The example above the shortcuts lets merchants recognise risky changes before learning the controls. Test that hypothesis through unaided task completion and review accuracy. The visual checks establish layout behaviour only.

## Guest access and login

Offer login on request. Keep the existing Google provider, account rules and sign-out route. Guests can practice and select files without an account. When the server requires login for an export, explain that before upload and at the point of download. Preserve loaded work in its original tab across the provider redirect. Skip dismisses the dialog without granting access.

Keep Privacy in navigation, optional metrics beside the opt-in and file handling below the file pickers. Remove repeated reassurance from the landing page, sidebar and success footer. Retain material limitations and import warnings. Apply the spacing, touch target and typography guidance from [PencilPlaybook](https://github.com/stevembarclay/pencilplaybook/blob/main/SKILL.md) to the existing Angular UI. No design runtime or new dependency is required.
