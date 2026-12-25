const key='sp.analytics.consent.v1', visitorKey='sp.analytics.visitor.v1', sessionKey='sp.analytics.session.v1';
const storage=(area,k,v)=>{try{const s=window[area];if(v===undefined)return s.getItem(k);if(v===null)s.removeItem(k);else s.setItem(k,v);}catch{}};
export function sourceFor(referrer,query){
 const source=query.get('utm_source')?.toLowerCase()||'';
 let host='';try{host=new URL(referrer).hostname.toLowerCase();}catch{}
 const match=s=>source===s||host===s+'.com'||host.endsWith('.'+s+'.com');
 return match('chatgpt')||source==='chatgpt.com'||host==='chat.openai.com'?'chatgpt':source==='perplexity'||host==='perplexity.ai'||host.endsWith('.perplexity.ai')?'perplexity':source==='guide'?'guide':match('reddit')?'reddit':match('x')||match('twitter')?'x':match('linkedin')?'linkedin':match('google')?'google':match('shopify')?'shopify':source||host?'other':'direct';
}
export function campaignFor(q){const c=q.get('utm_campaign');return ['x_safety','x_productivity','x_margin','x_free_service','reddit','linkedin'].includes(c)?c:c?'other':'none';}
let enabled=false, consent=false,visitor=null,session=null,last=0,attribution;
export function analyticsAllowed(){return consent;}
export function hasAnalyticsPreference(){return storage('localStorage',key)!==null;}
export function setAnalyticsConsent(value){
 consent=value===true;storage('localStorage',key,consent?'yes':'no');
 if(!consent){visitor=null;session=null;last=0;storage('localStorage',visitorKey,null);storage('sessionStorage',sessionKey,null);}
 else track('page_view');
}
export function initAnalytics(available){
 enabled=available;consent=storage('localStorage',key)==='yes';
 if(enabled&&consent)track('page_view');
 return consent;
}
function ids(){
 const now=Date.now();if(!visitor){visitor=storage('localStorage',visitorKey)||crypto.randomUUID();storage('localStorage',visitorKey,visitor);}
 if(!session){try{const saved=JSON.parse(storage('sessionStorage',sessionKey)||'null');if(saved&&now-saved.last<1800000){session=saved.id;last=saved.last;attribution=saved.attribution;}}catch{}}
 if(!session||now-last>=1800000){session=crypto.randomUUID();const query=new URLSearchParams(location.search);attribution={source:sourceFor(document.referrer,query),campaign:campaignFor(query),device:matchMedia('(max-width: 600px)').matches?'mobile':'desktop'};}
 last=now;storage('sessionStorage',sessionKey,JSON.stringify({id:session,last,attribution}));return {visitor,session,...attribution};
}
export function currentAnalyticsSession(){return enabled&&consent?ids().session:null;}
export function analyticsAllowed(){return enabled&&consent;}
export async function submitImportOutcome(details){
 if(!analyticsAllowed()||!window.crypto?.randomUUID)throw Error('Analytics consent is required.');
 const body={id:crypto.randomUUID(),...ids(),event:'import_outcome',mode:'real',details};
 const response=await fetch('/api/insights/events',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
 if(!response.ok)throw Error('Unable to save outcome');
 return true;
}
export function track(event,details={},mode='unknown'){
 if(!enabled||!consent||!window.crypto?.randomUUID)return;
 try{const body={id:crypto.randomUUID(),...ids(),event,mode,details};void fetch('/api/insights/events',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),keepalive:true}).catch(()=>{});}catch{/* never block a price update */}
}
export function scanMetrics(report,target,ms){
 const r=report.results;return {target,ready:r.filter(x=>x.status==='ready').length,review:r.filter(x=>x.status==='review').length,blocked:r.filter(x=>x.status==='blocked').length,same:r.filter(x=>x.status==='same').length,matched:r.filter(x=>x.row!==undefined&&x.reason!=='Duplicate SKU').length,unmatched:r.filter(x=>x.reason==='SKU not found in catalogue'||x.reason==='Missing SKU').length,duplicates:r.filter(x=>x.reason==='Duplicate SKU').length,ms:Math.max(0,Math.round(ms))};
}
