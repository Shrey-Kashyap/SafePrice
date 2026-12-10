export function extractSheet(sheet, headerRow) {
  if (!Number.isInteger(headerRow)||headerRow<1||headerRow>sheet.rowCount) throw Error('Choose a valid header row.');
  if(sheet.rowCount>100000||sheet.columnCount>200||sheet.rowCount*sheet.columnCount>1000000)throw Error('Sheet exceeds supported size.');
  const headers=sheet.getRow(headerRow);
  const width=headers.cellCount;
  if(width<2)throw Error('Choose a header row with at least two columns.');
  const header=Array.from({length:width},(_,i)=>headers.getCell(i+1).text.trim());
  if(header.some(h=>!h)||new Set(header.map(h=>h.toLowerCase())).size!==width)throw Error('Header contains blank or duplicate names.');
  const rows=[], issues=[], numeric=[];
  for(let r=headerRow+1;r<=sheet.rowCount;r++){
    const row=sheet.getRow(r),errors=[],values=[],numbers=[];
    for(let c=1;c<=width;c++){
      const cell=row.getCell(c),v=cell.value;
      let str='';
      if(cell.isMerged){errors.push(c-1);}
      else if(v==null){}
      else if(typeof v==='string')str=v;
      else if(typeof v==='number'){
        if(!Number.isFinite(v)||Math.abs(v)>=1e15)errors.push(c-1);
        else if(/^0+$/.test(cell.numFmt||''))str=String(v).padStart(cell.numFmt.length,'0');
        else str=String(v);
        numbers.push(c-1);
      }else if(typeof v==='object'&&Array.isArray(v.richText))str=v.richText.map(x=>x.text).join('');
      else errors.push(c-1); // formulas, dates, errors and hyperlinks require manual correction
      values.push(str);
    }
    if(row.cellCount>width)for(let c=width+1;c<=row.cellCount;c++)if(row.getCell(c).value!=null)throw Error('Data outside selected header at row '+r+'.');
    if(values.some(v=>v!=='')||errors.length){rows.push(values);issues.push(errors);numeric.push(numbers);}
  }
  if(!rows.length)throw Error('No data below the selected header.');
  return {header,rows,issues,numeric};
}
export function normalizePrice(raw,locale='plain',currency=''){
  let s=raw.trim();
  if(currency&&s.startsWith(currency))s=s.slice(currency.length).trim();
  if(locale==='plain')return s;
  if(locale==='us'&&/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(s))return s.replaceAll(',','');
  if(locale==='eu'&&/^(?:\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(s))return s.replaceAll('.','').replace(',','.');
  return locale==='us'?s:'INVALID';
}

export function detectHeader(sheet) {
  let best=1, score=-1;
  for(let i=1;i<=Math.min(30,sheet.rowCount);i++){
    const row=sheet.getRow(i), values=Array.from({length:row.cellCount},(_,j)=>row.getCell(j+1).text.trim().toLowerCase());
    if(values.length<2||values.some(v=>!v)||new Set(values).size!==values.length)continue;
    const n=values.filter(v=>/sku|item code|product code|product id|part number/.test(v)).length*4+values.filter(v=>/price|cost|retail|msrp/.test(v)).length*3;
    if(n>score){best=i;score=n;}
  }
  return best;
}
export function withMarkup(raw,markup){
  if(!/^\d{1,10}(\.\d{1,2})?$/.test(raw)||!/^\d{1,5}(\.\d{1,2})?$/.test(markup)||Number(markup)>10000)return 'INVALID';
  const toInt=s=>{const [a,b='']=s.split('.');return BigInt(a)*100n+BigInt(b.padEnd(2,'0'));};
  const cents=(toInt(raw)*(10000n+toInt(markup))+5000n)/10000n;
  return String(cents/100n)+'.'+String(cents%100n).padStart(2,'0');
}
