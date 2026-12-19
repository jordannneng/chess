/* Course model: positions (cards) and lines from the course data. */
(function(root){
const Chess=root.Chess||require('../vendor/chess.js').Chess;
const hashStr=s=>{let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;return h.toString(36)};
const fen3=g=>g.fen().split(' ').slice(0,3).join(' ');
const cardKey=(cid,g)=>cid+'|'+fen3(g);
const _pos={};
function lessonPositions(course,mod,lesson){
  if(mod.nocards)return [];
  const ck=course.id+'/'+lesson.id;if(_pos[ck])return _pos[ck];
  const out=[],seen=new Set();
  for(const line of lesson.lines){
    const mv=line.split(' '),g=new Chess();
    mv.forEach((san,ply)=>{
      if(g.turn()===course.side){const key=cardKey(course.id,g);if(!seen.has(key)){seen.add(key);out.push({key,san,line,ply})}}
      if(!g.move(san))throw new Error('illegal '+san+' in '+line);
    });
  }
  return _pos[ck]=out;
}
function courseLines(course,done){
  const out=[],seen=new Set();
  for(const m of course.modules){if(m.nocards)continue;for(const l of m.lessons){if(!done.has(l.id))continue;
    for(const line of l.lines){if(seen.has(line))continue;seen.add(line);out.push({id:hashStr(line),mv:line.split(' '),lesson:l.id,module:m.id})}}}
  return out;
}
function keysAlong(course,mv){const g=new Chess(),ks=[];mv.forEach(san=>{ks.push(g.turn()===course.side?cardKey(course.id,g):null);g.move(san)});return ks}
function whyAt(LN,mv,ply){const n=LN[mv.slice(0,ply+1).join(' ')];return n&&n.why?n.why:''}
function cardsToCreate(course,mod,lesson,existing){return lessonPositions(course,mod,lesson).map(p=>p.key).filter(k=>!existing.has(k))}
const api={cardsToCreate,hashStr,fen3,cardKey,lessonPositions,courseLines,keysAlong,whyAt};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else Object.assign(root,api);
})(typeof globalThis!=='undefined'?globalThis:this);
