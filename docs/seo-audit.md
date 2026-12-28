# SafePrice search audit · 28 December 2026

Scope covers the live homepage and the six canonical pages in PR 52. The review used the [Claude SEO](https://github.com/AgriciDaniel/claude-seo) technical, audit and generative search checklists. This is a targeted review with local tests, not a full external crawl or a ranking score.

| Area | Evidence and action | Verification |
| --- | --- | --- |
| Brand discovery | The live homepage rendered without an icon link. The branch uses the existing symbol without the small wordmark at tab size. PNG 96, Apple 180 and ICO 16/32/48 are included. | Check the production homepage and a nested guide in a fresh browser session after deployment. Check image responses for 200, image MIME type and no challenge. |
| Share previews | Social cards pointed at an SVG. The branch uses a square 512 px PNG, explicit image size and type, and the same identity in Organization and SoftwareApplication data. | Inspect one guide and the home URL in LinkedIn Post Inspector after deployment. Preview caches may persist. |
| Rendering | The homepage loaded, the sample button became active and a canonical pointed to the HTTPS root. Five distinct guide destinations were present. Angular development metadata differed from the release template. The titles and descriptions now agree. | Check the deployed HTML before and after rendering. Avoid promoting the preview hostname. |
| Discovery | The sitemap generator lists the homepage and five guides. The public wildcard and OAI-SearchBot groups allow public pages. GPTBot training remains disabled. | Inspect real crawl results for the six URLs in Search Console and Bing. The research fetcher could not read the homepage or robots file. A working Chrome visit alone cannot establish crawler access. |
| Answer quality | Five guides carry an introductory answer, worked examples, links to Shopify and a route to samples. The tutorial retains five top-level steps. | Record actual merchant questions and wrong-brand citations using the [measurement plan](merchant-search-plan.md). Improve the specific guide that failed to answer a question. |

## Remaining work by priority

1. Verify the final deployed release, crawler logs, sitemap discovery and selected canonicals. Resolve any confirmed challenge, noindex or redirect problems before spending on traffic.
2. Measure mobile loading, interaction latency and layout shift on the landing page and calculator with real field data when available. No field metrics were available here. Check JavaScript startup separately from indexable content.
3. Check referral quality and wrong-product mentions over a 28-day window. Search demand, backlinks and AI citations were not measured in this audit. Preserve the company page identity and avoid attributing another app's reviews or offers to SafePrice.

[Google favicon guidance](https://developers.google.com/search/docs/appearance/favicon-in-search) · [OpenAI search crawler controls](https://developers.openai.com/api/docs/bots)
