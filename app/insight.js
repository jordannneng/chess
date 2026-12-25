/* What the board says about a position: material difference, eval bar, common mistakes. */
(function(root){
const MAT_ROLES=['q','r','b','n','p'],VAL={p:1,n:3,b:3,r:5,q:9};
/* per piece type, white's count minus black's (lichess shows this, not every capture) */
function materialDiff(g){
  const n={p:0,n:0,b:0,r:0,q:0};
  for(const c of g.fen().split(' ')[0]){const r=c.toLowerCase();if(r in n)n[r]+=c===r?-1:1}
  return {n,score:MAT_ROLES.reduce((s,r)=>s+n[r]*VAL[r],0)};
}
const hashStr=root.hashStr||require('./course.js').hashStr;
const posId=g=>hashStr(g.fen().split(' ').slice(0,4).join(' '));
/* white's centipawns, or null when the position isn't rated */
function evalAt(E,g){const e=E[posId(g)];return e==null?null:e}
/* white's share of the bar, on lichess's winning chances curve */
function whiteShare(cp){return 1/(1+Math.exp(-.00368208*Math.max(-1000,Math.min(1000,cp))))}
function barText(cp){const a=Math.abs(cp);return a>=9000?'#':a>=1000?String(Math.round(a/100)):(a/100).toFixed(1)}
/* {share: % of games, note, drop: centipawns behind the course move} for a common wrong move, else null */
function mistakeAt(M,g,san){const m=(M[posId(g)]||{})[san];return m?{share:m[0],note:m[1]||'',drop:m[2]||0}:null}
const api={MAT_ROLES,materialDiff,posId,evalAt,whiteShare,barText,mistakeAt};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else Object.assign(root,api);
})(typeof globalThis!=='undefined'?globalThis:this);
