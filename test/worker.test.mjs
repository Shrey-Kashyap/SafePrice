import test from 'node:test';import assert from 'node:assert/strict';import app from '../dist/server/index.js';
const entries=new Map();const env={DB:{prepare(sql){return{bind(user,id){return{async first(){return entries.has(user)?{request_id:entries.get(user)}:null},async run(){if(!entries.has(user))entries.set(user,id)}}}}}}};
const origin='https://example.test',id='01234567-0123-4123-8123-012345678901',id2='01234567-0123-4123-8123-012345678902';
const claim=(user,requestId,site=origin)=>app.fetch(new Request(origin+'/api/export/claim',{method:'POST',headers:{'content-type':'application/json','origin':site,...(user?{'oai-authenticated-user-id':user}:{})},body:JSON.stringify({requestId})}),env);
test('anonymous cannot claim',async()=>assert.equal((await claim(null,id)).status,401));
test('cross-origin rejected',async()=>assert.equal((await claim('a',id,'https://other.test')).status,403));
test('one claim per user; same request retries safely',async()=>{assert.equal((await claim('a',id)).status,200);assert.equal((await claim('a',id)).status,200);assert.equal((await claim('a',id2)).status,409);assert.equal((await claim('b',id2)).status,200)});
test('checkout disabled',async()=>assert.equal((await app.fetch(new Request(origin+'/api/checkout'),env)).status,503));
test('serves page',async()=>assert.equal((await app.fetch(new Request(origin),env)).status,200));
