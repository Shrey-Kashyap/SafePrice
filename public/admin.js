import {initTabs,openDialog,wireLogout,wireDialogs} from './ui.js';
const $=id=>document.getElementById(id);
let report, loadVersion=0, timelineVersion=0;
const make=(tag,value)=>{const el=document.createElement(tag);if(value!==undefined)el.textContent=String(value);return el;};
const date=ms=>new Date(ms).toLocaleString();
const categoryLabels={workflow:'Workflow',feature:'Feature request',bug:'Problem',general:'General feedback'};
function empty(area,message='No data yet for this date range.'){const el=make('div',message);el.className='empty-state';area.append(el);}
const readable=s=>String(s??'—').replaceAll('_',' ').replace(/^(.)/,c=>c.toUpperCase());
function table(id,head,data){const area=$(id);area.replaceChildren();if(!data.length){empty(area);return;}const t=make('table'),thead=make('thead'),tr=make('tr');head.forEach(h=>{const th=make('th',h);th.scope='col';tr.append(th);});thead.append(tr);t.append(thead);const body=make('tbody');for(const row of data){const r=make('tr');for(const value of row){const c=make('td');if(value instanceof Node)c.append(value);else c.textContent=String(value??'—');r.append(c);}body.append(r);}t.append(body);area.append(t);}
async function get(path){const r=await fetch(path,{cache:'no-store'});if(!r.ok)throw Error(r.status===403?'Admin access required.':'Unable to load data. Check D1 migrations.');return r.json();}
function count(event,mode){return report.events.filter(x=>x.event===event&&(!mode||x.mode===mode)).reduce((a,b)=>a+Number(b.total),0);}
function metrics(id,values){const root=$(id);root.replaceChildren();for(const [label,value] of Object.entries(values)){const el=make('article');el.className='metric';el.append(make('span',label),make('strong',Number.isFinite(Number(value))?Number(value??0).toLocaleString():'—'));root.append(el);}}
function bars(id,values){
 const root=$(id);root.replaceChildren();
 if(!values.length){empty(root);return;}
 const max=Math.max(1,...values.map(([,value])=>Number(value)||0));
 for(const [label,value] of values){const item=make('div'),line=make('div'),valueText=make('strong',Number(value||0).toLocaleString()),progress=make('progress');
 item.className='bar-row';line.className='bar-label';line.append(make('span',label),valueText);progress.max=max;progress.value=Number(value)||0;progress.setAttribute('aria-label',label+': '+(value||0));item.append(line,progress);root.append(item);}
}
async function timeline(id){
 const version=++timelineVersion;$('timeline').textContent='Loading session…';openDialog($('timelineDialog'));
 try{const data=await get('/api/admin/session?id='+encodeURIComponent(id));if(version!==timelineVersion)return;table('timeline',['Time','Event','Mode','Metadata'],data.events.map(e=>[date(e.occurred_at),readable(e.event),readable(e.mode),e.details]));}catch(e){if(version===timelineVersion)$('timeline').textContent=e.message;}
}
function exportEnquiry(f){
 const payload={schema:'safeprice-enquiry-v1',id:f.id.toLowerCase(),category:f.category,email:f.reply_email,message:f.message};
 const url=URL.createObjectURL(new Blob([JSON.stringify(payload)],{type:'application/json'}));
 const link=make('a');
 link.href=url;
 link.download='safeprice-enquiry-'+payload.id+'.json';
 link.click();
 setTimeout(()=>URL.revokeObjectURL(url),10000);
}
function renderFeedback(){
 if(!report)return;
 const root=$('feedbackList');root.replaceChildren();const filter=$('feedbackFilter').value;
 const entries=report.feedback.filter(f=>filter==='all'||f.category===filter);
 $('inboxCount').textContent=report.feedback.length;$('inboxCount').hidden=!report.feedback.length;
 if(!entries.length){empty(root,filter==='all'?'No feedback yet. Submissions will appear here.':'No submissions in this category.');return;}
 for(const f of entries){
  const a=make('article'),heading=make('div'),status=make('span',readable(f.status)),meta=make('div');
  a.className='feedback-item';heading.className='feedback-heading';status.className='delivery-status';status.dataset.status=f.status;heading.append(make('strong',categoryLabels[f.category]||readable(f.category)),status);
  meta.className='feedback-meta';meta.append(make('small',date(f.created_at)),make('small',f.reply_email?'Reply: '+f.reply_email:'No reply email'),make('small',f.attempts+' delivery attempts'));
  a.append(heading,make('p',f.message),meta);
  if(f.reply_email&&f.reply_email.length<=200&&/^[^@\s,;<>]+@[a-z0-9.-]+\.[a-z]{2,63}$/i.test(f.reply_email)){
   const action=make('button','Export for Sellbird');
   action.type='button';
   action.className='secondary';
   action.title='Download this enquiry and reply email for local follow-up. No message is sent.';
   action.onclick=()=>exportEnquiry(f);
   a.append(action);
  }
  if(f.status!=='sent'&&f.attempts<5){const b=make('button','Retry delivery');b.className='secondary';b.onclick=async()=>{b.disabled=true;try{const r=await fetch('/api/admin/retry-feedback',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:f.id})});if(!r.ok)throw Error();await load();}catch{$('status').textContent='Retry unavailable';b.disabled=false;}};a.append(b);}root.append(a);
 }
}
function render(){
 metrics('metrics',{'Anonymous journeys':report.overview.sessions,'Avg journey length (sec)':report.overview.avg_observed_seconds,'Real scans':count('scan_complete','real'),'Update downloads':count('export_update','real')});
 metrics('qualityMetrics',{'Average observed session (sec)':report.overview.avg_observed_seconds,'Unmatched supplier rows':report.volume.unmatched,'Duplicate rows':report.volume.duplicates,'Avg real scan (ms)':report.volume.avg_ms});
 const steps=[['page_view','Visited'],['landing_upload_click','Check my price update clicked'],['workspace_open','Opened workspace'],['upload_ok','Loaded file'],['scan_complete','Scanned'],['freshness_ok','Freshness verified'],['export_update','Update downloaded'],['export_rollback','Rollback downloaded']];
 bars('funnel',steps.map(([k,label])=>[label,report.funnel.find(x=>x.event===k)?.sessions||0]));
 bars('usageMix',[['Landing: check update clicks',count('landing_upload_click')],['Landing: sample clicks',count('landing_demo_click')],['Risk challenge starts',count('challenge_start','sample')],['Challenges completed',count('challenge_complete','sample')],['Example file downloads',count('sample_template_download','sample')],['Real scans',count('scan_complete','real')],['Real update downloads',count('export_update','real')],['Sample downloads',count('export_update','sample')],['Real rollback downloads',count('export_rollback','real')]]);
 bars('intentMix',(Array.isArray(report.intents)?report.intents:[]).filter(x=>x.mode==='unknown'||x.mode==='real').map(x=>[readable(x.intent),Number(x.sessions)]));
 table('importOutcomes',['Tested import','Reported result','Reason','Responses','Sessions'],(report.importOutcomes||[]).map(x=>[readable(x.tested),readable(x.result),readable(x.reason),x.total,x.sessions]));
 table('acquisition',['Source','Campaign','Device','Sessions','Check clicks','Sample clicks','Real scans','Real downloads'],report.acquisition.map(x=>[readable(x.source),readable(x.campaign),readable(x.device),x.sessions,x.upload_intent??0,x.demo_intent??0,x.real_scans??0,x.real_downloads??0]));
 table('issues',['Event','Category','Occurrences','Journeys'],report.issues.map(x=>[readable(x.event),readable(x.code),x.total,x.sessions]));
 table('blockers',['Stage','Why it was blocked','Occurrences','Journeys'],report.blockers.map(x=>[readable(x.stage),readable(x.reason),x.total,x.sessions]));
 table('navigation',['From','To','Control','Clicks','Journeys','Avg time since prior click (ms)'],(report.navigation||[]).map(x=>[readable(x.from_page),readable(x.to_page),readable(x.control),x.clicks,x.sessions,x.avg_gap_ms]));
 table('attempts',['Mode','Action users tried','Attempts','Journeys'],report.attempts.map(x=>[readable(x.mode),readable(x.action),x.total,x.sessions]));
 table('failures',['Mode','Action','Failure category','Failures','Journeys'],report.failures.map(x=>[readable(x.mode),readable(x.action),readable(x.code),x.total,x.sessions]));
 table('recoveries',['Mode','Stage','Recovery action','Recoveries','Journeys'],report.recoveries.map(x=>[readable(x.mode),readable(x.stage),readable(x.action),x.total,x.sessions]));
 table('findings',['Finding severity','Reason','Rows affected','Scans','Journeys'],report.findings.map(x=>[readable(x.severity),readable(x.reason),x.rows,x.scans,x.sessions]));
 bars('abandonment',report.abandonment.map(x=>[readable(x.stage),x.sessions]));
 table('events',['Event','Mode','Count','Sessions'],report.events.map(x=>[readable(x.event),readable(x.mode),x.total,x.sessions]));
 table('activity',['Started','Last activity','Source','Events','Timeline'],report.activity.map(x=>{const b=make('button','View timeline');b.className='secondary';b.onclick=()=>timeline(x.id);return [date(x.started_at),date(x.last_seen),readable(x.source),x.events,b];}));
 renderFeedback();
}
async function load(){
 const version=++loadVersion;$('status').textContent='Loading…';$('refresh').disabled=true;$('downloadReport').disabled=true;
 try{const data=await get('/api/admin/summary?days='+$('days').value);if(version!==loadVersion)return;report=data;render();$('status').textContent='Updated '+new Date().toLocaleTimeString();$('downloadReport').disabled=false;}
 catch(e){if(version===loadVersion)$('status').textContent=e.message;}
 finally{if(version===loadVersion)$('refresh').disabled=false;}
}
wireLogout();
wireDialogs();initTabs(document.querySelector('.app-nav'));
$('timelineDialog').addEventListener('close',()=>timelineVersion++);
$('feedbackFilter').onchange=renderFeedback;
$('refresh').onclick=load;$('days').onchange=load;$('downloadReport').onclick=()=>{if(!report)return;const {activity,feedback,...aggregate}=report;const url=URL.createObjectURL(new Blob([JSON.stringify(aggregate,null,2)],{type:'application/json'}));const a=make('a');a.href=url;a.download='safeprice-aggregate-insights.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};load();
