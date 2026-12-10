// Sandbox integration scaffold. Not routed or enabled until merchant account,
// public webhook delivery and checkout configuration have passed verification.
export async function verifyPaddleSignature(raw,signature,secret,now=Date.now()){
 if(!signature||!secret)return false;
 const parts=signature.split(';').map(x=>x.split('='));
 const timestamps=parts.filter(([k])=>k==='ts').map(([,v])=>v);
 if(timestamps.length!==1||!/^\d+$/.test(timestamps[0]))return false;
 const ts=timestamps[0];
 if(Math.abs(now/1000-Number(ts))>300)return false;
 const encoder=new TextEncoder();
 const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 for(const [,hex] of parts.filter(([k])=>k==='h1')){
  if(!/^[a-f0-9]{64}$/i.test(hex))continue;
  const bytes=Uint8Array.from(hex.match(/../g),v=>parseInt(v,16));
  if(await crypto.subtle.verify('HMAC',key,bytes,encoder.encode(ts+':'+raw)))return true;
 }
 return false;
}
export async function createSandboxTransaction({apiKey,priceId,reference},fetcher=fetch){
 if(!apiKey||!/^pri_[a-z0-9]+$/.test(priceId)||!reference)throw Error('Missing sandbox configuration');
 const response=await fetcher('https://sandbox-api.paddle.com/transactions',{method:'POST',headers:{authorization:'Bearer '+apiKey,'content-type':'application/json'},body:JSON.stringify({items:[{price_id:priceId,quantity:1}],custom_data:{reference},collection_mode:'automatic'})});
 if(!response.ok)throw Error('Sandbox checkout unavailable');
 const data=(await response.json()).data;
 if(!data?.id||!data?.checkout?.url||new URL(data.checkout.url).protocol!=='https:')throw Error('Missing checkout URL');
 return {id:data.id,url:data.checkout.url};
}
