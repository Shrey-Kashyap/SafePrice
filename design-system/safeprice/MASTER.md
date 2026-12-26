# SafePrice design system · 2.0

SafePrice helps merchants review supplier changes before importing a CSV. Lead with the decision and keep the price, SKU and consequence together.

## Visual language

The Angular merchant client adapts the [Shopify Polaris visual language](https://shopify.dev/docs/apps/design) using local CSS in [src/styles.css](../../src/styles.css). Palette based on @shopify/polaris-tokens 9.4.2 ([MIT notice](POLARIS-LICENSE.md)). SafePrice is independent. Keep its own logo and attribution. There is no embedded admin session or third-party component runtime.

| Role | Value |
|---|---|
| Account bar and pressed controls | #1A1A1A |
| Primary controls and text | #303030 |
| Secondary text | #616161 |
| Canvas, surface, inset | #F1F1F1, #FFFFFF, #F7F7F7 |
| Dividers and focus | #E3E3E3, #005BD3 |
| Ready | #014B40 on #AFFEBF |
| Review | #5E4200 on #FFD6A4 |
| Blocked | #8E0B21 on #FED1D7 |

Use locally available Georgia or a fallback serif for the main promise, page headings and dialog titles. Use system sans for instructions, actions and operational headings. Use tabular numerals for prices and deltas. Keep italics to a short phrase. Use 8px control corners and 12px panels, restrained shadows and simple line icons.

## Layout and behaviour

- Above 1100px, show the sample alongside the first decision. At narrower widths, put actions first. Keep the preview readable without horizontal scrolling.
- Through 760px, show all five navigation tabs across the top with icons and short labels. Wider screens have a vertical rail. Keep the current tab and keyboard focus visually distinct.
- Use one primary button per decision. Put explanations and optional choices behind clearly named controls. Keep material warnings, file limits and selected counts visible when relevant.
- Preserve readable row labels when a table becomes stacked records. Label status with words. Keep colour as a secondary cue.
- Use motion only for state feedback. Avoid animated table layout and respect reduced motion. Keep fonts and assets local.

## UX principles

1. One dominant action per screen.
2. Optional intent selection; skip must always remain possible.
3. Preserve files/mappings when recoverable; explain reset before destructive action.
4. Show cause and recovery next to errors.
5. Keep export eligibility in existing domain logic; UI state must never grant permission.
6. A checked freshness comparison does not verify store identity or import time.
7. Downloaded files are not proof of Shopify import.
8. Never send spreadsheet content, SKUs, prices, filenames or PII to analytics.
9. Consent-gated analytics; feedback is an explicit separate submission.
10. Mobile tables scroll within their own region; the page itself must not overflow.

## Release checklist

- [ ] 320px, 390px, 768px, 1280px and 1440px layouts.
- [ ] Keyboard-only path through upload, mapping, review and export.
- [ ] Visible focus and status labels not conveyed by colour alone.
- [ ] 44px touch targets for primary controls.
- [ ] Reduced-motion mode verified.
- [ ] 4.5:1 text contrast verified for all semantic states.
- [ ] Initial, partial, blocked, complete and reset states tested.
- [ ] Existing P0 export tests remain green.
- [ ] No remote fonts/assets that violate CSP.
- [ ] Production deployment and real Shopify dev-store import remain separate release gates.


## Header identity and control states

Render the complete approved `SafePrice.svg` artwork in the account bar. The artwork contains both the mark and the SafePrice wordmark; do not crop it to an icon, duplicate the wordmark beside it, or substitute the earlier shield concept. Keep the square artwork at a legible size on desktop and mobile.

Use the shared control tokens in `src/styles.css` for control corners, spacing, minimum heights, focus, disabled, invalid, busy and destructive states. Keep the existing Georgia-led heading treatment and system sans-serif interface typography unchanged. Polaris is a component and interaction reference, not a replacement brand or type system.
