import {handle} from './cloudflare.js';
import {verifyAccess} from './tst-access.js';

export const TST_ORIGIN='https://safeprice-tst.retailops.workers.dev';
const privateHeaders={'cache-control':'private, no-store','x-robots-tag':'noindex, nofollow, noarchive','x-content-type-options':'nosniff','x-safeprice-environment':'tst'};
const deny=(message='Private test environment. Access required.',status=403)=>new Response(message,{status,headers:{...privateHeaders,'content-type':'text/plain; charset=utf-8'}});

export default {
 async fetch(request,env){
  try{
   const url=new URL(request.url);
   // Reject aliases, previews, missing config, missing or invalid Access assertions before touching assets or data.
   if(url.origin!==TST_ORIGIN||!await verifyAccess(request,env))return deny();
   if(!env.TST_DB||!env.ASSETS)return deny('Test environment storage is not configured.',503);
   if(url.pathname==='/robots.txt')return new Response('User-agent: *\nDisallow: /\n',{headers:{...privateHeaders,'content-type':'text/plain; charset=utf-8'}});
   if(url.pathname==='/sitemap.xml'||/^\/google.*\.html$/.test(url.pathname))return deny('Not available in TST.',404);
   // Explicit allow-list: a production DB binding or outbound email credential can never be used here.
   const isolated={DB:env.TST_DB,ASSETS:env.ASSETS,BETA_ONE:env.BETA_ONE,ANALYTICS_LIMIT:env.ANALYTICS_LIMIT,FEEDBACK_LIMIT:env.FEEDBACK_LIMIT,
    GOOGLE_CLIENT_ID:env.TST_GOOGLE_CLIENT_ID,GOOGLE_CLIENT_SECRET:env.TST_GOOGLE_CLIENT_SECRET,ADMIN_GOOGLE_SUBS:env.TST_ADMIN_GOOGLE_SUBS};
   const response=await handle(request,isolated,{origin:TST_ORIGIN});
   const headers=new Headers(response.headers);
   for(const [name,value] of Object.entries(privateHeaders))headers.set(name,value);
   // No public canonical/indexable pages or deceptive production-looking HTML.
   if(headers.get('content-type')?.includes('text/html')&&response.body){
    const text=(await response.text()).replace(/<link\s+rel="canonical"[^>]*>/gi,'').replace(/<meta\s+name="robots"[^>]*>/gi,'')
     .replace(/<meta\s+property="og:url"[^>]*>/gi,'').replace(/<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/gi,'')
     .replace('</head>','<meta name="robots" content="noindex,nofollow,noarchive"></head>')
     .replace(/<body([^>]*)>/i,'<body$1><p role="status" class="tst-environment-notice">TST — Private testing only. Use synthetic data; no real store imports.</p>');
    headers.delete('content-length');headers.delete('content-encoding');headers.delete('etag');
    return new Response(text,{status:response.status,headers});
   }
   return new Response(response.body,{status:response.status,headers});
  }catch{return deny('Test environment temporarily unavailable.',503);}
 }
};
