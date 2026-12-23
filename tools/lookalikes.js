/* Lookalikes: two positions in a course where the opponent's pieces stand the same and yours differ by a move or two,
   but the course wants different moves. If the other position's move is just as good here, you get marked wrong for
   a fair answer, so each one needs an engine check.
   node tools/lookalikes.js   checks new ones with Stockfish and writes vendor/lookalikes.json (run after changing the courses)
   test/lookalikes.test.js fails until every lookalike is checked and every sound move is either the course move
   or listed in vendor/alts.json, which makes the app say "playable" instead of counting a miss. */
const fs=require('fs'),path=require('path'),{spawn}=require('child_process');
const {Chess}=require('../vendor/chess.js');
const C=require('../app/course.js');
const SOUND=50; // centipawns: a lookalike move that loses less than this is a fair answer
const plain=s=>s.replace(/[+#]/g,'');
const squares=fen=>fen.split(' ')[0].replace(/\d/g,d=>'.'.repeat(d)).replace(/\//g,'');
function positions(course){const out=new Map();
  for(const m of course.modules)for(const l of m.lessons)for(const p of C.lessonPositions(course,m,l))if(!out.has(p.key)){
    const mv=p.line.split(' ').slice(0,p.ply),g=new Chess();mv.forEach(s=>g.move(s));
    out.set(p.key,{key:p.key,san:p.san,fen:g.fen(),path:mv.join(' '),sq:squares(g.fen()),legal:new Set(g.moves().map(plain))})}
  return [...out.values()]}
function alike(a,b,side){const own=side==='w'?/[A-Z.]/:/[a-z.]/;let n=0;
  for(let i=0;i<64;i++)if(a.sq[i]!==b.sq[i]){if(++n>4||!own.test(a.sq[i])||!own.test(b.sq[i]))return false}
  return true}
/* every {pos, move}: at pos the course wants pos.san, but a lookalike wants move, which is legal here too */
function lookalikes(course){const ps=positions(course),out=new Map();
  for(const a of ps)for(const b of ps)if(a!==b&&plain(a.san)!==plain(b.san)&&a.legal.has(plain(b.san))&&alike(a,b,course.side))
    out.set(a.key+'|'+plain(b.san),{id:a.key+'|'+plain(b.san),pos:a,move:plain(b.san),from:b.path});
  return [...out.values()]}
function engine(){
  const p=spawn(process.env.STOCKFISH||'/usr/games/stockfish');let buf='',wait=null,cp=0;
  p.stdout.on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\n'))>=0){const s=buf.slice(0,i);buf=buf.slice(i+1);
    const m=s.match(/ score (cp|mate) (-?\d+)/);if(m)cp=m[1]==='cp'?+m[2]:Math.sign(+m[2]||-1)*10000;
    if(s.startsWith('bestmove')&&wait){const w=wait;wait=null;w(cp)}}});
  return {score:(fen,san)=>new Promise((ok,bad)=>{p.once('error',bad);const g=new Chess(fen),m=g.moves({verbose:true}).find(x=>plain(x.san)===plain(san));
    wait=ok;p.stdin.write(`position fen ${fen}\ngo movetime 4000 searchmoves ${m.from}${m.to}${m.promotion||''}\n`)}),quit:()=>p.stdin.end('quit\n')}}
async function main(){
  const file=path.join(__dirname,'../vendor/lookalikes.json'),old=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{};
  const alts=JSON.parse(fs.readFileSync(path.join(__dirname,'../vendor/alts.json'),'utf8'));
  const all=require('../vendor/courses.json').flatMap(lookalikes),out={},todo=[];
  for(const x of all){const o=old[x.id];if(o&&o.line===x.pos.san)out[x.id]=o;else todo.push(x)}
  await Promise.all([0,1,2,3].map(async()=>{const e=engine();for(let x;x=todo.shift();){
    const line=await e.score(x.pos.fen,x.pos.san),other=await e.score(x.pos.fen,x.move);out[x.id]={line:x.pos.san,loss:line-other}}e.quit()}));
  fs.writeFileSync(file,JSON.stringify(Object.fromEntries(all.map(x=>[x.id,out[x.id]])),null,1)+'\n');
  for(const x of all){const o=out[x.id],alt=accepted(alts,x);
    console.log(o.loss>=SOUND?'different for a reason':alt?'accepted as playable  ':'CONFLICT              ',`${x.pos.path}: ${x.pos.san}, lookalike ${x.move} loses ${o.loss}`)}
}
function accepted(alts,x){return (alts[x.pos.fen.split(' ').slice(0,4).join(' ')]||[]).some(a=>plain(a[0])===x.move)}
if(require.main===module)main();
module.exports={lookalikes,accepted,SOUND};
