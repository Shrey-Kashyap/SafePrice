# Search indexing: production SafePrice

Production canonical URL: https://safeprice.retailops.workers.dev/

The Cloudflare build generates robots.txt and sitemap.xml, canonical and social metadata, and factual WebApplication JSON-LD. The sitemap lists only the public homepage (no hash tabs or campaign parameters). Admin pages retain authentication and noindex; API and auth paths are excluded from crawling. No ranking or indexing result is guaranteed.

## Verify ownership once with Google Search Console

1. Open https://search.google.com/search-console/ with the site owner's Google account.
2. Add a **URL prefix** property: https://safeprice.retailops.workers.dev/
3. Choose **HTML file** verification and download the Google-provided file. Its body must be `google-site-verification: FILENAME` where FILENAME is the exact provided `google*.html` filename.
4. In Cloudflare, open Workers & Pages > safeprice > Settings > Variables and Secrets / Runtime variables. Add a plain-text production variable named `GOOGLE_SITE_VERIFICATION_FILE`, value the exact filename (including .html, no leading slash). Save/deploy it. This is not the OAuth client secret or ID. The Worker serves that specific file at the site root while the variable is configured. Do not remove it after verifying.
5. Visit the exact verification URL shown by Google, confirm the content matches the download, and select Verify in Search Console.
6. Open Sitemaps, submit `sitemap.xml`. Then use URL Inspection on the canonical homepage and request indexing. Assess Google's live test and indexing status in Search Console. Crawl/indexing can take days or weeks.
7. Use the Performance report to monitor queries, impressions, clicks, CTR and actual index status; compare with consented internal workflow analytics. Do not equate clicks or indexing with paid customer demand.

If Google supplies a different verification-file format, use the unmodified downloaded file in the public asset directory instead. Keep the existing Google OAuth and Beta One runtime configuration intact.

Official references:
- https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl
- https://support.google.com/webmasters/answer/9008080
- https://developers.google.com/site-verification/v1/getting_started

### Owner's existing verification file
The exact Google-provided verification file `google043bf5d045fbf82d.html` is now included in public assets as a fallback, so the URL also works without the runtime filename variable. Keep this file in place to preserve verified ownership. The variable remains supported for future verification files.

### AI-search discovery (GEO)
The sitemap now includes three static, individually canonical pages under /guides/. They contain direct answers, real synthetic examples using the app's supported concepts, links to official Shopify guidance and practical sample/workspace CTAs. No extra AI-specific schema or crawling directives are required for the public content: the existing wildcard allow (with API/auth exclusions) includes OAI-SearchBot. Do not change the independent training-crawler preference implicitly. Indexing and AI citations are never guaranteed. After deployment, inspect the three actual URLs in Search Console and request indexing if necessary; the same sitemap URL now contains all four canonical content pages.

References:
- https://developers.openai.com/api/docs/bots
- https://developers.google.com/search/docs/fundamentals/ai-optimization-guide
