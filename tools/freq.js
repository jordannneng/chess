/* How often each course position comes up, for vendor/freq.json.
   node tools/freq.js [cache.json]   (needs explorer.lichess.ovh; run it again after changing the courses)
   A position's share is the chance of reaching it in a game of that opening when you play your course moves:
   the product of how often 1000-1599 rapid players choose each opponent move on the way (Lichess explorer),
   added up over the move orders in the course. */
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const {Chess}=require('../vendor/chess.js');
const C=require('../app/course.js');
const fen4=g=>g.fen().split(' ').slice(0,4).join(' ');
function linesOf(course){return course.modules.filter(m=>!m.nocards).flatMap(m=>m.lessons.flatMap(l=>l.lines.map(x=>x.split(' '))))}
/* the moves every line starts with define the opening, so they are taken as given */
function trunk(lines){let n=0;while(lines.every(l=>l.length>n&&l[n]===lines[0][n]))n++;return n}
/* positions by ply, each with the course moves played from it */
function layers(course){
  const lines=linesOf(course),out=[];
  for(const mv of lines){const g=new Chess();
    mv.forEach((san,ply)=>{const from=C.fen3(g),fen=fen4(g),mine=g.turn()===course.side;if(!g.move(san))throw new Error('illegal '+san);
      const L=out[ply]=out[ply]||new Map();if(!L.has(from))L.set(from,{fen,mine,next:new Map()});L.get(from).next.set(san,C.fen3(g))})}
  return {plies:out,given:trunk(lines)};
}
function reach(course,share){
  const {plies,given}=layers(course),res={};let mass=new Map([[C.fen3(new Chess()),1]]);
  plies.forEach((L,ply)=>{const nx=new Map();
    for(const [pos,n] of L){const p=mass.get(pos);
      if(n.mine)res[course.id+'|'+pos]=Math.min(1,(res[course.id+'|'+pos]||0)+p);
      for(const [san,to] of n.next)nx.set(to,(nx.get(to)||0)+p*(n.mine||ply<given?1:share(n.fen,san)))}
    mass=nx});
  return res;
}
function opponentFens(courses){const s=new Set();
  for(const c of courses){const {plies,given}=layers(c);plies.forEach((L,ply)=>{if(ply>=given)for(const n of L.values())if(!n.mine)s.add(n.fen)})}
  return [...s]}
const sleep=ms=>Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,ms);
function explore(fen){
  const url='https://explorer.lichess.ovh/lichess?variant=standard&speeds=rapid&ratings=1000,1200,1400&moves=30&topGames=0&recentGames=0&fen='+encodeURIComponent(fen+' 0 1');
  for(let i=0;i<8;i++){
    let out='';try{out=execFileSync('curl',['-s','-m','30','-w','\n%{http_code}',url],{encoding:'utf8'})}catch(e){}
    const at=out.lastIndexOf('\n');
    if(out.slice(at+1)==='200'){const d=JSON.parse(out.slice(0,at)),n=x=>x.white+x.draws+x.black;return {n:n(d),m:Object.fromEntries(d.moves.map(m=>[m.san,n(m)]))}}
    sleep(out.endsWith('429')?65000:3000);
  }
  throw new Error('explorer failed for '+fen);
}
function main(){
  const cf=process.argv[2]||path.join(require('os').tmpdir(),'freq-cache.json');
  const cache=fs.existsSync(cf)?JSON.parse(fs.readFileSync(cf,'utf8')):{};
  const courses=require('../vendor/courses.json'),fens=opponentFens(courses).filter(f=>!cache[f]);
  console.log(fens.length,'positions to look up');
  fens.forEach((f,i)=>{cache[f]=explore(f);if(i%25===24||i===fens.length-1){fs.writeFileSync(cf,JSON.stringify(cache));console.log(i+1)}sleep(300)});
  /* +1/+2 keeps moves with few or no games from reading as never (or always) */
  const share=(fen,san)=>{const d=cache[fen];return ((d.m[san]||0)+1)/(d.n+2)};
  const out={};for(const c of courses)for(const [k,p] of Object.entries(reach(c,share)))out[k]=+p.toPrecision(3);
  fs.writeFileSync(path.join(__dirname,'../vendor/freq.json'),'{\n'+Object.entries(out).map(([k,p])=>JSON.stringify(k)+':'+p).join(',\n')+'\n}\n');
  console.log(Object.keys(out).length,'positions written');
}
if(require.main===module)main();
module.exports={reach,opponentFens};
