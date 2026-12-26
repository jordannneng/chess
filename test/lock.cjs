/* A miss ends the line, holds back what is past it, and the line replays from move 1: python3 build.py && node test/lock.cjs [screenshot dir] */
const {chromium}=require('playwright');const path=require('path');
const file='file://'+path.resolve(__dirname,'../dist/index.html'),out=process.argv[2];const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ok=(c,m)=>{if(!c){console.error('FAIL',m);process.exit(1)}console.log('ok',m)};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:800},deviceScaleFactor:2});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(file);await sleep(200);
/* one lesson done, every card of it due */
const setup=()=>p.evaluate(()=>{goHome();const c=COURSES.find(c=>c.side==='b'),m=c.modules.find(m=>!m.nocards),l=m.lessons[0];ST.cards={};ST.log=[];ST.lastPlayed={};const t0=Date.now()-864e5*9;
  for(const x of lessonPositions(c,m,l))ST.cards[x.key]={...grade(newCard(t0),3,t0).card,state:2,ls:0,due:Date.now()-1000,t:1};
  for(const x of COURSES)delete ST.progress[x.id];ST.progress[c.id]={done:{[l.id]:{t:1}}};ST.cfg.newPerDay=0;saveLocal();goHome();window.SC={course:c.id,module:m.id,lesson:l.id};return Object.keys(ST.cards).length});
const turn=()=>p.waitForFunction(()=>rv&&rv.waiting);
const right=async()=>{await turn();await p.evaluate(()=>boardCtl.play(rv.r.mv[rv.ply]))};
const wrong=async()=>{await turn();return p.evaluate(()=>{const key=rv.r.line.keys[rv.ply],s=game.moves().find(m=>judgeMove(rv.r.mv,rv.ply,m,ALTS).kind==='miss');boardCtl.play(s);return {key,ply:rv.ply}})};
const summary=()=>p.$eval('#panel',e=>e.innerText.replace(/\n+/g,' | '));
/* play right answers until the session ends; returns the keys still behind the lock when each move was asked */
const finish=async()=>{for(let i=0;i<4000;i++){const s=await p.evaluate(()=>{if(!sess)return 'end';if(rv.waiting){boardCtl.play(rv.r.mv[rv.ply]);return 'mv'}const n=document.querySelector('#panel [data-r=next]');if(n){n.click();return 'next'}rv.fast=true;return ''});if(s==='end')return;await sleep(15)}throw new Error('stuck')};
for(const scoped of [false,true]){const tag=scoped?'lesson review: ':'due review: ';
  const total=await setup();await p.evaluate(s=>startSession(s?SC:undefined),scoped);
  await right();const m=await wrong();ok(m.ply>1,tag+'missed your second move');
const [n0,past]=await p.evaluate(at=>[ST.log.length,ST.log.filter(x=>rv.r.line.keys.indexOf(x.k)>at).length],m.ply);ok(n0>0&&!past&&(await p.evaluate(()=>ST.log[ST.log.length-1].g))===1,tag+'the miss is graded, nothing past it is');
  ok(await p.evaluate(()=>!rv.waiting&&!boardCtl.canPremove()&&!!document.querySelector('#panel [data-r=next]')),tag+'the line stops with a Continue button');
  ok(/^Not .*The move is/.test(await p.$eval('#rNote',e=>e.innerText)),tag+'the explanation stays up');
  await sleep(400);if(out&&!scoped)await p.screenshot({path:out+'/stopped.png'});
  const ply=await p.evaluate(()=>rv.ply);await p.evaluate(()=>document.activeElement.blur());await p.keyboard.press('Space');await sleep(600);
  ok(await p.evaluate(()=>rv.ply)===ply,tag+'space does not run the line on');
  if(!scoped){const due=await p.evaluate(()=>buildQueue(ST,COURSES,Date.now()).counts.due);ok(due===total-n0,tag+`the ${due} moves past it still count as due`)}
  await p.click('#panel [data-r=next]');await turn();
  ok(await p.evaluate(k=>rv.ply<2&&rv.r.stops.some(i=>rv.r.line.keys[i]===k),m.key),tag+'with nothing else to ask, the line replays from move 1');
  await right();await right();ok(await p.evaluate(k=>!ST.cards[k].miss,m.key),tag+'answering it right lifts the lock');
  await finish();const log=await p.evaluate(()=>ST.log.map(x=>[x.k,x.g]));
  ok(new Set(log.map(x=>x[0])).size===total&&log.filter(x=>x[1]===1).length===1,tag+`all ${total} moves asked, one miss: `+await summary())}
ok(!errs.length,'no page errors '+errs.join());await b.close()})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
