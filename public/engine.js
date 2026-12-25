export function parseCSV(text) {
  text = text.replace(/^\uFEFF/, '');
  const rows = []; let row = [], field = '', state = 0;
  function endField(){row.push(field);field='';state=0;}
  function endRow(){endField();rows.push(row);row=[];}
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(state===1){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else state=2;}else field+=c;continue;}
    if(c===','){endField();continue;}
    if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;endRow();continue;}
    if(state===2)throw Error('Unexpected character after closing quote.');
    if(c==='"'){if(field)throw Error('Unexpected quote in unquoted field.');state=1;}else field+=c;
  }
  if(state===1)throw Error('Unclosed quoted field.');
  if(row.length||field||state===2)endRow();
  if(rows.length<2)throw Error('CSV must contain a header and at least one data row.');
  const header=rows.shift(), names=header.map(h=>h.trim().toLowerCase());
  if(names.some(h=>!h)||new Set(names).size!==names.length)throw Error('Blank or duplicate column name.');
  for(const [i,r] of rows.entries())if(r.length!==header.length)throw Error('Wrong column count in record '+(i+2)+'.');
  return {header,rows};
}
export const toCSV=({header,rows})=>[header,...rows].map(r=>r.map(v=>/[",\r\n]/.test(v)?'"'+v.replaceAll('"','""')+'"':v).join(',')).join('\n')+'\n';
export function column(header, aliases) {
  const wanted = new Set(aliases.map(value => String(value).trim().toLowerCase()));
  const matches = header
    .map((value, index) => ({ value: String(value).trim(), index }))
    .filter(item => wanted.has(item.value.toLowerCase()));
  if (matches.length > 1) {
    throw Error('Ambiguous Shopify columns: ' + matches.map(item => item.value).join(', ') +
      '. Keep one column for this field before continuing.');
  }
  return matches.length ? matches[0].index : -1;
}
export function cents(raw){
  const s=raw.trim();
  if(!/^\d{1,10}(\.\d{1,2})?$/.test(s))return null;
  const [whole,frac='']=s.split('.');
  return Number(whole)*100+Number(frac.padEnd(2,'0'));
}
const money=n=>(n/100).toFixed(2);
export function scan(catalog,supplier,skuColumn,priceColumn,threshold=30,target='price'){\n  const field=target==='cost'?'cost':'price';
  const cs=column(catalog.header,['variant sku','sku']), cp=column(catalog.header,target==='cost'?['cost per item','variant cost','cost']:['variant price','price']);
  const handle=column(catalog.header,['handle','url handle']);
  if(cs<0||cp<0||handle<0)throw Error('Shopify export requires Handle, SKU and the selected Price or Cost column.');
  if(skuColumn<0||priceColumn<0||skuColumn===priceColumn||skuColumn>=supplier.header.length||priceColumn>=supplier.header.length)throw Error('Select distinct supplier SKU and price columns.');
  if(!Number.isFinite(threshold)||threshold<=0)throw Error('Threshold must be positive.');
  const group=(rows,index)=>{const m=new Map();rows.forEach((r,i)=>{const k=r[index];if(k.trim()){if(!m.has(k))m.set(k,[]);m.get(k).push(i);}});return m;};
  const a=group(catalog.rows,cs),b=group(supplier.rows,skuColumn), results=[];
  supplier.rows.forEach((r,i)=>{
    const sku=r[skuColumn],matches=a.get(sku)||[],old=matches.length===1?catalog.rows[matches[0]][cp]:'',raw=r[priceColumn];
    const before=cents(old),after=cents(raw);
    let status='ready',reason='Within threshold';
    if(supplier.issues?.[i]?.some(c=>c===skuColumn||c===priceColumn)){status='blocked';reason='Unsupported Excel cell (merged, formula, date or invalid number)';}
    else if(!sku.trim()){status='blocked';reason='Missing SKU';}
    else if(b.get(sku).length!==1||matches.length>1){status='blocked';reason='Duplicate SKU';}
    else if(!matches.length){status='blocked';reason='SKU not found in catalogue';}
    else if(!catalog.rows[matches[0]][handle].trim()){status='blocked';reason='Missing product handle';}
    else if(before===null||after===null){status='blocked';reason='Invalid or ambiguous '+field+' (use 12.34)';}
    else if(after===before){status='same';reason='No price change';}
    else if(after===0||before===0||Math.abs(after-before)*100>before*threshold){status='review';reason='Zero '+field+' or change beyond threshold';}
    results.push({id:i,sku,old,raw,newPrice:after===null?'':money(after),status,reason,row:matches[0]});
  });
  return {results,priceIndex:cp};
}
export function apply(catalog,report,approved){
  const rows=catalog.rows.map(r=>r.slice());
  let count=0;
  for(const item of report.results)if(approved.has(item.id)&&['ready','review'].includes(item.status)){rows[item.row][report.priceIndex]=item.newPrice;count++;}
  if(!count)throw Error('Select at least one eligible price change.');
  return {header:catalog.header.slice(),rows};
}
