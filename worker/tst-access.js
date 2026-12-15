// Cloudflare Access assertion verification for static-asset Workers.
// Fail closed: no trusted identity headers, no cookie fallback, no public paths.
const decode = value => Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
const parse = value => JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(decode(value)));
const encoder = new TextEncoder();
let cachedKeys=null;

async function keys(issuer, now){
 if(cachedKeys?.issuer===issuer&&cachedKeys.expires>now)return cachedKeys.keys;
 const response=await fetch(issuer+'/cdn-cgi/access/certs',{redirect:'error',signal:AbortSignal.timeout(5000)});
 if(!response.ok)throw Error('Access keys unavailable');
 const {keys}=await response.json();
 if(!Array.isArray(keys)||keys.length>20)throw Error('Invalid Access keys');
 cachedKeys={issuer,keys,expires:now+300_000};
 return keys;
}

export async function verifyAccess(request,env,now=Date.now()){
 try{
  const issuer=env.TST_ACCESS_ISSUER,audience=env.TST_ACCESS_AUD;
  const emails=typeof env.TST_ALLOWED_EMAILS==='string'?env.TST_ALLOWED_EMAILS.split(',').map(x=>x.trim().toLowerCase()).filter(Boolean):[];
  if(typeof issuer!=='string'||!/^https:\/\/[a-z0-9][a-z0-9-]*\.cloudflareaccess\.com$/.test(issuer)||
   typeof audience!=='string'||! /^[a-f0-9]{64}$/i.test(audience)||!emails.length)return false;
  const jwt=request.headers.get('cf-access-jwt-assertion');
  if(!jwt||jwt.length>16000||! /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(jwt))return false;
  const [head,body,sig]=jwt.split('.'),header=parse(head),payload=parse(body),seconds=Math.floor(now/1000);
  if(header.alg!=='RS256'||typeof header.kid!=='string'||header.kid.length>128||header.crit!==undefined)return false;
  if(payload.iss!==issuer||!Array.isArray(payload.aud)||!payload.aud.includes(audience)||
   !Number.isFinite(payload.exp)||payload.exp<=seconds||
   !Number.isFinite(payload.iat)||payload.iat>seconds+30||
   (payload.nbf!==undefined&&(!Number.isFinite(payload.nbf)||payload.nbf>seconds))||
   typeof payload.email!=='string'||!emails.includes(payload.email.toLowerCase()))return false;
  const jwk=(await keys(issuer,now)).find(k=>k.kid===header.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256')&&(!k.use||k.use==='sig'));
  if(!jwk)return false;
  const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  return await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode(sig),encoder.encode(head+'.'+body));
 }catch{return false;}
}
