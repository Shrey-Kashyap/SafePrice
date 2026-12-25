# Angular application architecture

SafePrice is built as an Angular 21 standalone-component SPA. The existing merchant design system remains global CSS.

## Component boundaries

- Application shell: header, sidebar, footer and overlays.
- Feature views: workspace, sample files, quick guide, pricing and trust/privacy.
- Workspace stages: landing, upload, mapping, review and export.
- Core bootstrap: typed account and policy contracts loaded through Angular HttpClient.

## Compatibility boundary

The existing deterministic spreadsheet engine and workflow orchestrator are loaded as a compatibility island from /legacy during this first migration slice. They remain browser-only and retain their current IDs and event contracts while feature logic moves behind typed Angular services in follow-up changes. Raw spreadsheet data is not sent to the Worker.

## Build

- npm run dev starts Angular's development server.
- npm run build:angular builds the standalone app.
- npm run build builds the Angular app and stages it for Cloudflare Workers Assets.
- npm run test:browser builds the production app and runs Chromium end-to-end coverage.

The Cloudflare build retains the existing admin page and content-addressed asset graph.
