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
