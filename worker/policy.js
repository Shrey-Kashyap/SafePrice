// Public, versioned policy contract. Spreadsheet content is intentionally never accepted here.
export const POLICY = Object.freeze({
  version: 1,
  privacy: Object.freeze({
    spreadsheetProcessing: 'browser-only',
    rawSpreadsheetUploads: false,
    spreadsheetValuesInTelemetry: false
  }),
  limits: Object.freeze({
    catalogueRows: 250000,
    supplierRows: 100000,
    recoveryRows: 100000,
    recoveryFileBytes: 10 * 1024 * 1024
  }),
  workflow: Object.freeze({
    freshCatalogueRequired: true,
    explicitExportConfirmation: true,
    recoveryMode: 'local-compare-only'
  }),
  capabilities: Object.freeze({
    priceUpdates: true,
    costUpdates: true,
    recovery: true
  })
});

export function publicPolicy() {
  // Return a detached JSON-safe value; callers cannot mutate the module policy.
  return JSON.parse(JSON.stringify(POLICY));
}
