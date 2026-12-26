/* Captured pieces, eval bar and mistake explanations: python3 build.py && node test/insight.cjs [screenshot dir] */
const {chromium}=require('playwright');const path=require('path');
const file='file://'+path.resolve(__dirname,'../dist/index.html'),out=process.argv[2];const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ok=(c,m)=>{if(!c){console.error('FAIL',m);process.exit(1)}console.log('ok',m)};
(async()=>{const b=await chromium.launch();const errs=[];
const bar=p=>p.evaluate(()=>{const e=document.getElementById('ev');return {on:getComputedStyle(e).visibility==='visible',txt:e.children[1].textContent,h:parseFloat(e.children[0].style.height),side:e.className}});
const review=(p,wrong)=>p.evaluate(wrong=>{ls=null;const c=COURSES.find(c=>c.side==='b'),les=c.modules.filter(m=>!m.nocards).flatMap(m=>m.lessons);
  const has=mv=>mv.findIndex((s,i)=>i%2&&i>4&&Object.values(MISTAKES[posId(setTo(mv.slice(0,i)))]||{}).some(x=>x[2]>=100));
  const l=courseLines(c,new Set(les.map(l=>l.id))).find(x=>has(x.mv)>0),keys=keysAlong(c,l.mv);window.AT=has(l.mv);
  keys.forEach(k=>{if(k)ST.cards[k]={...newCard(Date.now()),t:1}});sess={reviewed:0,missed:0,lessons:0,missedKeys:new Set(),grades:[0,0,0,0],scope:null};
  showView('play');playReview({course:c,line:{keys,lesson:l.lesson},mv:l.mv,stops:[AT],lineId:l.id})},wrong);
const upTo=async(p,end)=>{for(let i=0;i<300;i++){const done=await p.evaluate(end=>{if(end?rv.ended:rv.waiting&&rv.ply===AT)return true;if(rv.waiting)boardCtl.play(rv.r.mv[rv.ply]);return false},end);if(done)return;await sleep(30)}throw new Error('review stuck')};
const p=await b.newPage({viewport:{width:1200,height:800},deviceScaleFactor:2});p.on('pageerror',e=>errs.push(e.message));await p.goto(file);await sleep(200);
/* lessons */
await p.evaluate(()=>startLesson(COURSES[0].id,1,0));let s=await bar(p);ok(s.on&&/\d/.test(s.txt),'bar shows in a lesson from the first step: '+s.txt);
const gaps=await p.evaluate(()=>{let n=0,miss=[];for(const c of COURSES)c.modules.forEach((m,mi)=>m.lessons.forEach((l,li)=>{startLesson(c.id,mi,li);const chk=()=>{n++;if(evalAt(EVALS,game)==null)miss.push(l.id+' '+ls.step)};chk();
  ls.seq.forEach((_,i)=>{setPos(ls.lns[ls.seq[i][0]],ls.seq[i][1]);chk()});ls.wseq.forEach((_,i)=>{lWhyNot(i);chk()})}));return {n,miss}});
ok(!gaps.miss.length,`all ${gaps.n} lesson positions have an eval `+gaps.miss.slice(0,3));
const mat=await p.evaluate(()=>{const f=mv=>{game=setTo(mv.split(' '));renderBoard();return [matT.innerText.trim(),matT.querySelectorAll('i').length,matB.innerText.trim(),matB.querySelectorAll('i').length].join()};
  boardSide='w';const a=f('e4 e5 Nf3 Nc6'),b=f('e4 d5 exd5'),c=f('e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6');boardSide='b';return [a,b,c,f('e4 d5 exd5')]});
ok(mat.join('|')===',0,,0|,0,+1,1|,1,,1|+1,1,,0','captured pieces sit with the side that is up: '+mat.join(' | '));
/* a miss in Predict: a move with a note, then one the engine calls equal, which only gets how often it is played */
const predMistake=noted=>p.evaluate(noted=>{for(const c of COURSES)for(const [mi,m] of c.modules.entries())for(const li of m.lessons.keys()){startLesson(c.id,mi,li);
  for(const [i,x] of ls.preds.entries()){const e=Object.entries(MISTAKES[posId(setTo(x.mv.slice(0,x.n-1)))]||{}).find(e=>!!e[1][1]===noted);if(e){ls.pi=i;lPredict();boardCtl.play(e[0]);boardCtl.play(e[0]);return $('lNote').querySelector('.why b')?.parentElement.textContent}}}},noted);
let pm=await predMistake(true);ok(/is played in \d+% of games here\. \w/.test(pm),'a common mistake is explained in Predict: '+pm);
pm=await predMistake(false);ok(/is played in \d+% of games here\.$/.test(pm),'an equal move gets no verdict: '+pm);
/* reviews */
await review(p);ok(!(await bar(p)).on,'no bar while a review is running');await upTo(p);
const ex=await p.evaluate(()=>{const w=Object.entries(MISTAKES[posId(game)]).find(x=>x[1][2]>=100);boardCtl.play(w[0]);return {why:whyAt(LN,rv.r.mv,rv.ply),san:w[0],note:w[1][1]}});
let txt=await p.$eval('#rNote',e=>e.innerText);ok(txt.includes(ex.why)&&txt.includes(ex.note)&&txt.includes('costs about'),'a miss explains the right move and the common mistake: '+txt.replace(/\n+/g,' / '));
ok(!(await bar(p)).on,'still no bar after a miss');if(out)await p.screenshot({path:out+'/miss.png'});
await review(p);await upTo(p,true);s=await bar(p);ok(s.on&&s.side.includes(' b'),'bar appears once the line is finished: '+s.txt);await sleep(400);if(out)await p.screenshot({path:out+'/done.png'});
await review(p);await upTo(p);await p.evaluate(()=>{const g=MISTAKES[posId(game)]||{};boardCtl.play(game.moves().find(m=>!g[m]&&m!==rv.r.mv[rv.ply]&&judgeMove(rv.r.mv,rv.ply,m,ALTS).kind==='miss'))});
txt=await p.$eval('#rNote',e=>e.innerText);ok(txt.includes(ex.why)&&!/% of games/.test(txt),'a rare mistake only gets the reason for the right move');
/* phones: board and explanation both visible */
for(const [w,h] of [[390,844],[375,667],[844,390]]){const q=await b.newPage({viewport:{width:w,height:h}});q.on('pageerror',e=>errs.push(e.message));await q.goto(file);await review(q);await upTo(q);
  await q.evaluate(()=>boardCtl.play(Object.entries(MISTAKES[posId(game)]).find(x=>x[1][2]>=100)[0]));await sleep(450);
  const r=await q.evaluate(()=>{const n=$('rNote').getBoundingClientRect(),m=$('matB').getBoundingClientRect();return {end:n.bottom<=innerHeight+1&&$('rNote').scrollHeight<=$('rNote').clientHeight+1,x:document.documentElement.scrollWidth<=innerWidth,board:m.bottom<=innerHeight+1&&$('bwrap').getBoundingClientRect().right<=innerWidth+1}});
  if(h>w)ok(await q.evaluate(()=>{const b=$('bwrap').getBoundingClientRect();return Math.abs(b.left-(innerWidth-b.right))<1&&b.left>=12}),`${w}x${h}: even margins around the board`);
  ok(r.end&&r.x&&r.board,`${w}x${h}: board fits and the explanation is in view `+JSON.stringify(r));if(out)await q.screenshot({path:`${out}/miss-${w}.png`})}
ok(!errs.length,'no page errors '+errs.join());await b.close()})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
