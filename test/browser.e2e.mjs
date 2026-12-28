// Test the built Cloudflare UI in a real headless Chromium against a local fixture server.
// API behavior and authorization are independently exercised by SQLite-backed integration tests.
import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdir,readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import worker from '../worker/cloudflare.js';

// Each shard runs in its own Node process with an isolated fixture server and
// Chromium instance. Tests remain unchanged and are distributed deterministically.
const browserShardCount = Number(process.env.SAFEPRICE_BROWSER_SHARDS || 1);
const browserShardIndex = Number(process.env.SAFEPRICE_BROWSER_SHARD || 0);
if (!Number.isInteger(browserShardCount) || browserShardCount < 1 ||
    !Number.isInteger(browserShardIndex) || browserShardIndex < 0 ||
    browserShardIndex >= browserShardCount) {
 throw new Error('Invalid SAFEPRICE_BROWSER_SHARDS / SAFEPRICE_BROWSER_SHARD configuration');
}
let browserTestSequence = 0;
const browserTest = (name, fn) => {
 const index = browserTestSequence++;
 if (index % browserShardCount === browserShardIndex) test(name, fn);
};
const root=resolve('dist/cloudflare'), now=Date.now();
let server,browser,base;
const result={
 overview:{sessions:10,avg_observed_seconds:54},
 volume:{unmatched:3,duplicates:1,avg_ms:17},events:[{event:'scan_complete',mode:'real',total:4,sessions:3},{event:'export_update',mode:'sample',total:2,sessions:2}],
 funnel:[{event:'page_view',sessions:10},{event:'scan_complete',sessions:3}],
 acquisition:[{source:'reddit',campaign:'reddit',device:'mobile',sessions:3}],
 issues:[{event:'upload_error',code:'parse',total:2,sessions:1}],blockers:[{stage:'export',reason:'fresh_catalog_missing',total:1,sessions:1}],attempts:[{mode:'real',action:'upload_catalog',total:1,sessions:1}],failures:[{mode:'real',action:'upload_supplier',code:'parse',total:1,sessions:1}],recoveries:[{mode:'real',stage:'review',action:'scan',total:1,sessions:1}],findings:[{severity:'blocked',reason:'duplicate_sku',rows:2,scans:1,sessions:1}],abandonment:[{stage:'map',sessions:2}],
 activity:[{id:'test-session',started_at:now,last_seen:now,source:'reddit',events:2}],
 importOutcomes:[],feedback:[{id:'d69815f3-8959-4d46-afbe-07c7b5745c17',category:'feature',message:'Please support additional supplier formats.',reply_email:'fixture@example.test',created_at:now,status:'pending',attempts:0},{id:'69dde29a-65b2-490c-88bb-1e9d785572b4',category:'general',message:'Anonymous feedback',reply_email:null,created_at:now,status:'sent',attempts:1}]
};
const mime={'.svg':'image/svg+xml','.html':'text/html','.js':'text/javascript','.css':'text/css'};
const json=(res,data)=>{res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify(data));};
before(async()=>{
 const productionResponse=await worker.fetch(new Request('https://safeprice.retailops.workers.dev/'),{ASSETS:{fetch:async()=>new Response('fixture')}});
 const csp=productionResponse.headers.get('content-security-policy');
 assert.ok(csp);
 server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/api/account')return json(res,{signedIn:false,freeExport:true,checkoutEnabled:false,authEnabled:true,betaOne:true,admin:false,insightsAvailable:true});
  if(url.pathname==='/api/policy')return json(res,{version:1,privacy:{spreadsheetProcessing:'browser-only',rawSpreadsheetUploads:false,spreadsheetValuesInTelemetry:false},limits:{catalogueRows:250000,supplierRows:100000,recoveryRows:100000,recoveryFileBytes:10485760},workflow:{freshCatalogueRequired:true,explicitExportConfirmation:true,recoveryMode:'local-compare-only'},capabilities:{priceUpdates:true,costUpdates:true,recovery:true}});
  if(url.pathname==='/api/admin/summary')return json(res,result);
  if(url.pathname==='/api/admin/session')return json(res,{events:[{occurred_at:now,event:'scan_complete',mode:'sample',details:'{}'}]});
  if(url.pathname==='/api/insights/feedback')return json(res,{saved:true,delivery:'sent'});
  if(url.pathname==='/api/admin/retry-feedback')return json(res,{ok:true});
  if(url.pathname==='/api/export/claim')return json(res,{granted:true,betaOne:true});
  if(url.pathname==='/api/insights/events')return json(res,{ok:true});
  if(url.pathname.startsWith('/api/')){res.writeHead(404,{'content-type':'application/json'});return res.end(JSON.stringify({error:'Unmocked API endpoint in browser fixture'}));}
  const pathname=url.pathname==='/'?'/index.html':url.pathname==='/admin'?'/admin.html':url.pathname;
  const file=resolve(root,'.'+pathname);
  if(!file.startsWith(root+'/')){res.writeHead(403);return res.end();}
  try{const data=await readFile(file);res.writeHead(200,{'content-type':mime[extname(file)]??'application/octet-stream','content-security-policy':csp,'referrer-policy':productionResponse.headers.get('referrer-policy'),'x-content-type-options':'nosniff'});res.end(data);}catch{res.writeHead(404);res.end('Not found');}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));base='http://127.0.0.1:'+server.address().port;
 const executablePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||['/usr/bin/chromium','/usr/bin/google-chrome','/usr/bin/google-chrome-stable'].find(path=>existsSync(path)&&spawnSync(path,['--version'],{stdio:'ignore'}).status===0);
 browser=await chromium.launch({headless:true,executablePath,args:['--no-sandbox']});
});
after(async()=>{await browser?.close();await new Promise(resolve=>server?.close(resolve));});
const visible=async locator=>{await locator.waitFor({state:'visible'});assert.ok(await locator.isVisible());};
const hidden=async locator=>{await locator.waitFor({state:'hidden'});assert.equal(await locator.isVisible(),false);};
const enabled=async locator=>{assert.equal(await locator.isEnabled(),true);};
async function gotoReady(page,url=base){await page.goto(url);await page.waitForFunction(()=>window.__SAFEPRICE_WORKSPACE_READY__===true,null,{timeout:10000});}
async function withPage(width,height,fn){
 const context=await browser.newContext({viewport:{width,height},acceptDownloads:true,reducedMotion:'reduce'});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 try{await fn(page);assert.deepEqual(errors,[]);}finally{await context.close();}
}
async function checkWidth(page){const sizes=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,content:document.documentElement.scrollWidth}));assert.ok(sizes.content<=sizes.viewport+1,JSON.stringify(sizes));}
browserTest('desktop: focused workspace tabs, keyboard navigation, dialogs and feedback',async()=>withPage(1366,900,async page=>{
 await gotoReady(page);await visible(page.locator('sp-header .app-header'));await visible(page.locator('sp-sidebar .sidebar'));await visible(page.locator('sp-workspace-view #view-workspace'));for(const selector of ['sp-samples-view #view-templates','sp-tutorial-view #view-tutorial','sp-privacy-view #view-privacy'])assert.equal(await page.locator(selector).count(),1,selector+' should be mounted by Angular even while its tab is inactive');await page.waitForFunction(()=>Boolean(window.__SAFEPRICE_BOOTSTRAP__));await visible(page.locator('#headerSignIn'));await hidden(page.locator('#uploadDialog'));await hidden(page.locator('#uploadStage'));
 await hidden(page.locator('#workbench'));
 await visible(page.locator('#taskPrompt'));await page.locator('[data-task-skip]').click();await hidden(page.locator('#taskPrompt'));
 assert.equal(await page.locator('#nav-pricing, #view-pricing, #buy, .future-plan').count(),0);await hidden(page.locator('#view-privacy'));
 await page.locator('#analyticsDecline').click();await hidden(page.locator('#analyticsChoice'));
 await page.locator('#nav-tutorial').click();await visible(page.locator('#view-tutorial'));await hidden(page.locator('#view-workspace'));
 await page.locator('#nav-tutorial').press('ArrowRight');await visible(page.locator('#view-privacy'));
 await page.getByRole('tab',{name:'Privacy'}).press('Home');await visible(page.locator('#view-workspace'));
 await visible(page.locator('#feedbackLauncher'));await page.locator('#feedbackLauncher').click();await visible(page.locator('#feedback'));await page.locator('#feedback [data-close]').click();await hidden(page.locator('#feedback'));await page.locator('#feedbackNav').click();await visible(page.locator('#feedback'));await page.locator('#feedbackMessage').fill('A synthetic beta test suggestion.');
 await page.locator('#feedbackSubmit').click();
 await page.waitForFunction(()=>document.getElementById('feedbackStatus').textContent.includes('Feedback saved'));
 await page.keyboard.press('Escape');await hidden(page.locator('#feedback'));assert.equal(await page.evaluate(()=>document.activeElement.id),'feedbackNav');await checkWidth(page);
 if(process.env.SAFEPRICE_SCREENSHOTS)await page.screenshot({path:process.env.SAFEPRICE_SCREENSHOTS+'/workspace-desktop.png'});
}));
browserTest('mobile landing: optional task prompt fits a narrow viewport',async()=>withPage(320,780,async page=>{
 await gotoReady(page);await visible(page.locator('#taskPrompt'));await checkWidth(page);
 for(const selector of ['[data-task-intent="price"]','[data-task-intent="cost"]','[data-task-skip]']){const box=await page.locator(selector).boundingBox();assert.ok(box.height>=44,selector+' target height '+box.height);}
 await page.locator('[data-task-skip]').click();await hidden(page.locator('#taskPrompt'));
 await page.locator('#showQuickStart').click();
 await visible(page.locator('#taskPrompt'));
 await page.locator('[data-task-intent="cost"]').click();
 await visible(page.locator('#uploadDialog'));await visible(page.locator('#uploadStage'));await checkWidth(page);
 assert.equal(await page.locator('#target').inputValue(),'cost');
}));
for(const [intent,target] of [['price','price'],['cost','cost']]){
 browserTest('task chooser: '+intent+' opens the configured upload directly',async()=>withPage(390,844,async page=>{
  await gotoReady(page);await page.locator('[data-task-intent="'+intent+'"]').click();
  await visible(page.locator('#uploadDialog'));assert.equal(await page.locator('#target').inputValue(),target);
  assert.match(await page.locator('#uploadDialogTitle').textContent(),/Your files/);
 }));
}
browserTest('quick start dismissal survives reload and cost samples stay separate',async()=>withPage(390,844,async page=>{
 await gotoReady(page);
 await page.locator('[data-task-skip]').click();
 await gotoReady(page);
 await hidden(page.locator('#taskPrompt'));
 await page.locator('#showQuickStart').click();
 await page.locator('[data-task-intent="cost"]').click();
 await visible(page.locator('#uploadDialog'));
 await page.keyboard.press('Escape');await page.locator('#workspaceDemo').click();
 await visible(page.locator('#report'));
 assert.equal(await page.locator('#fileSource').textContent(),'Sample');
 assert.equal(await page.locator('#target').inputValue(),'cost');
 await page.locator('#exitSample').click();
 await visible(page.locator('#uploadDialog'));
 assert.equal(await page.locator('#fileSource').textContent(),'Your files');
 await hidden(page.locator('#report'));
 assert.equal(await page.locator('#target').inputValue(),'cost');
 await page.keyboard.press('Escape');await page.locator('#workspaceDemo').click();
 await visible(page.locator('#report'));
 assert.equal(await page.locator('#target').inputValue(),'cost');
 assert.equal(await page.locator('#fileSource').textContent(),'Sample');
}));
browserTest('switching the quick start target protects a completed review and keeps the files',async()=>withPage(820,940,async page=>{
 await gotoReady(page);
 await page.locator('#startCheck').click();
 const {sample}=await import('../public/samples.js');const fixture=sample('cost');
 await page.locator('#catalog').setInputFiles({name:'catalogue.csv',mimeType:'text/csv',buffer:Buffer.from(fixture.catalogue)});
 await page.locator('#supplier').setInputFiles({name:'supplier.csv',mimeType:'text/csv',buffer:Buffer.from(fixture.supplier)});
 await page.locator('#toMap').click();await page.locator('#scan').click();await visible(page.locator('#report'));
 await page.locator('.brand').click();await visible(page.locator('#landing'));
 await page.locator('[data-task-intent="cost"]').click();await visible(page.locator('#confirmDialog'));
 await page.locator('#confirmDialog [data-close]').filter({hasText:'Cancel'}).click();await hidden(page.locator('#confirmDialog'));
 assert.equal(await page.locator('#target').inputValue(),'price');
 assert.ok(await page.locator('[data-step="3"]').isEnabled());
 await page.locator('[data-task-intent="cost"]').click();await visible(page.locator('#confirmDialog'));
 await page.locator('#confirmAction').click();await visible(page.locator('#uploadDialog'));
 assert.equal(await page.locator('#target').inputValue(),'cost');
 await visible(page.locator('#catalogState.loaded'));await visible(page.locator('#supplierState.loaded'));
 assert.ok(await page.locator('[data-step="3"]').isDisabled());
 await page.locator('#toMap').click();await visible(page.locator('#mapStage'));
 assert.equal(await page.locator('#target').inputValue(),'cost');
}));
browserTest('navigation opens the quick guide',async()=>withPage(390,844,async page=>{
 await gotoReady(page);await page.locator('#nav-tutorial').click();
 await visible(page.locator('#view-tutorial'));await hidden(page.locator('#uploadDialog'));
}));
browserTest('primary upload action and secondary replace-files action open the upload dialog accessibly',async()=>withPage(390,844,async page=>{
 await gotoReady(page);await page.locator('#analyticsDecline').click();
 await page.locator('#startCheck').click();await visible(page.locator('#uploadDialog'));await visible(page.locator('#catalog'));
 await page.locator('[data-upload-close]').click();await hidden(page.locator('#uploadDialog'));
 await hidden(page.locator('#openUploadDialog'));await visible(page.locator('#uploadResume #resumeUpload'));
 await visible(page.locator('#uploadResume #workspaceDemo'));await hidden(page.locator('#resumeFiles'));
 assert.equal(await page.evaluate(()=>document.activeElement.id),'resumeUpload');
 await page.locator('#resumeUpload').click();await visible(page.locator('#uploadDialog'));
 await page.locator('[data-upload-close]').click();await hidden(page.locator('#uploadDialog'));
 await page.locator('[data-step="1"]').click();await visible(page.locator('#uploadDialog'));
 const catalogue='Handle,Title,Variant SKU,Variant Price\nitem-one,Test item,001,10.00\n';
 const supplier='SKU,New Price\n001,12.00\n';
 await page.locator('#catalog').setInputFiles({name:'catalogue.csv',mimeType:'text/csv',buffer:Buffer.from(catalogue)});
 await page.waitForFunction(()=>document.getElementById('catalogState').classList.contains('loaded'));
 await page.locator('#supplier').setInputFiles({name:'supplier.csv',mimeType:'text/csv',buffer:Buffer.from(supplier)});
 await page.waitForFunction(()=>document.getElementById('supplierState').classList.contains('loaded'));
 await enabled(page.locator('#toMap'));
 assert.match(await page.locator('#catalogState').textContent(),/row/);
 await page.locator('#toMap').click();await hidden(page.locator('#uploadDialog'));await visible(page.locator('#mapStage'));
 await visible(page.locator('#openUploadDialog'));assert.equal(await page.locator('#openUploadDialog').innerText(),'Replace files');
 assert.ok(await page.locator('#openUploadDialog').evaluate(el=>el.classList.contains('secondary')));
 await page.locator('#openUploadDialog').click();await visible(page.locator('#uploadDialog'));
 await page.keyboard.press('Escape');await visible(page.locator('#mapStage'));
}));
browserTest('upload cards accept dropped CSV files and show completion state',async()=>withPage(390,844,async page=>{
 await gotoReady(page);await page.locator('#analyticsDecline').click();await page.locator('#startCheck').click();
 const catalogue='Handle,Title,Variant SKU,Variant Price\nitem-one,Test item,001,10.00\n';
 const supplier='SKU,New Price\n001,12.00\n';
 for(const [id,name,contents] of [['catalog','catalogue.csv',catalogue],['supplier','supplier.csv',supplier]]){
  await page.locator('#'+id).evaluate((input,{name,contents})=>{
   const card=input.closest('.upload-card'),data=new DataTransfer();data.items.add(new File([contents],name,{type:'text/csv'}));
   for(const type of ['dragenter','dragover'])card.dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer:data}));
   if(!card.classList.contains('is-dragover'))throw Error('Drop target did not highlight');
   card.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:data}));
  },{name,contents});
  await page.waitForFunction(id=>document.getElementById(id+'State').classList.contains('loaded'),id);
  assert.equal(await page.locator('#'+id).evaluate(el=>el.closest('.upload-card').classList.contains('upload-complete')),true);
  assert.equal(await page.locator('#'+id).evaluate(el=>el.closest('.upload-card').classList.contains('is-dragover')),false);
 }
 await enabled(page.locator('#toMap'));await checkWidth(page);
}));
browserTest('sample review, mapping dialogs, safety acknowledgement, update and rollback downloads',async()=>withPage(1366,900,async page=>{
 await gotoReady(page);await visible(page.locator('#headerSignIn'));await page.locator('#analyticsDecline').click();
 await page.locator('#demo').click();await visible(page.locator('#report'));await visible(page.locator('#sampleBadge'));
 await page.waitForFunction(()=>[1,2,3].every(n=>document.querySelector('[data-step="'+n+'"]').classList.contains('complete')));
 await page.locator('[data-back="2"]').click();await visible(page.locator('#mapStage'));
 await page.locator('[data-dialog="advancedDialog"]').click();await visible(page.locator('#advancedDialog'));await page.locator('#closeAdvancedSettings').click();
 await page.locator('[data-dialog="mappingDialog"]').click();await visible(page.locator('#mappingDialog'));await page.locator('#templateName').fill('Synthetic supplier');await page.locator('#saveTemplate').click();await page.waitForFunction(()=>document.getElementById('mappingStatus').textContent.includes('Mapping saved'));await page.keyboard.press('Escape');
 await page.locator('[data-dialog="previewDialog"]').click();await visible(page.locator('#previewDialog table'));await page.keyboard.press('Escape');
 await page.locator('#scan').click();await visible(page.locator('#scanProgress'));await hidden(page.locator('#scanProgress'));await visible(page.locator('#report'));assert.ok(await page.locator('#rows tr.risk-reveal').count()>0);
 const noOverlap=await page.evaluate(()=>document.querySelector('.app-nav').getBoundingClientRect().right<=document.querySelector('#workbench').getBoundingClientRect().left);assert.ok(noOverlap);
 if(process.env.SAFEPRICE_SCREENSHOTS)await page.screenshot({path:process.env.SAFEPRICE_SCREENSHOTS+'/review-desktop.png'});
 await page.locator('#toExport').click();await visible(page.locator('#exportStage'));assert.equal(await page.locator('#download').isEnabled(),false);
 await page.locator('#confirm').check();await enabled(page.locator('#download'));assert.match(await page.locator('[data-step="4"]').getAttribute('class'),/complete/);
 const download=page.waitForEvent('download');await page.locator('#download').click();assert.match((await download).suggestedFilename(),/^SAMPLE-safeprice\.csv$/);
 const rollback=page.waitForEvent('download');await page.locator('#rollback').click();assert.match((await rollback).suggestedFilename(),/^SAMPLE-previous-values\.csv$/);
 await page.locator('#clear').click();await visible(page.locator('#confirmDialog'));await page.locator('#confirmDialog [data-close]').filter({hasText:'Cancel'}).click();await hidden(page.locator('#confirmDialog'));await visible(page.locator('#exportStage'));
}));
browserTest('mobile: tabs reachable, independent dialog, no document overflow, workspace stays intact',async()=>withPage(390,844,async page=>{
 await page.goto(base+'/#tutorial');await visible(page.locator('#view-tutorial'));await checkWidth(page);
 await page.locator('#tutorialNext').click();assert.equal(await page.locator('#tutorialProgress').textContent(),'Step 2 of 5');
 await page.locator('#tutorialDemo').click();await visible(page.locator('#report'));await checkWidth(page);
 await page.getByRole('tab',{name:'Privacy'}).click();await visible(page.locator('#view-privacy'));await checkWidth(page);
 await page.getByRole('tab',{name:'Workspace'}).click();await visible(page.locator('#report'));await checkWidth(page);
 if(process.env.SAFEPRICE_SCREENSHOTS)await page.screenshot({path:process.env.SAFEPRICE_SCREENSHOTS+'/review-mobile.png'});
 await hidden(page.locator('#feedbackLauncher'));await page.locator('#feedbackNav').click();await visible(page.locator('#feedback'));await checkWidth(page);await page.locator('#feedback [data-close]').click();
}));
browserTest('admin: separate overview, traffic, workflow, timeline modal and feedback filter',async()=>withPage(1366,900,async page=>{
 const pageErrors=[],adminResponses=[];page.on('pageerror',e=>pageErrors.push(String(e)));page.on('response',r=>{if(r.url().includes('/api/admin/summary'))adminResponses.push(r.status());});await page.goto(base+'/admin');await page.waitForFunction(()=>document.getElementById('status').textContent!=='Loading…',null,{timeout:5000}).catch(()=>{});const adminStatus=await page.locator('#status').textContent();assert.ok(adminStatus.startsWith('Updated'),'Admin failed to load: '+adminStatus+'; page errors: '+pageErrors.join(' | ')+'; summary HTTP: '+adminResponses.join(','));
 await visible(page.locator('#metrics'));await hidden(page.locator('#view-inbox'));assert.match(await page.locator('#metrics').textContent(),/Anonymous journeys/);
 await visible(page.locator('#funnel progress').first());await checkWidth(page);
 if(process.env.SAFEPRICE_SCREENSHOTS)await page.screenshot({path:process.env.SAFEPRICE_SCREENSHOTS+'/admin-desktop.png'});
 await page.getByRole('tab',{name:'Traffic'}).click();await visible(page.locator('#acquisition table'));await hidden(page.locator('#view-overview'));
 await page.getByRole('tab',{name:'Workflow'}).click();await visible(page.locator('#issues table'));
 await page.getByRole('tab',{name:'Sessions'}).click();await page.getByRole('button',{name:'View timeline'}).click();await visible(page.locator('#timelineDialog table'));await page.keyboard.press('Escape');await hidden(page.locator('#timelineDialog'));
 await page.getByRole('tab',{name:/Feedback/}).click();await visible(page.locator('#feedbackList .feedback-item').first());
 const exportAction=page.getByRole('button',{name:'Export for Sellbird'});
 await page.locator('#feedbackFilter').selectOption('general');
 assert.equal(await exportAction.count(),0);
 await page.locator('#feedbackFilter').selectOption('bug');await visible(page.locator('#feedbackList .empty-state'));await page.locator('#feedbackFilter').selectOption('feature');await visible(page.locator('#feedbackList .feedback-item'));
 const waiting=page.waitForEvent('download');
 await exportAction.click();
 const file=await waiting;
 assert.equal(file.suggestedFilename(),'safeprice-enquiry-d69815f3-8959-4d46-afbe-07c7b5745c17.json');
 assert.deepEqual(JSON.parse(await readFile(await file.path(),'utf8')),{
  schema:'safeprice-enquiry-v1',id:'d69815f3-8959-4d46-afbe-07c7b5745c17',category:'feature',
  email:'fixture@example.test',message:'Please support additional supplier formats.'
 });
}));
browserTest('admin mobile: all tabs, scrollable table, filter and modal fit',async()=>withPage(360,800,async page=>{
 await page.goto(base+'/admin#sessions');await visible(page.locator('#activity table'));await page.locator('#nav-workflow').click();await page.waitForFunction(()=>document.querySelector('#nav-workflow')?.getAttribute('aria-selected')==='true'&&!document.querySelector('#view-workflow')?.hidden);await visible(page.locator('#blockers'));await visible(page.locator('#attempts'));await visible(page.locator('#failures'));await visible(page.locator('#recoveries'));await visible(page.locator('#findings'));await checkWidth(page);await page.locator('#nav-sessions').click();await page.waitForFunction(()=>document.querySelector('#nav-sessions')?.getAttribute('aria-selected')==='true'&&!document.querySelector('#view-sessions')?.hidden);await visible(page.locator('#activity table'));
 await page.getByRole('button',{name:'View timeline'}).click();await visible(page.locator('#timelineDialog table'));await checkWidth(page);await page.keyboard.press('Escape');
 await page.locator('#nav-overview').click();await page.waitForFunction(()=>document.querySelector('#nav-overview')?.getAttribute('aria-selected')==='true'&&!document.querySelector('#view-overview')?.hidden);await visible(page.locator('#metrics'));await checkWidth(page);
 if(process.env.SAFEPRICE_SCREENSHOTS)await page.screenshot({path:process.env.SAFEPRICE_SCREENSHOTS+'/admin-mobile.png'});
}));

