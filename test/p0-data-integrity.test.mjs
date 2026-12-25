import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCSV,scan,column,apply} from '../public/engine.js';
import {prepareExports,prepareRecovery} from '../public/export-safety.js';

const catalogueText = `Handle,Title,Option1 Name,Option1 Value,Variant SKU,Variant Price,Cost per item
shirt,Everyday shirt,Size,S,001,10.00,5.00
shirt,Everyday shirt,Size,M,002,20.00,8.00
`;
const supplierText = `SKU,New price
001,12.00
`;
const fixture = () => {
  const catalogue = parseCSV(catalogueText);
  const supplier = parseCSV(supplierText);
  const report = scan(catalogue,supplier,0,1,30,'price');
  return {catalogue,supplier,report,approved:new Set([0])};
};

test('semantic aliases fail closed instead of silently choosing the leftmost field',()=>{
  const catalogue = parseCSV(catalogueText.replace('Variant Price,Cost per item','Variant Price,Price,Cost per item')
    .replace('001,10.00,5.00','001,10.00,10.00,5.00')
    .replace('002,20.00,8.00','002,20.00,20.00,8.00'));
  const supplier = parseCSV(supplierText);
  assert.throws(()=>scan(catalogue,supplier,0,1,30,'price'),/Ambiguous Shopify columns: Variant Price, Price/);
});

test('column rejects multiple candidate identity columns',()=>{
  assert.throws(()=>column(['Handle','SKU','Variant SKU'],['sku','variant sku']),/Ambiguous Shopify columns/);
});

test('export footprint reports changed and carried-forward variant rows from the actual output',()=>{
  const {catalogue,report,approved}=fixture();
  assert.equal(report.priceIndex,5);
  assert.equal(report.results[0].newPrice,'12.00');
  const applied=apply(catalogue,report,approved);
  assert.equal(applied.rows[0][5],'12.00');
  const pair=prepareExports(catalogue,catalogue,report,approved);
  assert.equal(pair.update.rows[0].at(-1),'12.00');
  assert.deepEqual(pair.summary,{
    changedVariantRows:1,
    carriedVariantRows:1,
    affectedProducts:1,
    emittedVariantRows:2
  });
  assert.equal(pair.update.rows.length,2);
  assert.deepEqual(pair.footprint.map(row=>[row.sku,row.previousValue,row.proposedValue,row.changed]),[
    ['001','10.00','12.00',true],
    ['002','20.00','20.00',false]
  ]);
});

test('fresh export conflict identifies the exact variant, field and values',()=>{
  const {catalogue,report,approved}=fixture();
  const fresh=parseCSV(catalogueText.replace('20.00,8.00','21.00,8.00'));
  assert.throws(
    ()=>prepareExports(catalogue,fresh,report,approved),
    /Catalogue changed for shirt \/ M: Variant Price changed from "20.00" to "21.00"/
  );
});

test('a newly added or missing variant blocks export with its option identity',()=>{
  const {catalogue,report,approved}=fixture();
  const fresh=parseCSV(catalogueText.replace('shirt,Everyday shirt,Size,M,002,20.00,8.00\n',''));
  assert.throws(()=>prepareExports(catalogue,fresh,report,approved),/Catalogue changed for shirt: variant set changed.*Missing: M/);
});

test('duplicate variant option tuples are blocked even when SKUs differ',()=>{
  const text=catalogueText.replace('shirt,Everyday shirt,Size,M,002,20.00,8.00','shirt,Everyday shirt,Size,S,002,20.00,8.00');
  const catalogue=parseCSV(text),supplier=parseCSV(supplierText);
  const report=scan(catalogue,supplier,0,1,30,'price');
  assert.throws(()=>prepareExports(catalogue,catalogue,report,new Set([0])),/Duplicate variant option combination/);
});

test('formula-like product identity text is blocked without rewriting the merchant value',()=>{
  const text=catalogueText.replace('Everyday shirt','"=HYPERLINK(""https://example.invalid"",""shirt"")"');
  const catalogue=parseCSV(text),supplier=parseCSV(supplierText);
  const report=scan(catalogue,supplier,0,1,30,'price');
  assert.throws(()=>prepareExports(catalogue,catalogue,report,new Set([0])),/Spreadsheet-formula-like text in Title/);
});

