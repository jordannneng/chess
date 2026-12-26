/* Speed grading and early pull-in in a review: python3 build.py && node test/grading.cjs */
const {chromium}=require('playwright');const path=require('path');
const file='file://'+path.resolve(__dirname,'../dist/index.html');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ok=(c,m)=>{if(!c){console.error('FAIL',m);process.exit(1)}console.log('ok',m)};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:800}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(file);await sleep(300);
/* a Sicilian line with four of your moves due, and one more card in a learning step due two hours from now (or just before the rollover) */
const later=await p.evaluate(()=>{const c=COURSES.find(c=>c.side==='b');const ls=c.modules.filter(m=>!m.nocards).flatMap(m=>m.lessons);
  const l=courseLines(c,new Set(ls.map(l=>l.id))).find(x=>x.mv.length>=10);const ks=keysAlong(c,l.mv).filter(Boolean);const t0=Date.now()-864e5*9;
  ks.slice(0,4).forEach(k=>{ST.cards[k]={...grade(newCard(t0),3,t0).card,state:2,due:Date.now()-1000,t:1}});
  ST.cards[ks[4]]={...grade(newCard(Date.now()),1,Date.now()).card,due:Math.min(Date.now()+2*36e5,dayEnd(Date.now())-1000),t:1};
  ST.progress[c.id]={done:Object.fromEntries(ls.map(l=>[l.id,{t:1}]))};migrateDone=()=>0;ST.cfg.newPerDay=0;saveLocal();goHome();return ks[4]});
const turn=()=>p.waitForFunction(()=>rv&&rv.waiting);
const play=async wait=>{await turn();await sleep(wait);await p.evaluate(()=>boardCtl.play(rv.r.mv[rv.ply]))};
const last=()=>p.evaluate(()=>ST.log[ST.log.length-1]);
await p.click('#startBtn');
await play(0);ok((await last()).g===3,'instant answer is Good');
await play(3000);ok((await last()).g===3,'3 seconds is Good');
await play(5200);ok((await last()).g===2,'over 5 seconds is Hard');
await turn();await p.evaluate(()=>{Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'));delete document.visibilityState});
await play(5200);ok((await last()).g===3,'time with the app in the background is not held against you');
/* the rest of the line isn't due: right answers there don't count */
const left=await p.evaluate(()=>rv.r.line.keys.slice(rv.ply,rv.r.mv.length).filter(Boolean).length),n=await p.evaluate(()=>ST.log.length);for(let i=0;i<left;i++)await play(0);
ok(await p.evaluate(()=>ST.log.length)===n,`${left} more moves to the end of the line, not graded`);
await p.click('#panel [data-r=next]');
ok(await p.evaluate(k=>!!rv&&rv.r.stops.some(i=>rv.r.line.keys[i]===k),later),'a step due later today is pulled in once the rest is done');
await p.click('#panel [data-r=stop]');
const txt=await p.$eval('#panel',e=>e.innerText);ok(/4 moves reviewed: 3 good, 1 hard\./.test(txt),'summary: '+txt.replace(/\n+/g,' | '));
ok(!errs.length,'no page errors '+JSON.stringify(errs));await b.close()})().catch(e=>{console.error(e);process.exit(1)});
