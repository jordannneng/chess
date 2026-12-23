/* Lesson step buttons and Why not? navigation: python3 build.py && node test/lesson_nav.cjs [screenshot dir] */
const {chromium}=require('playwright');const path=require('path');
const file='file://'+path.resolve(__dirname,'../dist/index.html'),out=process.argv[2];const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ok=(c,m)=>{if(!c){console.error('FAIL',m);process.exit(1)}console.log('ok',m)};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:800},deviceScaleFactor:2});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(file);await sleep(300);
/* a lesson with several mistakes to look at and White to start, so the opponent's replies are timed */
const open=want=>p.evaluate(want=>{for(const c of COURSES)for(const [mi,m] of c.modules.entries())for(const li of m.lessons.keys()){
  window.__done=null;startLesson(c.id,mi,li,r=>{window.__done=r});if(want==='none'?!ls.crit.length&&ls.seq.length:ls.crit.length>1&&ls.seq.length>3&&ls.preds.length>2&&c.side==='w')return true}return false},want);
const tab=k=>p.click(`#lSteps [data-step=${k}]`);
const nav=d=>p.click(`#lCtl [data-l=${d>0?'wnext':'wprev'}]`);
const pri=()=>p.click('#lCtl .btn.pri');
const st=()=>p.evaluate(()=>({step:ls&&ls.step,wi:ls.wi,wn:ls.wn,pi:ls.pi,ply:ls.ply,pos:(document.querySelector('.wpos')||{}).textContent,fen:game.fen(),
  open:[...document.querySelectorAll('#lSteps button:not(:disabled)')].map(x=>x.dataset.step).join(),ctl:[...document.querySelectorAll('#lCtl button')].map(x=>x.textContent).join('|')}));
const answer=async()=>{await p.evaluate(()=>{const x=ls.preds[ls.pi];boardCtl.play(x.mv[x.n-1])});if(await p.$('#lNote .opt'))await p.click('#lNote .opt')};
ok(await open('some'),'found a lesson with several mistakes');
let s=await st();ok(s.step==='idea'&&s.open==='idea','only Idea is open at the start');
await pri();await nav(1);s=await st();ok(s.step==='walk'&&s.wi===1&&s.open==='idea,walk','Walkthrough opens once reached');
await tab('idea');ok((await st()).step==='idea','Idea button goes back');
await tab('walk');s=await st();ok(s.step==='walk'&&s.wi===1,'an unfinished walkthrough resumes where it was');
const len=await p.evaluate(()=>ls.seq.length);for(let i=2;i<len;i++)await nav(1);
ok((await st()).step==='walk','end of the walkthrough');await pri();
s=await st();const N=await p.evaluate(()=>ls.wseq.length);
ok(s.step==='whynot'&&s.pos===`1/${N}`&&s.ctl==='<|>','Why not? has back, forward and a counter: '+s.pos);
if(out)await p.screenshot({path:out+'/whynot.png'});
await nav(1);s=await st();const f1=s.fen;await nav(1);await nav(-1);ok((await st()).fen===f1,'back returns to the same position');
await p.keyboard.press('ArrowRight');ok((await st()).wn===2,'arrow keys work');
await tab('idea');await tab('whynot');ok((await st()).wn===2,'an unfinished Why not? resumes');
let nm=0;for(let i=2;i<N-1;i++){if((await st()).ctl.includes('Next mistake'))nm++;await nav(1)}
s=await st();ok(nm===await p.evaluate(()=>ls.crit.length-1)&&s.ctl==='<|>|Next: Predict','Next mistake between mistakes, Next: Predict at the end');
await tab('walk');ok((await st()).wi===0,'a finished walkthrough starts over');
await tab('whynot');ok((await st()).wn===0,'a finished Why not? starts over');
for(let i=1;i<N;i++)await nav(1);await nav(1);ok((await st()).step==='predict','forward from the last position goes on to Predict');
await answer();await tab('walk');await tab('predict');s=await st();ok(s.pi===1,'Predict resumes at the first unanswered position');
const P=await p.evaluate(()=>ls.preds.length);for(let i=1;i<P;i++){await answer();await pri()}
s=await st();ok(s.step==='play','Play through reached');
/* leave and come back while a reply is on its way: only one reply may be played */
await p.evaluate(()=>boardCtl.play(ls.lns[ls.pl][0]));await tab('idea');await tab('play');await p.evaluate(()=>boardCtl.play(ls.lns[ls.pl][0]));await sleep(900);
ok((await st()).ply===2,'coming back to Play through plays the reply once');
await tab('predict');await answer();await tab('play');
for(let i=0;i<400&&(await st()).step==='play';i++){await p.evaluate(()=>{const mv=ls.lns[ls.pl];if(ls.ply>=mv.length)document.querySelector('#lCtl .btn.pri').click();else if(game.turn()===ls.c.side)boardCtl.play(mv[ls.ply])});await sleep(60)}
s=await st();ok(s.step==='done'&&s.open==='idea,walk,whynot,predict,play','lesson finished, every step open');
ok(await p.evaluate(()=>ls.res.length===ls.preds.length),'each position is scored once');
await tab('walk');ok(await p.$eval('#lQuit',e=>e.textContent)==='Continue','looking back after finishing: Stop becomes Continue');
await p.click('#lQuit');ok(await p.evaluate(()=>window.__done)===true,'Continue counts the lesson as finished');
ok(await open('none'),'found a lesson without mistakes');await pri();const L=await p.evaluate(()=>ls.seq.length);for(let i=1;i<L;i++)await nav(1);await nav(1);
s=await st();ok(s.step==='predict'&&s.open==='idea,walk,predict','Why not? stays off when the lesson has none');
await p.setViewportSize({width:390,height:844});await open('some');await pri();await p.evaluate(()=>lGo('whynot'));
ok(await p.evaluate(()=>[...document.querySelectorAll('#lSteps button')].every(x=>x.getBoundingClientRect().height>=36&&x.scrollWidth<=x.clientWidth+1)),'phone: step buttons are tappable and not cut off');
if(out){await nav(1);await p.screenshot({path:out+'/whynot-phone.png'})}
ok(!errs.length,'no page errors '+errs.join());await b.close()})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
