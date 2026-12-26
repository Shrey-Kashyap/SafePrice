import {initTabs,openDialog,wireLogout,wireDialogs,confirmDialog} from './ui.js';
import {initAnalytics,setAnalyticsConsent,hasAnalyticsPreference,currentAnalyticsSession,track,scanMetrics,analyticsAllowed,submitImportOutcome} from './telemetry.js';
import {prepareExports,prepareRecovery} from './export-safety.js';
import {maxStep,resolveStep,nextActions} from './workflow.js';
import {sample} from './samples.js';
import {initChallenge} from './challenge.js';
import {parseCSV,toCSV,column} from './engine.js';
import {visibleReviewRows,changeLabel,reviewHint} from './review-view.js';
import {initializeCore,scan,apply} from './rust-engine.js';

import {extractSheet,normalizePrice,detectHeader,withMarkup} from './supplier.js';
const $=id=>document.getElementById(id);
$('currentYear').textContent=String(new Date().getFullYear());
const event=(name,details={})=>track(name,details,demo?'sample':catalog||supplier?'real':'unknown');
let analyticsInitialized=false;
let operationStarted=false;
function recordLanding(){
 if(!$('landing').hidden && !$('view-workspace').hidden)track('landing_view');
}
let tabs;
let navSequence=0,lastNavAt=0;
document.addEventListener('click',e=>{
 const target=e.target.closest('[data-tab],[data-step],#tutorialNext,#tutorialPrev');
 if(!target||target.disabled)return;
 const now=Date.now();let from='workspace',to='workspace',control='tab';
 if(target.hasAttribute('data-tab')){
  from=tabs?.active||'workspace';to=target.dataset.tab;control='tab';
 }else if(target.hasAttribute('data-step')){
  from='step_'+currentStep;to='step_'+Number(target.dataset.step);control='step';
 }else{
  from='tutorial';to='tutorial';control=target.id==='tutorialNext'?'tutorial_next':'tutorial_back';
 }
 event('nav_click',{from,to,control,sequence:++navSequence,elapsedMs:lastNavAt?Math.max(0,now-lastNavAt):0,clientAt:now});
 lastNavAt=now;
},true);
wireLogout();
wireDialogs();
let coreReady=false;
let currentStep=1, landingStarted=false;
let navKey='1|false',restoringStep=false;
let taskIntent=null;
const stages=['uploadStage','mapStage','report','exportStage'];
$('uploadDialog').addEventListener('close',()=>{
 $('uploadStage').hidden=currentStep!==1;
 if(currentStep===1&&landingStarted&&tabs?.active==='workspace')(catalog&&supplier?$('resumeFiles'):$('openUploadDialog')).focus({preventScroll:true});
});
$('resumeFiles').onclick=()=>showStep(2);
function openUploadDialog(){
 $('uploadStage').hidden=false;
 const dialog=$('uploadDialog');if(!dialog.open)dialog.showModal();const target=!catalog?$('catalog'):!supplier?$('supplier'):$('toMap');target.focus({preventScroll:true});}
function closeUploadDialog(){const dialog=$('uploadDialog');if(dialog.open)dialog.close();}
function showStep(step,{scroll=true}={}){const state={hasFiles:!!(catalog&&supplier),hasReport:!!report,selectedCount:approved.size};const max=maxStep(state);if(resolveStep(step,state)===null){const stage=['upload','map','review','export'][Math.max(0,Math.min(3,step-1))];const reason=step===2?(!catalog?'missing_catalog':'missing_supplier'):step===3?'missing_report':step===4?(!report?'missing_report':!approved.size?'no_selection':'confirmation_required'):'invalid_mapping';event('stage_blocked',{stage,reason});return;}if(currentStep!==step)event('step_view',{stage:['upload','map','review','export'][step-1]});currentStep=step;$('landing').hidden=landingStarted||step!==1;$('workspaceDemo').hidden=!$('landing').hidden||demo||!!(catalog||supplier);$('workbench').hidden=!$('landing').hidden;stages.forEach((id,i)=>$(id).hidden=i!==step-1 && !(i===0 && $('uploadDialog').open));document.querySelectorAll('[data-step]').forEach(b=>{const n=Number(b.dataset.step);b.disabled=n>max;if(n===step)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});$('progressLabel').textContent='Step '+step+' of 4';renderGuidance();if(step===4){$('freshCard').hidden=demo;checkFresh();}if(scroll){tabs?.select('workspace',{hash:false});const heading=$(stages[step-1]).querySelector('h2');heading.tabIndex=-1;heading.focus({preventScroll:true});$('workbench').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});}recordStep(scroll);}
// One history entry per screen, so browser Back returns to the previous step and then to the landing page.
history.replaceState({step:1,started:false},'');
function recordStep(shown){const key=currentStep+'|'+landingStarted,elsewhere=shown&&location.hash&&location.hash!=='#workspace';if(restoringStep||(key===navKey&&!elsewhere))return;navKey=key;history.pushState({step:currentStep,started:landingStarted},'','#workspace');}
window.addEventListener('popstate',({state})=>{
 for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
 if(!state?.step)return;
 const available={hasFiles:!!(catalog&&supplier),hasReport:!!report,selectedCount:approved.size};
 const step=resolveStep(state.step,available)===null?1:state.step;
 restoringStep=true;landingStarted=state.started;showStep(step,{scroll:false});restoringStep=false;navKey=step+'|'+state.started;
 if(state.started&&step===1)openUploadDialog();
 if(!state.started)recordLanding();
 window.scrollTo(0,0);
});
function observeUploadBlocker(){if(Boolean(catalog)!==Boolean(supplier))event('stage_blocked',{stage:'upload',reason:catalog?'missing_supplier':'missing_catalog'});}
const fileNotice={catalog:'',supplier:''};
function fileError(id,reason){
 fileNotice[id]=reason+((id==='catalog'?catalog:supplier)?' Previous file kept.':' Choose a replacement file.');
 updateFileStates();
}
function updateFileStates(){
 for(const [id,data] of [['catalog',catalog],['supplier',supplier]]){
  const el=$(id+'State'),card=$(id).closest('.upload-card');
  const reading=fileNotice[id]==='Reading file…';
  const name=demo?'Sample file':$(id).files[0]?.name||'File loaded';
  const detail=data?name+' · '+data.rows.length+(data.rows.length===1?' row':' rows'):'';
  el.textContent=[detail,fileNotice[id]].filter(Boolean).join(' · ')||'Not selected';
  el.classList.toggle('file-error',!!fileNotice[id]&&!reading);
  el.classList.toggle('loaded',!!data);
  card.classList.toggle('upload-complete',!!data);
 }
}

initializeCore().then(s=>{coreReady=!s.startsWith('Rust core unavailable');$('coreStatus').hidden=coreReady;$('coreStatus').textContent=coreReady?'':s;update();});
let catalog,supplier,report,approved=new Set(),page=0,demo=false,demoKey=null,riskRevealPending=false;
let workbook=null,fresh=null,exportPair=null,rollbackCSV=null,freshVersion=0,operationManifest=null;
const manifestHelp=$('manifestStatus').textContent;
function clearDownloads(){
 rollbackCSV=null;
 operationManifest=null;
 $('downloadManifest').disabled=true;
 $('rollback').disabled=true;
 $('repeatReview').hidden=true;
 $('importOutcome').hidden=true;
 $('manifestStatus').textContent=manifestHelp;
 $('exportFootprint')?.remove();
}
function clearFresh(){clearDownloads();fresh=null;exportPair=null;freshVersion++;$('freshFile').value='';$('freshStatus').textContent='Awaiting fresh export';}
function renderFootprint(){
 $('exportFootprint')?.remove();
 if(!exportPair?.footprint?.length)return;
 const summary=exportPair.summary;
 const section=document.createElement('section');section.id='exportFootprint';section.className='safety-card';
 const heading=document.createElement('h3');heading.textContent='CSV preview';
 const description=document.createElement('p');
 description.textContent=summary.affectedProducts+(summary.affectedProducts===1?' product':' products')+
  ' · '+summary.changedVariantRows+' changed'+(summary.carriedVariantRows?' · '+summary.carriedVariantRows+' carried unchanged · '+summary.emittedVariantRows+' total':'');
 section.append(heading,description);
 const wrapper=document.createElement('div');wrapper.className='table-wrap';wrapper.tabIndex=0;
 wrapper.setAttribute('role','region');wrapper.setAttribute('aria-label','Every variant row in the update CSV');
 const table=document.createElement('table'),thead=document.createElement('thead'),headRow=document.createElement('tr');
 const targetLabel=$('target').value==='cost'?'cost':'price';
 for(const label of ['Product / handle','Variant','SKU','Previous '+targetLabel,'File '+targetLabel,'Included as']){
  const th=document.createElement('th');th.textContent=label;headRow.append(th);
 }
 thead.append(headRow);table.append(thead);
 const body=document.createElement('tbody');
 for(const item of exportPair.footprint){
  const tr=document.createElement('tr');
  const cells=[item.title+' / '+item.handle,item.variant,item.sku||'N/A',item.previousValue||'N/A',item.proposedValue||'N/A',item.changed?'Approved change':'Carried forward'];
  for(const [index,value] of cells.entries()){
   const td=document.createElement('td');
   td.dataset.label=headRow.cells[index].textContent;
   td.textContent=value;
   tr.append(td);
  }
  tr.lastChild.className=item.changed?'ready':'muted';body.append(tr);
 }
 table.append(body);wrapper.append(table);section.append(wrapper);
 $('selection').after(section);
}
function checkFresh(){exportPair=null;$('exportFootprint')?.remove();try{if(!report||!approved.size)return;if(!demo&&!fresh){event('stage_blocked',{stage:'export',reason:'fresh_catalog_missing'});return;}event('action_attempt',{action:'freshness_check'});exportPair=prepareExports(catalog,demo?catalog:fresh,report,approved);renderFootprint();event('freshness_ok');event('stage_recovered',{stage:'export',action:'retry'});if(!$('confirm').checked)event('stage_blocked',{stage:'export',reason:'confirmation_required'});$('freshStatus').textContent=demo?'Sample snapshot verified':'Snapshot matches. Store and export time unverified.';}catch(e){event('freshness_error',{code:'freshness'});event('action_failed',{action:'freshness_check',code:'freshness'});event('stage_blocked',{stage:'export',reason:'freshness_conflict'});$('freshStatus').textContent=e.message;}finally{sync();}}

let account=null,policy=null,claimId=null,claimReport=null,busy=false;
async function refreshAccount(reload=false){try{const bootstrap=!reload&&window.__SAFEPRICE_BOOTSTRAP__;if(bootstrap){account=bootstrap.account;policy=bootstrap.policy;}else{const [r,p]=await Promise.all([fetch('/api/account',{cache:'no-store'}),fetch('/api/policy',{cache:'no-store'})]);if(!r.ok||!p.ok)throw Error();const [accountData,policyData]=await Promise.all([r.json(),p.json()]);if(policyData.version!==1||policyData.privacy?.spreadsheetProcessing!=='browser-only'||policyData.privacy?.rawSpreadsheetUploads!==false)throw Error('Unsupported privacy policy');account=accountData;policy=policyData;}
 $('landingAccess').hidden=account.betaOne||account.signedIn;
 $('landingAccess').textContent=account.authEnabled?'Free preview. Log in to export.':'Free preview';
 $('freeDescription').textContent=account.betaOne?'Unlimited previews and exports':account.authEnabled?'Unlimited previews · One export per account':'Unlimited previews';
 $('pricingIntro').hidden=account.betaOne;
 $('adminLink').hidden=!account.admin;
 if(account.adminSetupId){$('adminSetup').textContent='Your admin setup ID: '+account.adminSetupId;$('adminSetup').hidden=false;}
 $('feedbackNav').hidden=$('feedbackLauncher').hidden=$('analyticsPreference').hidden=$('exportFeedback').hidden=$('pilotFeedback').hidden=!account.insightsAvailable;if(account.insightsAvailable&&location.hash==='#feedback')openDialog($('feedback'));updateFeedbackLauncherVisibility();
 if(!analyticsInitialized){analyticsInitialized=true;$('analyticsConsent').checked=initAnalytics(!!account.insightsAvailable);$('analyticsChoice').hidden=!account.insightsAvailable||hasAnalyticsPreference();recordLanding();}}catch{account=null;policy=null;}sync();}

