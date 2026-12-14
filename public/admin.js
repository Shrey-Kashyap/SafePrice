const $=id=>document.getElementById(id);
let report;
const make=(tag,value)=>{const el=document.createElement(tag);if(value!==undefined)el.textContent=String(value);return el;};
const date=ms=>new Date(ms).toLocaleString();
function table(id,head,data){const area=$(id);area.replaceChildren();if(!data.length){area.append(make('p','No data yet.'));return;}const t=make('table'),thead=make('thead'),tr=make('tr');head.forEach(h=>tr.append(make('th',h)));thead.append(tr);t.append(thead);const body=make('tbody');for(const row of data){const r=make('tr');for(const value of row){const c=make('td');if(value instanceof Node)c.append(value);else c.textContent=String(value??'—');r.append(c);}body.append(r);}t.append(body);area.append(t);}
async function get(path){const r=await fetch(path,{cache:'no-store'});if(!r.ok)throw Error(r.status===403?'Admin access required.':'Unable to load data. Check D1 migrations.');return r.json();}
function count(event,mode){return report.events.filter(x=>x.event===event&&(!mode||x.mode===mode)).reduce((a,b)=>a+b.total,0);}
async function timeline(id){try{const data=await get('/api/admin/session?id='+encodeURIComponent(id));table('timeline',['Time','Event','Mode','Metadata'],data.events.map(e=>[date(e.occurred_at),e.event,e.mode,e.details]));}catch(e){$('timeline').textContent=e.message;}}
function render(){
 $('metrics').replaceChildren();
 const values={'Opt-in visitors':report.overview.visitors,'Sessions':report.overview.sessions,'Returning browsers':report.returning,'Current signed-in accounts':report.activeSignedInAccounts,'Real scans':count('scan_complete','real'),'Real update downloads':count('export_update','real'),'Sample downloads':count('export_update','sample'),'Rollback downloads (real)':count('export_rollback','real'),'Observed session span (sec)':report.overview.avg_observed_seconds,'Unmatched supplier rows':report.volume.unmatched,'Duplicate rows':report.volume.duplicates,'Avg real scan (ms)':report.volume.avg_ms};
 for(const [k,v] of Object.entries(values)){const el=make('article');el.className='panel metric';el.append(make('small',k),make('strong',v??0));$('metrics').append(el);}
 const steps=[['page_view','Visited'],['workspace_open','Workspace'],['upload_ok','Loaded file'],['scan_complete','Scan'],['freshness_ok','Fresh check'],['export_update','Update download'],['export_rollback','Rollback download']];
 table('funnel',['Stage','Distinct sessions'],steps.map(([k,label])=>[label,report.funnel.find(x=>x.event===k)?.sessions||0]));
 table('acquisition',['Source','Campaign','Device','Sessions'],report.acquisition.map(x=>[x.source,x.campaign,x.device,x.sessions]));
 table('issues',['Event','Category','Count'],report.issues.map(x=>[x.event,x.code,x.total]));
 table('abandonment',['Last stage','Sessions'],report.abandonment.map(x=>[x.stage,x.sessions]));
 table('events',['Event','Mode','Count','Sessions'],report.events.map(x=>[x.event,x.mode,x.total,x.sessions]));
 table('activity',['Started','Last activity','Source','Events','Timeline'],report.activity.map(x=>{const b=make('button','View');b.className='secondary';b.onclick=()=>timeline(x.id);return [date(x.started_at),date(x.last_seen),x.source,x.events,b];}));
 $('feedbackList').replaceChildren();
 if(!report.feedback.length)$('feedbackList').append(make('p','No feedback yet.'));
 for(const f of report.feedback){const a=make('article');a.className='feedback-item';a.append(make('strong',f.category+' · '+date(f.created_at)),make('p',f.message),make('small',f.reply_email?'Reply email: '+f.reply_email:'No reply email'),make('p','Delivery: '+f.status+' · '+f.attempts+' attempts'));
 if(f.status!=='sent'&&f.attempts<5){const b=make('button','Retry delivery');b.className='secondary';b.onclick=async()=>{b.disabled=true;try{const r=await fetch('/api/admin/retry-feedback',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:f.id})});if(!r.ok)throw Error();await load();}catch{$('status').textContent='Retry unavailable';b.disabled=false;}};a.append(b);} $('feedbackList').append(a);}
}
async function load(){try{$('status').textContent='Loading…';report=await get('/api/admin/summary?days='+$('days').value);render();$('status').textContent='Updated '+new Date().toLocaleTimeString();$('downloadReport').disabled=false;}catch(e){$('status').textContent=e.message;}}
$('refresh').onclick=load;$('days').onchange=load;$('downloadReport').onclick=()=>{if(!report)return;const {activity,feedback,...aggregate}=report;const url=URL.createObjectURL(new Blob([JSON.stringify(aggregate,null,2)],{type:'application/json'}));const a=make('a');a.href=url;a.download='safeprice-aggregate-insights.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};load();
