/* Reviews play full lines, and a move added to a line you already learned is shown before it is asked:
   python3 build.py && node test/full_lines.cjs [screenshot dir] */
const {chromium}=require('playwright');const path=require('path');
const file='file://'+path.resolve(__dirname,'../dist/index.html'),out=process.argv[2];const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ok=(c,m)=>{if(!c){console.error('FAIL',m);process.exit(1)}console.log('ok',m)};
const OLD='e4 c5 d4 cxd4 Qxd4 Nc6 Qe3 Nf6',ADDED=['d5','Nxd5','Qxd5'];
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:800},deviceScaleFactor:2});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(file);await sleep(200);
/* the lesson learned before the line was extended: nothing due but the moves the line gained */
const left=await p.evaluate(OLD=>{const c=COURSES.find(c=>c.side==='b'),t0=Date.now()-9*864e5;let l,m;for(const x of c.modules)for(const y of x.lessons)if(!x.nocards&&y.lines.some(z=>z.startsWith(OLD+' '))){m=x;l=y}
  const lines=l.lines.map(x=>x.startsWith(OLD+' ')?OLD:x);ST.cards={};ST.log=[];ST.lastPlayed={};ST.cfg.newPerDay=0;for(const x of COURSES)delete ST.progress[x.id];
  for(const x of lines)for(const k of keysAlong(c,x.split(' ')))if(k)ST.cards[k]={...grade(newCard(t0),3,t0).card,state:2,ls:0,due:Date.now()+9*864e5,t:1};
  ST.progress[c.id]={done:{[l.id]:{t:1,lines}}};saveLocal();goHome();return Object.values(ST.cards).filter(c=>c.intro).length},OLD);
ok(left===ADDED.length,`${left} added moves wait to be shown`);
await p.evaluate(()=>startSession());
const turn=()=>p.waitForFunction(()=>rv&&rv.waiting);
const right=async()=>{await turn();return p.evaluate(()=>{const ply=rv.ply,s=rv.r.mv[ply],shown=/New move/.test(document.getElementById('rNote').innerText);boardCtl.play(s);return [s,shown,ST.log.length]})};
const line=await p.evaluate(()=>rv.r.mv.join(' '));ok(line.startsWith(OLD+' ')&&line.endsWith('Qxd5'),'the review plays the full line');
const seen=[];for(let i=0;i<7;i++){if(i===4){await turn();if(out)await p.screenshot({path:out+'/new-move.png'});
    await p.evaluate(()=>boardCtl.play('g6'));ok(await p.evaluate(()=>rv.waiting&&!ST.log.length),'another move is not counted while it is being shown')}
  seen.push(await right())}
ok(seen.slice(0,4).every(x=>!x[1])&&JSON.stringify(seen.slice(4).map(x=>x[0]))===JSON.stringify(ADDED)&&seen.slice(4).every(x=>x[1]),'known moves are asked, the added ones shown');
ok(seen[6][2]===0,'nothing graded yet');
await p.waitForSelector('#panel [data-r=next]');await p.click('#panel [data-r=next]');
const again=[];for(let i=0;i<7;i++)again.push(await right());
ok(again.every(x=>!x[1])&&again[6][2]===3,'then the same line asks them, and grades those three');
await p.evaluate(()=>{sess=null;rv=null;goHome()});
/* one early move due: it is tested in a full line, played to the end */
const r=await p.evaluate(()=>{const c=COURSES.find(c=>c.side==='b'),done={},t0=Date.now()-9*864e5;ST.cards={};for(const m of c.modules)for(const l of m.lessons){done[l.id]={t:1,lines:l.lines};for(const x of lessonPositions(c,m,l))ST.cards[x.key]={...grade(newCard(t0),3,t0).card,state:2,ls:0,due:Date.now()+9*864e5,t:1}}
  ST.progress[c.id]={done};const g=new Chess();'e4 c5 Bc4'.split(' ').forEach(s=>g.move(s));ST.cards[cardKey(c.id,g)].due=Date.now()-1;goHome();startSession();return {mv:rv.r.mv,full:rv.r.line.mv.length,own:rv.r.line.keys.filter(Boolean).length,stops:rv.r.stops}});
ok(r.stops.length===1&&r.stops[0]===3&&r.mv.length===r.full&&r.own>=7,`a due 2nd move is tested in a line of ${r.own} moves`);
ok(!errs.length,'no page errors '+errs.join());await b.close()})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
