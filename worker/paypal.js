// Server-side PayPal Orders v2 helper. Sandbox-only until merchant onboarding,
// domain approval/return routing, entitlement fulfillment and refund tests pass.
const BASE='https://api-m.sandbox.paypal.com';
const AMOUNT='9.00',CURRENCY='USD';
async function accessToken(env,fetcher){
 if(!env.PAYPAL_CLIENT_ID||!env.PAYPAL_CLIENT_SECRET)throw Error('PayPal sandbox credentials missing');
 const res=await fetcher(BASE+'/v1/oauth2/token',{method:'POST',headers:{Authorization:'Basic '+btoa(env.PAYPAL_CLIENT_ID+':'+env.PAYPAL_CLIENT_SECRET),'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials'});
 if(!res.ok)throw Error('PayPal token unavailable');const data=await res.json();if(!data.access_token)throw Error('PayPal token unavailable');return data.access_token;
}
async function call(env,path,method,body,key,fetcher){
 const token=await accessToken(env,fetcher);const response=await fetcher(BASE+path,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','PayPal-Request-Id':key},...(body?{body:JSON.stringify(body)}:{})});
 if(!response.ok)throw Error('PayPal sandbox request failed');return response.json();
}
export async function createPayPalOrder(env,{reference,requestId,origin},fetcher=fetch){
 const returnUrl=new URL('/?payment=return',origin).href,cancelUrl=new URL('/?payment=cancel',origin).href;
 const data=await call(env,'/v2/checkout/orders','POST',{intent:'CAPTURE',purchase_units:[{reference_id:reference,amount:{currency_code:CURRENCY,value:AMOUNT}}],payment_source:{paypal:{experience_context:{return_url:returnUrl,cancel_url:cancelUrl,user_action:'PAY_NOW',shipping_preference:'NO_SHIPPING'}}}},requestId,fetcher);
 const link=data.links?.find(l=>['approve','payer-action'].includes(l.rel));const url=link&&new URL(link.href);
 if(!data.id||!url||url.protocol!=='https:'||url.hostname!=='www.sandbox.paypal.com')throw Error('Invalid sandbox approval URL');return {orderId:data.id,approvalUrl:url.href};
}
export async function capturePayPalOrder(env,{orderId,reference,requestId},fetcher=fetch){
 if(!/^[A-Z0-9]{10,40}$/.test(orderId))throw Error('Invalid order ID');
 const data=await call(env,'/v2/checkout/orders/'+orderId+'/capture','POST',{},requestId,fetcher);
 const unit=data.purchase_units?.[0],capture=unit?.payments?.captures?.[0];
 if(data.id!==orderId||data.status!=='COMPLETED'||data.purchase_units.length!==1||unit.reference_id!==reference||unit.payments.captures.length!==1||capture?.status!=='COMPLETED'||capture.amount?.currency_code!==CURRENCY||capture.amount?.value!==AMOUNT||!capture.id)throw Error('Payment not verified');
 return {captureId:capture.id,orderId};
}
