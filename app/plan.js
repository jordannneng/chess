/* Review planner: pick lines that cover every due position, each asked once. */
(function(root){
function planReviews(lines,due,lastPlayed){
  const left=new Set(due.keys()),out=[];
  while(left.size){
    let best=null;
    for(const l of lines){
      let n=0,last=-1;l.keys.forEach((k,i)=>{if(k&&left.has(k)){n++;last=i}});
      if(!n)continue;
      const lp=lastPlayed[l.id]||0,len=last+1;
      if(!best||n>best.n||(n===best.n&&(lp<best.lp||(lp===best.lp&&len<best.len))))best={l,n,lp,len};
    }
    if(!best)break;
    const stops=[];let first=Infinity;
    best.l.keys.forEach((k,i)=>{if(k&&left.has(k)){stops.push(i);left.delete(k);first=Math.min(first,due.get(k))}});
    out.push({lineId:best.l.id,mv:best.l.mv.slice(0,stops[stops.length-1]+1),stops,first,line:best.l});
  }
  return out.sort((a,b)=>a.first-b.first);
}
const api={planReviews};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else Object.assign(root,api);
})(typeof globalThis!=='undefined'?globalThis:this);