browserTest('real update download offers a consented self-reported import outcome survey',async()=>withPage(1280,850,async page=>{
 const events=[];page.on('request',r=>{if(r.url().endsWith('/api/insights/events')&&r.method()==='POST')events.push(r.postDataJSON());});
 const catalogue='Handle,Title,Option1 Name,Option1 Value,Variant SKU,Variant Price\nshirt,Shirt,Size,S,001,20.00\n';const supplier='SKU,Price\n001,21.00\n';const file=(name,contents)=>({name,mimeType:'text/csv',buffer:Buffer.from(contents)});
 await gotoReady(page);await visible(page.locator('#analyticsChoice'));await page.locator('#analyticsAccept').click();await page.locator('#startCheck').click();await visible(page.locator('#uploadDialog'));
 await page.locator('#catalog').setInputFiles(file('catalogue.csv',catalogue));await page.locator('#supplier').setInputFiles(file('supplier.csv',supplier));await page.waitForFunction(()=>!document.getElementById('toMap').disabled);
 await page.locator('#toMap').click();await page.locator('#scan').click();await visible(page.locator('#report'));await page.locator('#toExport').click();await visible(page.locator('#exportStage'));
 await page.locator('#freshFile').setInputFiles(file('fresh.csv',catalogue));await page.waitForFunction(()=>document.getElementById('freshStatus').textContent.includes('Snapshot matches'));
 await page.locator('#confirm').check();await enabled(page.locator('#download'));const download=page.waitForEvent('download');await page.locator('#download').click();assert.equal((await download).suggestedFilename(),'safeprice-updated.csv');
 await visible(page.locator('#importOutcome'));await page.locator('[data-import-tested="yes"]').click();await page.locator('[data-import-result="not_matched"]').click();await page.locator('#importReason').selectOption('missing_products');await enabled(page.locator('#submitImportOutcome'));await page.locator('#submitImportOutcome').click();await page.waitForFunction(()=>document.getElementById('importOutcomeStatus').textContent.includes('recorded'));
 assert.ok(events.some(e=>e.event==='import_outcome'&&e.mode==='real'&&e.details.tested==='yes'&&e.details.result==='not_matched'&&e.details.reason==='missing_products'));
}));
browserTest('uploaded catalogue: real workflow cannot export until the fresh catalogue matches',async()=>withPage(1280,850,async page=>{
 const tracked=[],outbound=[];page.on('request',r=>{outbound.push({url:r.url(),body:r.postData()||''});if(r.url().endsWith('/api/insights/events')&&r.method()==='POST'){try{tracked.push(r.postDataJSON());}catch{}}});
 const catalogue='Handle,Title,Option1 Name,Option1 Value,Variant SKU,Variant Price\nSP-PRIVACY-CANARY-HANDLE-7F4A9C,SP-PRIVACY-CANARY-TITLE-7F4A9C,Size,S,SP-PRIVACY-CANARY-SKU-7F4A9C,987654321.98\n';
 const supplier='SKU,Price\nSP-PRIVACY-CANARY-SKU-7F4A9C,987654322.99\n';
 const file=(name,contents)=>({name,mimeType:'text/csv',buffer:Buffer.from(contents)});
 await gotoReady(page);await visible(page.locator('#headerSignIn'));await page.locator('#analyticsAccept').click();await page.locator('#startCheck').click();await visible(page.locator('#uploadDialog'));
 await page.locator('#catalog').setInputFiles(file('SP-PRIVACY-CANARY-CATALOGUE-7F4A9C.csv',catalogue));await page.locator('#supplier').setInputFiles(file('SP-PRIVACY-CANARY-SUPPLIER-7F4A9C.csv',supplier));
 await page.waitForFunction(()=>!document.getElementById('toMap').disabled);
 await page.locator('#toMap').click();await visible(page.locator('#mapStage'));await page.locator('#scan').click();await visible(page.locator('#report'));await page.locator('#toExport').click();await visible(page.locator('#freshCard'));
 await page.locator('#confirm').check();assert.equal(await page.locator('#download').isEnabled(),false);
 await page.locator('#freshFile').setInputFiles(file('SP-PRIVACY-CANARY-STALE-7F4A9C.csv',catalogue.replace('987654321.98','987654320.98')));
 await page.waitForFunction(()=>document.getElementById('freshStatus').textContent!=='Awaiting fresh export');
 assert.equal(await page.locator('#download').isEnabled(),false);
 await page.locator('#freshFile').setInputFiles(file('SP-PRIVACY-CANARY-FRESH-7F4A9C.csv',catalogue));
 await page.waitForFunction(()=>document.getElementById('freshStatus').textContent.includes('Snapshot matches'));
 await page.locator('#confirm').check();await enabled(page.locator('#download'));
 const download=page.waitForEvent('download');await page.locator('#download').click();assert.equal((await download).suggestedFilename(),'safeprice-updated.csv');
 const has=(event,detail)=>tracked.some(e=>e.event===event&&(!detail||Object.entries(detail).every(([k,v])=>e.details?.[k]===v)));
 const waitForTracked=async predicate=>{const deadline=Date.now()+2500;while(!predicate()&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,10));assert.ok(predicate(),'expected analytics request did not arrive before timeout');};
 await waitForTracked(()=>has('export_update'));
 for(const [event,detail] of [['action_attempt',{action:'upload_catalog'}],['action_attempt',{action:'upload_supplier'}],['upload_ok',{kind:'catalog'}],['scan_complete',{target:'price'}],['stage_recovered',{stage:'review',action:'scan'}],['stage_blocked',{stage:'export',reason:'fresh_catalog_missing'}],['action_attempt',{action:'upload_fresh'}],['freshness_ok'],['stage_blocked',{stage:'export',reason:'confirmation_required'}],['stage_recovered',{stage:'export',action:'confirm'}],['action_attempt',{action:'download_update'}],['export_update']])assert.ok(has(event,detail),'missing telemetry event '+event+' '+JSON.stringify(detail));
 const stringValues=value=>typeof value==='string'?[value]:value&&typeof value==='object'?Object.values(value).flatMap(stringValues):[];
 const canaries=['SP-PRIVACY-CANARY-HANDLE-7F4A9C','SP-PRIVACY-CANARY-TITLE-7F4A9C','SP-PRIVACY-CANARY-SKU-7F4A9C','987654321.98','987654322.99','SP-PRIVACY-CANARY-CATALOGUE-7F4A9C.csv','SP-PRIVACY-CANARY-SUPPLIER-7F4A9C.csv','SP-PRIVACY-CANARY-STALE-7F4A9C.csv','SP-PRIVACY-CANARY-FRESH-7F4A9C.csv'];
 const payloadStrings=stringValues(tracked.map(e=>e.details));for(const forbidden of canaries)assert.equal(payloadStrings.some(value=>value.includes(forbidden)),false,'analytics must not contain '+forbidden);
 const collect=(value,out=[])=>{if(typeof value==='string')out.push(value);else if(Array.isArray(value))for(const item of value)collect(item,out);else if(value&&typeof value==='object')for(const item of Object.values(value))collect(item,out);return out;};
 const outboundValues=outbound.flatMap(request=>{const values=[request.url];if(!request.body)return values;try{values.push(...collect(JSON.parse(request.body)));}catch{values.push(request.body);}return values;});for(const forbidden of canaries)assert.equal(outboundValues.some(value=>value.includes(forbidden)),false,'spreadsheet content must not leave the browser: '+forbidden);
 assert.ok(outbound.some(request=>request.url.endsWith('/api/policy')),'the workspace must load the backend policy contract');

}));
browserTest('landing: deep link shows honest proof, sample report matches the preview, focused workbench and feedback',async()=>withPage(1366,900,async page=>{
 await page.goto(base+'/?utm_source=x&utm_campaign=x_safety#workspace');
 await visible(page.locator('#landing'));await visible(page.locator('#headerSignIn'));
 await hidden(page.locator('#landingAccess'));
 assert.doesNotMatch(await page.locator('body').innerText(),/free beta|sign in with google/i);
 assert.ok(await page.locator('#landingTitle').evaluate(el=>el.getBoundingClientRect().top>=0));
 if(process.env.SAFEPRICE_SCREENSHOTS)await page.screenshot({path:process.env.SAFEPRICE_SCREENSHOTS+'/landing-desktop.png'});
 await page.locator('#analyticsDecline').click();
 await page.locator('#startCheck').click();await hidden(page.locator('#landing'));await visible(page.locator('#uploadDialog'));await visible(page.locator('#uploadStage'));
 assert.equal(await page.evaluate(()=>document.activeElement.id),'catalog');
 await page.keyboard.press('Escape');await hidden(page.locator('#uploadDialog'));await page.locator('#workspaceDemo').click();await visible(page.locator('#report'));await visible(page.locator('#sampleBadge'));
 assert.deepEqual(await page.locator('#stats strong').allTextContents(),['2','2','1','0']);
 assert.match(await page.locator('#rows tr').filter({hasText:'001'}).textContent(),/129.*12.9.*Zero price or change beyond threshold/);
 await page.locator('#pilotFeedbackButton').click();await visible(page.locator('#feedback'));await page.keyboard.press('Escape');
 await checkWidth(page);
}));
browserTest('mobile landing: primary and sample actions visible, consent gates CTA analytics, sample remains sample',async()=>withPage(360,800,async page=>{
 const events=[];page.on('request',r=>{if(r.url().endsWith('/api/insights/events'))events.push(r.postDataJSON());});
 await page.goto(base+'/?utm_source=x&utm_campaign=x_safety');
 await visible(page.locator('#landing'));await visible(page.locator('#analyticsChoice'));await checkWidth(page);
 if(process.env.SAFEPRICE_SCREENSHOTS)await page.screenshot({path:process.env.SAFEPRICE_SCREENSHOTS+'/landing-mobile.png'});
 await page.locator('#analyticsAccept').click();
 await page.locator('#demo').click();await visible(page.locator('#sampleBadge'));
 await page.waitForFunction(()=>document.querySelector('#stats strong')?.textContent==='2');
 assert.ok(events.some(e=>e.event==='landing_demo_click'&&e.source==='x'&&e.campaign==='x_safety'&&e.mode==='unknown'));
 assert.ok(events.some(e=>e.event==='demo_start'&&e.mode==='sample'));
 assert.ok(!events.some(e=>e.event==='landing_upload_click'));
 await checkWidth(page);
}));
browserTest('landing flag off: no promise of unlimited free exports; declined analytics never tracks CTA',async()=>withPage(390,844,async page=>{
 const events=[];page.on('request',r=>{if(r.url().endsWith('/api/insights/events'))events.push(r.postDataJSON());});
 await page.route('**/api/account',r=>r.fulfill({json:{signedIn:false,freeExport:false,checkoutEnabled:false,authEnabled:true,betaOne:false,admin:false,insightsAvailable:true}}));
 await gotoReady(page);await visible(page.locator('#analyticsChoice'));assert.match(await page.locator('#landingAccess').textContent(),/Free preview/);
 await page.locator('#analyticsDecline').click();await page.locator('#demo').click();await visible(page.locator('#report'));
 assert.equal(events.length,0);
}));

