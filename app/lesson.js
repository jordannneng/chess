/* Lessons: Idea, Walkthrough, Why not?, Predict, Play through. Ported from src/learn.js. */
const pathsOf=s=>s?s.split(" "):[];
const cpl=(a,b)=>{let i=0;while(i<a.length&&i<b.length&&a[i]===b[i])i++;return i};
const pawns=cp=>(cp/100).toFixed(1).replace(/^-?0\.0$/,"0.0");
const evalTxt=cp=>cp>=9000?"White mates":cp<=-9000?"Black mates":(cp>0?"+":"")+pawns(cp);
/* lines of earlier lessons, so a lesson only walks through what is new to you */
function knownBefore(course,mi,li){
  const out=[];course.modules.forEach((m,a)=>m.lessons.forEach((l,b)=>{if(a<mi||(a===mi&&b<li))l.lines.forEach(p=>out.push(pathsOf(p)))}));return out;
}
/* note for a node: hand-written for built-in courses, deck notes for your own decks */
function lessonState(c,l){
  const p=prog(c.id).done[l.id];if(!p)return {done:false,fresh:l.lines.length};
  const fresh=l.lines.filter(x=>!p.lines.includes(x)).length;return {done:true,fresh};
}
let ls=null;
/* a wrong move people often play here: how often, and what is wrong with it */
function mistakeHTML(g,san){const m=mistakeAt(MISTAKES,g,san);
  if(!m)return "";const cost=m.drop<50||m.drop>=1000?"":` It costs about ${pawns(m.drop)} pawns.`;
  return `<p class="why"><b>${esc(san)}</b> is played in ${m.share}% of games here.${m.note?" "+esc(m.note):""}${cost}</p>`;
}
const LSTEPS=[["idea","Idea"],["walk","Walkthrough"],["whynot","Why not?"],["predict","Predict"],["play","Play through"]];
function startLesson(cid,mi,li,onDone,only){
  const c=COURSES.find(x=>x.id===cid);if(!c)return;const m=c.modules[mi],l=m.lessons[li];
  const fresh=null;
  const lns=(only||fresh||l.lines).map(pathsOf);
  const known=knownBefore(c,mi,li);
  /* walkthrough sequence: [lineIdx, ply] for each position shown */
  const seq=[];const starts=[];
  lns.forEach((mv,k)=>{let s=Math.min(l.from!=null?l.from:2,mv.length);for(const kn of known)s=Math.max(s,Math.min(cpl(mv,kn),mv.length-1));for(let j=0;j<k;j++)s=Math.max(s,cpl(mv,lns[j]));if(!lns.length)return;starts.push(s);for(let i=s+1;i<=mv.length;i++)seq.push([k,i])});
  const root=lns.length?lns.reduce((a,b)=>a.slice(0,cpl(a,b))):pathsOf(l.root||"");
  const rootLen=Math.min(root.length,Math.max(...starts.concat([0])));
  ls={c,m,mi,li,l,lns,seq,starts,root:root.slice(0,starts.length?Math.min(...starts):root.length),step:"idea",k:0,pred:[],pi:0,wi:0,wn:0,pl:0,playRun:0,ply:0,res:[],max:0,missed:new Set(),weakMode:false};
  ls.crit=critOf(ls);ls.wseq=whyNotSeq(ls.crit);ls.preds=predsOf(ls);
  boardSide=c.side;showView("play");$("panel").innerHTML=LPANEL;boardCtl={canMove:lCanMove,canPremove:lCanPremove,play:lPlay};ls.onDone=onDone;$("panel").onclick=lClick;lIdea();
}
function lHead(){
  const s=ls.step;
  $("lTitle").textContent=ls.l.title;$("lMod").textContent=ls.m.title;
  const at=s==="done"?LSTEPS.length:LSTEPS.findIndex(x=>x[0]===s);ls.max=Math.max(ls.max,at);
  $("lSteps").innerHTML=LSTEPS.map(([k,t],i)=>`<button type="button" data-step="${k}" class="${i===at?"on":canGo(k)?"dn":""}"${i===at?' aria-current="step"':""}${canGo(k)?"":" disabled"}>${t}</button>`).join("");
  $("lQuit").textContent=ls.saved?"Continue":"Stop";
}
function lRender(text,ctl){lHead();$("lNote").innerHTML=text;$("lCtl").innerHTML=ctl;renderBoard()}

