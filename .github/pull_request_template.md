## Customer outcome
What user problem does this change solve? Which issue does it address?

## Test evidence
- [ ] Unit and integration suite
- [ ] Chromium desktop/mobile workflow suite
- [ ] Negative/error cases and existing safety flow
- [ ] Changes contain no production records, secrets, or unintended data collection

## Release checklist (for `tst` → `main`)
- [ ] TST deploy passed; only allowlisted testers can access it
- [ ] Tested the exact candidate on TST with synthetic data; link evidence below
- [ ] TST uses its isolated D1; no outbound production email or live imports
- [ ] Migrations backward compatible and documented (or N/A)
- [ ] Owner has approved production promotion; rollback plan recorded

Test evidence / rollback:
