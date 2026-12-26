import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {extractSheet,detectHeader} from '../public/supplier.js';

// Exercise the exact bundled browser parser without a dependency or network lookup.
// Its self-contained UMD bundle exports CommonJS when these arguments are present.
const vendor=await readFile(new URL('../public/vendor/exceljs.min.js',import.meta.url),'utf8');
const commonJS={exports:{}};
new Function('module','exports',vendor)(commonJS,commonJS.exports);
const ExcelJS=commonJS.exports;

for(const [file,heading,sku,price] of [
 ['01-northline-supplier.xlsx','New Selling Price (USD)','NL-JKT-S-SGE','12.9'],
 ['02-harbor-supplier.xlsx','Wholesale Cost (USD)','HH-THR-SND','19.2']
]){
 test('independent namespace-prefixed workbook: '+file,async()=>{
  const book=new ExcelJS.Workbook();
  await book.xlsx.load(await readFile(new URL('./fixtures/supplier-xlsx/'+file,import.meta.url)));
  assert.equal(book.worksheets.length,1);
  const sheet=book.worksheets[0];
  assert.equal(sheet.name,'Price List');
  assert.equal(detectHeader(sheet),1);
  const data=extractSheet(sheet,1);
  assert.equal(data.rows.length,8);
  assert.deepEqual(data.header,['Item Code','Product Name',heading,'Currency','Line']);
  assert.equal(data.rows[0][0],sku);
  assert.equal(data.rows[0][2],price);
  assert.deepEqual(data.issues[0],[]);
  assert.deepEqual(data.numeric[0],[2,4]);
 });
}

test('default namespace roundtrip: preserve text and formatted SKU zeros, reject formula values',async()=>{
 const source=new ExcelJS.Workbook();
 const sheet=source.addWorksheet('Prices');
 sheet.addRow(['SKU','Price']);
 sheet.addRow(['001',12.90]);
 sheet.addRow([2,{formula:'10+2',result:12}]);
 sheet.getCell('A3').numFmt='000';
 const book=new ExcelJS.Workbook();
 await book.xlsx.load(await source.xlsx.writeBuffer());
 const data=extractSheet(book.worksheets[0],1);
 assert.deepEqual(data.rows,[['001','12.9'],['002','']]);
 assert.deepEqual(data.issues,[[],[1]]);
});