/* a step opens once you have reached it, and stays open */
function canGo(k){return LSTEPS.findIndex(x=>x[0]===k)<=ls.max&&(k!=="whynot"||ls.crit.length>0)}
/* open a step: one you left halfway resumes there, one you finished starts over */
function lGo(k){
  if(k==="idea")return lIdea();
  if(k==="walk")return lWalk(ls.wi+1<ls.seq.length?ls.wi:0);
  if(k==="whynot")return lWhyNot(ls.wn+1<ls.wseq.length?ls.wn:0);
  if(k==="predict"){const i=ls.preds.findIndex((_,j)=>!ls.res[j]);ls.pi=i<0?0:i;return lPredict()}
  if(k==="play"){if(ls.pl>=ls.lns.length||ls.saved)ls.pl=0;return lPlayStart()}
}
/* 1. idea */
function lIdea(){
  ls.step="idea";const mv=ls.root;setPos(mv,mv.length);
  arrows=sqArrows(ls.l.arrows);
  const pre=mv.length?`<p class="lmeta">From ${esc(fmtLine(mv,Math.max(0,mv.length-4)))}</p>`:"";
  const txt=ls.l.idea?ls.l.idea.split("\n").map(p=>`<p>${esc(p)}</p>`).join(""):`<p>${ls.lns.length} line${ls.lns.length>1?"s":""} from this position. Step through them and read why each move is played.</p>`;
  const m0=ls.li===0&&ls.m.intro?`<p class="lmeta">${esc(ls.m.intro)}</p>`:"";
  lRender(pre+m0+txt,`<button class="btn pri" data-l="walk">${ls.lns.length?"Walk through the lines":"Done"}</button>`);
}
/* 2. walkthrough */
function lWalk(i){
  if(!ls.seq.length){lFinish();return}
  ls.step="walk";ls.wi=Math.max(0,Math.min(ls.seq.length-1,i));
  const [k,n]=ls.seq[ls.wi],mv=ls.lns[k];setPos(mv,n);
  const path=mv.slice(0,n).join(" "),nd=(LN[path]||{}),san=mv[n-1],mine=(n%2===1)===(ls.c.side==="w");
  const g0=new Chess();mv.slice(0,n-1).forEach(s=>g0.move(s));
  arrows=sqArrows(nd.a);
  let h="";
  const newLine=n-1===ls.starts[k]&&k>0;
  if(newLine)h+=`<p class="branch">Line ${k+1} of ${ls.lns.length}: back to move ${Math.floor((n-1)/2)+1}, ${mine?"you":"White"} ${mine?"play":"plays"} something else.</p>`;
  h+=`<p><b>${esc(mvNum(n-1,san))}</b> ${mine?"":`<span class="lmeta">${ls.c.side==="b"?"White":"Black"}</span>`}</p>`;
  const why=nd.why||"";
  if(why)h+=`<p>${esc(why)}</p>`;
  h+=factsHTML(nd,g0,san,mine);
  if(nd.t&&nd.t.pv&&nd.t.pv[0]){const g1=new Chess();mv.slice(0,n).forEach(s=>g1.move(s));const a=arrowOfSan(flipTurn(g1),nd.t.pv[0],mine?ARROW.g:ARROW.r);if(a)arrows.push({...a,w:.12,o:.6})}
  /* siblings in this lesson */
  const sib=[...new Set(ls.lns.filter(x=>x.length>=n&&x.slice(0,n-1).join(" ")===mv.slice(0,n-1).join(" ")).map(x=>x[n-1]))].filter(s=>s!==san);
  if(sib.length&&!mine)h+=`<p class="lmeta">This lesson also covers ${sib.map(s=>esc(mvNum(n-1,s))).join(", ")}.</p>`;
  const nextIsNew=ls.wi+1<ls.seq.length&&ls.seq[ls.wi+1][0]!==k;
  const next=ls.crit.length?"whynot":"predict";
  lRender(h,navCtl(ls.wi,ls.seq.length,ls.wi===ls.seq.length-1?`<button class="btn pri" data-l="${next}">Next: ${ls.crit.length?"Why not?":"Predict"}</button>`:nextIsNew?`<button class="btn pri" data-l="wnext">Next line</button>`:""));
}
/* back, forward and position, shared by Walkthrough and Why not? */
function navCtl(i,n,more){return `<button class="btn" data-l="wprev" aria-label="Back">&lt;</button><button class="btn" data-l="wnext" aria-label="Forward">&gt;</button><span class="lmeta wpos">${i+1}/${n}</span>${more}`}
function lStep(d){
  if(ls.step==="walk"){if(ls.wi+d<ls.seq.length)lWalk(ls.wi+d);else lGo(ls.crit.length?"whynot":"predict")}
  else if(ls.step==="whynot"){if(ls.wn+d<ls.wseq.length)lWhyNot(ls.wn+d);else lGo("predict")}
}
/* the side that just moved moves again (to show a threat) */
function flipTurn(g){const f=g.fen().split(" ");f[1]=f[1]==="w"?"b":"w";f[3]="-";return new Chess(f.join(" "))}
function factsHTML(nd,g0,san,mine){
  const out=[];
  if(false){const mv=(src,mover)=>{const ms=statsAt(g0,src),N=ms.reduce((a,m)=>a+m.n,0),x=ms.find(m=>m.san===san);return N&&x?[Math.round(100*x.n/N),Math.round(100*((mover==="w"?x.w:x.b)+x.d/2)/x.n),N]:null};
    const mm=mv("m",g0.turn()),cc=mv("c",g0.turn());if(mm)nd={...nd,m:mm};if(cc&&nd.c==null)nd={...nd,c:cc[0]}}
  if(nd.m&&nd.m[2]){const [sh,sc,N]=nd.m;out.push(`Masters: played in ${sh}% of ${N.toLocaleString()} games${sc!=null&&sh?`, scoring ${sc}%`:""}`)}
  if(nd.c!=null&&mine)out.push(`Club players (1600 to 2099): ${nd.c}%`);
  if(nd.e!=null)out.push(`Engine: ${evalTxt(nd.e)}`+(nd.best&&nd.g>=25?`, it prefers ${esc(nd.best)}`:""));
  if(nd.t&&nd.t.pv&&nd.t.pv[0])out.push(`${mine?"Your idea":"Threat"}: ${esc(nd.t.pv[0])}`);
  const alts=(ALTS[fk(g0)]||[]).filter(a=>a[0]!==san).map(a=>a[0]);
  if(alts.length&&mine)out.push(`Also playable: ${alts.map(esc).join(", ")}`);
  return out.length?`<ul class="facts">${out.map(x=>`<li>${x}</li>`).join("")}</ul>`:"";
}
/* 3. why not: club mistakes and how the engine punishes them */
function critOf(s){
  const out=[];const seen=new Set();
  s.lns.forEach((mv,k)=>{for(let n=s.starts[k]+1;n<=mv.length;n++){const mine=(n%2===1)===(s.c.side==="w");if(!mine)continue;const p=mv.slice(0,n).join(" ");if(seen.has(p))continue;seen.add(p);const nd=(LN[p]||{});if(nd.w&&nd.w.pv&&nd.w.pv.length)out.push({mv,n,p,nd})}});
  const sc=w=>w.share*Math.min(w.drop,400)*(w.drop>=200?2:1);out.sort((a,b)=>sc(b.nd.w)-sc(a.nd.w));
  return out.slice(0,3);
}
/* positions to step through, [mistake, moves shown after it]: -1 asks the question, the last one is the right move */
function whyNotSeq(crit){const out=[];crit.forEach((cr,i)=>{for(let k=-1;k<=wnEnd(cr)+1;k++)out.push([i,k])});return out}
function setTo(mv){const g=new Chess();mv.forEach(s=>g.move(s));return g}
function wnEnd(cr){return Math.min(cr.nd.w.pv.length,6)}
function lWhyNot(at){
  ls.step="whynot";ls.wn=Math.max(0,Math.min(ls.wseq.length-1,at));
  const [i,sub]=ls.wseq[ls.wn],cr=ls.crit[i],mv=cr.mv,n=cr.n,w=cr.nd.w,end=wnEnd(cr);
  const base=mv.slice(0,n-1),bad=base.concat([w.san],w.pv),shown=base.length+1+sub;
  const point=(san,c)=>{const a=arrowOfSan(game,san,c);if(a)arrows=[a]};
  let h=`<p class="lmeta">Mistake ${i+1} of ${ls.crit.length}</p>`;
  if(sub<0){
    setPos(base,base.length);point(w.san,ARROW.r);
    h+=`<p>${w.share}% of ${w.src?"players rated "+w.src:"club players"} play <b>${esc(mvNum(n-1,w.san))}</b> here.${w.drop>=200?" It's a trap: it loses at least two pawns.":" It looks natural."} What goes wrong?</p>`;
  }else if(sub<=end){
    setPos(bad,shown);if(sub<end)point(w.pv[sub],ARROW.r);
    h+=`<p><b>${esc(fmtLine(bad.slice(0,shown),n-1))}</b></p>`;
    const mk=sub===end&&mistakeAt(MISTAKES,setTo(base),w.san);if(mk&&mk.note)h+=`<p>${esc(mk.note)}</p>`;
    if(sub===end)h+=`<p>Stockfish rates this about ${pawns(w.drop)} pawns worse for ${ls.c.side==="b"?"Black":"White"} than the line move.</p>`;
  }else{
    setPos(base,base.length);point(mv[n-1],ARROW.g);
    h+=`<p>The move is <b>${esc(mvNum(n-1,mv[n-1]))}</b>.${cr.nd.why?` ${esc(cr.nd.why)}`:""}</p>`;
  }
  const last=ls.wn===ls.wseq.length-1;
  lRender(h,navCtl(ls.wn,ls.wseq.length,last?`<button class="btn pri" data-l="predict">Next: Predict</button>`:sub>end?`<button class="btn pri" data-l="wnext">Next mistake</button>`:""));
}
/* 4. predict: play the move, then pick why */
function predsOf(s){
  const out=[];const seen=new Set();
  s.lns.forEach((mv,k)=>{for(let n=s.starts[k]+1;n<=mv.length;n++){const mine=(n%2===1)===(s.c.side==="w");if(!mine)continue;const p=mv.slice(0,n).join(" ");if(seen.has(p))continue;seen.add(p);
    const nd=(LN[p]||{}),pri=(s.weak&&s.weak.includes(p)?100:0)+(nd.r?10:0)+(nd.w?5:0)+(n-1===s.starts[k]?3:0)+(nd.why?2:0);out.push({mv,n,p,nd,pri})}});
  out.sort((a,b)=>b.pri-a.pri||a.n-b.n);
  return out.slice(0,s.weak?10:6).sort((a,b)=>a.n-b.n);
}
function reasonPool(){const pool=[];for(const c of COURSES)for(const p in LN)if(LN[p].r)pool.push([p,LN[p].r]);return pool}
let POOL=null;
function lPredict(){
  if(ls.pi>=ls.preds.length){lGo("play");return}
  ls.step="predict";const pr=ls.preds[ls.pi];ls.ptry=0;ls.pphase="move";
  setPos(pr.mv,pr.n-1);arrows=[];
  lRender(`<p class="lmeta">Position ${ls.pi+1} of ${ls.preds.length}</p><p>${pr.n-1>0?`After <b>${esc(mvNum(pr.n-2,pr.mv[pr.n-2]))}</b>, w`:"W"}hat do you play?</p>`,`<button class="btn" data-l="preveal">Show me</button>`);
}
function lPredictMove(san){
  const pr=ls.preds[ls.pi],exp=pr.mv[pr.n-1];
  if(san!==exp){ls.ptry++;flash=null;const g=new Chess(game.fen());const a=arrowOfSan(g,san,ARROW.r);arrows=a?[a]:[];
    const alt=(ALTS[fk(game)]||[]).find(x=>x[0]===san);
    if(alt&&ls.ptry<2){lRender(`<p>${esc(san)} is playable, but your line plays something else. Try again.</p>`,`<button class="btn" data-l="preveal">Show me</button>`);return}
    if(ls.ptry<2){$("lNote").innerHTML=`<p>Not ${esc(san)}. One more try.</p>`;renderBoard();shakeEl("lNote");return}
    predMiss(pr,san);return}
  game.move(san);lastMv=game.history({verbose:true}).slice(-1)[0];arrows=[];
  const firstTry=ls.ptry===0;
  if(pr.nd.r&&firstTry){
    POOL=POOL||reasonPool();
    const wd=s=>new Set(s.toLowerCase().replace(/[^a-z0-9. ]/g,'').split(' ').filter(w=>w.length>3));const cw=wd(pr.nd.r);
    const others=POOL.filter(([p,r])=>r!==pr.nd.r&&p!==pr.p&&[...wd(r)].filter(w=>cw.has(w)).length===0);const pick=[];
    const same=others.filter(([p])=>p.startsWith(pr.mv.slice(0,4).join(" ")));const src=same.length>=6?same:others;
    while(pick.length<2&&src.length){const x=src[Math.floor(Math.random()*src.length)][1];if(!pick.includes(x))pick.push(x)}
    const opts=[pr.nd.r,...pick].sort(()=>Math.random()-.5);ls.popts=opts;ls.pphase="why";
    lRender(`<p class="ok">Right, <b>${esc(mvNum(pr.n-1,exp))}</b>. Why is it played?</p><div class="opts">${opts.map((o,i)=>`<button class="opt" data-o="${i}">${esc(o)}</button>`).join("")}</div>`,"");
    renderBoard();return;
  }
  if(firstTry){scored("ok");unweak(pr.p)}else{scored("half");addWeak(pr.p)}
  predShow(pr,firstTry?"Right.":"That's it.");
}
/* the first answer to a position is the one that counts */
function scored(r){ls.res[ls.pi]=ls.res[ls.pi]||r}
function predMiss(pr,san){const bad=san?mistakeHTML(setTo(pr.mv.slice(0,pr.n-1)),san):"";scored("miss");addWeak(pr.p);ls.missed.add(pr.p);const exp=pr.mv[pr.n-1];setPos(pr.mv,pr.n);predShow(pr,`The move is <b>${esc(mvNum(pr.n-1,exp))}</b>.`,true,bad)}
function predShow(pr,head,bad,more){
  const why=pr.nd.why;
  lRender(`<p class="${bad?"bad":"ok"}">${head}</p>${why?`<p>${esc(why)}</p>`:""}${more||""}`,`<button class="btn pri" data-l="pnext">${ls.pi+1<ls.preds.length?"Next position":"Next: Play through"}</button>`);
}
function addWeak(p){const w=prog(ls.c.id).weak;w[p]=(w[p]||0)+1}
function unweak(p){const w=prog(ls.c.id).weak;if(w[p])w[p]=Math.max(0,w[p]-1);if(!w[p])delete w[p]}
function shakeEl(id){const n=$(id);n.classList.remove("shake");void n.offsetWidth;n.classList.add("shake")}
/* 5. play through from the start */
function lPlayStart(){
  if(ls.pl>=ls.lns.length){lFinish();return}
  ls.step="play";ls.playRun++;ls.ply=0;ls.pmiss=0;setPos([],0);arrows=[];
  lRender(`<p class="lmeta">Line ${ls.pl+1} of ${ls.lns.length}</p><p>Play the line from the start.</p>`,`<button class="btn" data-l="phint">Show me</button>`);
  lAuto();
}
function lAuto(){
  const mv=ls.lns[ls.pl],run=ls,playRun=ls.playRun;
  if(ls.ply>=mv.length){
    const last=ls.pl+1>=ls.lns.length;
    lRender(`<p class="ok">${ls.pmiss?ls.pmiss+" slip"+(ls.pmiss>1?"s":"")+".":"Clean."}</p><p class="lmeta">${esc(fmtLine(mv,0))}</p>`,`<button class="btn pri" data-l="pline">${last?"Finish lesson":"Next line"}</button>`);return}
  const mine=(ls.ply%2===0)===(ls.c.side==="w");if(mine){firePremove();return}
  setTimeout(()=>{if(ls!==run||ls.step!=="play"||ls.playRun!==playRun)return;const r=game.move(mv[ls.ply]);lastMv=r;ls.ply++;renderBoard();lAuto()},ls.ply<ls.starts[ls.pl]?260:500);
}
function lPlayMove(san){
  const mv=ls.lns[ls.pl],exp=mv[ls.ply];
  if(san===exp){const r=game.move(san);lastMv=r;arrows=[];ls.ply++;$("lNote").innerHTML=`<p class="ok">Right.</p>`;renderBoard();lAuto();return}
  const alt=(ALTS[fk(game)]||[]).find(x=>x[0]===san);
  ls.pmiss++;const p=mv.slice(0,ls.ply+1).join(" ");if(!alt)addWeak(p);
  const g=new Chess(game.fen());const a=arrowOfSan(g,exp,ARROW.r);arrows=a?[a]:[];
  const nd=(LN[p]||{}),why=nd.why;
  $("lNote").innerHTML=`<p class="bad">${alt?esc(san)+" is playable, but this line":"Not "+esc(san)+". This line"} plays <b>${esc(mvNum(ls.ply,exp))}</b>.</p>${why?`<p>${esc(why)}</p>`:""}${alt?"":mistakeHTML(game,san)}`;renderBoard();shakeEl("lNote");
}
/* done: save progress and hand the lines to Study */
function lFinish(){
  ls.step="done";ls.saved=true;const c=ls.c,pr=prog(c.id),now=Date.now();
  const prev=pr.done[ls.l.id];
  pr.done[ls.l.id]={t:now,lines:[...new Set((prev?prev.lines:[]).concat(ls.lns.map(x=>x.join(" "))))]};
  pr.t=now;
  const keys=cardsToCreate(c,ls.m,ls.l,new Set(Object.keys(ST.cards)));
  for(const k of keys){ST.cards[k]={...newCard(now),t:now};putCard(k)}
  for(const x of lessonPositions(c,ls.m,ls.l)){const cd=ST.cards[x.key];if(cd&&cd.intro){delete cd.intro;cd.t=now;putCard(x.key)}}
  if(!prev&&!ls.m.nocards){ST.day.lessons=(ST.day.lessons||0)+1;ST.cfg.lastLessonCourse=ls.c.id}
  saveLocal();putCourse(c.id);putMeta();
  const n=k=>ls.res.filter(x=>x===k).length,sc={ok:n("ok"),half:n("half"),miss:n("miss")},np=sc.ok+sc.half+sc.miss;
  arrows=[];lHead();
  $("lNote").innerHTML=`<p class="ok"><b>Lesson done.</b></p>${np?`<p>Predict: ${sc.ok} right${sc.half?`, ${sc.half} after a second try`:""}${sc.miss?`, ${sc.miss} missed`:""}.</p>`:""}${keys.length?`<p>${keys.length} new move${keys.length>1?"s":""} to review. You'll see them again before this session ends.</p>`:""}`;
  $("lCtl").innerHTML=`<button class="btn pri" data-l="ldone">Continue</button>`;
  renderBoard();
}
function lCanPremove(){return !!ls&&ls.step==="play"&&ls.ply<ls.lns[ls.pl].length&&(ls.ply%2===0)!==(ls.c.side==="w")}
function lCanMove(s){
  if(!ls)return false;const p=game.get(s);if(!p||p.color!==game.turn())return false;
  if(ls.step==="predict")return ls.pphase==="move";
  if(ls.step==="play")return ls.ply<ls.lns[ls.pl].length&&(ls.ply%2===0)===(ls.c.side==="w");
  if(ls.step==="walk"){const [k,n]=ls.seq[ls.wi];return n<ls.lns[k].length}
  return false;
}
function lPlay(san){
  if(ls.step==="predict")return lPredictMove(san);
  if(ls.step==="play")return lPlayMove(san);
  if(ls.step==="walk"){const [k,n]=ls.seq[ls.wi];const want=ls.lns[k][n];
    if(san===want)return lWalk(ls.wi+1);
    const j=ls.seq.findIndex(([k2,n2])=>n2===n+1&&ls.lns[k2].slice(0,n).join(" ")===ls.lns[k].slice(0,n).join(" ")&&ls.lns[k2][n]===san);
    if(j>=0)return lWalk(j);
    $("lNote").insertAdjacentHTML("beforeend",`<p class="bad">${esc(san)} isn't in this lesson. The line plays ${esc(want)}.</p>`);shakeEl("lNote")}
}
function lClick(e){
  const b=e.target.closest("button");if(!b||!ls)return;
  if(b.dataset.o!==undefined){const pr=ls.preds[ls.pi],pick=ls.popts[+b.dataset.o],ok=pick===pr.nd.r;
    if(ok){scored("ok");unweak(pr.p)}else{scored("half");addWeak(pr.p)}
    predShow(pr,ok?"Right move, right reason.":`Right move. The reason: ${esc(pr.nd.r)}`,!ok);return}
  const k=b.dataset.step;if(k){if(k!==ls.step&&canGo(k))lGo(k);return}
  const a=b.dataset.l;if(!a)return;
  if(a==="walk"||a==="whynot"||a==="predict")lGo(a);
  if(a==="wnext")lStep(1);
  if(a==="wprev")lStep(-1);
  if(a==="preveal"){predMiss(ls.preds[ls.pi])}
  if(a==="pnext"){ls.pi++;lPredict()}
  if(a==="phint"&&ls.step==="play"){const mv=ls.lns[ls.pl];if(ls.ply<mv.length){const g=new Chess(game.fen());const ar=arrowOfSan(g,mv[ls.ply],ARROW.r);arrows=ar?[ar]:[];ls.pmiss++;addWeak(mv.slice(0,ls.ply+1).join(" "));renderBoard()}}
  if(a==="pline"){ls.pl++;lPlayStart()}
  if(a==="ldone"||a==="lquit")lQuit();
}


