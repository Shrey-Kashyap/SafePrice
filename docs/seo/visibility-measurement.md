# Search visibility and performance measurement

## What this implementation can and cannot do

The public site now exposes crawlable HTML for the homepage and three practical merchant guides, canonical URLs, a sitemap, crawler directives, JSON-LD, an `llms.txt` index and a read-only OpenAPI contract. These improve discoverability and make the product easier for search and agent clients to understand; they do not guarantee indexing, rich results, citations or rankings.

Google's AI search guidance continues to rely on the same underlying search eligibility and indexing foundations. Prioritize useful original answers, clear page structure, accessible internal links, correct canonicals and reliable rendering rather than keyword stuffing or invented schema.

## Owner setup after merge and production deploy

1. Verify the canonical property `https://safeprice.retailops.workers.dev/` in Google Search Console using the Worker-supported `GOOGLE_SITE_VERIFICATION_FILE` runtime variable. Submit `/sitemap.xml`.
2. Verify the site in Bing Webmaster Tools. If desired, configure an IndexNow key and use Bing's IndexNow submission flow when public guides are added or materially updated. Do not publish the key in source control.
3. Review crawl/index coverage and URL inspection for the homepage and each guide. Fix discovered canonical, robots, soft-404, redirect and mobile rendering issues before expanding content.
4. Review search performance weekly: impressions, clicks, CTR, average position, query, landing page, device and country. Segment branded versus non-branded searches.
5. Review ChatGPT search visibility separately. `OAI-SearchBot` is allowed by robots.txt; `GPTBot` is independently disallowed. This keeps search discovery distinct from training crawler preference.
6. Measure product funnel separately from search: landing sessions, CTA starts, upload starts, completed scans, export attempts, blocked exports and feedback. Keep existing analytics opt-in and never collect file content, SKUs, product titles, prices or supplier names.
7. Measure Core Web Vitals at the 75th percentile, segmented by mobile and desktop. Good targets: LCP ≤ 2.5s, INP ≤ 200ms and CLS ≤ 0.1. Use Search Console's Core Web Vitals report and field data; a single CI run is not a substitute for real-user measurements.

## Reporting cadence

- Weekly: impressions/clicks/CTR/position by query and page; indexed versus submitted URLs; top referrers; CTA-to-scan conversion; device split.
- Monthly: non-branded search growth, new queries, guide engagement, organic activation, Core Web Vitals and crawl errors.
- After each public guide update: validate HTML and canonical, update sitemap if URL inventory changes, then submit the changed URL through Search Console/Bing tools.

## Content rules

- Answer the merchant's actual question near the top, then explain assumptions, limitations and a concrete example.
- Cite Shopify's official documentation for platform-specific import behavior; keep examples synthetic and label them.
- Keep each guide distinct; don't create near-duplicate keyword pages or thin location pages.
- Use structured data only when it accurately describes visible content. Never add fabricated ratings, reviews, pricing, customer counts or guarantees.
- Keep stable public guide URLs and add contextual links from related guides and the homepage.

## References

- Google Search AI optimization: https://developers.google.com/search/docs/fundamentals/ai-optimization-guide
- Google JavaScript SEO: https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics
- Google structured data policies: https://developers.google.com/search/docs/appearance/structured-data/sd-policies
- Core Web Vitals thresholds: https://web.dev/articles/defining-core-web-vitals-thresholds
- Bing IndexNow: https://www.bing.com/indexnow/getstarted
- OpenAI crawler guidance: https://developers.openai.com/api/docs/bots
