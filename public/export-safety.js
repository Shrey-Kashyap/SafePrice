import {column,cents,apply} from './engine.js';

const value = (row, index) => String(row[index] ?? '');
const formulaLike = text => /^[\u0000-\u0020]*[=+@-]/.test(String(text ?? ''));

function variantLabel(row, pairs) {
  const values = pairs.map(pair => value(row, pair.value).trim()).filter(Boolean);
  return values.length ? values.join(' / ') : 'Default variant';
}

function isImageOnly(row, skuIndex, targetIndex, firstOptionValue) {
  return !value(row, firstOptionValue).trim() &&
    !value(row, skuIndex).trim() &&
    !value(row, targetIndex).trim();
}

function variantRows(group, pairs, skuIndex, targetIndex, handle) {
  const entries = group.filter(({row}) => !isImageOnly(row, skuIndex, targetIndex, pairs[0].value));
  const activePairs = pairs.filter(pair =>
    entries.some(({row}) => value(row, pair.name).trim() || value(row, pair.value).trim())
  );
  if (!activePairs.length) throw Error('No supported variant option values for ' + handle + '.');

  for (const pair of activePairs) {
    const names = new Set(entries.map(({row}) => value(row, pair.name).trim()).filter(Boolean));
    if (names.size !== 1 || entries.some(({row}) =>
      !value(row, pair.name).trim() || !value(row, pair.value).trim()
    )) {
      throw Error('Incomplete variant option metadata: inconsistent ' + value(group[0].row, pair.name) +
        ' values for ' + handle + '. Every variant in this product must have the same option name and a value.');
    }
  }

  const map = new Map();
  for (const entry of entries) {
    const {row} = entry;
    if (activePairs.some(pair => !value(row, pair.value).trim())) {
      throw Error('Missing variant option value for ' + handle + '.');
    }
    const key = JSON.stringify(activePairs.map(pair => value(row, pair.value).trim()));
    if (map.has(key)) throw Error('Duplicate variant option combination for ' + handle + '.');
    map.set(key, entry);
  }
  return {map, activePairs};
}

function assertSpreadsheetSafe(row, indices, header, handle, label) {
  for (const index of indices) {
    const cell = value(row, index);
    if (formulaLike(cell)) {
      throw Error('Spreadsheet-formula-like text in ' + header[index] + ' for ' +
        handle + ' / ' + label + '. Edit this catalogue cell before preparing files; SafePrice will not alter product identity.');
    }
  }
}