function prog(cid){return ST.progress[cid]||(ST.progress[cid]={done:{},weak:{},t:0})}
function lQuit(){const d=ls&&ls.onDone,saved=!!ls&&!!ls.saved;ls=null;arrows=[];d&&d(saved)}
function nextLesson(c){for(const m of c.modules)for(const l of m.lessons)if(!prog(c.id).done[l.id])return [c.modules.indexOf(m),m.lessons.indexOf(l)];return null}
const LPANEL=`<div class="phead"><div><div class="lmeta" id="lMod"></div><h2 class="pname" id="lTitle"></h2></div><button class="btn quiet" id="lQuit" data-l="lquit">Stop</button></div>
<div class="lsteps" id="lSteps"></div><div class="lnote" id="lNote" aria-live="polite"></div><div class="ctl" id="lCtl"></div>`;
document.addEventListener("keydown",e=>{
  if(!ls||/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))return;
  if(ls.step==="walk"||ls.step==="whynot"){
    const last=ls.step==="walk"?ls.wi+1>=ls.seq.length:ls.wn+1>=ls.wseq.length;
    if(e.key==="ArrowRight"){e.preventDefault();if(!last)lStep(1)}
    if(e.key==="ArrowLeft"){e.preventDefault();lStep(-1)}
    return}
  if(ls.step==="idea"&&(e.key==="ArrowRight"||(e.key==="Enter"&&document.activeElement.tagName!=="BUTTON"))){e.preventDefault();lGo("walk")}
});