for(const [width,height] of [[390,844],[1440,1000]]){
 browserTest('Spot the Risk landing action is prominent and accessible at '+width+'px',async()=>withPage(width,height,async page=>{
  await gotoReady(page);
  const action=page.locator('#challengeOpen');
  await visible(action);
  assert.equal((await action.innerText()).replace(/\s+/g,' ').trim(),'Spot the risk Can you catch the risky changes?');
  const box=await action.boundingBox();
  assert.ok(box && box.height>=(width<760?88:100));
  assert.equal(await action.locator('.risk-scan-icon').count(),1);
  assert.equal(await action.evaluate(el=>el.matches('button')),true);
  await action.focus();
  assert.ok(await action.evaluate(el=>el.matches(':focus-visible')));
  assert.ok(parseFloat(await action.evaluate(el=>getComputedStyle(el).outlineWidth))>=2);
  await action.press('Enter');
  await visible(page.locator('#challengeDialog'));
  assert.equal(await page.locator('#challengeProgress').textContent(),'Check 1 of 3');
  await page.keyboard.press('Escape');
  await hidden(page.locator('#challengeDialog'));
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await page.locator('.risk-scan-lens').evaluate(el=>getComputedStyle(el).animationName),'none');
  assert.equal(await page.locator('.risk-scan-line').evaluate(el=>getComputedStyle(el).animationName),'none');
  await checkWidth(page);
 }));
}

