/* Review planner: pick lines that cover every due position, each asked once, and play them to the end.
   A short line (under FULL of your moves) is only used for a due move that no full line goes through.
   A locked position (last answer was a miss) holds back everything past it, except in the one line that asks it again. */
(function(root){
const FULL=7;
function planReviews(lines,due,lastPlayed,locked){
  const left=new Set(due.keys()),out=[];
  const open=keys=>{const i=locked?keys.findIndex(k=>k&&locked.has(k)&&!left.has(k)):-1;return i<0?keys:keys.slice(0,i)};
  while(left.size){
    const all=lines.map(l=>{const keys=open(l.keys),mine=keys.filter(Boolean),hits=mine.filter(k=>left.has(k));
      return {l,keys,hits,n:hits.length,own:mine.length,full:mine.length>=FULL,lp:lastPlayed[l.id]||0}}).filter(x=>x.n);
    const inFull=new Set(all.filter(x=>x.full).flatMap(x=>x.hits));
    /* most due moves first, then full lines before short ones; full lines take turns, short ones go longest first */
    const better=(a,b)=>a.n-b.n||a.full-b.full||(a.full?0:a.own-b.own)||b.lp-a.lp||b.own-a.own;
    let best=null;
    for(const x of all)if((x.full||x.hits.some(k=>!inFull.has(k)))&&(!best||better(x,best)>0))best=x;
    if(!best)break;
    const stops=[];let first=Infinity;
    best.keys.forEach((k,i)=>{if(k&&left.has(k)){stops.push(i);left.delete(k);first=Math.min(first,due.get(k))}});
    out.push({lineId:best.l.id,mv:best.l.mv.slice(0,best.keys.reduce((e,k,i)=>k?i+1:e,0)),stops,first,line:best.l});
  }
  return out.sort((a,b)=>a.first-b.first);
}
const api={planReviews};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else Object.assign(root,api);
})(typeof globalThis!=='undefined'?globalThis:this);
