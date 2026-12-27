// The guide stays readable without JavaScript. Inputs never leave this page.
export function calculatePackCost(total,quantity,retail){
 const money=/^\d{1,9}(?:\.\d{1,2})?$/;
 if(!money.test(total)||!money.test(retail)||!/^\d{1,6}$/.test(quantity))return null;
 const units=Number(quantity),sale=Math.round(Number(retail)*100),cost=Math.round(Number(total)*100);
 if(!units||!sale)return null;
 const revenue=units*sale;
 return {unit:cost/units/100,profit:(revenue-cost)/units/100,margin:100*(revenue-cost)/revenue};
}

if(typeof document!=='undefined'){
 const panel=document.getElementById('packCalculator');
 if(panel){
  const output=panel.querySelector('output');
  const amount=new Intl.NumberFormat('en',{minimumFractionDigits:2,maximumFractionDigits:4});
  const render=()=>{
   const values=Array.from(panel.querySelectorAll('input'),field=>field.value.trim());
   const result=calculatePackCost(...values);
   output.textContent=result
    ? 'Unit cost: '+amount.format(result.unit)+' · Gross profit per unit: '+amount.format(result.profit)+' · Gross margin: '+result.margin.toFixed(2)+'%'
    : 'Enter a non-negative pack cost, a whole pack quantity above zero and a positive selling price. Use up to two decimal places for money.';
  };
  panel.addEventListener('input',render);
  panel.hidden=false;
  render();
 }
}
