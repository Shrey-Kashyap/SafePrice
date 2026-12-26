import test from 'node:test';import assert from 'node:assert/strict';import {maxStep,resolveStep} from '../public/workflow.js';
test('empty workspace cannot skip upload',()=>{assert.equal(maxStep({}),1);assert.equal(resolveStep(2,{}),null);});
test('loaded inputs unlock mapping only',()=>{assert.equal(maxStep({hasFiles:true}),2);});
test('review without changes cannot export',()=>{assert.equal(maxStep({hasFiles:true,hasReport:true,selectedCount:0}),3);});
test('selected changes unlock export',()=>{assert.equal(resolveStep(4,{hasFiles:true,hasReport:true,selectedCount:2}),4);});
test('invalidated report returns to mapping',()=>{assert.equal(resolveStep(3,{hasFiles:true,hasReport:false}),null);});

test('next action messaging distinguishes missing files, review, freshness, acknowledgement, and import outcome',async()=>{
 const {nextActions}=await import('../public/workflow.js');
 assert.match(nextActions({}).uploadNext,/both files/);
 assert.match(nextActions({hasCatalog:true}).uploadNext,/supplier/);
 assert.match(nextActions({coreReady:true,hasSupplier:true}).mappingNext,/different/);
 assert.match(nextActions({hasReport:true,selectedCount:0,review:1}).reviewNext,/flagged/);
 assert.match(nextActions({hasReport:true,selectedCount:2,blocked:1}).reviewNext,/2 selected.*1 blocked/);
 assert.match(nextActions({}).exportNext,/fresh/);
 assert.match(nextActions({hasFresh:true}).exportNext,/acknowledge/);
 assert.match(nextActions({hasFresh:true,confirmed:true,canExport:false}).exportNext,/access/);
 assert.match(nextActions({hasFresh:true,confirmed:true,canExport:true}).exportNext,/Ready to download/);
 assert.match(nextActions({downloaded:true}).exportNext,/neither file has been imported/i);
});
