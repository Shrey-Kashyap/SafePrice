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
 if (row.status === 'blocked') return 'N/A';
 const before = cents(row.old), after = cents(row.newPrice);
 if (before === null || after === null) return 'N/A';
 if (before === 0) return after === 0 ? '0%' : 'From zero';
 const change = (after - before) * 100 / before;
 if (change === 0) return '0%';
 const magnitude = Math.abs(change);
 return (change > 0 ? '+' : '−') + (magnitude < 0.1 ? '<0.1' : magnitude.toFixed(1)) + '%';
}

// Explain the engine's decision without changing eligibility or selection.
export function reviewHint(row, threshold) {
 if (row.status === 'review') {
  if (cents(row.newPrice) === 0) return 'Proposed zero. Confirm intent.';
  if (cents(row.old) === 0) return 'Starting from zero. Verify amount.';
  return 'Beyond ' + threshold + '%. Check decimals and currency.';
 }
 if (row.status !== 'blocked') return '';
 if (row.reason === 'Duplicate SKU') return 'Find this SKU in both files. Confirm the variant before removing duplicate rows.';
 if (row.reason === 'Missing SKU') return 'Check the mapped SKU column. Fill the blank from the original variant record, then rescan.';
 if (row.reason === 'SKU not found in catalogue') {
  return /^\d+(?:\.\d+)?e[+-]?\d+$/i.test(String(row.sku).trim())
   ? 'Possible Excel conversion. Reopen the original file with SKU set to Text and verify the full identifier.'
   : 'Compare the original SKU in both files. Check leading zeros and variant suffixes before remapping.';
 }
 if (row.reason.includes('SKU')) return 'Check both files for leading zeros.';
 if (row.reason.includes('handle')) return 'Check the product handle in your Shopify export.';
 if (row.reason.startsWith('Unsupported Excel')) return 'Use plain values for the mapped cells and choose the sheet again.';
 return 'Verify the mapped column and number format, then rescan.';
}
