// Require the configured destination and browser origin. Fetch Metadata is an
// additional check when present, never a substitute for an explicit Origin.
export function sameOriginWrite(request,origin){
 const site=request.headers.get('sec-fetch-site');
 return new URL(request.url).origin===origin &&
  request.headers.get('origin')===origin &&
  (site===null || site==='same-origin');
}

export function isJSON(request){
 return request.headers.get('content-type')?.split(';',1)[0].trim().toLowerCase()==='application/json';
}
