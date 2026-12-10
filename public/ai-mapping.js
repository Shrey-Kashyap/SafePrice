// Local semantic inference (no credentials, no spreadsheet rows sent to a model host).
let model;
export async function suggestMapping(headers){
  const {pipeline,env}=await import('./vendor/transformers.js');
  env.allowLocalModels=false;
  env.backends.onnx.wasm.numThreads=1;
  env.backends.onnx.wasm.wasmPaths=new URL('./vendor/ort/',import.meta.url).href;
  model ??= await pipeline('feature-extraction','Xenova/all-MiniLM-L6-v2',{device:'wasm',dtype:'q8'});
  const descriptions=['Product SKU stock keeping unit item code product identifier','Final retail selling price customer price MSRP excluding wholesale cost'];
  const output=await model([...headers,...descriptions],{pooling:'mean',normalize:true});
  const embeddings=output.tolist(), targets=embeddings.slice(-2);
  const scores=targets.map(t=>embeddings.slice(0,-2).map(v=>v.reduce((sum,x,i)=>sum+x*t[i],0)));
  const ranked=scores.map(s=>s.map((score,index)=>({score,index})).sort((a,b)=>b.score-a.score));
  return ranked.map((r,i)=>({index:r[0].index,score:r[0].score,ambiguous:r[0].score<0.35||r[0].score-(r[1]?.score??0)<0.07||(i===1&&/cost|wholesale|purchase/i.test(headers[r[0].index]))}));
}
