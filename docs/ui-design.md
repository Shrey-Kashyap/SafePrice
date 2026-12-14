# SafePrice UI system

Use the same component tokens from `public/style.css` throughout both public and admin views. Direction: a calm merchant operations console, light surfaces, teal actions, legible slate text, restrained shadows and consistent spacing. This is an original design, informed by the UI/UX Pro Max repository's published accessibility, navigation, progressive-disclosure and dashboard guidelines.

- **Information architecture:** desktop sidebar and compact mobile tab navigation. Workspace, Quick guide, Pricing and Trust & privacy are independent panels. Admin tabs isolate Overview, Workflow, Traffic, Sessions and Feedback.
- **Secondary actions:** native dialogs for feedback, advanced prices, reusable mapping, supplier preview, confirmation and admin session timelines. They support keyboard focus and Escape without discarding the current workspace.
- **Forms:** persistent labels, visible validation, file size/format hints, explicit export acknowledgement and disabled invalid actions. Never hide important safety checks in optional navigation.
- **Analytics:** show aggregate cards/bars first; details live in dedicated tabs. All charts include labels and numeric values rather than color alone. No raw files or spreadsheet values are collected.
- **Responsive:** 760px switches to horizontal tab navigation; narrow admin tabs remain visible. Tables are locally scrollable; the document must not overflow horizontally.
- **Motion:** only subtle interaction transitions. Honor reduced-motion preferences.
- **Security:** the new visual layer does not change OAuth, feature flags, runtime secrets, D1 bindings, authorization or export safety.

## Testing

Run `npm run ci` for unit, SQL-backed route integration and template contract tests. Run `npm ci` and `npm run test:browser` for isolated end-to-end Chromium tests (mock HTTP APIs, synthetic files and admin metrics). Install Chromium with `npx playwright install chromium` if no supported system browser is available. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to override the browser. The GitHub Actions workflow executes both suites; the Cloudflare build retains its existing pre-deploy regression gate.

Production verification of actual OAuth, email delivery, D1 migrations and admin authorization requires the deployed environment. Local mocked browser tests do not present synthetic data as live customer activity.
