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

// Scotch (White): open its course page, do a lesson from module 1, then review its cards from move 1.
await p.evaluate(()=>{ST.cfg.newPerDay=5;saveLocal();renderHome()});
const rows=await p.$$eval('button.crow',bs=>bs.map(b=>b.innerText.replace(/\n+/g,' | ')));console.log('COURSES:',JSON.stringify(rows));
await p.evaluate(()=>{const b=[...document.querySelectorAll('button.crow')].find(b=>/Scotch/.test(b.innerText));b.click()});await sleep(300);
await p.screenshot({path:out+'/s1-course.png'});
await p.evaluate(()=>{const b=document.querySelector('[data-a=learn][data-mi="1"][data-li="0"]');b.click()});await sleep(300);
await p.screenshot({path:out+'/s2-lesson.png'});
await driveLesson(false);await sleep(300);
const st=await p.evaluate(()=>{const c=Object.keys(ST.cards).filter(k=>k.startsWith('scotch|'));return {cards:c.length,side:boardSide}});
console.log('SCOTCH CARDS:',JSON.stringify(st));
await p.evaluate(()=>{showView('home');renderHome()});await sleep(200);
await p.evaluate(()=>{ST.cfg.newPerDay=0;saveLocal();renderHome()});
console.log('HOME:',(await p.$eval('#today',e=>e.innerText)).replace(/\n+/g,' | '));
await click('#startBtn');await sleep(300);
const n=await driveReviews(true);console.log('REVIEW MOVES:',n);
const cs=await p.evaluate(()=>{const c=Object.entries(ST.cards).filter(([k])=>k.startsWith('scotch|')).map(([,v])=>v.state);return {n:c.length,review:c.filter(x=>x===2).length}});console.log('SCOTCH STATES:',JSON.stringify(cs));
await p.screenshot({path:out+'/s3-end.png'});
console.log('ERRORS:',JSON.stringify(errs));
await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
