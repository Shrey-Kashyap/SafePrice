# SafePrice private beta
Run node scripts/build.mjs then node --test test/*.test.mjs.
The Worker serves local assets and account endpoints only. D1 stores one free-export claim per trusted Sites identity, with retry-safe request IDs. No files are transmitted. The preview engine remains JS; Rust and AI remain development work.
The platform provides sign-in; no custom Google/Apple OAuth is active. Paddle sandbox helper is deliberately not routed; merchant onboarding, payment configuration, callback accessibility, fulfillment ledger, refunds/cancellations, subscription lifecycle and sandbox E2E tests are required before accepting money. Never place keys in source.

## PayPal
Orders v2 sandbox adapter is in worker/paypal.js, with server-only credentials and tested order/capture checks. It is not routed in production yet. The owner must finish PayPal Business registration/KYC, create a Sandbox REST app and provide credentials via hosted secrets. Before enabling paid checkout, implement persistent order ownership and unique capture-credit ledger, payment recovery, refund handling, real sandbox end-to-end verification, and update applicable policies.
