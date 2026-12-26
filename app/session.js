/* Session: reviews first, then the next lesson, then a final pass over today's misses.
   A miss ends the line. Due moves past it wait (plan.js) until the line has been replayed and the move answered right. */
let sess=null,rv=null;
const AUTO_MS=300,FAST_MS=90;
function startSession(scope){
  sess={scope:scope||null,reviewed:0,missed:0,lessons:0,missedKeys:new Set(),grades:[0,0,0,0]};
  if(scope)sess.scope={...scope,asked:new Set()};
  showView("play");nextStep();
}
function nextStep(){
  const now=Date.now();
  if(sess.scope){for(const ahead of [0,pullAhead(now)]){const s=buildQueue(ST,COURSES,now,sess.scope,ahead);if(s.reviews.length)return playReview(s.reviews[0])}
    return endSession()}
  let q=buildQueue(ST,COURSES,now);
  if(q.reviews.length)return playReview(q.reviews[0]);
  if(q.lesson&&!sess.lessonOpen){const L=q.lesson;sess.lessonOpen=true;return startLesson(L.course.id,L.mi,L.li,ok=>{sess.lessonOpen=false;if(!ok){sess.stopLessons=true;return endSession()}sess.lessons++;nextStep()})}
  q=buildQueue(ST,COURSES,now,null,pullAhead(now));
  if(q.reviews.length)return playReview(q.reviews[0]);
  endSession();
}
function lessonTitleOf(r){for(const m of r.course.modules)for(const l of m.lessons)if(l.id===r.line.lesson)return {m:m.title,l:l.title};return {m:r.course.name,l:""}}
function playReview(r){
  rv={r,ply:0,stops:new Set(r.passes||r.stops),fast:false,stopped:false,waiting:false,ended:false,timer:null};
  boardSide=r.course.side;boardCtl={canMove:()=>rv&&rv.waiting,canPremove:()=>!!rv&&!rv.waiting&&!rv.stopped&&rv.ply<rv.r.mv.length,play:rvPlay};
  setPos([],0);
  $("panel").onclick=rvClick;
  $("panel").innerHTML=`<div class="phead"><div><div class="lmeta">${esc(r.course.name)}</div><h2 class="pname">Review</h2></div><button class="btn quiet" data-r="stop">Stop</button></div>
<ol class="score" id="score"></ol><div class="lnote" id="rNote" aria-live="polite"></div><div class="ctl" id="rCtl"></div>`;
  renderScore();renderBoard();rvAuto();
}
function renderScore(){
  const mv=rv.r.mv,out=[];
  for(let i=0;i<mv.length;i+=2){
    const cell=j=>{if(j>=mv.length)return "<span></span>";const st=!!rv.r.line.keys[j],shown=j<rv.ply;const cls=[j===rv.ply?"cur":"",st?"stop":"",rv.res&&rv.res[j]?rv.res[j]:""].join(" ");
      return `<span class="${cls}">${shown?esc(mv[j]):st?"?":"&middot;"}</span>`};
    out.push(`<li><span class="n">${i/2+1}</span>${cell(i)}${cell(i+1)}</li>`);
  }
  $("score").innerHTML=out.join("");
  const cur=$("score").querySelector(".cur");if(cur)cur.scrollIntoView({block:"nearest"});
}
function rvAuto(){
  clearTimeout(rv.timer);const r=rv.r;
  if(rv.ply>=r.mv.length)return rvEnd();
  if(r.line.keys[rv.ply]){rv.waiting=true;rv.fast=false;rv.turnAt=performance.now();if(isIntro(rv.ply))return rvIntro();
    note(`<p>${rv.ply<2&&r.course.side==="w"?"Your first move.":"Your move."}</p>`+inGame(rv.ply));renderScore();firePremove();return}
  const me=rv;rv.timer=setTimeout(()=>{if(rv!==me)return;lastMv=game.move(r.mv[rv.ply]);rv.ply++;arrows=[];renderBoard();renderScore();rvAuto()},rv.fast?FAST_MS:AUTO_MS);
}
/* a move added to the line since you learned it: show it, let it be played, and ask for it later in the session */
const INTRO_MS=10*60e3;
function isIntro(ply){const c=ST.cards[rv.r.line.keys[ply]];return !!(c&&c.intro)}
function rvIntro(){
  const r=rv.r,want=r.mv[rv.ply],why=whyAt(LN,r.mv,rv.ply);arrows=[arrowOfSan(game,want,ARROW.g)].filter(Boolean);pre=null;preSel=false;
  note(`<p>New move, this line now goes further: <b>${esc(mvNum(rv.ply,want))}</b>. Play it.</p>${why?`<p class="why">${esc(why)}</p>`:""}`);renderBoard();renderScore();
}
function introDone(key){const now=Date.now(),c={...ST.cards[key],avail:now+INTRO_MS,t:now};delete c.intro;ST.cards[key]=c;putCard(key);saveLocal();rv.shown=(rv.shown||new Set()).add(key)}
/* a move you got wrong in one of your Lichess games (games_ui.js) */
function inGame(ply,after){const c=ST.cards[rv.r.line.keys[ply]],gm=after?rv.gm&&rv.gm[ply]:c&&c.gm;return gm&&typeof gameNote==="function"?gameNote(gm,ply,after):""}
function note(h){$("rNote").innerHTML=h}
/* time spent looking elsewhere isn't thinking time: stop the clock, and the answer counts as Good */
function untimed(){if(rv)rv.turnAt=null}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")untimed()});
function gradeKey(key,rating){
  const now=Date.now(),c=ST.cards[key];if(!c)return;
  const g=grade(c,rating,now,retentionFor(typeof shareOf==="function"?shareOf(key):FREQ[key])).card;ST.cards[key]={...g,t:now};putCard(key);logReview(key,rating,now);saveLocal();
}
function rvPlay(san){
  if(!rv||!rv.waiting)return;const r=rv.r,ply=rv.ply,key=r.line.keys[ply];
  if(isIntro(ply)){if(san!==r.mv[ply]){shakeEl("rNote");renderBoard();return}
    introDone(key);rv.res={...rv.res,[ply]:"ok"};rv.waiting=false;lastMv=game.move(san);rv.ply++;note("");arrows=[];renderBoard();renderScore();return rvAuto()}
  const j=judgeMove(r.mv,ply,san,ALTS),due=rv.stops.has(ply),g=gradeFor(due,j.kind,rv.turnAt==null?null:performance.now()-rv.turnAt);
  rv.res=rv.res||{};
  if(j.kind==="alt"){untimed();note(`<p>${esc(san)} is playable, but your line plays something else. Try again.</p>`);shakeEl("rNote");renderBoard();return}
  if(g!==null){const was=ST.cards[key];if(was&&was.gm)rv.gm={...rv.gm,[ply]:was.gm};gradeKey(key,g);sess.reviewed++;sess.grades[g]++}
  if(j.kind==="miss"){
    sess.missed++;sess.missedKeys.add(key);rv.res[ply]="miss";rv.waiting=false;rv.stopped=true;markAsked();
    const want=r.mv[ply];arrows=[arrowOfSan(game,san,ARROW.r),arrowOfSan(game,want,ARROW.g)].filter(Boolean);
    const why=whyAt(LN,r.mv,ply);
    note(`<p class="bad">Not ${esc(san)}. The move is <b>${esc(mvNum(ply,want))}</b>.</p>${why?`<p class="why">${esc(why)}</p>`:""}${mistakeHTML(game,san)}${inGame(ply,true)}<p class="lmeta">The line stops here and comes back from move 1.</p>`);
    contBtn();
    shakeEl("rNote");renderBoard();renderScore();$("panel").scrollTop=1e6;return; /* small phones: the explanation is below the move list */
  }
  rv.res[ply]="ok";rv.waiting=false;
  if(j.kind==="transpose"){setPos(r.mv,j.toPly);rv.ply=j.toPly;note(`<p class="ok">${esc(san)} transposes into your line.</p>`)}
  else{lastMv=game.move(san);rv.ply++;note("")}
  arrows=[];renderBoard();renderScore();rvAuto();
}
function contBtn(){$("rCtl").innerHTML=`<button class="btn pri" data-r="next">Continue</button>`;$("rCtl").querySelector("button").focus()}
/* scoped reviews: every stop up to here has had its turn */
function markAsked(){const a=sess.scope&&sess.scope.asked;if(a)for(const i of rv.stops)if(i<=rv.ply&&!(rv.shown&&rv.shown.has(rv.r.line.keys[i])))a.add(rv.r.line.keys[i])}
function rvEnd(){
  const r=rv.r;markAsked();ST.lastPlayed[r.lineId]=Date.now();saveLocal();putMeta();rv.waiting=false;rv.ended=true;renderEval();
  const t=lessonTitleOf(r);
  note(`<p class="lineName">${esc(t.l)}</p><p class="lmeta">${esc(t.m)}</p><p class="lmeta mono">${esc(fmtLine(r.mv,0))}</p>`+Object.keys(rv.gm||{}).map(i=>inGame(+i,true)).join(""));
  renderScore();contBtn();
}
function rvClick(e){
  const b=e.target.closest("button");if(!b)return;const a=b.dataset.r;
  if(a==="fast"&&rv&&!rv.stopped){rv.fast=true;if(!rv.waiting){clearTimeout(rv.timer);rvAuto()}}
  if(a==="next"){rv=null;nextStep()}
  if(a==="stop"){if(rv)clearTimeout(rv.timer);rv=null;endSession()}
}
function fmtWhen(t){if(!t)return "nothing scheduled";const d=t-Date.now();if(d<36e5)return `in ${Math.max(1,Math.round(d/6e4))} min`;
  const dt=new Date(t),days=Math.round((dayEnd(t)-dayEnd(Date.now()))/864e5);if(days<=0)return "later today";if(days===1)return "tomorrow";return `in ${days} days`}
