// Shared interaction primitives: native modal focus trapping and ARIA tab navigation.
export function tabFromHash(hash, keys, aliases={}, fallback=keys[0]){
 const value=String(hash||'').replace(/^#/,'');
 const key=aliases[value]||value;
 return keys.includes(key)?key:fallback;
}
export function nextTab(keys,current,key){
 const i=keys.indexOf(current);
 if(key==='Home')return keys[0];
 if(key==='End')return keys.at(-1);
 if(['ArrowRight','ArrowDown'].includes(key))return keys[(i+1)%keys.length];
 if(['ArrowLeft','ArrowUp'].includes(key))return keys[(i-1+keys.length)%keys.length];
 return null;
}
export function initTabs(nav,{aliases={},onChange=()=>{}}={}){
 const tabs=[...nav.querySelectorAll('[data-tab]')], keys=tabs.map(t=>t.dataset.tab);
 const mobile=matchMedia('(max-width: 760px)');const orient=()=>nav.setAttribute('aria-orientation',mobile.matches?'horizontal':'vertical');orient();mobile.addEventListener('change',orient);
 let active=null;
 function select(key,{hash=true,focus=false}={}){
  if(!keys.includes(key))return;
  const changed=active!==key;
  active=key;
  for(const tab of tabs){
   const current=tab.dataset.tab===key;
   tab.setAttribute('aria-selected',String(current));tab.tabIndex=current?0:-1;
   document.getElementById(tab.getAttribute('aria-controls')).hidden=!current;
   if(current&&focus)tab.focus();
  }
  if(hash&&location.hash!=='#'+key)history.pushState(null,'','#'+key);
  if(changed)onChange(key);
 }
 function fromLocation(){
  const fragment=location.hash.slice(1);
  if(!fragment||keys.includes(fragment)||Object.hasOwn(aliases,fragment)){
   select(tabFromHash(location.hash,keys,aliases),{hash:false});
  }else if(!active)select(keys[0],{hash:false});
 }
 tabs.forEach(tab=>{tab.addEventListener('click',e=>{e.preventDefault();select(tab.dataset.tab);});tab.addEventListener('keydown',e=>{
  const next=nextTab(keys,active,e.key);if(next){e.preventDefault();select(next,{focus:true});}
 });});
 window.addEventListener('hashchange',fromLocation);
 window.addEventListener('popstate',fromLocation);
 fromLocation();
 return {select,get active(){return active;}};
}
export function openDialog(dialog){
 if(dialog&&!dialog.open)dialog.showModal();
}
export function wireDialogs(root=document){
 for(const opener of root.querySelectorAll('[data-dialog]')){
  opener.addEventListener('click',()=>openDialog(document.getElementById(opener.dataset.dialog)));
 }
 for(const dialog of root.querySelectorAll('dialog')){
  for(const close of dialog.querySelectorAll('[data-close]'))close.addEventListener('click',()=>dialog.close());
  // Native dialog restores the previously focused element on close.
  dialog.addEventListener('click',e=>{if(e.target===dialog){
   const r=dialog.getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  }});
 }
}
export function confirmDialog(dialog,message,action){
 const title=dialog.querySelector('h2'),text=dialog.querySelector('#confirmMessage'),button=dialog.querySelector('#confirmAction');
 title.textContent=action;text.textContent=message;button.textContent=action;
 return new Promise(resolve=>{
  const confirm=()=>dialog.close('confirmed');
  const close=()=>{button.removeEventListener('click',confirm);resolve(dialog.returnValue==='confirmed');};
  dialog.returnValue='';button.addEventListener('click',confirm);dialog.addEventListener('close',close,{once:true});openDialog(dialog);
 });
}

// A form navigation under no-referrer sends an opaque Origin. Fetch supplies
// the browser's Origin on POST without disclosing the referring page URL.
export function wireLogout(){
 const button=document.getElementById('logout');
 if(!button)return;
 const error=document.getElementById('logoutError');
 button.disabled=false;
 button.addEventListener('click',async()=>{
  if(button.disabled)return;
  button.disabled=true;
  error.hidden=true;
  try{
   const response=await fetch('/auth/logout',{
    method:'POST',credentials:'same-origin',redirect:'error',
    headers:{'X-SafePrice-Action':'logout'}
   });
   if(response.status!==204)throw new Error('Logout failed');
   location.replace('/');
  }catch{
   error.textContent='Could not log out. Please try again.';
   error.hidden=false;
   button.disabled=false;
  }
 });
}
