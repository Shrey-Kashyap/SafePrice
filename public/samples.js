// Synthetic samples only. Shared by the gallery, the challenge and the workspace.
import {parseCSV,toCSV,scan} from './engine.js';
import {withMarkup} from './supplier.js';
import {prepareExports} from './export-safety.js';

const catalogue='Handle,Title,Option1 Name,Option1 Value,Variant SKU,Variant Price,Variant Barcode\nshirt,Cotton shirt,Size,S,001,129.00,001234567890\nshirt,,Size,M,002,89.00,001234567891\nmug,Ceramic mug,Title,Default Title,003,45.00,001234567892\nhat,Cap,Title,Default Title,004,25.00,001234567893\n';
const costs=parseCSV(catalogue);
costs.header.push('Cost per item');
costs.rows.forEach((row,i)=>row.push(['70.00','49.00','24.00','14.00'][i]));
const costCatalogue=toCSV(costs);
export const SAMPLES=Object.freeze({
 risks:Object.freeze({name:'Spot risky changes',target:'price',priceMode:'retail',markup:'25',catalogue,supplier:'SKU,Price\n001,12.90\n002,0\n003,49.00\n004,27.00\n005,30.00\n'}),
 selling:Object.freeze({name:'Selling price update',target:'price',priceMode:'retail',markup:'25',catalogue,supplier:'SKU,Price\n001,135.00\n002,92.00\n003,49.00\n004,27.00\n'}),
 cost:Object.freeze({name:'Supplier cost update',target:'cost',priceMode:'retail',markup:'25',catalogue:costCatalogue,supplier:'SKU,Price\n001,74.00\n002,52.00\n003,26.00\n004,15.00\n'}),
 markup:Object.freeze({name:'Wholesale cost + markup',target:'price',priceMode:'cost',markup:'25',catalogue:costCatalogue,supplier:'SKU,Price\n001,108.00\n002,74.00\n003,39.20\n004,21.60\n'})
});
export function sample(key='risks'){
 if(!Object.hasOwn(SAMPLES,key))throw Error('Unknown sample');
 return SAMPLES[key];
}
export function sampleReport(key='risks'){
 const fixture=sample(key),catalog=parseCSV(fixture.catalogue),supplier=parseCSV(fixture.supplier);
 if(fixture.priceMode==='cost')supplier.rows=supplier.rows.map(([sku,price])=>[sku,withMarkup(price,fixture.markup)]);
 return {catalog,supplier,report:scan(catalog,supplier,0,1,30,fixture.target)};
}
export function challengeQuestions(){
 const {catalog,report}=sampleReport();
 const risky=report.results.find(r=>r.sku==='001'), unmatched=report.results.find(r=>r.sku==='005'), ready=report.results.find(r=>r.sku==='003');
 const approved=new Set([ready.id]),stale=parseCSV(sample().catalogue);
 stale.rows[ready.row][report.priceIndex]='46.00';
 let staleBlocked=false;
 try{prepareExports(catalog,stale,report,approved);}catch{staleBlocked=true;}
 const freshPair=prepareExports(catalog,catalog,report,approved);
 return [
  {id:'price',prompt:'Which change needs an extra review?',options:[
   {label:'001: '+risky.old+' → '+risky.newPrice,correct:risky.status==='review'},
   {label:'003: '+ready.old+' → '+ready.newPrice,correct:ready.status==='review'}
  ],explanation:'SKU 001 would drop by 90%. Check the decimal point and confirm any discount. A flag calls for review, even when the change is intentional.'},
  {id:'sku',prompt:'SKU 005 exists in the supplier file but not your catalogue. What should happen?',options:[
   {label:'Block it and check the identifier',correct:unmatched.status==='blocked'},
   {label:'Create a new product automatically',correct:unmatched.status!=='blocked'}
  ],explanation:'The checker cannot match SKU 005. It is blocked; it never creates a product or guesses a matching variant.'},
  {id:'snapshot',prompt:'You approved SKU 003 at '+ready.old+' → '+ready.newPrice+', but the new catalogue now says 46.00. Export anyway?',options:[
   {label:'Stop and review the fresh export',correct:staleBlocked},
   {label:'Export using the old catalogue',correct:!staleBlocked}
  ],explanation:'The fresh-export check rejects the changed value. With a matching fresh catalogue, the sample update contains '+freshPair.update.rows[0].at(-1)+' and its rollback contains '+freshPair.rollback.rows[0].at(-1)+'. Both are CSVs, not live store actions.'}
 ];
}