browserTest('mobile risk challenge: skip, reveal, back, completion, sample-only events, and return to real upload',async()=>withPage(320,820,async page=>{
 const events=[];page.on('request',r=>{if(r.url().endsWith('/api/insights/events'))events.push(r.postDataJSON());});
 await page.goto(base+'/?utm_source=chatgpt.com');await visible(page.locator('#analyticsChoice'));
 await page.locator('#analyticsAccept').click();await page.locator('#challengeOpen').click();
 await visible(page.locator('#challengeDialog'));await checkWidth(page);
 assert.equal(await page.locator('#challengeProgress').textContent(),'Check 1 of 3');
 await page.locator('#challengeChoices button').nth(1).click();assert.match(await page.locator('#challengeExplanation').textContent(),/90%/);
 await page.locator('#challengeNext').click();await page.locator('#challengeBack').click();
 await page.locator('#challengeShow').click();await page.locator('#challengeNext').click();
 await page.locator('#challengeChoices button').first().click();assert.match(await page.locator('#challengeExplanation').textContent(),/blocked/);
 await page.locator('#challengeNext').click();await page.locator('#challengeShow').click();await visible(page.locator('#challengeDone'));
 assert.match(await page.locator('#challengeExplanation').textContent(),/49.00.*45.00/);
 if(process.env.SAFEPRICE_SCREENSHOTS)await page.screenshot({path:process.env.SAFEPRICE_SCREENSHOTS+'/challenge-mobile.png'});
 await page.locator('#challengeReal').click();await hidden(page.locator('#challengeDialog'));await visible(page.locator('#uploadStage'));
 assert.equal(await page.locator('#toMap').isEnabled(),false);assert.equal(await page.locator('#catalog').evaluate(el=>el.files.length),0);
 await page.waitForFunction(()=>document.getElementById('analyticsConsent').checked);
 assert.ok(events.some(e=>e.event==='challenge_complete'&&e.mode==='sample'&&e.source==='chatgpt'));
 assert.ok(events.some(e=>e.event==='challenge_real_click'&&e.mode==='sample'));
 await checkWidth(page);
}));