// Narrow export: retain all variants of affected products, and only identity + target columns.
// The returned footprint is derived from the exact rows serialized into the update file.
export function prepareExports(catalog,fresh,report,approved){
 const handle=column(catalog.header,['handle','url handle']);
 const title=column(catalog.header,['title']);
 const sku=column(catalog.header,['sku','variant sku']);
 const opt=[];
 for(let n=1;n<=3;n++){
  const name=column(catalog.header,['option'+n+' name']);
  const valueIndex=column(catalog.header,['option'+n+' value']);
  if(n===1&&(name<0||valueIndex<0)||((name<0)!==(valueIndex<0)))throw Error('A complete Shopify variant option layout is required.');
  if(name>=0)opt.push({name,value:valueIndex,number:n});
 }
 if(handle<0||title<0||sku<0||report.priceIndex<0)throw Error('Missing Shopify identity columns.');
 if(catalog.header.some(h=>/option[123]\\s*linked\\s*to/i.test(h)&&catalog.rows.some(r=>r[catalog.header.indexOf(h)].trim())))throw Error('Linked product options are not supported in this beta.');

 const indices=[handle,title,...opt.flatMap(pair=>[pair.name,pair.value]),report.priceIndex];
 const textIndices=[handle,title,...opt.flatMap(pair=>[pair.name,pair.value])];
 const selected=report.results.filter(r=>approved.has(r.id)&&['ready','review'].includes(r.status));
 if(!selected.length)throw Error('Select at least one change.');
 const touched=new Set(selected.map(r=>value(catalog.rows[r.row],handle)));
 const grouped=data=>{
  const map=new Map();
  for(const [i,row] of data.rows.entries()){
   const h=value(row,handle);
   if(touched.has(h)){if(!map.has(h))map.set(h,[]);map.get(h).push({i,row});}
  }
  return map;
 };
 if(JSON.stringify(catalog.header)!==JSON.stringify(fresh.header))throw Error('Fresh export has a different column layout. Select a new catalogue and review the mapping again.');

 const old=grouped(catalog),latest=grouped(fresh),updated=apply(catalog,report,approved);
 const projected=[],rollback=[],footprint=[];
 const selectedRows=new Set(selected.map(item=>item.row));
 let carriedVariantRows=0;

 for(const h of touched){
  const a=old.get(h)||[],b=latest.get(h)||[];
  if(!a.length||!b.length)throw Error('Product ' + h + ' is missing from the fresh export. Replace the catalogue and review again.');
  const oldVariants=variantRows(a,opt,sku,report.priceIndex,h);
  const freshVariants=variantRows(b,opt,sku,report.priceIndex,h);
  const missing=[...oldVariants.map.keys()].filter(key=>!freshVariants.map.has(key));
  const added=[...freshVariants.map.keys()].filter(key=>!oldVariants.map.has(key));
  if(missing.length||added.length){
   const describe=keys=>keys.map(key=>JSON.parse(key).join(' / ')).join(', ');
   throw Error('Catalogue changed for ' + h + ': variant set changed. Missing: ' + (describe(missing)||'none') +
    '; new: ' + (describe(added)||'none') + '. Replace the catalogue and review again.');
  }

  for(const [key,oldEntry] of oldVariants.map){
   const freshEntry=freshVariants.map.get(key);
   if(!freshEntry)throw Error('A variant is missing from the fresh export for ' + h + '.');
   const row=oldEntry.row, freshRow=freshEntry.row;
   const label=variantLabel(row,opt);
   const compare=[{index:title,label:'Product title'},{index:sku,label:'Variant SKU'},...opt.flatMap(pair=>[
    {index:pair.name,label:'Option '+pair.number+' name'},
    {index:pair.value,label:'Option '+pair.number+' value'}
   ]),{index:report.priceIndex,label:catalog.header[report.priceIndex]}];
   for(const field of compare){
    const before=value(row,field.index),after=value(freshRow,field.index);
    if(before!==after){
     throw Error('Fresh export conflict for ' + h + ' / ' + label + ': ' + field.label +
      ' changed from "' + before + '" to "' + after + '". Replace the catalogue and review again.');
    }
   }
  }

  const variants=oldVariants.map;
  const productTitle=a.map(({row})=>value(row,title).trim()).find(Boolean)||'';
  if(!productTitle)throw Error('Missing product title for ' + h + '.');
  for(const {row,i} of a){
   if(isImageOnly(row,sku,report.priceIndex,opt[0].value))continue;
   const label=variantLabel(row,opt);
   if(!value(row,opt[0].value).trim())throw Error('Incomplete variant data for ' + h + ' / ' + label + '.');
   assertSpreadsheetSafe(updated.rows[i],textIndices,catalog.header,h,label);
   assertSpreadsheetSafe(row,textIndices,catalog.header,h,label);
   const changed=selectedRows.has(i);
   if(!changed)carriedVariantRows++;
   projected.push(indices.map(k=>value(updated.rows[i],k)));
   rollback.push(indices.map(k=>value(row,k)));
   footprint.push({
    handle:h,title:value(row,title).trim()||productTitle,sku:value(row,sku),variant:label,
    previousValue:value(row,report.priceIndex),proposedValue:value(updated.rows[i][report.priceIndex]),
    changed
   });
  }
  if(!variants.size)throw Error('Missing variants for ' + h + '.');
 }
 const changedVariantRows=footprint.filter(item=>item.changed).length;
 return {
  update:{header:indices.map(i=>catalog.header[i]),rows:projected},
  rollback:{header:indices.map(i=>catalog.header[i]),rows:rollback},
  footprint,
  summary:{changedVariantRows,carriedVariantRows,affectedProducts:touched.size,emittedVariantRows:footprint.length}
 };
}
