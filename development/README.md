# SafePrice
A browser-only MVP for updating Shopify catalogue prices from a supplier CSV. ExcelJS is bundled locally for Excel import; no external services, data uploads, account credentials or telemetry.

## Use
Export the current Shopify product catalogue as UTF-8 CSV. Provide a supplier CSV or XLSX containing exact SKU and intended final selling price (same currency, decimal point, no currency symbols). Select the source columns, scan, review flags, approve changes and download. Only selected price cells are modified; all other parsed cells and record ordering are preserved. Exact matching preserves leading zeroes. Duplicate IDs, missing SKUs and invalid amounts are blocked; zero or large price changes require explicit selection. Image-only rows are preserved.

## Run
Node 20+ for tests: `npm test`. Local preview: `npm start`, then http://localhost:8080. Run npm ci before tests. The browser bundle is committed locally.
Vercel static project configuration is included. Import the private repository with the Other framework and public output directory. Confirm the hosting plan permits commercial use before launch.

## Limitations
Shopify export must be CSV (UTF-8, comma separated); supplier may be CSV or XLSX. Excel formulas, merged identifier/price cells, dates and unsupported values are blocked rather than guessed. Choose a worksheet and header row. Reusable mapping templates are stored locally, without source data. Legacy XLS is not supported. 10 MB per file, no currency conversion, no automatic Shopify import, no guarantee of live import semantics. Keep original export, export fresh, test a small subset in a Shopify development store, and confirm Shopify's overwrite behavior. Avoid opening sensitive or untrusted CSV files in spreadsheet applications: unchanged fields may contain spreadsheet formulas. No payment checkout or entitlement enforcement yet; early access is free.
Official guidance: https://help.shopify.com/en/manual/products/import-export/using-csv

## v0.3 architecture
- Rust crate in core/ owns SKU matching, price validation and approved changes. Compiles to browser WebAssembly with wasm-pack; JSON boundary is explicit. Development preview uses the previous JS implementation only on localhost if WASM is unavailable; deployed app fails closed.
- Local AI mapping uses the quantized MiniLM language embedding model via Transformers.js. It is not a chat/generative LLM. Optional first use downloads runtime/model assets from Hugging Face; no API key or spreadsheet uploads. Only column headers are embedded locally; suggestions are not authoritative and ambiguous mappings are not automatically selected.
- Header detection is heuristic, editable. Markup uses integer cents and round-half-up; user specifies wholesale mode and percentage.
- Build: install Rust stable, wasm32-unknown-unknown target and wasm-pack, run npm ci --ignore-scripts, npm run build. Vercel build script installs missing Rust tools. Browser bundle generated from pinned npm packages. CI runs JS and Rust tests, Clippy and the build.
- Payment is not wired: select a supported merchant/payment provider, configure server-verified entitlements, test webhook signatures and idempotency before collecting money. Never put secret keys in browser code.
- Release gate: rust tests/wasm build, browser smoke test including AI model download, test imports in Shopify development store, hosting plan approval, and payment sandbox validation.