browserTest('gallery: three supported workflows, safely switch to real files, no analytics after opting out',async()=>withPage(390,844,async page=>{
 const events=[];page.on('request',r=>{if(r.url().endsWith('/api/insights/events'))events.push(r.postDataJSON());});
 await page.goto(base+'/#templates');await visible(page.locator('#view-templates'));await visible(page.locator('#headerSignIn'));
 await checkWidth(page);
 if(process.env.SAFEPRICE_SCREENSHOTS)await page.screenshot({path:process.env.SAFEPRICE_SCREENSHOTS+'/templates-mobile.png'});
 await page.locator('[data-try-sample="cost"]').click();await visible(page.locator('#report'));await visible(page.locator('#sampleContext'));
 assert.match(await page.locator('#sampleName').textContent(),/Supplier cost/);
 assert.deepEqual(await page.locator('#stats strong').allTextContents(),['4','0','0','0']);
 await page.locator('#toExport').click();await visible(page.locator('#exportStage'));assert.match(await page.locator('#selection').textContent(),/4 cost/);
 await page.locator('#confirm').check();await enabled(page.locator('#download'));
 const download=page.waitForEvent('download');await page.locator('#download').click();assert.equal((await download).suggestedFilename(),'SAMPLE-safeprice.csv');
 const path=await (await download).path();assert.match(await readFile(path,'utf8'),/Cost per item/);
 await page.getByRole('tab',{name:'Sample files'}).click();
 await page.locator('[data-try-sample="markup"]').click();await visible(page.locator('#report'));assert.match(await page.locator('#rows tr').first().textContent(),/129.00.*135.00/);
 await page.locator('#exitSample').click();await hidden(page.locator('#sampleContext'));await visible(page.locator('#uploadDialog'));await visible(page.locator('#uploadStage'));assert.equal(await page.locator('#toMap').isEnabled(),false);
 assert.equal(await page.locator('#target').inputValue(),'price');
 await page.keyboard.press('Escape');await hidden(page.locator('#uploadDialog'));
 await page.locator('#analyticsDecline').click();assert.equal(events.length,0);await checkWidth(page);
}));

