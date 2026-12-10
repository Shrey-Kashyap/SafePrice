import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import {extractSheet,normalizePrice} from '../public/supplier.js';
import {parseCSV,scan} from '../public/engine.js';
test('actual XLSX round trip: sheets, non-first header, zero-padded codes and formulas',async()=>{
 const book=new ExcelJS.Workbook();book.addWorksheet('Cover');const s=book.addWorksheet('Prices');s.addRow(['Supplier report']);s.addRow(['Item Code','Retail Price']);s.addRow([1,49.99]);s.getCell('A3').numFmt='000';s.addRow(['002',{formula:'20+10',result:30}]);const b=new ExcelJS.Workbook();await b.xlsx.load(await book.xlsx.writeBuffer());const data=extractSheet(b.getWorksheet('Prices'),2);assert.deepEqual(data.rows,[['001','49.99'],['002','']]);const r=scan(parseCSV('Handle,SKU,Price\na,001,50\nb,002,20'),data,0,1);assert.deepEqual(r.results.map(x=>x.status),['ready','blocked']);
});
test('merged cells blocked',()=>{const b=new ExcelJS.Workbook(),s=b.addWorksheet('Sheet');s.addRow(['SKU','Price']);s.addRow(['001',20]);s.addRow(['002',30]);s.mergeCells('A2:A3');assert.deepEqual(extractSheet(s,1).issues,[[0],[0]])});
test('strict price format normalization',()=>{assert.equal(normalizePrice('€ 1.234,56','eu','€'),'1234.56');assert.equal(normalizePrice('$1,234.56','us','$'),'1234.56');assert.equal(normalizePrice('12.34','eu'),'INVALID');assert.equal(normalizePrice('1,2,3','us'),'1,2,3')});
import {detectHeader,withMarkup} from '../public/supplier.js';
test('detect header below report title',()=>{const b=new ExcelJS.Workbook(),s=b.addWorksheet('Sheet');s.addRow(['Report']);s.addRow(['Item Code','Retail Price']);s.addRow(['001',20]);assert.equal(detectHeader(s),2)});
test('markup uses exact cents and rounds half up',()=>{assert.equal(withMarkup('10.01','50'),'15.02');assert.equal(withMarkup('20','25'),'25.00');assert.equal(withMarkup('12.345','20'),'INVALID')});
