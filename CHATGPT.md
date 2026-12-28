# SafePrice ChatGPT preview

This independent Cloudflare Worker imports the public policy only. It has no D1 binding, browser session, checkout, account lookup, file parser or write access. The main application remains the authority for every export. No deployment is part of this change.

Run with Node 24 from the repository root.

    node --test test/chatgpt.test.mjs
    npx wrangler dev --local --config wrangler.chatgpt.jsonc

Connect a local MCP inspector to http://localhost:8787/mcp using Streamable HTTP. Use a server-side client without a browser Origin header. Inspect tools/list, then call review_safeprice_summary with the synthetic input below.

    {"catalogueRows":150,"supplierRows":20,"duplicateSkus":0,"conflictingCosts":1,"priceWarnings":2,"unmatchedRows":0,"freshCatalogue":false}

Expect freshness first, then supplier cost and decimal checks. Zero issues still require local review. A request with an extra sku field must fail. These are merchant-reported counts, never a verified scan.

## Before distribution

1. Obtain owner approval for a separate staging deployment. Confirm the actual hostname, platform request logging, abuse limits and domain verification. The URL in plugin/.mcp.json is proposed. Do not bind production data.
2. Test from ChatGPT developer mode with synthetic counts. Validate the actual handshake, tool selection, errors and local handoff. The Worker processes arguments in memory. Invalid fields can reach the endpoint before rejection. ChatGPT and hosting provider data handling must be covered separately in the privacy notice.
3. Add verified publisher details, support, privacy and terms URLs, branding and review materials. From plugin/ run `zip -r ../safeprice-preview.zip .codex-plugin .mcp.json skills`. Validate through the OpenAI portal before submitting. This preview has no authenticated features.
4. Keep SaaS billing on the independent site. For future subscriber tools, verify provider events, bind entitlements to authenticated accounts, implement OAuth and enforce access on the server. Test cancellation, expiry and cross-account isolation before enabling them. No checkout or upsell inside ChatGPT.
