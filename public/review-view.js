// Presentation helpers only. Keep search and delta calculations outside export rules.
import {cents} from './engine.js';

export function visibleReviewRows(results, status, query) {
 const needle = String(query ?? '').trim().toLowerCase();
 return results.filter(row =>
  (status === 'all' || row.status === status) &&
  (!needle || String(row.sku ?? '').toLowerCase().includes(needle))
 );
}

export function changeLabel(row) {
 if (row.status === 'blocked') return '—';
 const before = cents(row.old), after = cents(row.newPrice);
 if (before === null || after === null) return '—';
 if (before === 0) return after === 0 ? '0%' : 'From zero';
 const change = (after - before) * 100 / before;
 if (change === 0) return '0%';
 const magnitude = Math.abs(change);
 return (change > 0 ? '+' : '−') + (magnitude < 0.1 ? '<0.1' : magnitude.toFixed(1)) + '%';
}

// Explain the engine's decision without changing eligibility or selection.
export function reviewHint(row, threshold) {
 if (row.status === 'review') {
  if (cents(row.newPrice) === 0) return 'Proposed zero. Confirm this value is intentional before selecting.';
  if (cents(row.old) === 0) return 'Starting from zero. Verify the new amount with your supplier.';
  return 'Beyond ' + threshold + '%. Check the decimal point, currency and intended change.';
 }
 if (row.status !== 'blocked') return '';
 if (row.reason === 'Duplicate SKU') return 'Check both files for repeated codes. Keep one unique match.';
 if (row.reason.includes('SKU')) return 'Compare the exact SKU in both files, including leading zeros.';
 if (row.reason.includes('handle')) return 'Check the product handle in your Shopify export.';
 if (row.reason.startsWith('Unsupported Excel')) return 'Use plain values for the mapped cells and choose the sheet again.';
 return 'Verify the mapped column and number format, then rescan.';
}