test('incomplete multi-option variant rows are blocked',()=>{
  const text=`Handle,Title,Option1 Name,Option1 Value,Option2 Name,Option2 Value,Variant SKU,Variant Price,Cost per item
shirt,Everyday shirt,Size,S,Material,Cotton,001,10.00,5.00
shirt,Everyday shirt,Size,M,Material,,002,20.00,8.00
`;
  const catalogue=parseCSV(text),supplier=parseCSV(supplierText);
  const report=scan(catalogue,supplier,0,1,30,'price');
  assert.throws(()=>prepareExports(catalogue,catalogue,report,new Set([0])),/Incomplete variant option metadata: inconsistent Material values/);
});

test('image-only continuation rows do not appear in the emitted variant footprint',()=>{
  const text=catalogueText.replace('Cost per item','Cost per item,Image Src')
    .replace('001,10.00,5.00','001,10.00,5.00,')
    .replace('002,20.00,8.00','002,20.00,8.00,')
    .replace('shirt,Everyday shirt,Size,M,002,20.00,8.00,','shirt,Everyday shirt,Size,M,002,20.00,8.00,\nshirt,Everyday shirt,,,,,,https://example.invalid/image.jpg');
  const catalogue=parseCSV(text),supplier=parseCSV(supplierText);
  const report=scan(catalogue,supplier,0,1,30,'price');
  const pair=prepareExports(catalogue,catalogue,report,new Set([0]));
  assert.equal(pair.footprint.length,2);
});

const recoveryManifest=()=>({schema:'safeprice-recovery-v1',version:1,operationId:'fixture-operation',
 update:{header:['Handle','Title','Option1 Name','Option1 Value','Variant SKU','Variant Price'],rows:[
 ['shirt','Everyday shirt','Size','S','001','12.00'],['shirt','Everyday shirt','Size','M','002','20.00']]},
 previous:{header:['Handle','Title','Option1 Name','Option1 Value','Variant SKU','Variant Price'],rows:[
 ['shirt','Everyday shirt','Size','S','001','10.00'],['shirt','Everyday shirt','Size','M','002','20.00']]}
});
const currentAfterImport=()=>parseCSV('Handle,Title,Option1 Name,Option1 Value,Variant SKU,Variant Price,Cost per item\nshirt,Everyday shirt,Size,S,001,12.00,5.00\nshirt,Everyday shirt,Size,M,002,20.00,8.00\n');
test('recovery restores only values still matching the expected post-update state',()=>{
 const result=prepareRecovery(currentAfterImport(),recoveryManifest());
 assert.equal(result.summary.restoreVariantRows,1);assert.equal(result.summary.carriedVariantRows,1);assert.equal(result.summary.productsBlocked,0);
 assert.deepEqual(result.file.rows,[['shirt','Everyday shirt','Size','S','001','10.00'],['shirt','Everyday shirt','Size','M','002','20.00']]);
});
test('recovery treats already-original values as no-ops and does not emit a file',()=>{
 const current=parseCSV('Handle,Title,Option1 Name,Option1 Value,Variant SKU,Variant Price\nshirt,Everyday shirt,Size,S,001,10.00\nshirt,Everyday shirt,Size,M,002,20.00\n');
 const result=prepareRecovery(current,recoveryManifest());assert.equal(result.summary.productsAlreadyOriginal,1);assert.equal(result.summary.restoreVariantRows,0);assert.equal(result.file.rows.length,0);
});
test('recovery blocks the whole product when a target has a later third value',()=>{
 const current=parseCSV('Handle,Title,Option1 Name,Option1 Value,Variant SKU,Variant Price\nshirt,Everyday shirt,Size,S,001,13.00\nshirt,Everyday shirt,Size,M,002,20.00\n');
 const result=prepareRecovery(current,recoveryManifest());assert.equal(result.summary.productsBlocked,1);assert.equal(result.file.rows.length,0);assert.match(result.conflicts[0].reason,/later change/);
});
test('recovery blocks a product when a new sibling variant appears',()=>{
 const current=parseCSV('Handle,Title,Option1 Name,Option1 Value,Variant SKU,Variant Price\nshirt,Everyday shirt,Size,S,001,12.00\nshirt,Everyday shirt,Size,M,002,20.00\nshirt,Everyday shirt,Size,L,003,25.00\n');
 const result=prepareRecovery(current,recoveryManifest());assert.equal(result.summary.productsBlocked,1);assert.equal(result.file.rows.length,0);assert.match(result.conflicts[0].reason,/Variant set changed/);
});
test('recovery rejects edited or unsupported manifests',()=>assert.throws(()=>prepareRecovery(currentAfterImport(),{...recoveryManifest(),schema:'other'}),/manifest or current catalogue is invalid/));
