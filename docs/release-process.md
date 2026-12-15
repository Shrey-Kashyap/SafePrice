# SafePrice release process (DEV → TST → PROD)

## Environments

| Environment | Branch | Worker / URL | Data / integrations |
|---|---|---|---|
| Local DEV | `feature/<issue>-<description>`, `fix/<issue>-<description>` | Local fixtures / `npm run dev` | Synthetic data only; no remote D1 |
| TST | `tst` | `safeprice-tst` / https://safeprice-tst.retailops.workers.dev | Dedicated `safeprice_tst_db`, Cloudflare Access plus signed assertion and exact tester-email allowlist; no live feedback delivery |
| PROD | `main` | `safeprice` / https://safeprice.retailops.workers.dev | Existing production database/settings; public |

TST is denied until the Access team issuer, application audience and allowlist are configured and a signed matching token is present. Google authentication inside SafePrice is separate from the Access gate. TST does not use production OAuth credentials, admin allowlist, rate limiter IDs, email provider or D1 binding. Do not copy live merchant records into TST. Test with fictional catalogues and a Shopify dev store only. No indexable TST pages or sitemap, even when signed in. Never enable public previews/version URLs. Do not publish TST as a marketing link.

## One-time Cloudflare setup (owner)

1. In **Storage & databases → D1**, create a new database named `safeprice_tst_db`. Copy its database ID. Never select or copy the production database.
2. In **Workers & Pages**, create a **separate Worker** called `safeprice-tst` connected to the existing private GitHub repository. Select branch **tst** as its production branch (Cloudflare terminology per Worker, NOT SafePrice PROD).
3. Configure its build settings: root directory `environments/tst`, build command `cd ../.. && npm ci`, deploy command `cd ../.. && npm run deploy:tst`. Set **Build variable** `TST_DATABASE_ID` to the new D1 ID. The script generates an ignored config only during deployment, applies migrations exclusively to `TST_DB`, and then deploys this Worker. The placeholder database ID in the checked-in config is intentionally invalid for deployment. If Cloudflare asks to define a different build root or build command, confirm the actual working directory before adjusting commands; the deploy script resolves project paths independently. Disable preview builds.
4. Under the existing **safeprice** Worker's build settings, confirm production branch `main` and disable preview builds. Config also disables version URLs; its build command rejects non-main CI branches, before migrations.
5. For the new Worker, enable **Cloudflare Access** on its workers.dev route (Settings → Domains & Routes / Access). Set a policy allowing only your exact test account(s); do not use Everyone, bypass, or wildcard domain rules. If a Zero Trust team does not yet exist, configure its free plan only if available and acceptable. 
6. Obtain the team domain (e.g. `https://your-team.cloudflareaccess.com`) and that TST Access application's audience (AUD) value. In **safeprice-tst → Settings → Runtime variables**, add `TST_ACCESS_ISSUER`, `TST_ACCESS_AUD`, and `TST_ALLOWED_EMAILS` (comma-separated exact test email addresses). Do NOT add them to PROD. Access is independently validated in the Worker; a spoofed header or a token for a different app is denied, as is any missing config. No test content is exposed before configuration even if the host exists. 
7. Optional: create a distinct Google OAuth client for TST, register exactly `https://safeprice-tst.retailops.workers.dev/auth/google/callback`, set `TST_GOOGLE_CLIENT_ID`, encrypted `TST_GOOGLE_CLIENT_SECRET`, and `TST_ADMIN_GOOGLE_SUBS` on TST only. Access-authenticated testers do not automatically become SafePrice admins. Without this configuration, free-beta CSV flows still work; actual Google OAuth and admin UI must be tested separately. 
8. Verify from a fresh logged-out session: root, static assets, guides, admin and APIs must show Access sign-in or denial (not content). Verify with an authorized account: visible TST banner, successful synthetic scan, test feedback persisted in TST D1 (delivery is intentionally unconfigured), no production changes. Test admin/OAuth if configured. Re-test after each Access policy change. 

Direct deployment alternative, from a clean `tst` checkout with Wrangler authenticated to the correct Cloudflare account: `TST_DATABASE_ID=<new-D1-id> npm run deploy:tst`. Do not paste API tokens or OAuth secrets into GitHub files, chat, or CLI arguments. Use Cloudflare runtime secrets. No personal data belongs in this runbook.

Official docs:
- https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/
- https://developers.cloudflare.com/workers/configuration/cloudflare-access/
- https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/

## Day-to-day branching and promotion

1. Start from updated `tst`: `git switch tst && git pull --ff-only`. Create a short-lived branch, e.g. `git switch -c feature/3-template-guidance`. Never develop directly on `main` or `tst`.
2. Build, run `npm ci`, `npm run ci`, and `npm run test:browser` (Chromium installed via `npx playwright install chromium` where needed). Include negative, recovery and mobile/desktop tests for changed behavior.
3. Push the branch and open a PR into `tst`. Link issue, explain customer outcome, list checks and rollback. Squash merge only after GitHub SafePrice CI / test passes; the TST Worker will build from `tst`. Never commit directly to release branches.
4. Tester verifies candidate in the private TST environment. Check Access, synthetic data workflow, pricing/feedback changes, auth if configured. Record evidence and acceptance against candidate SHA.
5. Open release PR from `tst` into `main`. Wait for SafePrice CI / test (including Chromium). Owner confirms TST acceptance, dependencies and backward-compatible D1 migrations. Merge with a merge commit (not squash or rebase) to preserve branch ancestry across releases. Existing Cloudflare PROD Worker deploys `main` only.
6. Confirm production deployment success, smoke test the public home and synthetic workflow, and update tickets. If main has diverged (e.g. emergency fix), merge main back into tst by PR before next release. Delete merged short-lived feature branches; retain tst and main.
7. Hotfix exception: `hotfix/<issue>-<description>` from main, PR into tst, test on TST, then promote. If tst contains unrelated unreleased changes, isolate the candidate (do not inadvertently promote those changes); owner explicitly approves hotfix release and reconciles both branches afterward.
8. Rollback: revert the problematic release PR through a tested PR or use the known-good previous Cloudflare version if compatible with current D1 schema; follow up with a revert in Git. Schema migrations are forward-only and must remain backward-compatible; never restore or overwrite production D1 automatically. No test deployment command can provision or migrate production D1.

## GitHub enforcement

Configure rules for `main` and `tst`: require PRs, required status check `test` (SafePrice CI), disallow force-push/deletion, restrict bypass, require conversation resolution, and a review when another reviewer is available. For a single-owner repository use owner approval on the release PR rather than an impossible self-review requirement. These settings require supported GitHub plans. Repository rulesets for private repos require GitHub Pro/Team/Enterprise Cloud; if unavailable on Free, follow the procedure manually and use the Cloudflare branch guards. CI alone cannot prevent someone with write permissions pushing directly to a branch. Do not make the repo public for this feature.

GitHub documentation: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets

## Release acceptance

All checks green is necessary but not sufficient; verify the actual candidate in TST and have the owner approve promotion. A passing CI is not proof a Cloudflare release or its Access policy is deployed. TST first provisioning is explicitly a bootstrap; verify anonymous denial and authorized access before using or sharing it.
