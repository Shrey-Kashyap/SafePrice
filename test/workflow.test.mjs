import test from 'node:test';import assert from 'node:assert/strict';import {maxStep,resolveStep} from '../public/workflow.js';
test('empty workspace cannot skip upload',()=>{assert.equal(maxStep({}),1);assert.equal(resolveStep(2,{}),null);});
test('loaded inputs unlock mapping only',()=>{assert.equal(maxStep({hasFiles:true}),2);});
test('review without changes cannot export',()=>{assert.equal(maxStep({hasFiles:true,hasReport:true,selectedCount:0}),3);});
test('selected changes unlock export',()=>{assert.equal(resolveStep(4,{hasFiles:true,hasReport:true,selectedCount:2}),4);});
test('invalidated report returns to mapping',()=>{assert.equal(resolveStep(3,{hasFiles:true,hasReport:false}),null);});
