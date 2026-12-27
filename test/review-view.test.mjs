import test from 'node:test';
import assert from 'node:assert/strict';
import {visibleReviewRows,changeLabel,reviewHint} from '../public/review-view.js';
const data=[{sku:'001',status:'review',old:'129.00',newPrice:'12.90'},{sku:'AB002',status:'ready',old:'20.00',newPrice:'22.00'},{sku:'003',status:'blocked',old:'20.00',newPrice:'0.00'}];
test('search composes with status, preserves leading zeros and never mutates the report',()=>{
 const before=structuredClone(data);
 assert.deepEqual(visibleReviewRows(data,'all',' 001 '),[data[0]]);
 assert.deepEqual(visibleReviewRows(data,'ready','ab'),[data[1]]);
 assert.deepEqual(visibleReviewRows(data,'blocked','001'),[]);
 assert.deepEqual(data,before);
});
test('change labels show significant changes without mistaking blocked rows or zero base for a percentage',()=>{
 assert.equal(changeLabel(data[0]),'−90.0%');
 assert.equal(changeLabel(data[1]),'+10.0%');
 assert.equal(changeLabel(data[2]),'N/A');
 assert.equal(changeLabel({status:'review',old:'0',newPrice:'20'}),'From zero');
 assert.equal(changeLabel({status:'same',old:'0',newPrice:'0'}),'0%');
 assert.equal(changeLabel({status:'review',old:'bad',newPrice:'20'}),'N/A');
});

test('review hints distinguish both zero directions, threshold and blocked matches',()=>{
 assert.match(reviewHint(data[0],15),/15%/);
 assert.match(reviewHint({...data[0],old:'0'},15),/Starting from zero/);
 assert.match(reviewHint({...data[0],newPrice:'0.00'},15),/Proposed zero/);
 assert.match(reviewHint({...data[2],reason:'Duplicate SKU'},15),/both files/);
 assert.equal(reviewHint(data[1],15),'');
});

test('blocked SKU guidance distinguishes blank, unmatched and scientific notation',()=>{
 const hint=(reason,sku)=>reviewHint({status:'blocked',reason,sku},15);
 assert.match(hint('Missing SKU',''),/mapped SKU/);
 assert.match(hint('SKU not found in catalogue','1.23E+12'),/Excel conversion/);
 assert.match(hint('SKU not found in catalogue','42'),/leading zeros/);
 assert.match(hint('SKU not found in catalogue','BLUE-1E5'),/variant suffixes/);
});
