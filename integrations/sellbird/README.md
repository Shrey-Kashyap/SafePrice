# SafePrice enquiries in Sellbird

Use the free self-hosted [Sellbird](https://github.com/ethanplusai/sellbird) edition for a private inbound queue. One admin-selected enquiry becomes one local lead. No hosted account, mail credentials, remote database migration or public webhook is needed. This is a manual handoff. It does not poll SafePrice or send replies.

## First run

From the SafePrice repository root with Git and [uv](https://docs.astral.sh/uv/getting-started/installation/) installed, run these commands separately. The first run downloads Sellbird from its pinned GitHub revision and installs Python dependencies in an isolated environment. The test uses a temporary database and synthetic data.

```sh
uv run --no-project integrations/sellbird/bridge.py --self-test
uv run --no-project integrations/sellbird/bridge.py --dashboard
```

Open the private local URL printed by Sellbird. Keep that terminal running. Use Ctrl+C to stop the dashboard. Keep the URL private. The SafePrice profile and SQLite data stay in the current user's home directory under .safeprice-sellbird, separate from any other Sellbird workspace.

## Import a request

1. After the SafePrice update is live, sign in as an administrator and open Feedback. Choose an enquiry that requests follow-up. Review the text for confidential data. Anonymous submissions have no export action.
2. Select **Export for Sellbird**. The JSON contains the format identifier, feedback ID, category, reply address and message. No separate spreadsheet, session or analytics fields are included. Free text may still contain sensitive information.
3. In a second terminal run the command below. Replace the quoted path with the downloaded file's full path. Use --check instead of --import-file for validation only.

```sh
uv run --no-project integrations/sellbird/bridge.py --import-file "/path/to/safeprice-enquiry-ID.json"
```

4. Refresh **Inbound → Leads**. A repeat import of the same feedback ID is skipped. A different enquiry from the same address may update an existing contact. Delete the downloaded file after verifying the import and apply your retention policy to local records separately.

The profile disables email, LinkedIn, texting, automatic drafts and webhooks. The importer stops if those settings change. Keep this workspace dedicated to inbound support. Do not treat a reply address as permission to add anyone to a marketing sequence. Import only exports you trust, one at a time. Keep downloaded files outside the repository.

## Maintenance

The bridge uses the same local lead function as Sellbird's CLI and its SQLite deduplication key. If upgrading the pinned revision, run the self-test before using real data. If GitHub is unreachable, retry on a network with GitHub access. Do not bypass TLS checks. The [upstream inbound guide](https://github.com/ethanplusai/sellbird/blob/b9787e43dd06f75fb000b42aab8cd611fd93abb4/docs/inbound-leads.md) explains the local queue.
