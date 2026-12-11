import {column,cents,apply} from './engine.js';
// Narrow export: retain all variants of affected products, and only identity + target columns.
export function prepareExports(catalog,fresh,report,approved){
 const handle=column(catalog.header,['handle','url handle']),title=column(catalog.header,['title']),sku=column(catalog.header,['sku','variant sku']);
 const opt=[];for(let n=1;n<=3;n++){const name=column(catalog.header,['option'+n+' name']),value=column(catalog.header,['option'+n+' value']);if(n===1&&(name<0||value<0)||((name<0)!==(value<0)))throw Error('A complete Shopify variant option layout is required.');if(name>=0)opt.push(name,value);}
 if(handle<0||title<0||sku<0||report.priceIndex<0)throw Error('Missing Shopify identity columns.');
 if(catalog.header.some(h=>/option[123]\s*linked\s*to/i.test(h)&&catalog.rows.some(r=>r[catalog.header.indexOf(h)].trim())))throw Error('Linked product options are not supported in this beta.');
 const indices=[handle,title,...opt,report.priceIndex],keyIndices=[...indices,sku];
 const selected=report.results.filter(r=>approved.has(r.id)&&['ready','review'].includes(r.status));
 if(!selected.length)throw Error('Select at least one change.');
 const touched=new Set(selected.map(r=>catalog.rows[r.row][handle]));
 const grouped=data=>{const map=new Map();for(const [i,row] of data.rows.entries()){const h=row[handle];if(touched.has(h)){if(!map.has(h))map.set(h,[]);map.get(h).push({i,row});}}return map;};
 if(JSON.stringify(catalog.header)!==JSON.stringify(fresh.header))throw Error('Fresh export has different columns. Start again with the latest file.');
 const old=grouped(catalog),latest=grouped(fresh);
 const projected=[],rollback=[],updated=apply(catalog,report,approved);
 for(const h of touched){
  const a=old.get(h)||[],b=latest.get(h)||[];
  const signature=group=>group.map(({row})=>JSON.stringify(keyIndices.map(i=>row[i]))).sort();
  if(JSON.stringify(signature(a))!==JSON.stringify(signature(b)))throw Error('Catalogue changed for '+h+'. Start again with the fresh export.');
  const variants=new Set();let hasTitle=false;
  for(const {row,i} of a){
   if(row[title].trim())hasTitle=true;
   // Image-only rows are excluded. Ambiguous variant rows fail closed.
   if(!row[opt[1]].trim()&&!row[sku].trim()&&!row[report.priceIndex].trim())continue;
   if(!row[opt[1]].trim()||cents(row[report.priceIndex])===null)throw Error('Incomplete variant data for '+h+'.');
   const key=JSON.stringify(opt.filter((_,j)=>j%2===1).map(k=>row[k]));
   if(variants.has(key))throw Error('Duplicate variant options for '+h+'.');variants.add(key);
   projected.push(indices.map(k=>updated.rows[i][k]));rollback.push(indices.map(k=>row[k]));
  }
  if(!hasTitle||!variants.size||!a[0].row[title].trim())throw Error('Missing product title or variants for '+h+'.');
 }
 return {update:{header:indices.map(i=>catalog.header[i]),rows:projected},rollback:{header:indices.map(i=>catalog.header[i]),rows:rollback}};
}