function gradeText(g){return ": "+[[3,"good"],[2,"hard"],[1,"missed"]].filter(([i])=>g[i]).map(([i,w])=>`${g[i]} ${w}`).join(", ")}
function endSession(){
  if(!sess)return goHome();
  const s=sess;sess=null;rv=null;boardCtl={canMove:()=>false,play:()=>{}};arrows=[];
  $("panel").onclick=e=>{const b=e.target.closest("button");if(b&&b.dataset.r==="home")goHome()};
  const nd=nextDue(ST,Date.now());
  $("panel").innerHTML=`<div class="phead"><div><h2 class="pname">Session done</h2></div></div>
<div class="lnote"><p>${s.reviewed?`${s.reviewed} move${s.reviewed>1?"s":""} reviewed${gradeText(s.grades)}.`:"No reviews this time."}${s.lessons?` ${s.lessons} lesson${s.lessons>1?"s":""} learned.`:""}</p><p class="lmeta">Next review ${fmtWhen(nd)}.</p></div>
<div class="ctl"><button class="btn pri" data-r="home">Home</button></div>`;
  renderBoard();
}
document.addEventListener("keydown",e=>{if(!rv||/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName))return;
  if(e.key===" "&&!rv.waiting&&!rv.stopped&&rv.ply<rv.r.mv.length){e.preventDefault();rv.fast=true;clearTimeout(rv.timer);rvAuto()}});