browserTest('gallery: downloading CSV/XLSX is non-destructive and actual file upload parses, replacement requires consent',async()=>withPage(1280,850,async page=>{
 const {sample}=await import('../public/samples.js');const fixture=sample('selling');
 await page.goto(base+'/#templates');await visible(page.locator('#view-templates'));await page.locator('[data-sample-file="selling:supplier:xlsx"]').locator('..').locator('..').locator('summary').click();
 const xlsx=page.waitForEvent('download');await page.locator('[data-sample-file="selling:supplier:xlsx"]').click();
 const workbook=await xlsx;assert.equal(workbook.suggestedFilename(),'SAMPLE-selling-supplier.xlsx');const workbookPath=await workbook.path();
 assert.ok((await readFile(workbookPath)).subarray(0,2).equals(Buffer.from('PK')));
 const csv=page.waitForEvent('download');await page.locator('[data-sample-file="selling:catalogue:csv"]').click();assert.equal((await csv).suggestedFilename(),'SAMPLE-selling-catalogue.csv');
 if(process.env.SAFEPRICE_SCREENSHOTS)await page.screenshot({path:process.env.SAFEPRICE_SCREENSHOTS+'/templates-desktop.png'});
 await page.getByRole('tab',{name:'Workspace'}).click();await page.locator('#startCheck').click();
 await page.locator('#catalog').setInputFiles({name:'merchant.csv',mimeType:'text/csv',buffer:Buffer.from(fixture.catalogue)});
 await page.locator('#supplier').setInputFiles({name:'supplier.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:await readFile(workbookPath)});
 await page.waitForFunction(()=>!document.getElementById('toMap').disabled);
 await page.locator('#toMap').click();await page.locator('#scan').click();await visible(page.locator('#report'));assert.deepEqual(await page.locator('#stats strong').allTextContents(),['4','0','0','0']);
 await page.getByRole('tab',{name:'Sample files'}).click();await page.locator('[data-try-sample="risks"]').click();await visible(page.locator('#confirmDialog'));
 await page.locator('#confirmDialog [data-close]').filter({hasText:'Cancel'}).click();await hidden(page.locator('#confirmDialog'));await visible(page.locator('#view-templates'));
 await page.getByRole('tab',{name:'Workspace'}).click();await visible(page.locator('#report'));await hidden(page.locator('#sampleContext'));
 assert.match(await page.locator('#rows tr').first().textContent(),/135.00/);
 await page.getByRole('tab',{name:'Sample files'}).click();await page.locator('[data-try-sample="risks"]').click();await page.locator('#confirmAction').click();await visible(page.locator('#sampleBadge'));assert.deepEqual(await page.locator('#stats strong').allTextContents(),['2','2','1','0']);await checkWidth(page);
}));

// Independent XLSX writer fixtures (namespace-prefixed SpreadsheetML, not ExcelJS output).
browserTest('external XLSX upload: selling and cost mappings, risk counts, corrupt file recovery',async()=>withPage(1366,900,async page=>{
 const fixtureDir=resolve('test/fixtures/supplier-xlsx');
 for(const [name,intent,valueColumn,counts,sku,proposed] of [
  ['01-northline','selling','New Selling Price (USD)',['4','2','1','1'],'NL-JKT-S-SGE','12.90'],
  ['02-harbor','cost','Wholesale Cost (USD)',['4','1','3','0'],'HH-BWL-IVY','12.20']
 ]){
  await gotoReady(page);
  if(await page.locator('#analyticsDecline').isVisible())await page.locator('#analyticsDecline').click();
  await page.getByRole('button',{name:intent==='selling'?'Check selling prices':'Check supplier costs',exact:true}).click();
  await page.locator('#catalog').setInputFiles(fixtureDir+'/'+name+'-shopify-catalogue.csv');
  await page.locator('#supplier').setInputFiles(fixtureDir+'/'+name+'-supplier.xlsx');
  await page.waitForFunction(()=>!document.getElementById('toMap').disabled,null,{timeout:5000});
  assert.match(await page.locator('#supplierState').textContent(),/8 rows/);
  assert.equal(await page.locator('#sheet option').first().textContent(),'Price List');
  await page.locator('#toMap').click();
  await page.locator('#price').selectOption({label:valueColumn});
  assert.equal(await page.locator('#target option:checked').textContent(),intent==='selling'?'Selling price':'Cost per item');
  await page.locator('#scan').click();
  await visible(page.locator('#report'));
  assert.deepEqual(await page.locator('#stats strong').allTextContents(),counts);
  const row=page.locator('#rows tr').filter({hasText:sku}).filter({hasText:proposed}).first();
  assert.match(await row.textContent(),intent==='selling'?/90\.0%/:/Duplicate SKU/);
  assert.equal(await row.getByRole('checkbox').isChecked(),false);
  if(intent==='selling'){
   await page.getByRole('button',{name:'Replace files',exact:true}).click();
   await page.locator('#supplier').setInputFiles({name:'broken.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:Buffer.from('not an XLSX')});
   await page.waitForFunction(()=>document.getElementById('supplierState').textContent.includes('Could not read this Excel workbook'));
   assert.equal(await page.locator('#toMap').isEnabled(),false);
  }
 }
}));

browserTest('static GEO article is mobile readable and routes to a relevant sample without login',async()=>withPage(320,844,async page=>{
 await page.goto(base+'/guides/supplier-sku-matching.html');
 await visible(page.getByRole('heading',{level:1}));await checkWidth(page);
 assert.match(await page.locator('.guide-answer').textContent(),/exactly|unique match/);
 if(process.env.SAFEPRICE_SCREENSHOTS)await page.screenshot({path:process.env.SAFEPRICE_SCREENSHOTS+'/guide-mobile.png'});
 await page.getByRole('link',{name:'Explore sample files'}).click();await visible(page.locator('#view-templates'));await checkWidth(page);
}));


browserTest('review filters, SKU search and deltas preserve full-report selection on mobile',async()=>withPage(360,800,async page=>{
 await gotoReady(page);await page.waitForFunction(()=>!document.getElementById('headerSignIn')?.hidden&&!document.getElementById('demo')?.disabled);await visible(page.locator('#demo'));await page.locator('#demo').click();await visible(page.locator('#report'));
 assert.equal(await page.locator('#reviewSelectionCount').textContent(),'2 changes selected');
 await page.locator('#stats [data-status="review"]').click();assert.equal(await page.locator('#filter').inputValue(),'review');
 assert.equal(await page.locator('#rows tr').count(),2);
 await page.locator('#skuSearch').fill('001');assert.equal(await page.locator('#rows tr').count(),1);
 assert.match(await page.locator('#rows tr').textContent(),/−90\.0%/);
 await page.getByRole('checkbox',{name:'Apply price for 001'}).check();
 assert.equal(await page.locator('#reviewSelectionCount').textContent(),'3 changes selected');
 await page.locator('#skuSearch').fill('999');assert.equal(await page.locator('#rows tr').count(),0);
 assert.equal(await page.locator('#reviewSelectionCount').textContent(),'3 changes selected');
 await page.locator('#clearReviewFilters').click();assert.equal(await page.locator('#rows tr').count(),5);
 assert.equal(await page.locator('#stats [data-status="review"]').getAttribute('aria-pressed'),'false');
 assert.equal(await page.locator('#reviewSelectionCount').textContent(),'3 changes selected');
 await page.locator('#stats [data-status="blocked"]').click();assert.equal(await page.locator('#rows input').isDisabled(),true);
 await page.locator('#toExport').click();await visible(page.locator('#exportStage'));
 assert.match(await page.locator('#selection').textContent(),/3 price changes selected/);
 assert.equal(await page.locator('#download').isDisabled(),true);
 await page.locator('#confirm').check();assert.equal(await page.locator('#download').isEnabled(),true);
 await checkWidth(page);
}));

browserTest('landing actions stay disabled until the workspace script has bound them',async()=>withPage(390,844,async page=>{
 let release;const gate=new Promise(resolve=>{release=resolve;});
 await page.route(/\/app\.js$/,async route=>{await gate;await route.continue();});
 await page.goto(base,{waitUntil:'domcontentloaded'});
 await visible(page.locator('#startCheck'));
 assert.equal(await page.locator('#startCheck').isDisabled(),true);
 assert.equal(await page.locator('#demo').isDisabled(),true);
 assert.ok(await page.isDisabled('#challengeOpen'));
 release();
 await page.locator('#startCheck').click();await visible(page.locator('#uploadDialog'));
}));

browserTest('browser Back walks the steps one screen at a time and ends on the landing page',async()=>withPage(390,844,async page=>{
 await gotoReady(page);await page.locator('#demo').click();await visible(page.locator('#report'));await hidden(page.locator('#landing'));
 await page.locator('#toExport').click();await visible(page.locator('#exportStage'));
 await page.goBack();await visible(page.locator('#report'));await hidden(page.locator('#exportStage'));
 await page.goBack();await visible(page.locator('#landing'));await hidden(page.locator('#workbench'));
 await page.locator('#startCheck').click();await visible(page.locator('#uploadDialog'));
 await page.goBack();await hidden(page.locator('#uploadDialog'));await visible(page.locator('#landing'));
}));

browserTest('phone review shows each result without sideways scrolling',async()=>withPage(360,800,async page=>{
 await gotoReady(page);await page.locator('#demo').click();await visible(page.locator('#report'));
 for(const cell of await page.locator('#rows tr td:nth-child(6)').all()){const box=await cell.boundingBox();assert.ok(box.x>=0&&box.x+box.width<=361,JSON.stringify(box));}
}));

browserTest('footer keeps dynamic copyright and accessible LinkedIn company link',async()=>withPage(390,844,async page=>{
 await gotoReady(page);
 const footer=page.locator('footer');
 const linkedin=footer.locator('a.linkedin-link');
 assert.equal(await footer.locator('a').count(),1);
 assert.equal(await footer.locator('.site-copyright').innerText(),'© '+new Date().getFullYear()+' SafePrice');
 assert.equal(await footer.locator('#currentYear').innerText(),String(new Date().getFullYear()));
 assert.equal(await linkedin.getAttribute('href'),'https://www.linkedin.com/company/safeprice-retailops');
 assert.equal(await linkedin.getAttribute('target'),'_blank');
 assert.equal(await linkedin.getAttribute('rel'),'noopener noreferrer');
 assert.equal(await linkedin.getAttribute('aria-label'),'Follow SafePrice on LinkedIn');
 assert.equal(await linkedin.getAttribute('data-tooltip'),'Follow SafePrice on LinkedIn');
 await linkedin.evaluate(el=>el.focus({focusVisible:true}));
 assert.equal(await linkedin.evaluate(el=>getComputedStyle(el).outlineStyle!=='none'),true);
 await checkWidth(page);
}));

browserTest('capture desktop and mobile UI previews for pull request review',async()=>{
 await mkdir('artifacts',{recursive:true});
 for(const [name,width,height] of [['desktop',1440,1000],['mobile',390,844]]){
  await withPage(width,height,async page=>{
   await gotoReady(page);
   await page.evaluate(()=>document.fonts.ready);
   await page.screenshot({path:'artifacts/safeprice-'+name+'.png',fullPage:true});
   await page.locator('footer').screenshot({path:'artifacts/safeprice-'+name+'-footer.png'});
   await page.locator('#analyticsDecline').click();
   await page.locator('#startCheck').click();await visible(page.locator('#uploadDialog'));
   await page.keyboard.press('Escape');await visible(page.locator('#resumeUpload'));await hidden(page.locator('#openUploadDialog'));
   await page.screenshot({path:'artifacts/safeprice-'+name+'-upload.png',fullPage:true});
   await page.locator('#resumeUpload').click();await visible(page.locator('#uploadDialog'));
   await page.locator('#catalog').setInputFiles({name:'catalogue.csv',mimeType:'text/csv',buffer:Buffer.from('Handle,Title,Variant SKU,Variant Price\nitem-one,Test item,001,10.00\n')});
   await visible(page.locator('#catalogState.loaded'));
   await page.keyboard.press('Escape');await visible(page.locator('#resumeUpload'));
   await page.screenshot({path:'artifacts/safeprice-'+name+'-upload-partial.png',fullPage:true});
  });
 }
});

browserTest('mapping confirmation shows selected raw values and updates when mapping changes',async()=>withPage(390,844,async page=>{
 await gotoReady(page);await page.locator('#startCheck').click();await visible(page.locator('#uploadDialog'));await visible(page.locator('#uploadStage'));
 await page.locator('.file-help summary').click();await visible(page.locator('.file-help ol'));
 const {sample}=await import('../public/samples.js');const fixture=sample('risks');
 await page.locator('#catalog').setInputFiles({name:'catalogue.csv',mimeType:'text/csv',buffer:Buffer.from(fixture.catalogue)});
 await page.locator('#supplier').setInputFiles({name:'supplier.csv',mimeType:'text/csv',buffer:Buffer.from(fixture.supplier)});
 await page.locator('#toMap').click();await visible(page.locator('#mapStage'));
 assert.match(await page.locator('#mappingCheckText').textContent(),/SKU.*selling price.*Price/);
 assert.match(await page.locator('#mappingExamples > div').first().textContent(),/001.*12.90/);
 await page.locator('#price').selectOption('0');assert.equal(await page.locator('#mappingExamples > div').count(),0);
 assert.equal(await page.locator('#scan').isDisabled(),true);
 await page.locator('#price').selectOption('1');assert.equal(await page.locator('#scan').isEnabled(),true);
 await checkWidth(page);
}));

browserTest('merchant tutorial explains five steps and recovery compares a saved manifest locally',async()=>withPage(390,844,async page=>{
 await page.goto(base+'/#tutorial');await visible(page.locator('#view-tutorial'));
 assert.equal(await page.locator('.tutorial-slide:not([hidden])').count(),1);
 for(let step=1;step<5;step++)await page.locator('#tutorialNext').click();
 assert.match(await page.locator('.tutorial-slide:not([hidden]) h3').textContent(),/download is not proof/i);
 const manifest={schema:'safeprice-recovery-v1',version:1,operationId:'browser-fixture',
  update:{header:['Handle','Title','Option1 Name','Option1 Value','Variant SKU','Variant Price'],rows:[['shirt','Everyday shirt','Size','S','001','12.00'],['shirt','Everyday shirt','Size','M','002','20.00']]},
  previous:{header:['Handle','Title','Option1 Name','Option1 Value','Variant SKU','Variant Price'],rows:[['shirt','Everyday shirt','Size','S','001','10.00'],['shirt','Everyday shirt','Size','M','002','20.00']]}};
 await page.locator('#recoveryManifest').setInputFiles({name:'operation.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(manifest))});
 await page.locator('#recoveryCatalogue').setInputFiles({name:'current.csv',mimeType:'text/csv',buffer:Buffer.from('Handle,Title,Option1 Name,Option1 Value,Variant SKU,Variant Price\nshirt,Everyday shirt,Size,S,001,12.00\nshirt,Everyday shirt,Size,M,002,20.00\n')});
 await page.locator('#prepareRecovery').click();await visible(page.locator('#recoveryStatus'));
 assert.match(await page.locator('#recoveryStatus').textContent(),/1 variant rows can be restored/);await enabled(page.locator('#downloadRecovery'));
 const download=page.waitForEvent('download');await page.locator('#downloadRecovery').click();const file=await download,path=await file.path(),csv=await readFile(path,'utf8');
 assert.ok(csv.includes('001,10.00'));await checkWidth(page);
}));

browserTest('phone: keyboard practice, actionable review and non-destructive upload re-entry',async()=>withPage(390,844,async page=>{
 await gotoReady(page);
 await page.locator('#challengeOpen:enabled').press('Enter');
 await page.keyboard.press('Tab');
 await page.keyboard.press('Enter');
 await visible(page.locator('#challengeExplanation'));
 assert.equal(await page.evaluate(()=>document.activeElement.id),'challengeExplanation');
 assert.match(await page.locator('#challengeExplanation').innerText(),/intentional/);
 await page.keyboard.press('Escape');
 await page.locator('#demo').press('Enter');
 await visible(page.locator('#report'));
 const first=page.locator('#rows tr').first();
 assert.match(await first.innerText(),/Beyond 30%/);
 assert.match(await page.locator('#rows tr').nth(1).innerText(),/Proposed zero/);
 assert.equal(await first.evaluate(el=>getComputedStyle(el).animationName),'none');
 assert.ok((await first.boundingBox()).y<844);
 await page.locator('#openUploadDialog').click();
 await visible(page.locator('#uploadStage'));
 await page.keyboard.press('Escape');
 await visible(page.locator('#report'));
 await page.locator('#toExport').click();
 await page.goBack();await visible(page.locator('#report'));
 await page.goForward();await visible(page.locator('#exportStage'));
 const footprint=page.locator('#exportFootprint .table-wrap');
 assert.ok(await footprint.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 assert.equal(await page.locator('#exportFootprint tbody td').nth(4).getAttribute('data-label'),'File price');
 await checkWidth(page);
}));

browserTest('real workflow: retry in dialog, optional metrics and recovery invalidation',async()=>withPage(820,940,async page=>{
 const events=[];
 page.on('request',r=>{if(r.url().endsWith('/api/insights/events'))events.push(r.postDataJSON());});
 const file=body=>({name:'private-supplier.csv',mimeType:'text/csv',buffer:Buffer.from(body)});
 const catalog=file('Handle,Title,Option1 Name,Option1 Value,Variant SKU,Variant Price\nshirt,SecretProduct,Size,S,PrivateSKU,17.78\n');
 await gotoReady(page);
 assert.match(await page.locator('.fresh-note').innerText(),/two files.*fresh Shopify export/);
 await page.click('#analyticsAccept');
 await page.click('#startCheck');
 await page.click('#filePrivacy summary');
 assert.match(await page.locator('#filePrivacy').innerText(),/Optional metrics/);
 await page.locator('#catalog').setInputFiles(file('header only'));
 await page.waitForFunction(()=>document.querySelector('#catalogState').textContent.includes('replacement'));
 await visible(page.locator('#uploadDialog #catalogState'));
 assert.ok(await page.isDisabled('#toMap'));
 await page.locator('#catalog').setInputFiles(catalog);
 await page.locator('#supplier').setInputFiles(file('SKU,Price\nPrivateSKU,18.02\n'));
 await page.click('#toMap');await page.click('#scan');await visible(page.locator('#report'));
 await page.click('#toExport');await page.locator('#freshFile').setInputFiles(catalog);
 await page.check('#confirm');
 const update=page.waitForEvent('download');await page.click('#download');await update;
 await visible(page.locator('#newReview'));
 const manifest=page.waitForEvent('download');await page.click('#downloadManifest');
 const saved=JSON.parse(await readFile(await (await manifest).path(),'utf8'));
 assert.equal(saved.previous.rows[0].at(-1),'17.78');
 assert.equal(saved.update.rows[0].at(-1),'18.02');
 await page.click('#openUploadDialog');await page.locator('#supplier').setInputFiles(file('header only'));
 await page.waitForFunction(()=>document.querySelector('#supplierState').textContent.includes('replacement'));
 assert.ok(await page.isDisabled('#downloadManifest'));
 assert.ok(await page.isDisabled('#rollback'));
 await hidden(page.locator('#repeatReview'));
 assert.equal(events.filter(e=>e.event==='operation_start').length,1);
 assert.ok(events.some(e=>e.event==='landing_view'));
 assert.ok(events.some(e=>e.event==='export_manifest'));
 assert.doesNotMatch(JSON.stringify(events),/PrivateSKU|SecretProduct|private-supplier|17\.78|18\.02/);
 await checkWidth(page);
}));

browserTest('short workflow reveals secondary controls only when relevant',async()=>withPage(390,844,async page=>{
 await gotoReady(page);
 await visible(page.locator('#analyticsChoice'));
 await hidden(page.locator('#landing .guide-link-grid'));
 await page.locator('#landing .guide-links summary').press('Enter');
 await visible(page.locator('#landing .guide-link-grid'));
 assert.equal(await page.locator('#landing .guide-link-grid a').count(),4);
 await page.getByRole('tab',{name:'Workspace'}).click();
 await page.click('#demo');await visible(page.locator('#report'));
 await hidden(page.locator('#pagination'));
 await hidden(page.locator('#clearReviewFilters'));
 await page.fill('#skuSearch','missing');
 await visible(page.locator('#clearReviewFilters'));
 assert.match(await page.innerText('#pageInfo'),/No matching records/);
 await page.click('#clearReviewFilters');
 assert.equal(await page.locator('#rows tr').count(),5);
 await page.click('#toExport');
 await hidden(page.locator('#rollback'));
 await hidden(page.locator('#downloadManifest'));
 assert.match(await page.innerText('#sampleContext'),/Never import/);
 await page.check('#confirm');
 const download=page.waitForEvent('download');
 await page.click('#download');await download;
 await visible(page.locator('#rollback'));
 await hidden(page.locator('#downloadManifest'));
 await checkWidth(page);
}));

browserTest('tablet keeps row decisions and carried variants within the workspace',async()=>withPage(820,940,async page=>{
 await gotoReady(page);
 await page.click('#demo');
 await visible(page.locator('#rows tr').first());
 const assertFits=async selector=>{
  const region=page.locator(selector);
  assert.ok(await region.evaluate(el=>el.scrollWidth<=el.clientWidth+1),selector);
 };
 await assertFits('#report .review-table');
 await page.getByRole('checkbox',{name:'Apply price for 001'}).check();
 await page.click('#toExport');
 await visible(page.locator('#exportFootprint'));
 await assertFits('#exportFootprint .table-wrap');
 assert.match(await page.innerText('#exportFootprint'),/Carried forward/);
}));

for(const [width,height] of [[320,780],[390,844],[820,940],[1280,800],[1440,900]]){
 browserTest('responsive workspace at '+width+'px keeps navigation and first actions in view',async()=>withPage(width,height,async page=>{
  await gotoReady(page);
  await visible(page.locator('#analyticsChoice'));
  await checkWidth(page);
  const phone=width<=760;
  assert.equal(await page.locator('.app-nav').getAttribute('aria-orientation'),phone?'horizontal':'vertical');
  const tabs=page.locator('.app-nav [role=tab]');
  assert.equal(await tabs.count(),4);
  for(const control of [...await tabs.all(),page.locator('#demo'),page.locator('#startCheck')]){
   const box=await control.boundingBox();
   assert.ok(box && box.x>=0 && box.x+box.width<=width && box.y>=0 && box.y+box.height<=height);
   if(phone)assert.ok(box.width>=44 && box.height>=44);
   assert.ok(await control.evaluate(el=>{
    const r=el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
   }),'control is unobstructed');
  }
  assert.equal(await page.locator('.app-header').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(26, 26, 26)');
  assert.equal(await page.locator('#startCheck').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(48, 48, 48)');
  assert.equal(await page.locator('#demo').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 255, 255)');
  if(phone){await hidden(page.locator('#feedbackLauncher'));await visible(page.locator('#feedbackNav'));}
  const copy=await page.locator('.landing-copy').boundingBox();
  const preview=await page.locator('.proof-card').boundingBox();
  if(width>=1280)assert.ok(preview.x>=copy.x+copy.width && preview.y<copy.y+copy.height);
  else assert.ok(preview.y>=copy.y+copy.height);
  await page.locator('#startCheck').focus();
  await page.keyboard.press('Tab');
  assert.ok(await page.locator('#demo').evaluate(el=>el.matches(':focus-visible') && parseFloat(getComputedStyle(el).outlineWidth)>=2));
  await page.locator('#demo').click();
  await visible(page.locator('#rows'));
  assert.match(await page.locator('#rows td').first().evaluate(el=>getComputedStyle(el).fontVariantNumeric),/tabular-nums/);
  await checkWidth(page);
 }));
}

for(const width of [320,1440]){
 browserTest('optional login at '+width+'px supports Skip and Escape without redirecting',async()=>withPage(width,844,async page=>{
  await gotoReady(page);
  const login=page.getByRole('button',{name:'Log in',exact:true});
  await visible(login);
  await hidden(page.locator('#loginDialog'));
  const home=page.url();
  await login.press('Enter');
  const dialog=page.getByRole('dialog',{name:'Log in to SafePrice'});
  await visible(dialog);
  assert.equal(await dialog.getByRole('link',{name:'Continue with Google'}).getAttribute('href'),'/auth/google');
  assert.equal(await page.locator('#googleLogin').getAttribute('target'),'_self');
  assert.ok((await page.locator('#skipLogin').boundingBox()).height>=44);
  await checkWidth(page);
  await page.click('#skipLogin');
  await hidden(dialog);
  assert.equal(page.url(),home);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'headerSignIn');
  await login.click();await page.keyboard.press('Escape');await hidden(dialog);
  await page.click('#demo');await visible(page.locator('#report'));
  await page.fill('#skuSearch','003');
  await login.click();await page.click('#skipLogin');
  assert.equal(await page.inputValue('#skuSearch'),'003');
  await visible(page.locator('#report'));
 }));
}

browserTest('closed upload resumes both files and login preserves a quota-limited review',async()=>withPage(390,844,async page=>{
 let signedIn=false;
 await page.route('**/api/account',r=>r.fulfill({json:{signedIn,authEnabled:true,betaOne:false,freeExport:signedIn,insightsAvailable:true}}));
 await page.context().route('**/auth/google',r=>r.fulfill({contentType:'text/html',body:'Fixture login'}));
 const csv=body=>({name:'products.csv',mimeType:'text/csv',buffer:Buffer.from(body)});
 const file=csv('Handle,Title,Option1 Name,Option1 Value,Variant SKU,Variant Price\nshirt,Test,Size,S,001,10.00\n');
 await gotoReady(page);await visible(page.locator('#headerSignIn'));
 await page.click('#startCheck');await page.locator('#catalog').setInputFiles(file);
 await visible(page.locator('#catalogState.loaded'));
 await page.keyboard.press('Escape');
 assert.match(await page.innerText('#resumeHint'),/supplier/);
 await hidden(page.locator('#openUploadDialog'));await hidden(page.locator('#workspaceDemo'));
 assert.equal(await page.locator('#resumeUpload').innerText(),'Add supplier file');
 await page.click('#resumeUpload');
 assert.equal(await page.evaluate(()=>document.activeElement.id),'supplier');
 await page.locator('#supplier').setInputFiles(csv('SKU,Price\n001,11.00\n'));
 await visible(page.locator('#supplierState.loaded'));
 await page.keyboard.press('Escape');
 await hidden(page.locator('#resumeUpload'));await visible(page.locator('#resumeFiles'));await visible(page.locator('#openUploadDialog'));
 assert.equal(await page.locator('#openUploadDialog').innerText(),'Change files');
 await page.click('#resumeFiles');
 await page.click('#scan');await page.click('#toExport');
 await page.locator('#freshFile').setInputFiles(file);
 await visible(page.locator('#exportFootprint'));await page.check('#confirm');
 await page.click('#signIn');await page.click('#skipLogin');
 assert.ok(await page.isDisabled('#download'));
 await page.click('#signIn');
 const opened=page.context().waitForEvent('page');
 await page.click('#googleLogin');
 const other=await opened;
 signedIn=true;
 await other.close();
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await visible(page.locator('#logout'));await hidden(page.locator('#headerSignIn'));
 assert.ok(await page.isChecked('#confirm'));
 await enabled(page.locator('#download'));
 await visible(page.locator('#exportFootprint'));await checkWidth(page);
}));

browserTest('login is absent when the provider is unavailable',async()=>withPage(390,844,async page=>{
 await page.route('**/api/account',r=>r.fulfill({json:{signedIn:false,authEnabled:false,betaOne:true,insightsAvailable:true}}));
 await gotoReady(page);await visible(page.locator('#analyticsChoice'));
 await hidden(page.locator('#headerSignIn'));await hidden(page.locator('#loginDialog'));
 await page.click('#startCheck');await visible(page.locator('#catalog'));
}));

for(const [path,width] of [['/',390],['/admin',1366]]){
 browserTest('logout preserves Origin and retries safely from '+path,async()=>withPage(width,844,async page=>{
  let signedIn=true;
  const requests=[];
  await page.route('**/api/account',r=>r.fulfill({json:{signedIn,authEnabled:true,betaOne:true,insightsAvailable:true}}));
  await page.route('**/auth/logout',async r=>{
   requests.push({method:r.request().method(),headers:await r.request().allHeaders()});
   if(requests.length===1)return r.fulfill({status:503,body:'Internal error'});
   signedIn=false;
   await r.fulfill({status:204});
  });
  await page.goto(base+path);
  await page.click('#logout');await visible(page.locator('#logoutError'));
  assert.equal(page.url(),base+path);
  assert.equal(await page.innerText('#logoutError'),'Could not log out. Please try again.');
  await enabled(page.locator('#logout'));await checkWidth(page);
  await Promise.all([page.waitForEvent('domcontentloaded'),page.click('#logout')]);
  await visible(page.locator('#headerSignIn'));await hidden(page.locator('#logout'));
  assert.equal(page.url(),base+'/');
  assert.equal(requests.length,2);
  for(const {method,headers} of requests){
   assert.equal(method,'POST');
   assert.equal(headers.origin,base);
   assert.equal(headers.referer,undefined);
   assert.equal(headers['x-safeprice-action'],'logout');
  }
 }));
}

browserTest('supplier identifiers render as literal text during mapping and review',async()=>withPage(390,844,async page=>{
 const sku='A&B <small>Blue</small>';
 const file=body=>({name:'items.csv',mimeType:'text/csv',buffer:Buffer.from(body)});
 await gotoReady(page);
 await page.click('#startCheck');
 await page.locator('#catalog').setInputFiles(file('Handle,Title,Variant SKU,Variant Price\nshirt,Shirt,'+sku+',10.00\n'));
 await page.locator('#supplier').setInputFiles(file('SKU,Price\n'+sku+',11.00\n'));
 await page.click('#toMap');
 assert.equal(await page.locator('#mappingExamples span').first().textContent(),sku);
 await page.click('#scan');await visible(page.locator('#rows'));
 assert.equal(await page.locator('#rows td').nth(1).textContent(),sku);
}));


browserTest('advanced settings are drafted, validated, saved and reflected in review',async()=>withPage(390,844,async page=>{
 const file=body=>({name:'items.csv',mimeType:'text/csv',buffer:Buffer.from(body)});
 await gotoReady(page);
 await page.click('#startCheck');
 await page.locator('#catalog').setInputFiles(file('Handle,Title,Option1 Name,Option1 Value,Variant SKU,Variant Price\nshirt,Test shirt,Size,S,001,10.00\n'));
 await page.locator('#supplier').setInputFiles(file('SKU,Price\n001,10.00\n'));
 await page.click('#toMap');
 await page.locator('#threshold').fill('0');
 assert.equal(await page.isDisabled('#scan'),true);
 await page.locator('#threshold').fill('30');
 await page.locator('[data-dialog="advancedDialog"]').click();
 await visible(page.locator('#advancedDialog'));
 assert.equal(await page.isDisabled('#saveAdvancedSettings'),true);
 await page.locator('#priceMode').selectOption('cost');
 await page.locator('#markup').fill('10001');
 assert.equal(await page.isDisabled('#saveAdvancedSettings'),true);
 assert.match(await page.locator('#advancedValidation').innerText(),/valid markup/i);
 await page.locator('#markup').fill('40');
 assert.equal(await page.isEnabled('#saveAdvancedSettings'),true);
 await page.click('#cancelAdvancedSettings');
 await hidden(page.locator('#advancedDialog'));
 await page.locator('[data-dialog="advancedDialog"]').click();
 assert.equal(await page.inputValue('#markup'),'25');
 await page.locator('#priceMode').selectOption('cost');
 await page.locator('#markup').fill('40');
 await page.click('#saveAdvancedSettings');
 await hidden(page.locator('#advancedDialog'));
 assert.match(await page.innerText('#message'),/settings saved/i);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('safeprice.price-settings.v1')).markup),'40');
 await page.click('#scan');
 await visible(page.locator('#report'));
 assert.equal((await page.locator('#rows tr').first().locator('td').nth(3).innerText()).trim(),'14.00');
 assert.match(await page.locator('#activeSettingsSummary').innerText(),/COST \+ 40% MARKUP/i);
 await page.locator('[data-back="2"]').click();
 await page.locator('[data-dialog="advancedDialog"]').click();
 await page.locator('#markup').fill('50');
 await page.click('#saveAdvancedSettings');
 await hidden(page.locator('#report'));
 await hidden(page.locator('#exportStage'));
 await page.click('#scan');
 await visible(page.locator('#report'));
 assert.equal((await page.locator('#rows tr').first().locator('td').nth(3).innerText()).trim(),'15.00');
 // A 50% increase is above the 30% threshold, so the merchant has to select it.
 await page.locator('#rows input[type="checkbox"]').first().check();
 await page.click('#toExport');
 await visible(page.locator('#exportStage'));
 await page.locator('#freshFile').setInputFiles(file('Handle,Title,Option1 Name,Option1 Value,Variant SKU,Variant Price\nshirt,Test shirt,Size,S,001,10.00\n'));
 await visible(page.locator('#exportFootprint'));
 await page.check('#confirm');
 const download=page.waitForEvent('download');
 await page.click('#download');
 const saved=await download;
 const csv=await readFile(await saved.path(),'utf8');
 assert.ok(csv.includes('shirt,Test shirt,Size,S,15.00'));
 assert.ok(!csv.includes('14.00'));
 await checkWidth(page);
}));

browserTest('advanced settings warn before discarding a dirty draft',async()=>withPage(390,844,async page=>{
 const file=body=>({name:'items.csv',mimeType:'text/csv',buffer:Buffer.from(body)});
 await gotoReady(page);
 await page.click('#startCheck');
 await page.locator('#catalog').setInputFiles(file('Handle,Title,Variant SKU,Variant Price\nshirt,Test,001,10.00\n'));
 await page.locator('#supplier').setInputFiles(file('SKU,Price\n001,11.00\n'));
 await page.click('#toMap');
 await page.locator('[data-dialog="advancedDialog"]').click();
 await page.locator('#markup').fill('33');
 page.once('dialog',dialog=>dialog.dismiss());
 await page.locator('#closeAdvancedSettings').click();
 await visible(page.locator('#advancedDialog'));
 await page.click('#cancelAdvancedSettings');
 await hidden(page.locator('#advancedDialog'));
}));

browserTest('feedback retains entered text after a failed submission and supports retry',async()=>withPage(390,844,async page=>{
 let fail=true;
 await page.route('**/api/insights/feedback',route=>fail?route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({saved:false})}):route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({saved:true,delivery:'sent'})}));
 await gotoReady(page);
 await hidden(page.locator('#feedbackLauncher'));
 await page.locator('#feedbackNav').click();
 await visible(page.locator('#feedback'));
 await page.locator('#feedbackMessage').fill('Please improve the supplier mapping workflow.');
 await page.locator('#feedbackForm').evaluate(form=>form.requestSubmit());
 await page.waitForFunction(()=>document.querySelector('#feedbackStatus').textContent.includes('Unable to confirm'));
 assert.equal(await page.inputValue('#feedbackMessage'),'Please improve the supplier mapping workflow.');
 fail=false;
 await page.locator('#feedbackForm').evaluate(form=>form.requestSubmit());
 await page.waitForFunction(()=>document.querySelector('#feedbackStatus').textContent.includes('Thank you'));
 assert.equal(await page.inputValue('#feedbackMessage'),'');
 await checkWidth(page);
}));

browserTest('desktop feedback launcher respects reduced motion and hides while a dialog is open',async()=>withPage(1440,900,async page=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await gotoReady(page);
 await visible(page.locator('#feedbackLauncher'));
 assert.equal(await page.locator('#feedbackLauncher').evaluate(el=>getComputedStyle(el).animationName),'none');
 await page.locator('#feedbackLauncher').click();
 await visible(page.locator('#feedback'));
 await hidden(page.locator('#feedbackLauncher'));
 await page.keyboard.press('Escape');
 await hidden(page.locator('#feedback'));
}));

