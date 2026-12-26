# Logout and browser write policy

The merchant and admin pages use the same Log out button. A native form POST under the deployed no-referrer policy sent an opaque Origin in local Chromium. The Worker correctly refused it. The new button uses a fixed-path fetch POST with same-origin credentials, a dedicated action header and redirects disabled. The browser supplies the Origin. The page keeps its no-referrer policy.

The Worker requires the configured destination and an exact Origin match. Missing and null origins are rejected. If Sec-Fetch-Site is present it must be same-origin. The action header marks logout intent and is not a secret. The server deletes the current session, expires its secure host-only cookie and returns a non-cacheable 204. Only then does the client replace the current page with the workspace. On failure it shows a fixed message and enables retry. Existing tabs must reload to pick up the new client after a release.

Export claims, feedback, analytics and admin writes use the same origin policy and require the JSON media type. OAuth navigation keeps its separate state and PKCE checks. The CSP explicitly disallows inline script attributes. Keep spreadsheet values and status messages in text nodes.

## Verification

Run npm run ci, npm run test:angular, npx tsc --noEmit -p tsconfig.app.json and npm run test:browser. Browser fixtures use the production referrer policy and CSP with simulated account and logout responses. SQLite-backed Worker tests separately check session deletion, other-session isolation, cookie expiry and request rejection. A browser regression checks literal SKU rendering. These checks cover specific controls and do not establish complete OWASP compliance. Production authentication and deployment are outside this change.

## References

- [Fetch standard, request Origin](https://fetch.spec.whatwg.org/#append-a-request-origin-header)
- [OWASP CSRF prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- [OWASP XSS prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html)
