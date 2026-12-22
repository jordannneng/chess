/* Judge a move played at a stop of a review line. */
(function(root){
const Chess=root.Chess||require('../vendor/chess.js').Chess;
const fk=g=>g.fen().split(' ').slice(0,4).join(' ');
const f3=g=>g.fen().split(' ').slice(0,3).join(' ');
function judgeMove(mv,ply,san,alts){
  if(san===mv[ply])return {kind:'ok'};
  const g=new Chess();mv.slice(0,ply).forEach(s=>g.move(s));
  const before=fk(g);
  if(!g.move(san))return {kind:'miss'};
  const after=f3(g),h=new Chess();
  for(let j=0;j<mv.length;j++){h.move(mv[j]);if(j>ply&&(j-ply)%2===0&&f3(h)===after)return {kind:'transpose',toPly:j+1}}
  if((alts[before]||[]).some(x=>x[0]===san))return {kind:'alt'};
  return {kind:'miss'};
}
/* due moves: a miss is Again (1), a right answer is Hard (2), Good (3) or Easy (4) by how long it took.
   Moves that aren't due only count when missed. ms is null when the clock can't be trusted (app in the background). */
const EASY_MS=2000,HARD_MS=5000;
function gradeFor(due,kind,ms){if(kind==='alt')return null;if(kind==='miss')return 1;if(!due)return null;
  if(ms==null)return 3;return ms<EASY_MS?4:ms>HARD_MS?2:3}
const api={judgeMove,gradeFor};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else Object.assign(root,api);
})(typeof globalThis!=='undefined'?globalThis:this);