browserTest('mobile cost calculator keeps amounts local and links to the checker',async()=>withPage(390,844,async page=>{
 await gotoReady(page);
 await page.locator('a[href$="#calculator"]').click();
 await visible(page.locator('#packCalculator'));
 const requests=[];
 page.on('request',r=>requests.push(r.url()));
 await page.fill('#packTotal','300.00');
 assert.match(await page.locator('#packCalculator output').textContent(),/Gross margin: -25.00%/);
 await page.fill('#packUnits','0');
 assert.match(await page.locator('#packCalculator output').textContent(),/whole pack quantity/);
 await checkWidth(page);
 assert.ok(requests.every(url=>!url.includes('300.00')));
 await page.locator('#calculator a.primary').click();
 await visible(page.locator('#view-workspace'));
 assert.equal(new URL(page.url()).hash,'#workspace');
}));

browserTest('SEO: crawl public guides and section links without site JavaScript',async()=>{
 const {GUIDE_PATHS,PUBLIC_ORIGIN}=await import('../worker/seo.js');
 const context=await browser.newContext({javaScriptEnabled:false});
 try{
  const page=await context.newPage();
  const ids=new Map(),links=[];
  for(const path of ['/',...GUIDE_PATHS]){
   const response=await page.goto(base+path);
   assert.equal(response.status(),200,path);
   assert.equal(await page.locator('link[rel="canonical"]').count(),1,path);
   assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'),PUBLIC_ORIGIN+path);
   if(path!=='/'){
    assert.equal(await page.locator('h1').count(),1,path);
    assert.ok(await page.locator('.guide-answer').isVisible(),path);
    assert.ok(await page.locator('article a[href*="/guides/"][href*="#"]').count(),path);
   }
   ids.set(path,await page.locator('[id]').evaluateAll(nodes=>nodes.map(n=>n.id)));
   const hrefs=await page.locator('a[href]').evaluateAll(nodes=>nodes.map(n=>n.href));
   for(const href of hrefs){
    const target=new URL(href);
    if(![base,PUBLIC_ORIGIN].includes(target.origin))continue;
    // Workspace fragments are app routes, not article section IDs.
    if(target.pathname.startsWith('/guides/'))links.push({path,target});
   }
  }
  for(const guide of GUIDE_PATHS){
   assert.ok(links.some(({path,target})=>path==='/'&&target.pathname===guide),'Orphan guide '+guide);
  }
  for(const {path,target} of links){
   const label=path+' links to '+target.href;
   assert.ok(ids.has(target.pathname),label);
   if(target.hash){
    const id=decodeURIComponent(target.hash.slice(1));
    assert.equal(ids.get(target.pathname).filter(value=>value===id).length,1,label);
   }
  }
 }finally{await context.close();}
});
