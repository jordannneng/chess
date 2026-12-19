/* Browser walkthrough: node test/e2e.cjs <html> <outdir> */
const {chromium}=require('playwright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
const [,,file,out]=process.argv;
const b=await chromium.launch();
const p=await b.newPage();await p.setViewportSize({width:1280,height:820});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto(file.includes('://')?file:'file://'+require('path').resolve(file));await sleep(400);
const click=sel=>p.evaluate(s=>{const e=document.querySelector(s);if(e){e.click();return true}return false},sel);
async function driveLesson(shot){
  for(let i=0;i<800;i++){
    const st=await p.evaluate(()=>ls?{step:ls.step,pp:ls.pphase}:null);if(!st)return;
    if(shot&&st.step==='walk'&&i===3)await p.screenshot({path:out+'/3-walk.png'});
    const did=await p.evaluate(()=>{const q=s=>document.querySelector('#panel '+s);const c=s=>{const e=q(s);if(e){e.click();return true}return false};
      if(ls.step==='idea')return c('[data-l=walk]');
      if(ls.step==='walk')return c('.btn.pri')||c('[data-l=wnext]');
      if(ls.step==='whynot')return c('[data-l=wnshow]')||c('[data-l=wnend]')||c('[data-l=wnnext]');
      if(ls.step==='predict'){if(ls.pphase==='move'&&!q('[data-l=pnext]')){const pr=ls.preds[ls.pi];boardCtl.play(pr.mv[pr.n-1]);return true}return c('.opt')||c('[data-l=pnext]')}
      if(ls.step==='play'){const mv=ls.lns[ls.pl];if(ls.ply<mv.length&&(ls.ply%2===0)===(ls.c.side==='w')){boardCtl.play(mv[ls.ply]);return true}return c('[data-l=pline]')}
      if(ls.step==='done')return c('[data-l=ldone]');return false});
    await sleep(did?30:250);
  }
  throw new Error('lesson stuck');
}
async function driveReviews(missFirst){
  let n=0,missed=false;
  for(let i=0;i<2000;i++){
    const st=await p.evaluate(()=>({rv:!!rv,w:rv&&rv.waiting,ls:!!ls,sess:!!sess}));
    if(st.ls){await driveLesson();continue}
    if(!st.sess)return n;
    if(st.rv&&st.w){
      if(missFirst&&!missed){await p.evaluate(()=>{const g=new Chess(game.fen());const ms=g.moves().filter(m=>m!==rv.r.mv[rv.ply]);boardCtl.play(ms[0])});missed=true;await sleep(50);await p.screenshot({path:out+'/5-miss.png'})}
      await p.evaluate(()=>boardCtl.play(rv.r.mv[rv.ply]));n++;await sleep(20);continue}
    if(await click('#panel [data-r=next]'))continue;
    if(await click('#panel [data-r=fast]')){await sleep(150);continue}
    await sleep(150);
  }
  throw new Error('reviews stuck');
}
console.log('HOME1:',(await p.$eval('#today',e=>e.innerText)).replace(/\n+/g,' | '));
await p.screenshot({path:out+'/1-home.png'});
await click('#startBtn');await sleep(300);await p.screenshot({path:out+'/2-lesson.png'});
await driveLesson(true);await sleep(300);
console.log('AFTER FOUNDATION:',(await p.$eval('#panel',e=>e.innerText)).replace(/\n+/g,' | '));
await click('#panel [data-r=home]');await sleep(200);
console.log('HOME2:',(await p.$eval('#today',e=>e.innerText)).replace(/\n+/g,' | '));
await p.evaluate(()=>{ST.cfg.newPerDay=2;saveLocal();renderHome()});
await click('#startBtn');await sleep(300);
let first=true;
const reviewed=await (async()=>{let n=0;for(let k=0;k<20;k++){const s=await p.evaluate(()=>({ls:!!ls,rv:!!rv,sess:!!sess}));if(s.ls){await driveLesson();continue}if(s.rv){if(first){await sleep(500);await p.screenshot({path:out+'/4-review.png'})}n+=await driveReviews(first);first=false;continue}if(!s.sess)break;await sleep(200)}return n})();
console.log('REVIEW MOVES PLAYED:',reviewed);
console.log('END:',(await p.$eval('#panel',e=>e.innerText)).replace(/\n+/g,' | '));
await p.screenshot({path:out+'/6-end.png'});
const stats=await p.evaluate(()=>{const c=Object.values(ST.cards);return {cards:c.length,new:c.filter(x=>x.state===0).length,learning:c.filter(x=>x.state===1||x.state===3).length,review:c.filter(x=>x.state===2).length,log:ST.log.length,lessonsToday:ST.day.lessons,done:Object.keys(ST.progress[COURSES[0].id].done).length}});
console.log('STATE:',JSON.stringify(stats));
await click('#panel [data-r=home]');await sleep(200);
console.log('HOME3:',(await p.$eval('#today',e=>e.innerText)).replace(/\n+/g,' | '));
await p.screenshot({path:out+'/7-home.png'});
await p.click('button.crow');await sleep(300);await p.screenshot({path:out+'/8-course.png',fullPage:false});
/* review this now from the course page */
await click('[data-a=rles]');await sleep(300);const rn=await driveReviews(false);console.log('SCOPED REVIEW MOVES:',rn);
/* reload keeps state */
await p.reload();await sleep(400);console.log('AFTER RELOAD:',(await p.$eval('#today',e=>e.innerText)).replace(/\n+/g,' | '));
/* light theme + mobile */
await p.evaluate(()=>{ST.cfg.theme='light';applyTheme()});await p.setViewportSize({width:390,height:844});await click('#startBtn');await sleep(500);await p.screenshot({path:out+'/9-mobile-light.png'});
console.log('ERRORS:',errs);
await b.close();
})().catch(e=>{console.log('FAIL',e.message);process.exit(1)});
