const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
export default {async fetch(request,env){
 const path=new URL(request.url).pathname;
 if(path==='/api/account')return request.method==='GET'?json({signedIn:false,freeExport:false,checkoutEnabled:false,standalone:true}):json({error:'Method not allowed'},405);
 if(path.startsWith('/api/'))return json({error:'Account services are not enabled in this preview.'},503);
 if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405});
 const response=await env.ASSETS.fetch(request);const headers=new Headers(response.headers);
 headers.set('content-security-policy',"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");headers.set('x-content-type-options','nosniff');headers.set('referrer-policy','no-referrer');
 return new Response(response.body,{status:response.status,headers});
}};
