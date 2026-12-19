/* Installable app: register the offline cache and offer updates without interrupting a review. */
(function(){
if(!('serviceWorker' in navigator)||location.protocol==='file:')return;
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
let asked=false;
navigator.serviceWorker.addEventListener('controllerchange',()=>{if(asked){asked=false;location.reload()}});
function offer(w){
  const b=document.getElementById('upd');if(!b)return;b.hidden=false;
  b.onclick=()=>{b.disabled=true;asked=true;w.postMessage('update')};
}
navigator.serviceWorker.register('sw.js').then(reg=>{
  if(reg.waiting&&navigator.serviceWorker.controller)offer(reg.waiting);
  reg.addEventListener('updatefound',()=>{const w=reg.installing;if(!w)return;
    w.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)offer(w)})});
  const check=()=>reg.update().catch(()=>{});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')check()});
}).catch(()=>{});
})();
