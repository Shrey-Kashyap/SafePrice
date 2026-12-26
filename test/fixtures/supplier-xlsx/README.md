# Independent XLSX compatibility fixtures

These fictional outdoor and homeware merchant price lists were authored with an independent spreadsheet writer, not SafePrice/ExcelJS. They reproduce a valid SpreadsheetML representation that uses a namespace prefix on workbook, worksheet, style and shared-string elements, plus absolute workbook part relationships.

The previous ExcelJS SAX adapter matched qualified element names literally, so it missed the workbook and attempted to access undefined sheets. The targeted adapter change uses namespace-aware SAX events, normalizes only recognized SpreadsheetML and package relationship element namespaces to local names and Office-document relationship attributes to the expected `r:` prefix. Plain string attribute values are restored for the existing parser. See the unit regression and browser upload test; no ZIP parsing, app credentials, price rules, scan thresholds or export safety checks were replaced.

The two XLSX files are synthetic, small and deliberately contain risk cases, not actual merchant records. The companion catalogues reproduce the expected 4 ready / 2 review / 1 blocked / 1 unchanged selling-price scan and 4 ready / 1 review / 3 blocked / 0 unchanged cost scan.

When updating the vendored ExcelJS distribution, preserve or remove the local adapter patch only after these independent fixtures and default-namespace roundtrip tests pass.
