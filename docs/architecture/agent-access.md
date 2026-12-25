# SafePrice agent access

SafePrice exposes a deliberately read-only discovery surface for agentic clients.

- `GET /api/agent/capabilities` describes available tools and hard privacy constraints.
- `GET /api/policy` returns the versioned public policy contract.
- `GET /openapi.json` is the machine-readable OpenAPI 3.1 contract.
- `/llms.txt` provides a concise index of public product and guide content for language-model retrieval.

No tool accepts CSV/XLSX uploads, product rows, SKUs, prices, supplier data, recovery manifests or credentials. No write, export, import or recovery action is exposed to agents. Spreadsheet processing and file generation remain local to the merchant's browser. Any future write-capable tool must be separately authenticated, narrowly scoped, idempotent, audited and gated by explicit merchant approval. Never treat model-generated recommendations as approval to alter a Shopify store.
