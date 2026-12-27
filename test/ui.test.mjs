import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {tabFromHash,nextTab} from '../public/ui.js';
test('navigation resolves direct links and legal aliases without accepting unknown tabs',()=>{
 const keys=['workspace','templates','tutorial','privacy'];
 assert.equal(tabFromHash('#pricing',keys),'workspace');
 assert.equal(tabFromHash('#terms',keys,{terms:'privacy'}),'privacy');
 assert.equal(tabFromHash('#unknown',keys),'workspace');
});
test('tab keyboard navigation supports arrows, wrapping, Home and End',()=>{
 const keys=['workspace','templates','tutorial','privacy'];
 assert.equal(nextTab(keys,'workspace','ArrowLeft'),'privacy');
 assert.equal(nextTab(keys,'privacy','ArrowDown'),'workspace');
 assert.equal(nextTab(keys,'tutorial','Home'),'workspace');
 assert.equal(nextTab(keys,'workspace','End'),'privacy');
 assert.equal(nextTab(keys,'workspace','Tab'),null);
});
test('production HTML has unique IDs and valid tab/dialog targets on both pages',()=>{
 for(const file of ['index.html','admin.html']){
  const html=readFileSync('dist/cloudflare/'+file,'utf8');
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
  assert.equal(new Set(ids).size,ids.length,file+' duplicate DOM ID');
  for(const [,target] of html.matchAll(/(?:aria-controls|aria-labelledby|data-dialog)="([^"]+)"/g))for(const id of target.split(' '))assert.ok(ids.includes(id),file+' missing '+id);
  assert.match(html,/role="tablist"/);
  assert.match(html,/<dialog\b/);
 }
});