const loadVersion={catalog:0,supplier:0};
const advancedIds=['priceMode','markup','locale','currency'];
const advancedDefaults={priceMode:'retail',markup:'25',locale:'plain',currency:''};
const advancedSettingsKey='safeprice.price-settings.v1';
let savedAdvanced={...advancedDefaults},advancedDraft={...advancedDefaults};
function readAdvanced(){return Object.fromEntries(advancedIds.map(id=>[id,$(id).value]));}
function persistedAdvanced(){try{const value=JSON.parse(localStorage.getItem(advancedSettingsKey)||'null');return advancedValid(value)?{...value}: {...advancedDefaults};}catch{return {...advancedDefaults};}}
function writeAdvanced(values){for(const id of advancedIds)$(id).value=values[id];}
function advancedValid(values){return ['retail','cost'].includes(values.priceMode)&&['plain','us','eu'].includes(values.locale)&&['','
function renderGuidance(){
 const validTarget=['price','cost'].includes($('target').value);
 const validMapping=$('sku').value!==''&&$('price').value!==''&&$('sku').value!==$('price').value&&validTarget;
 const incompatibleTarget=$('target').value==='cost'&&$('priceMode').value==='cost';
 const examples=$('mappingExamples');examples.replaceChildren();
 const targetName=$('target').value==='cost'?'cost per item':$('target').value==='price'?'selling price':'a Shopify field';
 $('mappingCheckText').textContent=validMapping&&supplier?'Match '+supplier.header[Number($('sku').value)]+' → Shopify SKU · '+targetName+' ← '+supplier.header[Number($('price').value)]+'.':!validTarget?'Choose whether this file updates selling price or cost per item.':'Choose two different supplier columns.';
 if(validMapping&&supplier){
  for(const row of supplier.rows.slice(0,3)){const example=document.createElement('div'),sku=document.createElement('span'),value=document.createElement('strong');sku.textContent=row[Number($('sku').value)]||'(blank SKU)';value.textContent=row[Number($('price').value)]||'(blank value)';example.append(sku,value);examples.append(example);}
 }

 const validThreshold=Number.isFinite(Number($('threshold').value))&&Number($('threshold').value)>0;
 $('scan').disabled=!(catalog&&supplier&&coreReady&&validMapping&&!incompatibleTarget&&validThreshold);
 const completion=[!!(catalog&&supplier),!!report,!!(report&&approved.size>0),!!(exportPair&&$('confirm').checked)];
 const stepNames=['Upload','Map','Review','Export'];
 for(const b of document.querySelectorAll('[data-step]')){const i=Number(b.dataset.step)-1,done=completion[i];b.classList.toggle('complete',done);b.querySelector('span').textContent=done?'✓':String(i+1);b.setAttribute('aria-label',done?stepNames[i]+' complete':stepNames[i]);}
 const pendingReview=report?.results.filter(r=>r.status==='review'&&!approved.has(r.id)).length||0;
 const actions=nextActions({hasCatalog:!!catalog,hasSupplier:!!supplier,validMapping,incompatibleTarget,validThreshold,coreReady,hasReport:!!report,selectedCount:approved.size,blocked:report?.results.filter(r=>r.status==='blocked').length||0,review:pendingReview,hasFresh:!!exportPair,demo,confirmed:$('confirm').checked,downloaded:!!rollbackCSV,canExport:!!(demo||account?.betaOne||account?.freeExport||claimId)});
 for(const [id,value] of Object.entries(actions))$(id).textContent=value;
 $('sampleContext').hidden=!demo;
 $('uploadResume').hidden=currentStep!==1||!landingStarted;
 $('clear').hidden=!(catalog||supplier||workbook);
 $('resumeTitle').textContent=catalog&&supplier?'Files ready':catalog||supplier?'One file left':'Choose your files';
 $('resumeHint').textContent=catalog&&supplier?'Check the supplier columns next.':catalog||supplier?actions.uploadNext:'Shopify catalogue CSV and supplier CSV or Excel.';
 $('resumeFiles').hidden=!(catalog&&supplier);
 $('openUploadDialog').textContent=currentStep===1&&catalog&&supplier?'Change files':'Upload files';
 $('mappingNext').hidden=!!(catalog&&supplier&&coreReady&&validMapping&&!incompatibleTarget&&validThreshold);
 $('reviewNext').hidden=approved.size>0 && !pendingReview;
 if(approved.size&&pendingReview)$('reviewNext').textContent=pendingReview+' flagged and excluded';
 $('uploadNext').hidden=Boolean(catalog)===Boolean(supplier);
 $('exportNext').hidden=!exportPair||(!rollbackCSV&&!$('confirm').checked);

 if(demo&&demoKey)$('sampleName').textContent=sample(demoKey).name;
 $('workspaceTitle').textContent=demo?'Practice':currentStep===1?'Files':'Update';
}
function invalidate(){clearFresh();report=null;approved.clear();claimId=null;claimReport=null;$('report').hidden=true;$('exportStage').hidden=true;showStep(Math.min(currentStep,catalog&&supplier?2:1),{scroll:false});$('confirm').checked=false;$('download').disabled=true;$('message').textContent='';}
function update(){if(catalog||supplier)$('workspaceDemo').hidden=true;$('demo').disabled=$('workspaceDemo').disabled=!coreReady;for(const b of document.querySelectorAll('[data-try-sample]'))b.disabled=!coreReady;const both=!!(catalog&&supplier);$('scan').disabled=!(both&&coreReady);$('toMap').disabled=!both;$('mappingPanel').hidden=!supplier;updateFileStates();showStep(Math.min(currentStep,maxStep({hasFiles:both,hasReport:!!report,selectedCount:approved.size})),{scroll:false});}
function preview(){const root=$('preview');root.replaceChildren();if(!supplier)return;const table=document.createElement('table');for(const values of [supplier.header,...supplier.rows.slice(0,5)]){const tr=document.createElement('tr');for(const v of values){const td=document.createElement('td');td.textContent=v;tr.append(td);}table.append(tr);}root.append(table);}
function mapping(){preview();$('mappingPanel').hidden=false;for(const id of ['sku','price']){const el=$(id);el.replaceChildren(new Option('Choose column',''));supplier.header.forEach((h,i)=>el.add(new Option(h,i)));el.disabled=false;let found=-1;try{found=column(supplier.header,id==='sku'?['sku','variant sku','item code','product code']:['price','new price','selling price','variant price']);}catch{}el.value=found>=0?String(found):'';}}
async function load(id){
  invalidate();if(demo){catalog=null;supplier=null;workbook=null;demo=false;demoKey=null;resetPriceSettings();$('excel').hidden=true;preview();}
  const version=++loadVersion[id];
  fileNotice[id]='';
  if(id==='catalog')catalog=null;else{supplier=null;workbook=null;$('excel').hidden=true;preview();}
  const file=$(id).files[0];update();if(!file)return;
  if(!operationStarted){track('operation_start',{},'real');operationStarted=true;}
  fileNotice[id]='Reading file…';updateFileStates();event('workspace_open');event('action_attempt',{action:id==='catalog'?'upload_catalog':'upload_supplier'});event('step_view',{stage:'upload'});
  try{if(file.size>10*1024*1024)throw Error('Maximum file size: 10 MB.');const bytes=await file.arrayBuffer();if(version!==loadVersion[id])return;fileNotice[id]='';if(id==='supplier'&&/\.xlsx$/i.test(file.name)){const book=new ExcelJS.Workbook();await book.xlsx.load(bytes);if(version!==loadVersion[id])return;workbook=book;$('sheet').replaceChildren();book.worksheets.forEach(w=>$('sheet').add(new Option(w.name,String(w.id))));$('headerRow').value=String(detectHeader(book.getWorksheet(Number($('sheet').value))));$('excel').hidden=false;readSheet();if(supplier){event('upload_ok',{kind:id,format:'xlsx',bytes:file.size,rows:supplier.rows.length,columns:supplier.header.length});event('stage_recovered',{stage:'upload',action:'upload'});observeUploadBlocker();}return;}const data=parseCSV(new TextDecoder('utf-8',{fatal:true}).decode(bytes));if(version!==loadVersion[id])return;if(id==='catalog')catalog=data;else{supplier=data;mapping();}event('upload_ok',{kind:id,format:'csv',bytes:file.size,rows:data.rows.length,columns:data.header.length});event('stage_recovered',{stage:'upload',action:'upload'});observeUploadBlocker();}
  catch(e){if(version===loadVersion[id]){event('upload_error',{kind:id,code:file?.size>10*1024*1024?'size':'parse'});event('action_failed',{action:id==='catalog'?'upload_catalog':'upload_supplier',code:file?.size>10*1024*1024?'size':'parse'});fileError(id,e instanceof TypeError?'Use a UTF-8 CSV or check the file format.':e.message);$(id).value='';}}update();
}
for(const id of ['catalog','supplier'])$(id).addEventListener('change',()=>load(id));
for(const id of ['catalog','supplier']){
 const card=$(id).closest('.upload-card');
 card.addEventListener('dragenter',e=>{e.preventDefault();e.stopPropagation();card.classList.add('is-dragover');});
 card.addEventListener('dragover',e=>{e.preventDefault();e.stopPropagation();if(e.dataTransfer)e.dataTransfer.dropEffect='copy';card.classList.add('is-dragover');});
 card.addEventListener('dragleave',e=>{e.preventDefault();e.stopPropagation();if(!card.contains(e.relatedTarget))card.classList.remove('is-dragover');});
 card.addEventListener('drop',e=>{
  e.preventDefault();e.stopPropagation();card.classList.remove('is-dragover');
  const file=e.dataTransfer?.files?.[0];if(!file)return;
  const allowed=id==='catalog'?/\.csv$/i:/\.(csv|xlsx)$/i;
  if(!allowed.test(file.name)){fileError(id,id==='catalog'?'Use a Shopify catalogue CSV.':'Use a supplier CSV or XLSX.');return;}
  try{const transfer=new DataTransfer();transfer.items.add(file);$(id).files=transfer.files;void load(id);}
  catch{fileError(id,'Could not read the dropped file.');}
 });
}
function readSheet(){if(!workbook)return;fileNotice.supplier='';invalidate();supplier=null;try{supplier=extractSheet(workbook.getWorksheet(Number($('sheet').value)),Number($('headerRow').value));mapping();}catch(e){event('upload_error',{kind:'supplier',code:'parse'});event('action_failed',{action:'upload_supplier',code:'parse'});fileError('supplier',e.message);preview();}update();}
$('extract').onclick=readSheet;for(const id of ['sheet','headerRow'])$(id).onchange=()=>{invalidate();supplier=null;preview();update();};
for(const id of ['sku','price','threshold','target'])$(id).addEventListener('change',()=>{event('mapping_changed',{field:id});invalidate();});
for(const id of advancedIds){$(id).addEventListener('input',()=>{advancedDraft[id]=$(id).value;renderAdvancedDraft();});$(id).addEventListener('change',()=>{advancedDraft[id]=$(id).value;renderAdvancedDraft();});}
document.querySelector('[data-dialog="advancedDialog"]').addEventListener('click',beginAdvancedDraft);
$('saveAdvancedSettings').addEventListener('click',()=>{
 const next=readAdvanced();
 if(!advancedValid(next)){advancedDraft=next;renderAdvancedDraft();return;}
 const changed=advancedIds.some(id=>String(next[id])!==String(savedAdvanced[id]));
 if(!changed)return;
 try{localStorage.setItem(advancedSettingsKey,JSON.stringify(next));}catch{$('advancedSaveStatus').textContent='Could not save settings in this browser. Your changes are still here.';return;}
 savedAdvanced={...next};advancedDraft={...next};
 $('advancedSaveStatus').textContent='Settings saved for this workspace.';
 $('message').textContent='Advanced price settings saved.';
 event('mapping_changed',{field:'advanced_settings'});
 invalidate();renderAdvancedDraft();$('advancedDialog').close();
});
$('cancelAdvancedSettings').addEventListener('click',()=>{discardAdvancedDraft();$('advancedDialog').close();});
$('closeAdvancedSettings').addEventListener('click',closeAdvanced);
$('advancedDialog').addEventListener('cancel',e=>{e.preventDefault();closeAdvanced();});
$('advancedDialog').addEventListener('click',e=>{if(e.target===$('advancedDialog')){e.preventDefault();e.stopImmediatePropagation();closeAdvanced();}},true);
async function loadDemo(key='risks'){
 if(!coreReady){$('message').textContent='Please wait for the processing engine.';return;}
 const fixture=sample(key);
 const hasRealInput=!demo&&(catalog||supplier||$('catalog').files.length||$('supplier').files.length);
 if(hasRealInput&&!await confirmDialog($('confirmDialog'),'Your current files and review will be replaced with sample data.','Load sample data'))return;
 tabs?.select('workspace',{hash:false});restoringStep=true;landingStarted=true;invalidate();loadVersion.catalog++;loadVersion.supplier++;fileNotice.catalog=fileNotice.supplier='';operationStarted=false;demo=true;demoKey=key;
 event('demo_start');event('workspace_open');workbook=null;$('excel').hidden=true;resetPriceSettings();
 $('priceMode').value=fixture.priceMode;$('target').value=fixture.target;$('markup').value=fixture.markup;
 $('catalog').value='';$('supplier').value='';catalog=parseCSV(fixture.catalogue);supplier=parseCSV(fixture.supplier);mapping();update();restoringStep=false;run();
}
document.querySelectorAll('[data-task-intent]').forEach(button=>{button.addEventListener('click',()=>{taskIntent=button.dataset.taskIntent;document.querySelectorAll('[data-task-intent]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));event('task_intent',{intent:taskIntent});renderGuidance();
 if(taskIntent==='unsure'){location.hash='tutorial';return;}
 const field=taskIntent==='cost'?'cost':'price';
 if(demo)$('exitSample').click();
 if($('target').value!==field){$('target').value=field;invalidate();}
 landingStarted=true;showStep(1);openUploadDialog();});button.disabled=false;});
document.querySelector('[data-task-skip]').addEventListener('click',()=>{$('taskPrompt').hidden=true;taskIntent=null;});
function startReal(){event('landing_upload_click');if(demo){$('exitSample').click();return;}landingStarted=true;showStep(1);openUploadDialog();}
$('startCheck').onclick=startReal;$('startCheck').disabled=false;
$('demo').onclick=()=>{event('landing_demo_click');void loadDemo();};
$('demo').disabled=false;
$('workspaceDemo').onclick=()=>void loadDemo();
$('exitSample').onclick=()=>{
 if(!demo)return;
 landingStarted=true;
 track('sample_exit',{},'sample');loadVersion.catalog++;loadVersion.supplier++;catalog=null;supplier=null;workbook=null;demo=false;demoKey=null;
 $('catalog').value='';$('supplier').value='';$('excel').hidden=true;resetPriceSettings();preview();invalidate();update();showStep(1);openUploadDialog();
};
for(const button of document.querySelectorAll('[data-try-sample]'))button.onclick=()=>{track('sample_template_click',{template:button.dataset.trySample},'sample');void loadDemo(button.dataset.trySample);};
for(const button of document.querySelectorAll('[data-sample-file]'))button.onclick=async()=>{
 const [key,kind,format]=button.dataset.sampleFile.split(':');const fixture=sample(key);button.disabled=true;
 $('sampleDownloadStatus').textContent='Preparing sample file…';
 try{
  let blob;
  if(format==='xlsx'){
   const book=new ExcelJS.Workbook(),sheet=book.addWorksheet('Supplier prices'),data=parseCSV(fixture[kind]);
   sheet.addRows([data.header,...data.rows]);sheet.getColumn(1).numFmt='@';
   blob=new Blob([await book.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }else blob=new Blob([fixture[kind]],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='SAMPLE-'+key+'-'+kind+'.'+format;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  track('sample_template_download',{template:key,kind,format},'sample');$('sampleDownloadStatus').textContent='Example file prepared. Use it only for practice.';
 }catch{$('sampleDownloadStatus').textContent='Could not prepare the file. Please try the CSV example instead.';}finally{button.disabled=false;}
};
initChallenge({onSample:()=>void loadDemo(),onReal:startReal,onEvent:(name,details={})=>track(name,details,'sample')});
$('scan').onclick=run;
function run(){event('action_attempt',{action:'scan'});restoringStep=true;invalidate();restoringStep=false;$('scanProgress').hidden=false;$('scan').disabled=true;requestAnimationFrame(()=>setTimeout(()=>{const started=performance.now();try{if(!coreReady)throw Error('Processing core not ready.');if(!['price','cost'].includes($('target').value))throw Error('Choose the Shopify field to update.');if(!Number.isFinite(Number($('threshold').value))||Number($('threshold').value)<=0)throw Error('Enter a positive review threshold.');if($('sku').value===''||$('price').value===''||$('sku').value===$('price').value)throw Error('Select different SKU and value columns.');if($('target').value==='cost'&&$('priceMode').value==='cost')throw Error('For cost updates, use the final price input type without markup.');const pc=Number($('price').value);const normalized={...supplier,rows:supplier.rows.map((r,j)=>r.map((v,i)=>{if(i!==pc)return v;const price=supplier.numeric?.[j]?.includes(i)?v:normalizePrice(v,$('locale').value,$('currency').value);return $('priceMode').value==='cost'?withMarkup(price,$('markup').value):price;}))};report=scan(catalog,normalized,Number($('sku').value),pc,Number($('threshold').value),$('target').value);approved=new Set(report.results.filter(r=>r.status==='ready').map(r=>r.id));event('scan_complete',scanMetrics(report,$('target').value,performance.now()-started));
 const reasonCode=reason=>reason.startsWith('Unsupported Excel')?'unsupported_cell':reason==='Missing SKU'?'missing_sku':reason==='Duplicate SKU'?'duplicate_sku':reason==='SKU not found in catalogue'?'unmatched_sku':reason==='Missing product handle'?'missing_handle':reason.startsWith('Invalid or ambiguous')?'invalid_value':reason.startsWith('No ')?'unchanged':'threshold_review';
 const findings=new Map();for(const item of report.results){const severity=item.status==='blocked'?'blocked':item.status==='review'?'review':item.status==='same'?'unchanged':null;if(!severity)continue;const reason=reasonCode(item.reason),key=severity+':'+reason;findings.set(key,{severity,reason,rows:(findings.get(key)?.rows||0)+1});}
 for(const finding of findings.values())event('scan_finding',finding);
 event('stage_recovered',{stage:'review',action:'scan'});riskRevealPending=true;page=0;$('filter').value='all';$('skuSearch').value='';$('sampleBadge').hidden=!demo;render();showStep(3);if(!approved.size){event('stage_blocked',{stage:'export',reason:'no_selection'});$('feedbackPrompt').textContent='What blocked your update?';}}catch(e){event('scan_error',{code:!coreReady?'engine':'mapping'});event('action_failed',{action:'scan',code:!coreReady?'engine':'mapping'});event('stage_blocked',{stage:'map',reason:!coreReady?'engine_loading':'invalid_mapping'});$('message').textContent=e.message;}finally{$('scanProgress').hidden=true;update();}},90));}
function render(){
  $('report').querySelector('.section-title h2').textContent=$('target').value==='cost'?'Review cost changes':'Review price changes';
  const field=$('target').value==='cost'?'cost per item':'selling price';
  $('activeSettingsSummary').textContent='Active: '+($('locale').value.toUpperCase())+' format'+($('currency').value?' · '+$('currency').value+' prefix':'')+' · '+($('priceMode').value==='cost'?'Cost + '+$('markup').value+'% markup':'Final price')+' · Flag above '+$('threshold').value+'%';
  $('exportStage').querySelector('h2').textContent='Export reviewed '+(field==='cost per item'?'costs':'selling prices');
  document.querySelector('.review-table').setAttribute('aria-label',field+' change results');
  const stats=$('stats');
  if(!stats.children.length){for(const [status,label] of [['ready','Ready'],['review','Review required'],['blocked','Blocked'],['same','Unchanged']]){const button=document.createElement('button'),num=document.createElement('strong'),caption=document.createElement('small');button.type='button';button.className='review-filter-card';button.dataset.status=status;num.className=status;caption.textContent=label;button.append(num,caption);button.onclick=()=>{$('filter').value=$('filter').value===status?'all':status;page=0;render();};stats.append(button);}}
  const counts={ready:0,review:0,blocked:0,same:0};for(const row of report.results)counts[row.status]++;
  for(const button of stats.children){button.querySelector('strong').textContent=counts[button.dataset.status];button.setAttribute('aria-pressed',String($('filter').value===button.dataset.status));}
  const filtered=visibleReviewRows(report.results,$('filter').value,$('skuSearch').value),size=50;page=Math.max(0,Math.min(page,Math.ceil(filtered.length/size)-1));const body=$('rows');body.replaceChildren();
  for(const r of filtered.slice(page*size,(page+1)*size)){const tr=document.createElement('tr'),box=document.createElement('input'),cell=document.createElement('td');box.type='checkbox';box.setAttribute('aria-label','Apply '+($('target').value==='cost'?'cost':'price')+' for '+r.sku);box.disabled=!['ready','review'].includes(r.status);box.checked=approved.has(r.id);box.onchange=()=>{exportPair=null;clearDownloads();claimId=null;claimReport=null;if(box.checked)approved.add(r.id);else approved.delete(r.id);event('selection_changed',{selected:approved.size});$('confirm').checked=false;checkFresh();};cell.append(box);tr.append(cell);
  for(const v of [r.sku||'N/A',r.old||'N/A',r.newPrice||r.raw||'N/A',changeLabel(r),r.reason]){const td=document.createElement('td');td.textContent=v;tr.append(td);}tr.lastChild.className=r.status;const hint=reviewHint(r,$('threshold').value);
  if(r.status==='review'){
   // Keep the full engine reason for assistive technology alongside the specific cause.
   const reason=document.createElement('span');
   reason.className='sr-only';
   reason.textContent=r.reason;
   tr.lastChild.replaceChildren(reason);
  }
  if(hint){
   const help=document.createElement('small');
   help.id='rowHint-'+r.id;
   help.textContent=(r.status==='blocked'?'Blocked · ':'Review · ')+hint;
   tr.lastChild.append(help);
   box.setAttribute('aria-describedby',help.id);
  }
  if(riskRevealPending&&['review','blocked'].includes(r.status))tr.classList.add('risk-reveal');body.append(tr);}riskRevealPending=false;
  const filtering=$('filter').value!=='all'||!!$('skuSearch').value;
  $('pagination').hidden=filtered.length<=size;
  $('clearReviewFilters').hidden=!filtering;
  $('pageInfo').hidden=!filtering && filtered.length>0 && filtered.length<=size;
  $('pageInfo').textContent=filtered.length?('Showing '+(page*size+1)+'–'+Math.min((page+1)*size,filtered.length)+' of '+filtered.length):'No matching records. Clear filters to see all supplier rows.';$('prev').disabled=page===0;$('next').disabled=(page+1)*size>=filtered.length;sync();
}
function sync(){
 $('importLimits').hidden=demo;
 const loginAvailable=!!account?.authEnabled&&!account.signedIn;
 const showExportLogin=!demo&&!account?.betaOne&&loginAvailable&&!claimId;
 $('downloadManifest').hidden=demo||!operationManifest;
 $('manifestStatus').hidden=demo||!operationManifest;
 $('rollback').hidden=!rollbackCSV;
 const count=approved.size;
 $('reviewSelectionCount').textContent=count+(count===1?' change':' changes')+' selected';
 $('toExport').disabled=!count;
 document.querySelector('[data-step="4"]').disabled=!report||!count;
 $('selection').textContent=count+($('target').value==='cost'?' cost':' price')+(count===1?' change':' changes')+' selected';
 $('download').disabled=busy||!exportPair||!count||!$('confirm').checked||(!demo&&!account?.betaOne&&!account?.freeExport&&!claimId);
 $('signIn').hidden=$('exportHelp').hidden=!showExportLogin;
 $('logout').hidden=!account?.signedIn;
 $('headerSignIn').hidden=!loginAvailable;
 $('creditStatus').hidden=demo||!!account?.betaOne||showExportLogin;
 $('creditStatus').textContent=account?.freeExport?'One free export available.':claimId?'Export reserved. Retry if needed.':account?.signedIn?'Free export used.':'Export access unavailable.';
 renderGuidance();
}
$('confirm').onchange=()=>{event('confirmation_changed',{confirmed:$('confirm').checked});if($('confirm').checked)event('stage_recovered',{stage:'export',action:'confirm'});sync();};$('filter').onchange=()=>{page=0;render();};$('skuSearch').oninput=()=>{page=0;render();};$('clearReviewFilters').onclick=()=>{$('skuSearch').value='';$('filter').value='all';page=0;render();$('skuSearch').focus();};$('prev').onclick=()=>{page--;render();};$('next').onclick=()=>{page++;render();};$('select').onclick=()=>{exportPair=null;clearDownloads();claimId=null;claimReport=null;approved=new Set(report.results.filter(r=>r.status==='ready').map(r=>r.id));$('confirm').checked=false;render();checkFresh();};
$('download').onclick=async()=>{if(busy)return;event('action_attempt',{action:'download_update'});busy=true;sync();try{const current=report;const pair=exportPair;if(!pair)throw Error('Verify the fresh catalogue first.');const csv=toCSV(pair.update);if(!demo){if(!claimId||claimReport!==current){claimId=crypto.randomUUID();claimReport=current;}const response=await fetch('/api/export/claim',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({requestId:claimId})});if(!response.ok){const error=await response.json();throw Error(error.error||'Unable to claim export');}if(current!==report||pair!==exportPair)throw Error('Report changed during export.');const granted=await response.json();account={...account,betaOne:!!granted.betaOne,freeExport:!!granted.betaOne};}const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=demo?'SAMPLE-safeprice.csv':'safeprice-updated.csv';a.click();event('export_update',{rows:pair.update.rows.length});event('stage_recovered',{stage:'export',action:'confirm'});$('feedbackPrompt').textContent='How did the export go?';if(!demo&&analyticsAllowed()){resetImportOutcome();$('importOutcome').hidden=false;}rollbackCSV=toCSV(pair.rollback);$('rollback').disabled=false;operationManifest=demo?null:{schema:'safeprice-recovery-v1',version:1,operationId:crypto.randomUUID(),update:pair.update,previous:pair.rollback};$('downloadManifest').disabled=demo;
 $('repeatReview').hidden=demo;
 $('manifestStatus').textContent=manifestHelp;if(!demo){claimId=null;claimReport=null;}setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){event('export_error',{code:'download'});event('action_failed',{action:'download_update',code:'download'});$('message').textContent=e.message;}finally{busy=false;sync();}};

const templateKey='safeprice.mapping.v1';
function templates(){try{return JSON.parse(localStorage.getItem(templateKey)||'[]');}catch{return [];}}
function refreshTemplates(){ $('templates').replaceChildren(new Option('Choose template',''));templates().forEach((t,i)=>$('templates').add(new Option(t.name,String(i))));}
$('saveTemplate').onclick=()=>{event('action_attempt',{action:'save_mapping'});try{if(!supplier)throw Error('Load a supplier file first.');if($('sku').value===''||$('price').value===''||$('sku').value===$('price').value)throw Error('Select distinct supplier columns first.');if(!['price','cost'].includes($('target').value))throw Error('Choose the Shopify field to update.');if(!Number.isFinite(Number($('threshold').value))||Number($('threshold').value)<=0)throw Error('Enter a positive review threshold.');const name=$('templateName').value.trim();if(!name)throw Error('Enter a template name.');const list=templates().filter(t=>t.name!==name);list.push({version:2,name,sku:supplier.header[Number($('sku').value)],price:supplier.header[Number($('price').value)],target:$('target').value,threshold:String($('threshold').value),locale:$('locale').value,currency:$('currency').value,priceMode:$('priceMode').value,markup:$('markup').value});localStorage.setItem(templateKey,JSON.stringify(list));refreshTemplates();event('template_saved');$('message').textContent='Mapping saved on this browser, including destination and threshold.';}catch(e){event('template_error');event('action_failed',{action:'save_mapping',code:'mapping'});$('message').textContent=e.message;}};
$('useTemplate').onclick=()=>{event('action_attempt',{action:'use_mapping'});try{if(!supplier||$('templates').value==='')throw Error('Load a supplier file and select a template.');const t=templates()[Number($('templates').value)];const sku=supplier.header.indexOf(t.sku),price=supplier.header.indexOf(t.price);if(sku<0||price<0||sku===price)throw Error('Template columns do not match this supplier file.');invalidate();$('sku').value=String(sku);$('price').value=String(price);$('locale').value=t.locale||'plain';$('currency').value=t.currency||'';$('priceMode').value=t.priceMode||'retail';$('markup').value=t.markup||'25';savedAdvanced=readAdvanced();advancedDraft={...savedAdvanced};renderAdvancedDraft();const hasIntent=t.version===2&&['price','cost'].includes(t.target)&&Number.isFinite(Number(t.threshold))&&Number(t.threshold)>0;if(hasIntent){$('target').value=t.target;$('threshold').value=String(t.threshold);}else{if(![...$('target').options].some(o=>o.value===''))$('target').insertBefore(new Option('Choose Shopify field',''),$('target').firstChild);$('target').value='';$('threshold').value='';$('message').textContent='This saved mapping is from an older version and does not remember the Shopify destination or threshold. Choose both manually, then save the mapping again.';}renderGuidance();event('template_used');}catch(e){event('template_error');event('action_failed',{action:'use_mapping',code:'mapping'});$('message').textContent=e.message;}};
refreshTemplates();


$('ai').onclick=()=>{event('ai_interest');$('aiStatus').textContent='Choose the columns manually.';};
$('newReview').onclick=()=>$('clear').click();
$('clear').onclick=async()=>{if((catalog||supplier)&&!await confirmDialog($('confirmDialog'),operationManifest?'Save your files first. Reset clears this review and its recovery manifest. Saved mappings remain.':'Clear the current files and review? Saved mappings will remain.','Reset workspace'))return;event('workflow_reset');tabs?.select('workspace');location.reload();};

$('openUploadDialog').onclick=openUploadDialog;$('uploadDialog').querySelector('[data-upload-close]').onclick=closeUploadDialog;$('toMap').onclick=()=>{closeUploadDialog();showStep(2);};$('toExport').onclick=()=>showStep(4);document.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>Number(b.dataset.step)===1?openUploadDialog():showStep(Number(b.dataset.step)));document.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>Number(b.dataset.back)===1?openUploadDialog():showStep(Number(b.dataset.back)));update();
$('freshFile').onchange=async()=>{const version=++freshVersion;fresh=null;exportPair=null;clearDownloads();$('confirm').checked=false;$('freshStatus').textContent='Checking catalogue…';sync();try{const file=$('freshFile').files[0];if(!file)throw Error('Select a fresh catalogue.');event('action_attempt',{action:'upload_fresh'});if(file.size>10*1024*1024)throw Error('Maximum file size: 10 MB.');const data=parseCSV(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));if(version!==freshVersion)return;fresh=data;event('upload_ok',{kind:'fresh',format:'csv',bytes:file.size,rows:data.rows.length,columns:data.header.length});event('stage_recovered',{stage:'export',action:'fresh_catalog'});checkFresh();}catch(e){if(version===freshVersion){event('upload_error',{kind:'fresh',code:file?.size>10*1024*1024?'size':'parse'});event('action_failed',{action:'upload_fresh',code:file?.size>10*1024*1024?'size':'parse'});$('freshStatus').textContent=e.message;}}};
$('rollback').onclick=()=>{if(!rollbackCSV)return;event('action_attempt',{action:'download_previous'});const url=URL.createObjectURL(new Blob([rollbackCSV],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=demo?'SAMPLE-previous-values.csv':'safeprice-previous-values.csv';a.click();event('export_rollback',{rows:exportPair?.rollback.rows.length||0});event('stage_recovered',{stage:'export',action:'retry'});setTimeout(()=>URL.revokeObjectURL(url),1000);};
const importOutcomeState={tested:null,result:null,reason:'none'};
function resetImportOutcome(){importOutcomeState.tested=null;importOutcomeState.result=null;importOutcomeState.reason='none';document.querySelectorAll('[data-import-tested],[data-import-result]').forEach(b=>b.setAttribute('aria-pressed','false'));$('importResultGroup').hidden=true;$('importReasonField').hidden=true;$('importReason').value='';$('submitImportOutcome').disabled=true;$('importOutcomeStatus').textContent='';}
function updateImportOutcome(){const yes=importOutcomeState.tested==='yes';$('importResultGroup').hidden=!yes;$('importReasonField').hidden=!yes||importOutcomeState.result!=='not_matched';$('submitImportOutcome').disabled=!importOutcomeState.tested||(yes&&(!importOutcomeState.result||(importOutcomeState.result==='not_matched'&&!importOutcomeState.reason)));}
document.querySelectorAll('[data-import-tested]').forEach(button=>button.addEventListener('click',()=>{importOutcomeState.tested=button.dataset.importTested;importOutcomeState.result=importOutcomeState.tested==='yes'?null:'not_asked';importOutcomeState.reason='none';document.querySelectorAll('[data-import-tested]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));document.querySelectorAll('[data-import-result]').forEach(b=>b.setAttribute('aria-pressed','false'));$('importReason').value='';updateImportOutcome();}));
document.querySelectorAll('[data-import-result]').forEach(button=>button.addEventListener('click',()=>{importOutcomeState.result=button.dataset.importResult;importOutcomeState.reason='none';document.querySelectorAll('[data-import-result]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));$('importReason').value='';updateImportOutcome();}));
$('importReason').addEventListener('change',()=>{importOutcomeState.reason=$('importReason').value||'';updateImportOutcome();});
$('dismissImportOutcome').onclick=()=>{$('importOutcome').hidden=true;};
$('submitImportOutcome').onclick=async()=>{const button=$('submitImportOutcome');if(button.disabled)return;button.disabled=true;$('importOutcomeStatus').textContent='Sending…';try{await submitImportOutcome({tested:importOutcomeState.tested,result:importOutcomeState.result,reason:importOutcomeState.reason});$('importOutcomeStatus').textContent='Thanks. Your self-reported outcome was recorded.';button.hidden=true;document.querySelectorAll('[data-import-tested],[data-import-result]').forEach(b=>b.disabled=true);$('dismissImportOutcome').hidden=true;}catch{$('importOutcomeStatus').textContent='Could not send your response. Check your connection and try again.';button.disabled=false;}};
function chooseAnalytics(value){setAnalyticsConsent(value);$('analyticsConsent').checked=value;$('analyticsChoice').hidden=true;if(value){recordLanding();event('step_view',{stage:['upload','map','review','export'][currentStep-1]});}}
$('analyticsConsent').onchange=()=>chooseAnalytics($('analyticsConsent').checked);
$('analyticsAccept').onclick=()=>chooseAnalytics(true);
$('analyticsDecline').onclick=()=>chooseAnalytics(false);
function openFeedback(e){e?.preventDefault();if(account?.insightsAvailable){event('feedback_open');$('feedbackStatus').textContent='';openDialog($('feedback'));}}
function updateFeedbackLauncherVisibility(){
 const launcher=$('feedbackLauncher');
 const dialogOpen=!!document.querySelector('dialog[open]');
 const important=[...document.querySelectorAll('#download,#toExport,.app-nav,.dialog-actions')].some(el=>{
  if(el.hidden||el.closest('[hidden]'))return false;
  const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom>innerHeight-92&&r.top<innerHeight;
 });
 launcher.hidden=!account?.insightsAvailable||dialogOpen||important;
}
window.addEventListener('scroll',updateFeedbackLauncherVisibility,{passive:true});
window.addEventListener('resize',updateFeedbackLauncherVisibility);
window.addEventListener('beforeunload',e=>{if($('advancedDialog').open&&advancedChanged()){e.preventDefault();e.returnValue='';}});
new MutationObserver(updateFeedbackLauncherVisibility).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open','hidden']});
$('feedbackLauncher').addEventListener('click',e=>{$('feedbackLauncher').classList.remove('attention');openFeedback(e);});
$('analyticsDetails').onclick=e=>{e.preventDefault();tabs.select('privacy');$('privacy').querySelector('details').open=true;};
$('exportFeedback').onclick=openFeedback;
$('pilotFeedbackButton').onclick=openFeedback;

$('feedbackNav').addEventListener('click',openFeedback);
$('feedback').addEventListener('close',()=>{$('feedbackLauncher').classList.remove('attention');if(location.hash==='#feedback')history.replaceState(null,'','#'+tabs.active);});
$('mappingDialog').addEventListener('close',()=>{$('mappingStatus').textContent='';});
new MutationObserver(()=>{if($('mappingDialog').open){$('mappingStatus').textContent=$('message').textContent;}}).observe($('message'),{childList:true,characterData:true,subtree:true});
// Keep a populated workspace in this tab across the provider redirect.
let awaitingLogin=false,loginDeadline=0;
function showLogin(){
 if(!account?.authEnabled||account.signedIn)return;
 const keepWork=!!(catalog||supplier||workbook||report||landingStarted);
 $('googleLogin').target=keepWork?'_blank':'_self';
 $('loginNote').textContent=keepWork?'Opens a new tab. Return here to continue.':account.betaOne?'You can continue as a guest.':'Guests can preview changes. Log in to export.';
 openDialog($('loginDialog'));
}
$('headerSignIn').onclick=$('signIn').onclick=showLogin;
$('googleLogin').onclick=()=>{
 event('sign_in_clicked');
 awaitingLogin=$('googleLogin').target==='_blank';
 loginDeadline=Date.now()+300000;
 $('loginDialog').close();
};
async function resumeLogin(){
 if(!awaitingLogin||document.hidden||Date.now()>loginDeadline)return;
 awaitingLogin=false;
 await refreshAccount(true);
 if(!account?.signedIn && Date.now()<loginDeadline)awaitingLogin=true;
 if(account?.signedIn&&$('loginDialog').open)$('loginDialog').close();
}
window.addEventListener('focus',resumeLogin);
document.addEventListener('visibilitychange',resumeLogin);
let feedbackId=null,feedbackPayload=null;
$('feedbackForm').addEventListener('submit',async e=>{
 e.preventDefault();if($('feedbackSubmit').disabled)return;
 const payload={category:$('feedbackCategory').value,message:$('feedbackMessage').value.trim(),replyEmail:$('feedbackEmail').value.trim(),session:currentAnalyticsSession()};
 if(!feedbackId||feedbackPayload!==JSON.stringify(payload)){feedbackId=crypto.randomUUID();feedbackPayload=JSON.stringify(payload);}
 $('feedbackSubmit').disabled=true;$('feedbackStatus').textContent='Saving…';
 try{const r=await fetch('/api/insights/feedback',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:feedbackId,...payload})});const result=await r.json();
 if(!r.ok||!result.saved)throw Error();
 $('feedbackStatus').textContent=result.delivery==='sent'?'Thank you! Feedback saved and emailed.':'Thank you! Feedback saved for the owner; email delivery is pending or unavailable.';
 $('feedbackForm').reset();feedbackId=null;feedbackPayload=null;event('feedback_sent');
 }catch{$('feedbackStatus').textContent='Unable to confirm feedback was saved. Please retry.';}finally{$('feedbackSubmit').disabled=false;}
});
$('buy').onclick=()=>{$('creditStatus').textContent='Checkout is unavailable.';};


let recoveryManifest=null,recoveryCatalogue=null,recoveryResult=null;
function updateRecoveryControls(){$('prepareRecovery').disabled=!(recoveryManifest&&recoveryCatalogue);$('downloadRecovery').disabled=!(recoveryResult&&recoveryResult.file.rows.length);}
$('downloadManifest').onclick=()=>{
 if(!operationManifest)return;
 const url=URL.createObjectURL(new Blob([JSON.stringify(operationManifest)],{type:'application/json'}));
 const link=document.createElement('a');link.href=url;link.download='safeprice-recovery-manifest.json';link.click();track('export_manifest',{},'real');
 setTimeout(()=>URL.revokeObjectURL(url),1000);
 $('manifestStatus').textContent='Manifest prepared. Keep it securely with both CSVs.';
};
$('recoveryManifest').addEventListener('change',async()=>{
 recoveryManifest=null;recoveryResult=null;$('recoveryReport').replaceChildren();$('recoveryManifestStatus').textContent='';updateRecoveryControls();
 const file=$('recoveryManifest').files[0];if(!file)return;
 try{if(!policy?.capabilities?.recovery)throw Error('Recovery policy is unavailable. Refresh the page and try again.');if(file.size>policy.limits.recoveryFileBytes)throw Error('Manifest must be 10 MB or smaller.');const value=JSON.parse(await file.text());if(value?.schema!=='safeprice-recovery-v1'||value?.version!==1||!value.operationId)throw Error('This is not a supported SafePrice recovery manifest.');if(!Array.isArray(value.update?.rows)||value.update.rows.length>policy.limits.recoveryRows)throw Error('This recovery operation exceeds the current row limit.');recoveryManifest=value;$('recoveryManifestStatus').textContent='Manifest ready · '+value.operationId;}
 catch(error){$('recoveryManifestStatus').textContent=error.message;}updateRecoveryControls();
});
$('recoveryCatalogue').addEventListener('change',async()=>{
 recoveryCatalogue=null;recoveryResult=null;$('recoveryReport').replaceChildren();$('recoveryCatalogueStatus').textContent='';updateRecoveryControls();
 const file=$('recoveryCatalogue').files[0];if(!file)return;
 try{if(!policy?.capabilities?.recovery)throw Error('Recovery policy is unavailable. Refresh the page and try again.');if(file.size>policy.limits.recoveryFileBytes)throw Error('Current catalogue must be 10 MB or smaller.');recoveryCatalogue=parseCSV(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));if(recoveryCatalogue.rows.length>policy.limits.recoveryRows)throw Error('The current catalogue exceeds the recovery row limit.');$('recoveryCatalogueStatus').textContent='Catalogue ready · '+recoveryCatalogue.rows.length+' rows';}
 catch(error){recoveryCatalogue=null;$('recoveryCatalogueStatus').textContent=error.message;}updateRecoveryControls();
});
$('prepareRecovery').onclick=()=>{
 recoveryResult=null;$('recoveryReport').replaceChildren();$('recoveryStatus').textContent='Comparing current values with the saved operation…';updateRecoveryControls();
 try{
  if(!policy?.capabilities?.recovery||policy.workflow?.recoveryMode!=='local-compare-only')throw Error('Recovery policy is unavailable. Refresh the page and try again.');
  recoveryResult=prepareRecovery(recoveryCatalogue,recoveryManifest);const summary=recoveryResult.summary;
  $('recoveryStatus').textContent=summary.restoreVariantRows+' variant rows can be restored across '+summary.productsReady+' product groups; '+summary.productsAlreadyOriginal+' groups are already at their previous values; '+summary.productsBlocked+' groups are held for review.';
  for(const item of recoveryResult.conflicts){const p=document.createElement('p');p.className='recovery-conflict';p.textContent=item.handle+': '+item.reason;$('recoveryReport').append(p);}
  if(!summary.restoreVariantRows)$('recoveryStatus').textContent+=' No recovery CSV is needed or safe to generate.';
 }catch(error){$('recoveryStatus').textContent=error.message;recoveryResult=null;}
 updateRecoveryControls();
};
$('downloadRecovery').onclick=()=>{
 if(!recoveryResult?.file.rows.length)return;
 const url=URL.createObjectURL(new Blob([toCSV(recoveryResult.file)],{type:'text/csv;charset=utf-8'}));
 const link=document.createElement('a');link.href=url;link.download='safeprice-reviewed-recovery.csv';link.click();track('export_recovery',{},'real');
 $('recoveryStatus').textContent+=' Recovery CSV prepared locally. Review Shopify’s import preview; SafePrice does not import it.';
 setTimeout(()=>URL.revokeObjectURL(url),1000);
};

const tutorialSlides=[...document.querySelectorAll('.tutorial-slide')];
let tutorialStep=0;
function showTutorial(){
  tutorialSlides.forEach((slide,i)=>{slide.hidden=i!==tutorialStep;});
  $('tutorialProgress').textContent='Step '+(tutorialStep+1)+' of '+tutorialSlides.length;
  $('tutorialMeter').value=tutorialStep+1;
  $('tutorialPrev').disabled=tutorialStep===0;
  $('tutorialNext').textContent=tutorialStep===tutorialSlides.length-1?'Start my scan':'Next step';
}
$('tutorialPrev').onclick=()=>{tutorialStep=Math.max(0,tutorialStep-1);showTutorial();};
$('tutorialNext').onclick=()=>{if(tutorialStep===tutorialSlides.length-1){tabs.select('workspace');startReal();return;}tutorialStep++;showTutorial();};
$('tutorialDemo').onclick=()=>void loadDemo();
tabs=initTabs(document.querySelector('.app-nav'),{aliases:{terms:'privacy',refunds:'privacy'},onChange:key=>{
 if(key==='workspace')recordLanding();
 if(key==='tutorial'){ $('tutorial').scrollIntoView({block:'start'});event('tutorial_open'); }
 if(key==='pricing'){ $('pricing').querySelector('details').open=true;event('pricing_view'); }
 if(key==='privacy'&&['#terms','#refunds'].includes(location.hash))document.querySelector(location.hash+' details').open=true;
}});
document.querySelectorAll('a[href="#tutorial"]:not([data-tab])').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();closeUploadDialog();tabs.select('tutorial');}));
document.querySelector('.brand').addEventListener('click',e=>{e.preventDefault();tabs.select('workspace');landingStarted=false;showStep(1,{scroll:false});recordLanding();window.scrollTo(0,0);});
showTutorial();
refreshAccount();

,'€','£'].includes(values.currency)&&Number.isFinite(Number(values.markup))&&Number(values.markup)>=0&&Number(values.markup)<=10000;}
function advancedChanged(){return advancedIds.some(id=>String(advancedDraft[id])!==String(savedAdvanced[id]));}
function renderAdvancedDraft(){
 const valid=advancedValid(advancedDraft);
 $('advancedValidation').textContent=valid?'':'Enter a valid markup from 0 to 10000 and choose supported format options.';
 $('saveAdvancedSettings').disabled=!advancedChanged()||!valid;
}
function beginAdvancedDraft(){savedAdvanced=readAdvanced();advancedDraft={...savedAdvanced};$('advancedSaveStatus').textContent='';renderAdvancedDraft();}
function discardAdvancedDraft(){advancedDraft={...savedAdvanced};writeAdvanced(savedAdvanced);$('advancedSaveStatus').textContent='';renderAdvancedDraft();}
function closeAdvanced(){if(advancedChanged()&&!window.confirm('Discard unsaved price settings?'))return;discardAdvancedDraft();$('advancedDialog').close();}
function resetPriceSettings(){const values=persistedAdvanced();for(const [id,value] of Object.entries({...values,target:'price',threshold:'30'}))$(id).value=value;savedAdvanced={...values};advancedDraft={...values};renderAdvancedDraft();}
writeAdvanced(persistedAdvanced());savedAdvanced=readAdvanced();advancedDraft={...savedAdvanced};renderAdvancedDraft();
function renderGuidance(){
 const validTarget=['price','cost'].includes($('target').value);
 const validMapping=$('sku').value!==''&&$('price').value!==''&&$('sku').value!==$('price').value&&validTarget;
 const incompatibleTarget=$('target').value==='cost'&&$('priceMode').value==='cost';
 const examples=$('mappingExamples');examples.replaceChildren();
 const targetName=$('target').value==='cost'?'cost per item':$('target').value==='price'?'selling price':'a Shopify field';
 $('mappingCheckText').textContent=validMapping&&supplier?'Match '+supplier.header[Number($('sku').value)]+' → Shopify SKU · '+targetName+' ← '+supplier.header[Number($('price').value)]+'.':!validTarget?'Choose whether this file updates selling price or cost per item.':'Choose two different supplier columns.';
 if(validMapping&&supplier){
  for(const row of supplier.rows.slice(0,3)){const example=document.createElement('div'),sku=document.createElement('span'),value=document.createElement('strong');sku.textContent=row[Number($('sku').value)]||'(blank SKU)';value.textContent=row[Number($('price').value)]||'(blank value)';example.append(sku,value);examples.append(example);}
 }

 const validThreshold=Number.isFinite(Number($('threshold').value))&&Number($('threshold').value)>0;
 $('scan').disabled=!(catalog&&supplier&&coreReady&&validMapping&&!incompatibleTarget&&validThreshold);
 const completion=[!!(catalog&&supplier),!!report,!!(report&&approved.size>0),!!(exportPair&&$('confirm').checked)];
 const stepNames=['Upload','Map','Review','Export'];
 for(const b of document.querySelectorAll('[data-step]')){const i=Number(b.dataset.step)-1,done=completion[i];b.classList.toggle('complete',done);b.querySelector('span').textContent=done?'✓':String(i+1);b.setAttribute('aria-label',done?stepNames[i]+' complete':stepNames[i]);}
 const pendingReview=report?.results.filter(r=>r.status==='review'&&!approved.has(r.id)).length||0;
 const actions=nextActions({hasCatalog:!!catalog,hasSupplier:!!supplier,validMapping,incompatibleTarget,validThreshold,coreReady,hasReport:!!report,selectedCount:approved.size,blocked:report?.results.filter(r=>r.status==='blocked').length||0,review:pendingReview,hasFresh:!!exportPair,demo,confirmed:$('confirm').checked,downloaded:!!rollbackCSV,canExport:!!(demo||account?.betaOne||account?.freeExport||claimId)});
 for(const [id,value] of Object.entries(actions))$(id).textContent=value;
 $('sampleContext').hidden=!demo;
 $('uploadResume').hidden=currentStep!==1||!landingStarted;
 $('clear').hidden=!(catalog||supplier||workbook);
 $('resumeTitle').textContent=catalog&&supplier?'Files ready':catalog||supplier?'One file left':'Choose your files';
 $('resumeHint').textContent=catalog&&supplier?'Check the supplier columns next.':catalog||supplier?actions.uploadNext:'Shopify catalogue CSV and supplier CSV or Excel.';
 $('resumeFiles').hidden=!(catalog&&supplier);
 $('openUploadDialog').textContent=currentStep===1&&catalog&&supplier?'Change files':'Upload files';
 $('mappingNext').hidden=!!(catalog&&supplier&&coreReady&&validMapping&&!incompatibleTarget&&validThreshold);
 $('reviewNext').hidden=approved.size>0 && !pendingReview;
 if(approved.size&&pendingReview)$('reviewNext').textContent=pendingReview+' flagged and excluded';
 $('uploadNext').hidden=Boolean(catalog)===Boolean(supplier);
 $('exportNext').hidden=!exportPair||(!rollbackCSV&&!$('confirm').checked);

 if(demo&&demoKey)$('sampleName').textContent=sample(demoKey).name;
 $('workspaceTitle').textContent=demo?'Practice':currentStep===1?'Files':'Update';
}
function invalidate(){clearFresh();report=null;approved.clear();claimId=null;claimReport=null;$('report').hidden=true;$('exportStage').hidden=true;showStep(Math.min(currentStep,catalog&&supplier?2:1),{scroll:false});$('confirm').checked=false;$('download').disabled=true;$('message').textContent='';}
function update(){if(catalog||supplier)$('workspaceDemo').hidden=true;$('demo').disabled=$('workspaceDemo').disabled=!coreReady;for(const b of document.querySelectorAll('[data-try-sample]'))b.disabled=!coreReady;const both=!!(catalog&&supplier);$('scan').disabled=!(both&&coreReady);$('toMap').disabled=!both;$('mappingPanel').hidden=!supplier;updateFileStates();showStep(Math.min(currentStep,maxStep({hasFiles:both,hasReport:!!report,selectedCount:approved.size})),{scroll:false});}
function preview(){const root=$('preview');root.replaceChildren();if(!supplier)return;const table=document.createElement('table');for(const values of [supplier.header,...supplier.rows.slice(0,5)]){const tr=document.createElement('tr');for(const v of values){const td=document.createElement('td');td.textContent=v;tr.append(td);}table.append(tr);}root.append(table);}
function mapping(){preview();$('mappingPanel').hidden=false;for(const id of ['sku','price']){const el=$(id);el.replaceChildren(new Option('Choose column',''));supplier.header.forEach((h,i)=>el.add(new Option(h,i)));el.disabled=false;let found=-1;try{found=column(supplier.header,id==='sku'?['sku','variant sku','item code','product code']:['price','new price','selling price','variant price']);}catch{}el.value=found>=0?String(found):'';}}
async function load(id){
  invalidate();if(demo){catalog=null;supplier=null;workbook=null;demo=false;demoKey=null;resetPriceSettings();$('excel').hidden=true;preview();}
  const version=++loadVersion[id];
  fileNotice[id]='';
  if(id==='catalog')catalog=null;else{supplier=null;workbook=null;$('excel').hidden=true;preview();}
  const file=$(id).files[0];update();if(!file)return;
  if(!operationStarted){track('operation_start',{},'real');operationStarted=true;}
  fileNotice[id]='Reading file…';updateFileStates();event('workspace_open');event('action_attempt',{action:id==='catalog'?'upload_catalog':'upload_supplier'});event('step_view',{stage:'upload'});
  try{if(file.size>10*1024*1024)throw Error('Maximum file size: 10 MB.');const bytes=await file.arrayBuffer();if(version!==loadVersion[id])return;fileNotice[id]='';if(id==='supplier'&&/\.xlsx$/i.test(file.name)){const book=new ExcelJS.Workbook();await book.xlsx.load(bytes);if(version!==loadVersion[id])return;workbook=book;$('sheet').replaceChildren();book.worksheets.forEach(w=>$('sheet').add(new Option(w.name,String(w.id))));$('headerRow').value=String(detectHeader(book.getWorksheet(Number($('sheet').value))));$('excel').hidden=false;readSheet();if(supplier){event('upload_ok',{kind:id,format:'xlsx',bytes:file.size,rows:supplier.rows.length,columns:supplier.header.length});event('stage_recovered',{stage:'upload',action:'upload'});observeUploadBlocker();}return;}const data=parseCSV(new TextDecoder('utf-8',{fatal:true}).decode(bytes));if(version!==loadVersion[id])return;if(id==='catalog')catalog=data;else{supplier=data;mapping();}event('upload_ok',{kind:id,format:'csv',bytes:file.size,rows:data.rows.length,columns:data.header.length});event('stage_recovered',{stage:'upload',action:'upload'});observeUploadBlocker();}
  catch(e){if(version===loadVersion[id]){event('upload_error',{kind:id,code:file?.size>10*1024*1024?'size':'parse'});event('action_failed',{action:id==='catalog'?'upload_catalog':'upload_supplier',code:file?.size>10*1024*1024?'size':'parse'});fileError(id,e instanceof TypeError?'Use a UTF-8 CSV or check the file format.':e.message);$(id).value='';}}update();
}
for(const id of ['catalog','supplier'])$(id).addEventListener('change',()=>load(id));
for(const id of ['catalog','supplier']){
 const card=$(id).closest('.upload-card');
 card.addEventListener('dragenter',e=>{e.preventDefault();e.stopPropagation();card.classList.add('is-dragover');});
 card.addEventListener('dragover',e=>{e.preventDefault();e.stopPropagation();if(e.dataTransfer)e.dataTransfer.dropEffect='copy';card.classList.add('is-dragover');});
 card.addEventListener('dragleave',e=>{e.preventDefault();e.stopPropagation();if(!card.contains(e.relatedTarget))card.classList.remove('is-dragover');});
 card.addEventListener('drop',e=>{
  e.preventDefault();e.stopPropagation();card.classList.remove('is-dragover');
  const file=e.dataTransfer?.files?.[0];if(!file)return;
  const allowed=id==='catalog'?/\.csv$/i:/\.(csv|xlsx)$/i;
  if(!allowed.test(file.name)){fileError(id,id==='catalog'?'Use a Shopify catalogue CSV.':'Use a supplier CSV or XLSX.');return;}
  try{const transfer=new DataTransfer();transfer.items.add(file);$(id).files=transfer.files;void load(id);}
  catch{fileError(id,'Could not read the dropped file.');}
 });
}
function readSheet(){if(!workbook)return;fileNotice.supplier='';invalidate();supplier=null;try{supplier=extractSheet(workbook.getWorksheet(Number($('sheet').value)),Number($('headerRow').value));mapping();}catch(e){event('upload_error',{kind:'supplier',code:'parse'});event('action_failed',{action:'upload_supplier',code:'parse'});fileError('supplier',e.message);preview();}update();}
$('extract').onclick=readSheet;for(const id of ['sheet','headerRow'])$(id).onchange=()=>{invalidate();supplier=null;preview();update();};
for(const id of ['sku','price','threshold','locale','currency','priceMode','markup','target'])$(id).addEventListener('change',()=>{event('mapping_changed',{field:id});invalidate();});
async function loadDemo(key='risks'){
 if(!coreReady){$('message').textContent='Please wait for the processing engine.';return;}
 const fixture=sample(key);
 const hasRealInput=!demo&&(catalog||supplier||$('catalog').files.length||$('supplier').files.length);
 if(hasRealInput&&!await confirmDialog($('confirmDialog'),'Your current files and review will be replaced with sample data.','Load sample data'))return;
 tabs?.select('workspace',{hash:false});restoringStep=true;landingStarted=true;invalidate();loadVersion.catalog++;loadVersion.supplier++;fileNotice.catalog=fileNotice.supplier='';operationStarted=false;demo=true;demoKey=key;
 event('demo_start');event('workspace_open');workbook=null;$('excel').hidden=true;resetPriceSettings();
 $('priceMode').value=fixture.priceMode;$('target').value=fixture.target;$('markup').value=fixture.markup;
 $('catalog').value='';$('supplier').value='';catalog=parseCSV(fixture.catalogue);supplier=parseCSV(fixture.supplier);mapping();update();restoringStep=false;run();
}
document.querySelectorAll('[data-task-intent]').forEach(button=>{button.addEventListener('click',()=>{taskIntent=button.dataset.taskIntent;document.querySelectorAll('[data-task-intent]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));event('task_intent',{intent:taskIntent});renderGuidance();
 if(taskIntent==='unsure'){location.hash='tutorial';return;}
 const field=taskIntent==='cost'?'cost':'price';
 if(demo)$('exitSample').click();
 if($('target').value!==field){$('target').value=field;invalidate();}
 landingStarted=true;showStep(1);openUploadDialog();});button.disabled=false;});
document.querySelector('[data-task-skip]').addEventListener('click',()=>{$('taskPrompt').hidden=true;taskIntent=null;});
function startReal(){event('landing_upload_click');if(demo){$('exitSample').click();return;}landingStarted=true;showStep(1);openUploadDialog();}
$('startCheck').onclick=startReal;$('startCheck').disabled=false;
$('demo').onclick=()=>{event('landing_demo_click');void loadDemo();};
$('demo').disabled=false;
$('workspaceDemo').onclick=()=>void loadDemo();
$('exitSample').onclick=()=>{
 if(!demo)return;
 landingStarted=true;
 track('sample_exit',{},'sample');loadVersion.catalog++;loadVersion.supplier++;catalog=null;supplier=null;workbook=null;demo=false;demoKey=null;
 $('catalog').value='';$('supplier').value='';$('excel').hidden=true;resetPriceSettings();preview();invalidate();update();showStep(1);openUploadDialog();
};
for(const button of document.querySelectorAll('[data-try-sample]'))button.onclick=()=>{track('sample_template_click',{template:button.dataset.trySample},'sample');void loadDemo(button.dataset.trySample);};
for(const button of document.querySelectorAll('[data-sample-file]'))button.onclick=async()=>{
 const [key,kind,format]=button.dataset.sampleFile.split(':');const fixture=sample(key);button.disabled=true;
 $('sampleDownloadStatus').textContent='Preparing sample file…';
 try{
  let blob;
  if(format==='xlsx'){
   const book=new ExcelJS.Workbook(),sheet=book.addWorksheet('Supplier prices'),data=parseCSV(fixture[kind]);
   sheet.addRows([data.header,...data.rows]);sheet.getColumn(1).numFmt='@';
   blob=new Blob([await book.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }else blob=new Blob([fixture[kind]],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='SAMPLE-'+key+'-'+kind+'.'+format;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  track('sample_template_download',{template:key,kind,format},'sample');$('sampleDownloadStatus').textContent='Example file prepared. Use it only for practice.';
 }catch{$('sampleDownloadStatus').textContent='Could not prepare the file. Please try the CSV example instead.';}finally{button.disabled=false;}
};
initChallenge({onSample:()=>void loadDemo(),onReal:startReal,onEvent:(name,details={})=>track(name,details,'sample')});
$('scan').onclick=run;
function run(){event('action_attempt',{action:'scan'});restoringStep=true;invalidate();restoringStep=false;$('scanProgress').hidden=false;$('scan').disabled=true;requestAnimationFrame(()=>setTimeout(()=>{const started=performance.now();try{if(!coreReady)throw Error('Processing core not ready.');if(!['price','cost'].includes($('target').value))throw Error('Choose the Shopify field to update.');if(!Number.isFinite(Number($('threshold').value))||Number($('threshold').value)<=0)throw Error('Enter a positive review threshold.');if($('sku').value===''||$('price').value===''||$('sku').value===$('price').value)throw Error('Select different SKU and value columns.');if($('target').value==='cost'&&$('priceMode').value==='cost')throw Error('For cost updates, use the final price input type without markup.');const pc=Number($('price').value);const normalized={...supplier,rows:supplier.rows.map((r,j)=>r.map((v,i)=>{if(i!==pc)return v;const price=supplier.numeric?.[j]?.includes(i)?v:normalizePrice(v,$('locale').value,$('currency').value);return $('priceMode').value==='cost'?withMarkup(price,$('markup').value):price;}))};report=scan(catalog,normalized,Number($('sku').value),pc,Number($('threshold').value),$('target').value);approved=new Set(report.results.filter(r=>r.status==='ready').map(r=>r.id));event('scan_complete',scanMetrics(report,$('target').value,performance.now()-started));
 const reasonCode=reason=>reason.startsWith('Unsupported Excel')?'unsupported_cell':reason==='Missing SKU'?'missing_sku':reason==='Duplicate SKU'?'duplicate_sku':reason==='SKU not found in catalogue'?'unmatched_sku':reason==='Missing product handle'?'missing_handle':reason.startsWith('Invalid or ambiguous')?'invalid_value':reason.startsWith('No ')?'unchanged':'threshold_review';
 const findings=new Map();for(const item of report.results){const severity=item.status==='blocked'?'blocked':item.status==='review'?'review':item.status==='same'?'unchanged':null;if(!severity)continue;const reason=reasonCode(item.reason),key=severity+':'+reason;findings.set(key,{severity,reason,rows:(findings.get(key)?.rows||0)+1});}
 for(const finding of findings.values())event('scan_finding',finding);
 event('stage_recovered',{stage:'review',action:'scan'});riskRevealPending=true;page=0;$('filter').value='all';$('skuSearch').value='';$('sampleBadge').hidden=!demo;render();showStep(3);if(!approved.size){event('stage_blocked',{stage:'export',reason:'no_selection'});$('feedbackPrompt').textContent='What blocked your update?';}}catch(e){event('scan_error',{code:!coreReady?'engine':'mapping'});event('action_failed',{action:'scan',code:!coreReady?'engine':'mapping'});event('stage_blocked',{stage:'map',reason:!coreReady?'engine_loading':'invalid_mapping'});$('message').textContent=e.message;}finally{$('scanProgress').hidden=true;update();}},90));}
function render(){
  $('report').querySelector('.section-title h2').textContent=$('target').value==='cost'?'Review cost changes':'Review price changes';
  const field=$('target').value==='cost'?'cost per item':'selling price';
  $('activeSettingsSummary').textContent='Active: '+($('locale').value.toUpperCase())+' format'+($('currency').value?' · '+$('currency').value+' prefix':'')+' · '+($('priceMode').value==='cost'?'Cost + '+$('markup').value+'% markup':'Final price')+' · Flag above '+$('threshold').value+'%';
  $('exportStage').querySelector('h2').textContent='Export reviewed '+(field==='cost per item'?'costs':'selling prices');
  document.querySelector('.review-table').setAttribute('aria-label',field+' change results');
  const stats=$('stats');
  if(!stats.children.length){for(const [status,label] of [['ready','Ready'],['review','Review required'],['blocked','Blocked'],['same','Unchanged']]){const button=document.createElement('button'),num=document.createElement('strong'),caption=document.createElement('small');button.type='button';button.className='review-filter-card';button.dataset.status=status;num.className=status;caption.textContent=label;button.append(num,caption);button.onclick=()=>{$('filter').value=$('filter').value===status?'all':status;page=0;render();};stats.append(button);}}
  const counts={ready:0,review:0,blocked:0,same:0};for(const row of report.results)counts[row.status]++;
  for(const button of stats.children){button.querySelector('strong').textContent=counts[button.dataset.status];button.setAttribute('aria-pressed',String($('filter').value===button.dataset.status));}
  const filtered=visibleReviewRows(report.results,$('filter').value,$('skuSearch').value),size=50;page=Math.max(0,Math.min(page,Math.ceil(filtered.length/size)-1));const body=$('rows');body.replaceChildren();
  for(const r of filtered.slice(page*size,(page+1)*size)){const tr=document.createElement('tr'),box=document.createElement('input'),cell=document.createElement('td');box.type='checkbox';box.setAttribute('aria-label','Apply '+($('target').value==='cost'?'cost':'price')+' for '+r.sku);box.disabled=!['ready','review'].includes(r.status);box.checked=approved.has(r.id);box.onchange=()=>{exportPair=null;clearDownloads();claimId=null;claimReport=null;if(box.checked)approved.add(r.id);else approved.delete(r.id);event('selection_changed',{selected:approved.size});$('confirm').checked=false;checkFresh();};cell.append(box);tr.append(cell);
  for(const v of [r.sku||'N/A',r.old||'N/A',r.newPrice||r.raw||'N/A',changeLabel(r),r.reason]){const td=document.createElement('td');td.textContent=v;tr.append(td);}tr.lastChild.className=r.status;const hint=reviewHint(r,$('threshold').value);
  if(r.status==='review'){
   // Keep the full engine reason for assistive technology alongside the specific cause.
   const reason=document.createElement('span');
   reason.className='sr-only';
   reason.textContent=r.reason;
   tr.lastChild.replaceChildren(reason);
  }
  if(hint){
   const help=document.createElement('small');
   help.id='rowHint-'+r.id;
   help.textContent=(r.status==='blocked'?'Blocked · ':'Review · ')+hint;
   tr.lastChild.append(help);
   box.setAttribute('aria-describedby',help.id);
  }
  if(riskRevealPending&&['review','blocked'].includes(r.status))tr.classList.add('risk-reveal');body.append(tr);}riskRevealPending=false;
  const filtering=$('filter').value!=='all'||!!$('skuSearch').value;
  $('pagination').hidden=filtered.length<=size;
  $('clearReviewFilters').hidden=!filtering;
  $('pageInfo').hidden=!filtering && filtered.length>0 && filtered.length<=size;
  $('pageInfo').textContent=filtered.length?('Showing '+(page*size+1)+'–'+Math.min((page+1)*size,filtered.length)+' of '+filtered.length):'No matching records. Clear filters to see all supplier rows.';$('prev').disabled=page===0;$('next').disabled=(page+1)*size>=filtered.length;sync();
}
function sync(){
 $('importLimits').hidden=demo;
 const loginAvailable=!!account?.authEnabled&&!account.signedIn;
 const showExportLogin=!demo&&!account?.betaOne&&loginAvailable&&!claimId;
 $('downloadManifest').hidden=demo||!operationManifest;
 $('manifestStatus').hidden=demo||!operationManifest;
 $('rollback').hidden=!rollbackCSV;
 const count=approved.size;
 $('reviewSelectionCount').textContent=count+(count===1?' change':' changes')+' selected';
 $('toExport').disabled=!count;
 document.querySelector('[data-step="4"]').disabled=!report||!count;
 $('selection').textContent=count+($('target').value==='cost'?' cost':' price')+(count===1?' change':' changes')+' selected';
 $('download').disabled=busy||!exportPair||!count||!$('confirm').checked||(!demo&&!account?.betaOne&&!account?.freeExport&&!claimId);
 $('signIn').hidden=$('exportHelp').hidden=!showExportLogin;
 $('logout').hidden=!account?.signedIn;
 $('headerSignIn').hidden=!loginAvailable;
 $('creditStatus').hidden=demo||!!account?.betaOne||showExportLogin;
 $('creditStatus').textContent=account?.freeExport?'One free export available.':claimId?'Export reserved. Retry if needed.':account?.signedIn?'Free export used.':'Export access unavailable.';
 renderGuidance();
}
$('confirm').onchange=()=>{event('confirmation_changed',{confirmed:$('confirm').checked});if($('confirm').checked)event('stage_recovered',{stage:'export',action:'confirm'});sync();};$('filter').onchange=()=>{page=0;render();};$('skuSearch').oninput=()=>{page=0;render();};$('clearReviewFilters').onclick=()=>{$('skuSearch').value='';$('filter').value='all';page=0;render();$('skuSearch').focus();};$('prev').onclick=()=>{page--;render();};$('next').onclick=()=>{page++;render();};$('select').onclick=()=>{exportPair=null;clearDownloads();claimId=null;claimReport=null;approved=new Set(report.results.filter(r=>r.status==='ready').map(r=>r.id));$('confirm').checked=false;render();checkFresh();};
$('download').onclick=async()=>{if(busy)return;event('action_attempt',{action:'download_update'});busy=true;sync();try{const current=report;const pair=exportPair;if(!pair)throw Error('Verify the fresh catalogue first.');const csv=toCSV(pair.update);if(!demo){if(!claimId||claimReport!==current){claimId=crypto.randomUUID();claimReport=current;}const response=await fetch('/api/export/claim',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({requestId:claimId})});if(!response.ok){const error=await response.json();throw Error(error.error||'Unable to claim export');}if(current!==report||pair!==exportPair)throw Error('Report changed during export.');const granted=await response.json();account={...account,betaOne:!!granted.betaOne,freeExport:!!granted.betaOne};}const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=demo?'SAMPLE-safeprice.csv':'safeprice-updated.csv';a.click();event('export_update',{rows:pair.update.rows.length});event('stage_recovered',{stage:'export',action:'confirm'});$('feedbackPrompt').textContent='How did the export go?';if(!demo&&analyticsAllowed()){resetImportOutcome();$('importOutcome').hidden=false;}rollbackCSV=toCSV(pair.rollback);$('rollback').disabled=false;operationManifest=demo?null:{schema:'safeprice-recovery-v1',version:1,operationId:crypto.randomUUID(),update:pair.update,previous:pair.rollback};$('downloadManifest').disabled=demo;
 $('repeatReview').hidden=demo;
 $('manifestStatus').textContent=manifestHelp;if(!demo){claimId=null;claimReport=null;}setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){event('export_error',{code:'download'});event('action_failed',{action:'download_update',code:'download'});$('message').textContent=e.message;}finally{busy=false;sync();}};

const templateKey='safeprice.mapping.v1';
function templates(){try{return JSON.parse(localStorage.getItem(templateKey)||'[]');}catch{return [];}}
function refreshTemplates(){ $('templates').replaceChildren(new Option('Choose template',''));templates().forEach((t,i)=>$('templates').add(new Option(t.name,String(i))));}
$('saveTemplate').onclick=()=>{event('action_attempt',{action:'save_mapping'});try{if(!supplier)throw Error('Load a supplier file first.');if($('sku').value===''||$('price').value===''||$('sku').value===$('price').value)throw Error('Select distinct supplier columns first.');if(!['price','cost'].includes($('target').value))throw Error('Choose the Shopify field to update.');if(!Number.isFinite(Number($('threshold').value))||Number($('threshold').value)<=0)throw Error('Enter a positive review threshold.');const name=$('templateName').value.trim();if(!name)throw Error('Enter a template name.');const list=templates().filter(t=>t.name!==name);list.push({version:2,name,sku:supplier.header[Number($('sku').value)],price:supplier.header[Number($('price').value)],target:$('target').value,threshold:String($('threshold').value),locale:$('locale').value,currency:$('currency').value,priceMode:$('priceMode').value,markup:$('markup').value});localStorage.setItem(templateKey,JSON.stringify(list));refreshTemplates();event('template_saved');$('message').textContent='Mapping saved on this browser, including destination and threshold.';}catch(e){event('template_error');event('action_failed',{action:'save_mapping',code:'mapping'});$('message').textContent=e.message;}};
$('useTemplate').onclick=()=>{event('action_attempt',{action:'use_mapping'});try{if(!supplier||$('templates').value==='')throw Error('Load a supplier file and select a template.');const t=templates()[Number($('templates').value)];const sku=supplier.header.indexOf(t.sku),price=supplier.header.indexOf(t.price);if(sku<0||price<0||sku===price)throw Error('Template columns do not match this supplier file.');invalidate();$('sku').value=String(sku);$('price').value=String(price);$('locale').value=t.locale||'plain';$('currency').value=t.currency||'';$('priceMode').value=t.priceMode||'retail';$('markup').value=t.markup||'25';const hasIntent=t.version===2&&['price','cost'].includes(t.target)&&Number.isFinite(Number(t.threshold))&&Number(t.threshold)>0;if(hasIntent){$('target').value=t.target;$('threshold').value=String(t.threshold);}else{if(![...$('target').options].some(o=>o.value===''))$('target').insertBefore(new Option('Choose Shopify field',''),$('target').firstChild);$('target').value='';$('threshold').value='';$('message').textContent='This saved mapping is from an older version and does not remember the Shopify destination or threshold. Choose both manually, then save the mapping again.';}renderGuidance();event('template_used');}catch(e){event('template_error');event('action_failed',{action:'use_mapping',code:'mapping'});$('message').textContent=e.message;}};
refreshTemplates();


$('ai').onclick=()=>{event('ai_interest');$('aiStatus').textContent='Choose the columns manually.';};
$('newReview').onclick=()=>$('clear').click();
$('clear').onclick=async()=>{if((catalog||supplier)&&!await confirmDialog($('confirmDialog'),operationManifest?'Save your files first. Reset clears this review and its recovery manifest. Saved mappings remain.':'Clear the current files and review? Saved mappings will remain.','Reset workspace'))return;event('workflow_reset');tabs?.select('workspace');location.reload();};

$('openUploadDialog').onclick=openUploadDialog;$('uploadDialog').querySelector('[data-upload-close]').onclick=closeUploadDialog;$('toMap').onclick=()=>{closeUploadDialog();showStep(2);};$('toExport').onclick=()=>showStep(4);document.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>Number(b.dataset.step)===1?openUploadDialog():showStep(Number(b.dataset.step)));document.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>Number(b.dataset.back)===1?openUploadDialog():showStep(Number(b.dataset.back)));update();
$('freshFile').onchange=async()=>{const version=++freshVersion;fresh=null;exportPair=null;clearDownloads();$('confirm').checked=false;$('freshStatus').textContent='Checking catalogue…';sync();try{const file=$('freshFile').files[0];if(!file)throw Error('Select a fresh catalogue.');event('action_attempt',{action:'upload_fresh'});if(file.size>10*1024*1024)throw Error('Maximum file size: 10 MB.');const data=parseCSV(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));if(version!==freshVersion)return;fresh=data;event('upload_ok',{kind:'fresh',format:'csv',bytes:file.size,rows:data.rows.length,columns:data.header.length});event('stage_recovered',{stage:'export',action:'fresh_catalog'});checkFresh();}catch(e){if(version===freshVersion){event('upload_error',{kind:'fresh',code:file?.size>10*1024*1024?'size':'parse'});event('action_failed',{action:'upload_fresh',code:file?.size>10*1024*1024?'size':'parse'});$('freshStatus').textContent=e.message;}}};
$('rollback').onclick=()=>{if(!rollbackCSV)return;event('action_attempt',{action:'download_previous'});const url=URL.createObjectURL(new Blob([rollbackCSV],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=demo?'SAMPLE-previous-values.csv':'safeprice-previous-values.csv';a.click();event('export_rollback',{rows:exportPair?.rollback.rows.length||0});event('stage_recovered',{stage:'export',action:'retry'});setTimeout(()=>URL.revokeObjectURL(url),1000);};
const importOutcomeState={tested:null,result:null,reason:'none'};
function resetImportOutcome(){importOutcomeState.tested=null;importOutcomeState.result=null;importOutcomeState.reason='none';document.querySelectorAll('[data-import-tested],[data-import-result]').forEach(b=>b.setAttribute('aria-pressed','false'));$('importResultGroup').hidden=true;$('importReasonField').hidden=true;$('importReason').value='';$('submitImportOutcome').disabled=true;$('importOutcomeStatus').textContent='';}
function updateImportOutcome(){const yes=importOutcomeState.tested==='yes';$('importResultGroup').hidden=!yes;$('importReasonField').hidden=!yes||importOutcomeState.result!=='not_matched';$('submitImportOutcome').disabled=!importOutcomeState.tested||(yes&&(!importOutcomeState.result||(importOutcomeState.result==='not_matched'&&!importOutcomeState.reason)));}
document.querySelectorAll('[data-import-tested]').forEach(button=>button.addEventListener('click',()=>{importOutcomeState.tested=button.dataset.importTested;importOutcomeState.result=importOutcomeState.tested==='yes'?null:'not_asked';importOutcomeState.reason='none';document.querySelectorAll('[data-import-tested]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));document.querySelectorAll('[data-import-result]').forEach(b=>b.setAttribute('aria-pressed','false'));$('importReason').value='';updateImportOutcome();}));
document.querySelectorAll('[data-import-result]').forEach(button=>button.addEventListener('click',()=>{importOutcomeState.result=button.dataset.importResult;importOutcomeState.reason='none';document.querySelectorAll('[data-import-result]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));$('importReason').value='';updateImportOutcome();}));
$('importReason').addEventListener('change',()=>{importOutcomeState.reason=$('importReason').value||'';updateImportOutcome();});
$('dismissImportOutcome').onclick=()=>{$('importOutcome').hidden=true;};
$('submitImportOutcome').onclick=async()=>{const button=$('submitImportOutcome');if(button.disabled)return;button.disabled=true;$('importOutcomeStatus').textContent='Sending…';try{await submitImportOutcome({tested:importOutcomeState.tested,result:importOutcomeState.result,reason:importOutcomeState.reason});$('importOutcomeStatus').textContent='Thanks. Your self-reported outcome was recorded.';button.hidden=true;document.querySelectorAll('[data-import-tested],[data-import-result]').forEach(b=>b.disabled=true);$('dismissImportOutcome').hidden=true;}catch{$('importOutcomeStatus').textContent='Could not send your response. Check your connection and try again.';button.disabled=false;}};
function chooseAnalytics(value){setAnalyticsConsent(value);$('analyticsConsent').checked=value;$('analyticsChoice').hidden=true;if(value){recordLanding();event('step_view',{stage:['upload','map','review','export'][currentStep-1]});}}
$('analyticsConsent').onchange=()=>chooseAnalytics($('analyticsConsent').checked);
$('analyticsAccept').onclick=()=>chooseAnalytics(true);
$('analyticsDecline').onclick=()=>chooseAnalytics(false);
function openFeedback(e){e?.preventDefault();if(account?.insightsAvailable){event('feedback_open');openDialog($('feedback'));}}
$('feedbackLauncher').addEventListener('click',e=>{$('feedbackLauncher').classList.remove('attention');openFeedback(e);});
$('analyticsDetails').onclick=e=>{e.preventDefault();tabs.select('privacy');$('privacy').querySelector('details').open=true;};
$('exportFeedback').onclick=openFeedback;
$('pilotFeedbackButton').onclick=openFeedback;

$('feedbackNav').addEventListener('click',openFeedback);
$('feedback').addEventListener('close',()=>{$('feedbackLauncher').classList.remove('attention');if(location.hash==='#feedback')history.replaceState(null,'','#'+tabs.active);});
$('mappingDialog').addEventListener('close',()=>{$('mappingStatus').textContent='';});
new MutationObserver(()=>{if($('mappingDialog').open){$('mappingStatus').textContent=$('message').textContent;}}).observe($('message'),{childList:true,characterData:true,subtree:true});
// Keep a populated workspace in this tab across the provider redirect.
let awaitingLogin=false,loginDeadline=0;
function showLogin(){
 if(!account?.authEnabled||account.signedIn)return;
 const keepWork=!!(catalog||supplier||workbook||report||landingStarted);
 $('googleLogin').target=keepWork?'_blank':'_self';
 $('loginNote').textContent=keepWork?'Opens a new tab. Return here to continue.':account.betaOne?'You can continue as a guest.':'Guests can preview changes. Log in to export.';
 openDialog($('loginDialog'));
}
$('headerSignIn').onclick=$('signIn').onclick=showLogin;
$('googleLogin').onclick=()=>{
 event('sign_in_clicked');
 awaitingLogin=$('googleLogin').target==='_blank';
 loginDeadline=Date.now()+300000;
 $('loginDialog').close();
};
async function resumeLogin(){
 if(!awaitingLogin||document.hidden||Date.now()>loginDeadline)return;
 awaitingLogin=false;
 await refreshAccount(true);
 if(!account?.signedIn && Date.now()<loginDeadline)awaitingLogin=true;
 if(account?.signedIn&&$('loginDialog').open)$('loginDialog').close();
}
window.addEventListener('focus',resumeLogin);
document.addEventListener('visibilitychange',resumeLogin);
let feedbackId=null,feedbackPayload=null;
$('feedbackForm').addEventListener('submit',async e=>{
 e.preventDefault();if($('feedbackSubmit').disabled)return;
 const payload={category:$('feedbackCategory').value,message:$('feedbackMessage').value.trim(),replyEmail:$('feedbackEmail').value.trim(),session:currentAnalyticsSession()};
 if(!feedbackId||feedbackPayload!==JSON.stringify(payload)){feedbackId=crypto.randomUUID();feedbackPayload=JSON.stringify(payload);}
 $('feedbackSubmit').disabled=true;$('feedbackStatus').textContent='Saving…';
 try{const r=await fetch('/api/insights/feedback',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:feedbackId,...payload})});const result=await r.json();
 if(!r.ok||!result.saved)throw Error();
 $('feedbackStatus').textContent=result.delivery==='sent'?'Thank you! Feedback saved and emailed.':'Thank you! Feedback saved for the owner; email delivery is pending or unavailable.';
 $('feedbackForm').reset();feedbackId=null;feedbackPayload=null;event('feedback_sent');
 }catch{$('feedbackStatus').textContent='Unable to confirm feedback was saved. Please retry.';}finally{$('feedbackSubmit').disabled=false;}
});
$('buy').onclick=()=>{$('creditStatus').textContent='Checkout is unavailable.';};


let recoveryManifest=null,recoveryCatalogue=null,recoveryResult=null;
function updateRecoveryControls(){$('prepareRecovery').disabled=!(recoveryManifest&&recoveryCatalogue);$('downloadRecovery').disabled=!(recoveryResult&&recoveryResult.file.rows.length);}
$('downloadManifest').onclick=()=>{
 if(!operationManifest)return;
 const url=URL.createObjectURL(new Blob([JSON.stringify(operationManifest)],{type:'application/json'}));
 const link=document.createElement('a');link.href=url;link.download='safeprice-recovery-manifest.json';link.click();track('export_manifest',{},'real');
 setTimeout(()=>URL.revokeObjectURL(url),1000);
 $('manifestStatus').textContent='Manifest prepared. Keep it securely with both CSVs.';
};
$('recoveryManifest').addEventListener('change',async()=>{
 recoveryManifest=null;recoveryResult=null;$('recoveryReport').replaceChildren();$('recoveryManifestStatus').textContent='';updateRecoveryControls();
 const file=$('recoveryManifest').files[0];if(!file)return;
 try{if(!policy?.capabilities?.recovery)throw Error('Recovery policy is unavailable. Refresh the page and try again.');if(file.size>policy.limits.recoveryFileBytes)throw Error('Manifest must be 10 MB or smaller.');const value=JSON.parse(await file.text());if(value?.schema!=='safeprice-recovery-v1'||value?.version!==1||!value.operationId)throw Error('This is not a supported SafePrice recovery manifest.');if(!Array.isArray(value.update?.rows)||value.update.rows.length>policy.limits.recoveryRows)throw Error('This recovery operation exceeds the current row limit.');recoveryManifest=value;$('recoveryManifestStatus').textContent='Manifest ready · '+value.operationId;}
 catch(error){$('recoveryManifestStatus').textContent=error.message;}updateRecoveryControls();
});
$('recoveryCatalogue').addEventListener('change',async()=>{
 recoveryCatalogue=null;recoveryResult=null;$('recoveryReport').replaceChildren();$('recoveryCatalogueStatus').textContent='';updateRecoveryControls();
 const file=$('recoveryCatalogue').files[0];if(!file)return;
 try{if(!policy?.capabilities?.recovery)throw Error('Recovery policy is unavailable. Refresh the page and try again.');if(file.size>policy.limits.recoveryFileBytes)throw Error('Current catalogue must be 10 MB or smaller.');recoveryCatalogue=parseCSV(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));if(recoveryCatalogue.rows.length>policy.limits.recoveryRows)throw Error('The current catalogue exceeds the recovery row limit.');$('recoveryCatalogueStatus').textContent='Catalogue ready · '+recoveryCatalogue.rows.length+' rows';}
 catch(error){recoveryCatalogue=null;$('recoveryCatalogueStatus').textContent=error.message;}updateRecoveryControls();
});
$('prepareRecovery').onclick=()=>{
 recoveryResult=null;$('recoveryReport').replaceChildren();$('recoveryStatus').textContent='Comparing current values with the saved operation…';updateRecoveryControls();
 try{
  if(!policy?.capabilities?.recovery||policy.workflow?.recoveryMode!=='local-compare-only')throw Error('Recovery policy is unavailable. Refresh the page and try again.');
  recoveryResult=prepareRecovery(recoveryCatalogue,recoveryManifest);const summary=recoveryResult.summary;
  $('recoveryStatus').textContent=summary.restoreVariantRows+' variant rows can be restored across '+summary.productsReady+' product groups; '+summary.productsAlreadyOriginal+' groups are already at their previous values; '+summary.productsBlocked+' groups are held for review.';
  for(const item of recoveryResult.conflicts){const p=document.createElement('p');p.className='recovery-conflict';p.textContent=item.handle+': '+item.reason;$('recoveryReport').append(p);}
  if(!summary.restoreVariantRows)$('recoveryStatus').textContent+=' No recovery CSV is needed or safe to generate.';
 }catch(error){$('recoveryStatus').textContent=error.message;recoveryResult=null;}
 updateRecoveryControls();
};
$('downloadRecovery').onclick=()=>{
 if(!recoveryResult?.file.rows.length)return;
 const url=URL.createObjectURL(new Blob([toCSV(recoveryResult.file)],{type:'text/csv;charset=utf-8'}));
 const link=document.createElement('a');link.href=url;link.download='safeprice-reviewed-recovery.csv';link.click();track('export_recovery',{},'real');
 $('recoveryStatus').textContent+=' Recovery CSV prepared locally. Review Shopify’s import preview; SafePrice does not import it.';
 setTimeout(()=>URL.revokeObjectURL(url),1000);
};

const tutorialSlides=[...document.querySelectorAll('.tutorial-slide')];
let tutorialStep=0;
function showTutorial(){
  tutorialSlides.forEach((slide,i)=>{slide.hidden=i!==tutorialStep;});
  $('tutorialProgress').textContent='Step '+(tutorialStep+1)+' of '+tutorialSlides.length;
  $('tutorialMeter').value=tutorialStep+1;
  $('tutorialPrev').disabled=tutorialStep===0;
  $('tutorialNext').textContent=tutorialStep===tutorialSlides.length-1?'Start my scan':'Next step';
}
$('tutorialPrev').onclick=()=>{tutorialStep=Math.max(0,tutorialStep-1);showTutorial();};
$('tutorialNext').onclick=()=>{if(tutorialStep===tutorialSlides.length-1){tabs.select('workspace');startReal();return;}tutorialStep++;showTutorial();};
$('tutorialDemo').onclick=()=>void loadDemo();
tabs=initTabs(document.querySelector('.app-nav'),{aliases:{terms:'privacy',refunds:'privacy'},onChange:key=>{
 if(key==='workspace')recordLanding();
 if(key==='tutorial'){ $('tutorial').scrollIntoView({block:'start'});event('tutorial_open'); }
 if(key==='pricing'){ $('pricing').querySelector('details').open=true;event('pricing_view'); }
 if(key==='privacy'&&['#terms','#refunds'].includes(location.hash))document.querySelector(location.hash+' details').open=true;
}});
document.querySelectorAll('a[href="#tutorial"]:not([data-tab])').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();closeUploadDialog();tabs.select('tutorial');}));
document.querySelector('.brand').addEventListener('click',e=>{e.preventDefault();tabs.select('workspace');landingStarted=false;showStep(1,{scroll:false});recordLanding();window.scrollTo(0,0);});
showTutorial();
refreshAccount();

