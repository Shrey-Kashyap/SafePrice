import test from 'node:test';
import assert from 'node:assert/strict';
import {SAMPLES,sample,sampleReport,challengeQuestions} from '../public/samples.js';
import {parseCSV} from '../public/engine.js';
import {prepareExports} from '../public/export-safety.js';

test('each sample has supported headers, clear target, expected statuses and focused exports',()=>{
 for(const [key,fixture] of Object.entries(SAMPLES)){
  const {catalog,report}=sampleReport(key);
  assert.deepEqual(report.results.map(r=>r.status),key==='risks'?['review','review','ready','ready','blocked']:['ready','ready','ready','ready']);
  assert.deepEqual(parseCSV(fixture.supplier).header,['SKU','Price']);
  const approved=new Set(report.results.filter(x=>x.status==='ready').map(x=>x.id));
  const {update,rollback}=prepareExports(catalog,catalog,report,approved);
  assert.equal(update.header.at(-1),key==='cost'?'Cost per item':'Variant Price');
  assert.equal(update.header.length,5);
  assert.equal(update.rows.length,key==='risks'?2:4);
  assert.equal(rollback.rows.length,update.rows.length);
  if(key==='markup')assert.equal(update.rows[0].at(-1),'135.00');
  if(key==='cost'){assert.equal(update.rows[0].at(-1),'74.00');assert.equal(rollback.rows[0].at(-1),'70.00');}
 }
 assert.throws(()=>sample('private'));
});
test('risk challenge decisions exercise the same review, match and fresh-export checks',()=>{
 const questions=challengeQuestions();
 assert.deepEqual(questions.map(q=>q.id),['price','sku','snapshot']);
 for(const q of questions)assert.equal(q.options.filter(o=>o.correct).length,1);
 assert.match(questions[0].explanation,/90%/);
 assert.match(questions[1].explanation,/blocked/);
 assert.match(questions[2].explanation,/49.00.*45.00/);
});
