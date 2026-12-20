/* Premoves in a review and in a lesson's play-through: python3 build.py && node test/premove.cjs */
const {chromium}=require('playwright');const path=require('path');
const file='file://'+path.resolve(__dirname,'../dist/index.html');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ok=(c,m)=>{if(!c){console.error('FAIL',m);process.exit(1)}console.log('ok',m)};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:800}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(file);await sleep(300);
const sqClick=(...ss)=>p.evaluate(ss=>{for(const s of ss){const el=document.querySelector(`[data-s="${s}"]`);const r=el.getBoundingClientRect();
  for(const t of ['pointerdown','pointerup'])document.elementFromPoint(r.x+r.width/2,r.y+r.height/2).dispatchEvent(new PointerEvent(t,{bubbles:true,clientX:r.x+r.width/2,clientY:r.y+r.height/2,pointerId:1,pointerType:'mouse'}))}
  return document.querySelectorAll('.sq.pre').length},ss);
// review: Scotch (White). Make one card due so a line plays: e4 (you) e5 (auto) Nf3 (you)...
await p.evaluate(()=>{const c=COURSES.find(c=>c.side==='w');const lines=courseLines(c,new Set(c.modules.flatMap(m=>m.lessons.map(l=>l.id))));
  const l=lines.find(x=>x.mv.length>=6);window.__line=l.mv;
  for(const k of keysAlong(c,l.mv))if(k){const g=grade(newCard(Date.now()-864e5*9),true,Date.now()-864e5*9).card;ST.cards[k]={...g,state:2,due:Date.now()-1000,t:1}}
  ST.progress[c.id]={done:Object.fromEntries(c.modules.flatMap(m=>m.lessons.map(l=>[l.id,{t:1}])))};ST.cfg.newPerDay=0;saveLocal();goHome()});
await p.evaluate(()=>(document.querySelector('#startBtn')).click());await sleep(300);
const mv=await p.evaluate(()=>rv.r.mv);ok(mv[0]==='e4','review starts with e4');
// play e4 normally, then premove the next move while the reply is coming
await p.evaluate(()=>boardCtl.play('e4'));
const fromTo=await p.evaluate(san=>{const g=new Chess();g.move(rv.r.mv[0]);g.move(rv.r.mv[1]);const m=g.move(san);return [m.from,m.to]},mv[2]);
ok(await p.evaluate(()=>!rv.waiting&&boardCtl.canPremove()),'opponent to move: premove allowed');
ok(await sqClick(fromTo[0],fromTo[1])===2,'premove squares highlighted');
await sleep(700);
const st=await p.evaluate(()=>({ply:rv.ply,res:rv.res}));ok(st.res&&st.res[2]==='ok'&&st.ply>=3,'premove played and graded right after the reply: '+JSON.stringify(st));
// illegal-later premove is dropped quietly: tested via firePremove directly
await p.evaluate(()=>{pre={from:'a1',to:'a8'};firePremove()});ok(await p.evaluate(()=>pre===null),'an impossible premove is dropped');
// board-level: cancel by tapping an empty square; a half-made premove becomes a normal pick when the turn arrives
const r2=await p.evaluate(()=>{goHome();boardSide='w';setPos(['e4'],1);boardCtl={canMove:s=>game.turn()==='w',canPremove:()=>game.turn()==='b',play:s=>{window.__p=s}};showView('play');renderBoard();
  const ev=(s,t)=>{const el=document.querySelector(`[data-s="${s}"]`);const r=el.getBoundingClientRect();document.elementFromPoint(r.x+r.width/2,r.y+r.height/2).dispatchEvent(new PointerEvent(t,{bubbles:true,clientX:r.x+r.width/2,clientY:r.y+r.height/2,pointerId:1,pointerType:'mouse'}))};
  const tap=s=>{ev(s,'pointerdown');ev(s,'pointerup')};
  tap('g1');tap('f3');const set=!!pre;tap('a5');const cancelled=pre===null;
  tap('g1');lastMv=game.move('e5');renderBoard();firePremove();const normal=!preSel&&sel==='g1';tap('f3');
  return {set,cancelled,normal,played:window.__p}});
ok(r2.set&&r2.cancelled,'premove set, then cancelled by tapping an empty square');
ok(r2.normal&&r2.played==='Nf3','a picked piece turns into a normal move once it is your turn');
ok(!errs.filter(e=>!/pointer/i.test(e)).length,'no page errors '+JSON.stringify(errs));await b.close()})().catch(e=>{console.error(e);process.exit(1)});
