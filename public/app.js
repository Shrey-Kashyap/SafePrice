import {prepareExports} from './export-safety.js';
import {maxStep,resolveStep} from './workflow.js';
import {parseCSV,toCSV,column} from './engine.js';
import {initializeCore,scan,apply} from './rust-engine.js';

import {extractSheet,normalizePrice,detectHeader,withMarkup} from './supplier.js';
const $=id=>document.getElementById(id);
let coreReady=false;
let currentStep=1;
const stages=['uploadStage','mapStage','report','exportStage'];
function showStep(step,{scroll=true}={}){const state={hasFiles:!!(catalog&&supplier),hasReport:!!report,selectedCount:approved.size};const max=maxStep(state);if(resolveStep(step,state)===null)return;currentStep=step;stages.forEach((id,i)=>$(id).hidden=i!==step-1);document.querySelectorAll('[data-step]').forEach(b=>{const n=Number(b.dataset.step);b.disabled=n>max;if(n===step)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');b.classList.toggle('complete',n<step);});$('progressLabel').textContent='Step '+step+' of 4';if(step===4){$('freshCard').hidden=demo;checkFresh();}if(scroll){$('workspace').scrollIntoView({behavior:'smooth',block:'start'});}}
function updateFileStates(){for(const [id,data] of [['catalog',catalog],['supplier',supplier]]){const el=$(id+'State');el.textContent=data?(demo?'Sample file':$(id).files[0]?.name||'File loaded')+' · '+data.rows.length+' rows':'Not selected';el.classList.toggle('loaded',!!data);}}

initializeCore().then(s=>{$('coreStatus').textContent=s;coreReady=!s.startsWith('Rust core unavailable');update();});
let catalog,supplier,report,approved=new Set(),page=0,demo=false;
let workbook=null,fresh=null,exportPair=null,rollbackCSV=null,freshVersion=0;
function clearFresh(){fresh=null;exportPair=null;rollbackCSV=null;freshVersion++;$('freshFile').value='';$('freshStatus').textContent='Awaiting fresh export';$('rollback').disabled=true;}
function checkFresh(){exportPair=null;try{if(!report||!approved.size||(!demo&&!fresh))return;exportPair=prepareExports(catalog,demo?catalog:fresh,report,approved);$('freshStatus').textContent=demo?'Sample snapshot verified':'Snapshot matches the selected products';}catch(e){$('freshStatus').textContent=e.message;}finally{sync();}}

let account=null,claimId=null,claimReport=null,busy=false;
async function refreshAccount(){try{const r=await fetch('/api/account',{cache:'no-store'});if(!r.ok)throw Error();account=await r.json();$('accountStatus').textContent=account.signedIn?'SIGNED IN · PRIVATE BETA':'PRIVATE BETA';}catch{account=null;}sync();}

const loadVersion={catalog:0,supplier:0};
const demoCat='Handle,Title,Option1 Name,Option1 Value,Variant SKU,Variant Price,Variant Barcode\nshirt,Cotton shirt,Size,S,001,129.00,001234567890\nshirt,,Size,M,002,89.00,001234567891\nmug,Ceramic mug,Title,Default Title,003,45.00,001234567892\nhat,Cap,Title,Default Title,004,25.00,001234567893\n';
const demoSup='SKU,Price\n001,12.90\n002,0\n003,49.00\n004,27.00\n005,30.00\n';
function invalidate(){clearFresh();report=null;approved.clear();claimId=null;claimReport=null;$('report').hidden=true;$('exportStage').hidden=true;showStep(Math.min(currentStep,catalog&&supplier?2:1),{scroll:false});$('confirm').checked=false;$('download').disabled=true;$('message').textContent='';}
function update(){const both=!!(catalog&&supplier);$('scan').disabled=!(both&&coreReady);$('toMap').disabled=!both;$('mappingPanel').hidden=!supplier;updateFileStates();showStep(Math.min(currentStep,maxStep({hasFiles:both,hasReport:!!report,selectedCount:approved.size})),{scroll:false});}
function preview(){const root=$('preview');root.replaceChildren();if(!supplier)return;const table=document.createElement('table');for(const values of [supplier.header,...supplier.rows.slice(0,5)]){const tr=document.createElement('tr');for(const v of values){const td=document.createElement('td');td.textContent=v;tr.append(td);}table.append(tr);}root.append(table);}
function mapping(){preview();$('mappingPanel').hidden=false;for(const id of ['sku','price']){const el=$(id);el.replaceChildren(new Option('Choose column',''));supplier.header.forEach((h,i)=>el.add(new Option(h,i)));el.disabled=false;const found=column(supplier.header,id==='sku'?['sku','variant sku','item code','product code']:['price','new price','selling price','variant price']);el.value=found>=0?String(found):'';}}
async function load(id){
  invalidate();if(demo){catalog=null;supplier=null;workbook=null;demo=false;$('excel').hidden=true;preview();}
  const version=++loadVersion[id];
  if(id==='catalog')catalog=null;else{supplier=null;workbook=null;$('excel').hidden=true;preview();}
  const file=$(id).files[0];update();if(!file)return;
  try{if(file.size>10*1024*1024)throw Error('Maximum file size: 10 MB.');const bytes=await file.arrayBuffer();if(id==='supplier'&&/\.xlsx$/i.test(file.name)){const book=new ExcelJS.Workbook();await book.xlsx.load(bytes);if(version!==loadVersion[id])return;workbook=book;$('sheet').replaceChildren();book.worksheets.forEach(w=>$('sheet').add(new Option(w.name,String(w.id))));$('headerRow').value=String(detectHeader(book.getWorksheet(Number($('sheet').value))));$('excel').hidden=false;readSheet();return;}const data=parseCSV(new TextDecoder('utf-8',{fatal:true}).decode(bytes));if(version!==loadVersion[id])return;if(id==='catalog')catalog=data;else{supplier=data;mapping();}}
  catch(e){if(version===loadVersion[id])$('message').textContent=e.message;}update();
}
for(const id of ['catalog','supplier'])$(id).addEventListener('change',()=>load(id));
function readSheet(){if(!workbook)return;invalidate();supplier=null;try{supplier=extractSheet(workbook.getWorksheet(Number($('sheet').value)),Number($('headerRow').value));mapping();}catch(e){$('message').textContent=e.message;preview();}update();}
$('extract').onclick=readSheet;for(const id of ['sheet','headerRow'])$(id).onchange=()=>{invalidate();supplier=null;preview();update();};
for(const id of ['sku','price','threshold','locale','currency','priceMode','markup','target'])$(id).addEventListener('change',invalidate);
$('demo').onclick=()=>{if(!coreReady){$('message').textContent='Please wait for the processing engine.';return;}if((catalog||supplier)&&!demo&&!window.confirm('Replace the current files with sample data?'))return;invalidate();loadVersion.catalog++;loadVersion.supplier++;demo=true;workbook=null;$('excel').hidden=true;$('locale').value='plain';$('currency').value='';$('priceMode').value='retail';$('target').value='price';$('catalog').value='';$('supplier').value='';catalog=parseCSV(demoCat);supplier=parseCSV(demoSup);mapping();update();run();};
$('scan').onclick=run;
function run(){invalidate();try{if(!coreReady)throw Error('Processing core not ready.');if($('sku').value===''||$('price').value===''||$('sku').value===$('price').value)throw Error('Select different SKU and price columns.');if($('target').value==='cost'&&$('priceMode').value==='cost')throw Error('For cost updates, use the final price input type without markup.');const pc=Number($('price').value);const normalized={...supplier,rows:supplier.rows.map((r,j)=>r.map((v,i)=>{if(i!==pc)return v;const price=supplier.numeric?.[j]?.includes(i)?v:normalizePrice(v,$('locale').value,$('currency').value);return $('priceMode').value==='cost'?withMarkup(price,$('markup').value):price;}))};report=scan(catalog,normalized,Number($('sku').value),pc,Number($('threshold').value),$('target').value);approved=new Set(report.results.filter(r=>r.status==='ready').map(r=>r.id));page=0;$('filter').value='all';$('sampleBadge').hidden=!demo;render();showStep(3);}catch(e){$('message').textContent=e.message;}}
function render(){
  const stats=$('stats');stats.replaceChildren();for(const [status,label] of [['ready','Ready'],['review','Review required'],['blocked','Blocked'],['same','Unchanged']]){const div=document.createElement('div'),num=document.createElement('strong'),caption=document.createElement('small');num.textContent=report.results.filter(r=>r.status===status).length;num.className=status;caption.textContent=label;div.append(num,caption);stats.append(div);}
  const filtered=report.results.filter(r=>$('filter').value==='all'||r.status===$('filter').value),size=50;page=Math.max(0,Math.min(page,Math.ceil(filtered.length/size)-1));const body=$('rows');body.replaceChildren();
  for(const r of filtered.slice(page*size,(page+1)*size)){const tr=document.createElement('tr'),box=document.createElement('input'),cell=document.createElement('td');box.type='checkbox';box.setAttribute('aria-label','Apply price for '+r.sku);box.disabled=!['ready','review'].includes(r.status);box.checked=approved.has(r.id);box.onchange=()=>{exportPair=null;rollbackCSV=null;$('rollback').disabled=true;claimId=null;claimReport=null;if(box.checked)approved.add(r.id);else approved.delete(r.id);$('confirm').checked=false;checkFresh();};cell.append(box);tr.append(cell);
  for(const v of [r.sku||'—',r.old||'—',r.newPrice||r.raw||'—',r.reason]){const td=document.createElement('td');td.textContent=v;tr.append(td);}tr.lastChild.className=r.status;body.append(tr);}
  $('pageInfo').textContent=filtered.length?('Showing '+(page*size+1)+'–'+Math.min((page+1)*size,filtered.length)+' of '+filtered.length):'No matching records';$('prev').disabled=page===0;$('next').disabled=(page+1)*size>=filtered.length;sync();
}
function sync(){$('toExport').disabled=!approved.size;document.querySelector('[data-step="4"]').disabled=!report||!approved.size;$('selection').textContent=approved.size+' price changes selected'+(demo?' · sample data only':'');$('download').disabled=busy||!exportPair||!approved.size||!$('confirm').checked||(!demo&&!account?.freeExport&&!claimId);$('signIn').hidden=demo||account?.signedIn!==false;$('creditStatus').textContent=demo?'Sample exports are free.':account?.freeExport?'One free export available.':claimId?'Export request reserved; retry if download does not start.':account?.signedIn?'Free export used. Paid checkout is coming soon.':'Sign in to claim your free export.';}
$('confirm').onchange=sync;$('filter').onchange=()=>{page=0;render();};$('prev').onclick=()=>{page--;render();};$('next').onclick=()=>{page++;render();};$('select').onclick=()=>{exportPair=null;rollbackCSV=null;$('rollback').disabled=true;claimId=null;claimReport=null;approved=new Set(report.results.filter(r=>r.status==='ready').map(r=>r.id));$('confirm').checked=false;render();checkFresh();};
$('download').onclick=async()=>{if(busy)return;busy=true;sync();try{const current=report;const pair=exportPair;if(!pair)throw Error('Verify the fresh catalogue first.');const csv=toCSV(pair.update);if(!demo){if(!claimId||claimReport!==current){claimId=crypto.randomUUID();claimReport=current;}const response=await fetch('/api/export/claim',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({requestId:claimId})});if(!response.ok){const error=await response.json();throw Error(error.error||'Unable to claim export');}if(current!==report||pair!==exportPair)throw Error('Report changed during export.');account={...account,freeExport:false};}const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=demo?'SAMPLE-safeprice.csv':'safeprice-updated.csv';a.click();rollbackCSV=toCSV(pair.rollback);$('rollback').disabled=false;if(!demo){claimId=null;claimReport=null;}setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){$('message').textContent=e.message;}finally{busy=false;sync();}};

const templateKey='safeprice.mapping.v1';
function templates(){try{return JSON.parse(localStorage.getItem(templateKey)||'[]');}catch{return [];}}
function refreshTemplates(){ $('templates').replaceChildren(new Option('Choose template',''));templates().forEach((t,i)=>$('templates').add(new Option(t.name,String(i))));}
$('saveTemplate').onclick=()=>{try{if(!supplier)throw Error('Load a supplier file first.');if($('sku').value===''||$('price').value===''||$('sku').value===$('price').value)throw Error('Select distinct columns first.');const name=$('templateName').value.trim();if(!name)throw Error('Enter a template name.');const list=templates().filter(t=>t.name!==name);list.push({name,sku:supplier.header[Number($('sku').value)],price:supplier.header[Number($('price').value)],locale:$('locale').value,currency:$('currency').value,priceMode:$('priceMode').value,markup:$('markup').value});localStorage.setItem(templateKey,JSON.stringify(list));refreshTemplates();$('message').textContent='Mapping saved on this browser.';}catch(e){$('message').textContent=e.message;}};
$('useTemplate').onclick=()=>{try{if(!supplier||$('templates').value==='')throw Error('Load a supplier file and select a template.');const t=templates()[Number($('templates').value)];const sku=supplier.header.indexOf(t.sku),price=supplier.header.indexOf(t.price);if(sku<0||price<0||sku===price)throw Error('Template columns do not match this supplier file.');invalidate();$('sku').value=String(sku);$('price').value=String(price);$('locale').value=t.locale;$('currency').value=t.currency;$('priceMode').value=t.priceMode||'retail';$('markup').value=t.markup||'25';}catch(e){$('message').textContent=e.message;}};
refreshTemplates();


$('ai').onclick=()=>{$('aiStatus').textContent='Local AI is not enabled in this private beta. Use the suggested or manual mapping.';};
$('clear').onclick=()=>{if((catalog||supplier)&&!window.confirm('Clear the current files and review? Saved mappings will remain.'))return;location.reload();};

$('toMap').onclick=()=>showStep(2);$('toExport').onclick=()=>showStep(4);document.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>showStep(Number(b.dataset.step)));document.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>showStep(Number(b.dataset.back)));update();
$('freshFile').onchange=async()=>{const version=++freshVersion;fresh=null;exportPair=null;rollbackCSV=null;$('confirm').checked=false;$('rollback').disabled=true;sync();try{const file=$('freshFile').files[0];if(!file)throw Error('Select a fresh catalogue.');if(file.size>10*1024*1024)throw Error('Maximum file size: 10 MB.');const data=parseCSV(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));if(version!==freshVersion)return;fresh=data;checkFresh();}catch(e){if(version===freshVersion)$('freshStatus').textContent=e.message;}};
$('rollback').onclick=()=>{if(!rollbackCSV)return;const url=URL.createObjectURL(new Blob([rollbackCSV],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=demo?'SAMPLE-rollback.csv':'safeprice-rollback.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
refreshAccount();

$('buy').onclick=()=>{$('creditStatus').textContent='PayPal checkout is not activated for this beta.';};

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
$('tutorialNext').onclick=()=>{if(tutorialStep===tutorialSlides.length-1){showStep(1);return;}tutorialStep++;showTutorial();};
$('tutorialDemo').onclick=()=>{$('demo').click();};
document.querySelectorAll('a[href="#tutorial"]').forEach(a=>a.addEventListener('click',()=>{$('tutorial').querySelector('details').open=true;}));
if(location.hash==='#tutorial')$('tutorial').querySelector('details').open=true;
showTutorial();
