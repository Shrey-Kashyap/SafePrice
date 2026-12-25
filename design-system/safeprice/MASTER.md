# SafePrice design system

Version: 1.0  
Product: SafePrice — Shopify merchant price/cost update review  
Audience: independent Shopify merchants, operators, agencies and catalogue teams  
Principle: **A merchant's pricing control desk.** Calm, commercial, precise and trustworthy.

## Research basis

This system adapts the UI UX Pro Max skill's searchable product/style/palette/typography/motion guidance to SafePrice's actual product type.

- Product matches: E-commerce (high hierarchy and clear commercial states), B2B Service (trust and clarity), Analytics Dashboard (dense data must remain legible), and Inventory & Stock Management (industrial slate + stock green).
- Style matches: Minimalism & Swiss Style for structure; Data-Dense Dashboard for the workbench; selective Motion-Driven micro-interactions for feedback. Avoid glass-heavy, dark-by-default, 3D, decorative AI gradients and consumer storefront patterns.
- Palette references: E-commerce uses success green with urgency orange; Inventory & Stock Management uses industrial slate with stock green. SafePrice combines these into an evergreen/paper/orange identity.
- Typography: a system-first sans stack keeps the app fast and respects the strict self-hosted CSP. Use tabular numerals for all price, percentage, SKU and row-count data. No remote font dependency.
- Motion: semantic state feedback only. Use transform/opacity; never animate table layout or delay input. Reduced motion renders the final state immediately.

Reference: https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/tree/main/.claude/skills/ui-ux-pro-max

## Brand differentiation

**Positioning:** price operations before import, not another store builder or generic spreadsheet viewer.

**Brand cues**
- Shielded price-tag mark: identity combines data protection and commerce pricing.
- Evergreen is the primary brand colour: operational confidence and controlled changes.
- Warm paper surfaces: readable, less sterile than a default SaaS blue dashboard.
- Burnt orange is reserved for review/attention and commercial exceptions.
- Price-led information design: old → proposed values, percentage movement, SKU identity and variant footprint.
- Explicit language: “previous-values CSV” is not called a guaranteed rollback; download is not called an import.

**Avoid**
- Purple/pink AI gradients, random glassmorphism, emoji icons, excessive pills, floating cards everywhere, fake savings, fake safety scores, animated tables, or claims of Shopify integration/import confirmation that do not exist.

## Tokens

| Token | Value | Use |
|---|---|---|
| Ink | #172A24 | Primary text |
| Muted | #5E6D65 | Secondary text |
| Evergreen | #145B43 | Primary actions, active navigation |
| Evergreen dark | #0D4634 | Hover/pressed |
| Evergreen soft | #E5EFE8 | Selected/quiet surfaces |
| Paper | #F7F5EC | Landing and workbench canvas |
| Surface | #FFFEFA | Panels and cards |
| Line | #D9DFD5 | Borders/dividers |
| Burnt orange | #C45B2D | Review/attention accent |
| Warning | #A84E20 | Review state text |
| Danger | #A83235 | Blocked/error |
| Verified | #176447 | Completed/ready |

### Typography
- Base: system UI sans-serif, 15–16px, body line-height 1.5–1.7.
- Display: system UI, 800–850 weight, tight tracking only on short headlines.
- Section headings: 600–750 weight, restrained tracking.
- Labels: 11–12px, uppercase only for compact overlines, 0.12–0.15em tracking.
- Data: tabular numerals; use a monospace stack only for identifiers where alignment materially helps.
- Do not load remote fonts; current CSP is self-only.

### Layout
- 4/8px spacing rhythm.
- Marketing hero spacious; workbench standard density; review table locally scrollable.
- Desktop content max-width 1320px; sidebar 236px.
- Mobile breakpoints: 760px and 390px, with 320px overflow checks.
- Cards are structural only. Use tables for comparisons and lists for sequential workflow.

### Component states
- Ready/complete: evergreen plus explicit “Complete” text/check.
- Review: orange plus explicit “Needs attention”/“Review required”.
- Blocked: red plus explanation and recovery action.
- Pending: neutral, not colour-only.
- Disabled controls retain visible explanatory text nearby.
- Keyboard focus: 3px visible outline with 3px offset.

### Motion
- Hover/press: 150–180ms, colour/border/opacity, max 1px lift.
- Stage enter: 180–220ms opacity + 6–8px translateY.
- Checklist completion: 220–260ms small scale/opacity feedback.
- No layout property animation; no animated table rows; no scroll-jacking.
- All motion disabled under prefers-reduced-motion.
- Interactions remain interruptible and never wait for animation to finish.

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
