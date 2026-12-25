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
 if(catalog.header.some(h=>/option[123]\s*linked\s*to/i.test(h)&&catalog.rows.some(r=>r[catalog.header.indexOf(h)].trim())))throw Error('Linked product options are not supported in this beta.');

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
     throw Error('Catalogue changed for ' + h + ' / ' + label + ': ' + field.label +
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
    previousValue:value(row,report.priceIndex),proposedValue:value(updated.rows[i],report.priceIndex),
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

 
// Compare a saved local operation with a later Shopify export before preparing recovery.
// Any conflicting variant holds its entire product group; no store write is performed.
export function prepareRecovery(current, operation) {
  const update=operation?.update, previous=operation?.previous||operation?.rollback;
  const validGrid=grid=>grid&&Array.isArray(grid.header)&&grid.header.length>0&&Array.isArray(grid.rows)&&grid.rows.every(row=>Array.isArray(row)&&row.length===grid.header.length);
  if(operation?.schema!=='safeprice-recovery-v1'||operation?.version!==1||!validGrid(update)||!validGrid(previous)||!validGrid(current))
    throw Error('Recovery manifest or current catalogue is invalid. Choose a SafePrice recovery manifest and Shopify CSV.');
  if(JSON.stringify(update.header)!==JSON.stringify(previous.header)||update.rows.length!==previous.rows.length||!update.rows.length)
    throw Error('Recovery manifest is incomplete or inconsistent.');
  if(update.rows.length>100000||current.rows.length>250000)throw Error('This recovery file exceeds the supported row limit.');
  const handle=column(current.header,['handle','url handle']),title=column(current.header,['title']),sku=column(current.header,['variant sku','sku']);
  const targetName=update.header.at(-1),target=column(current.header,[targetName]);
  if([handle,title,sku,target].some(i=>i<0))throw Error('The current export is missing a required identity or target column: '+targetName+'.');
  const optionPairs=[];
  for(let n=1;n<=3;n++){
    const name=column(current.header,['option'+n+' name']),valueIndex=column(current.header,['option'+n+' value']);
    if((n===1&&(name<0||valueIndex<0))||((name<0)!==(valueIndex<0)))throw Error('The current export does not contain a complete supported variant option layout.');
    if(name>=0)optionPairs.push({name,value:valueIndex,number:n});
  }
  const projectIndices=update.header.map(name=>column(current.header,[name]));
  if(projectIndices.some(i=>i<0))throw Error('The current export is missing one or more identity or target columns from the operation.');
  const updateHandle=column(update.header,['handle','url handle']),updateTitle=column(update.header,['title']),updateSku=column(update.header,['variant sku','sku']),updateTarget=update.header.length-1;
  const updatePairs=optionPairs.map(pair=>({name:column(update.header,[current.header[pair.name]]),value:column(update.header,[current.header[pair.value]]),number:pair.number}));
  if([updateHandle,updateTitle,updateSku,...updatePairs.flatMap(p=>[p.name,p.value])].some(i=>i<0))throw Error('The saved operation does not contain a complete variant identity.');
  const groups=(rows,index,allowBlank=false)=>{const map=new Map();rows.forEach((row,i)=>{const key=value(row,index);if(!key){if(allowBlank)return;throw Error('A recovery operation contains a row without a product handle.');}if(!map.has(key))map.set(key,[]);map.get(key).push({row,index:i});});return map;};
  const expectedGroups=groups(update.rows,updateHandle),previousGroups=groups(previous.rows,updateHandle),currentGroups=groups(current.rows,handle,true);
  const output=[],footprint=[],conflicts=[],alreadyOriginal=[],textIndices=[title,sku,...optionPairs.flatMap(p=>[p.name,p.value])];
  for(const [productHandle,expectedEntries] of expectedGroups){
    const originalEntries=previousGroups.get(productHandle)||[],currentEntries=currentGroups.get(productHandle)||[];
    if(!originalEntries.length||!currentEntries.length){conflicts.push({handle:productHandle,reason:'Product is missing from the current export or saved previous values.'});continue;}
    const expectedVariants=variantRows(expectedEntries,updatePairs,updateSku,updateTarget,productHandle);
    const originalVariants=variantRows(originalEntries,updatePairs,updateSku,updateTarget,productHandle);
    let currentVariants;
    try{currentVariants=variantRows(currentEntries,optionPairs,sku,target,productHandle);}catch(error){conflicts.push({handle:productHandle,reason:error.message});continue;}
    const missing=[...expectedVariants.map.keys()].filter(key=>!currentVariants.map.has(key)),added=[...currentVariants.map.keys()].filter(key=>!expectedVariants.map.has(key));
    const describe=keys=>keys.map(key=>JSON.parse(key).join(' / ')).join(', ');
    if(missing.length||added.length){conflicts.push({handle:productHandle,reason:'Variant set changed. Missing: '+(describe(missing)||'none')+'; new: '+(describe(added)||'none')+'.'});continue;}
    let reason='',restores=0,noops=0;const productRows=[],productFootprint=[];
    for(const [key,expectedEntry] of expectedVariants.map){
      const oldEntry=originalVariants.map.get(key),nowEntry=currentVariants.map.get(key);
      if(!oldEntry||!nowEntry){reason='Saved operation is missing a matching previous variant.';break;}
      const expectedRow=expectedEntry.row,oldRow=oldEntry.row,nowRow=nowEntry.row,variant=variantLabel(nowRow,optionPairs);
      const identityFields=[
        {expected:expectedRow[updateTitle],actual:nowRow[title],label:'Product title'},
        {expected:expectedRow[updateSku],actual:nowRow[sku],label:'Variant SKU'},
        ...updatePairs.flatMap(pair=>[
          {expected:expectedRow[pair.name],actual:nowRow[optionPairs[pair.number-1].name],label:'Option '+pair.number+' name'},
          {expected:expectedRow[pair.value],actual:nowRow[optionPairs[pair.number-1].value],label:'Option '+pair.number+' value'}
        ])
      ];
      const drift=identityFields.find(field=>String(field.expected??'')!==String(field.actual??''));
      if(drift){reason=variant+': '+drift.label+' changed since the operation.';break;}
      const expectedValue=String(expectedRow[updateTarget]??''),previousValue=String(oldRow[updateTarget]??''),currentValue=String(nowRow[target]??'');
      let proposedValue=currentValue,state='already-original';
      if(currentValue===expectedValue&&expectedValue!==previousValue){proposedValue=previousValue;state='restore';restores++;}
      else if(currentValue===previousValue){noops++;}
      else{reason=variant+': '+targetName+' is now "'+currentValue+'"; expected "'+expectedValue+'" or original "'+previousValue+'". Product held to protect a later change.';break;}
      const projected=projectIndices.map(i=>String(nowRow[i]??''));projected[projectIndices.indexOf(target)]=proposedValue;
      assertSpreadsheetSafe(nowRow,textIndices,current.header,productHandle,variant);
      productRows.push(projected);productFootprint.push({handle:productHandle,variant,sku:String(nowRow[sku]??''),currentValue,proposedValue,state});
    }
    if(reason){conflicts.push({handle:productHandle,reason});continue;}
    if(restores){output.push(...productRows);footprint.push(...productFootprint);}
    else if(noops)alreadyOriginal.push(productHandle);
  }
  const restoreVariantRows=footprint.filter(x=>x.state==='restore').length,carriedVariantRows=footprint.filter(x=>x.state==='already-original').length;
  return {file:{header:update.header.slice(),rows:output},footprint,conflicts,alreadyOriginal,summary:{
    productsReviewed:expectedGroups.size,productsReady:new Set(footprint.map(x=>x.handle)).size,productsBlocked:conflicts.length,
    productsAlreadyOriginal:alreadyOriginal.length,restoreVariantRows,carriedVariantRows,emittedVariantRows:output.length
  }};
}
