/* Home, course page, settings, view switching and startup. */
const SOON=[];
function showView(v){for(const id of ["home","play","course","games"])$("v-"+id).hidden=id!==v;document.body.dataset.view=v;if(v==="play")renderBoard();window.scrollTo(0,0)}
function goHome(){sess=null;rv=null;ls=null;boardCtl={canMove:()=>false,play:()=>{}};if(typeof markMisses==="function")markMisses();renderHome();showView("home");if(location.hash)history.replaceState(null,"",location.pathname+location.search)}
function lessonCount(c){let n=0,d=0;const p=ST.progress[c.id]||{done:{}};for(const m of c.modules)for(const l of m.lessons){n++;if(p.done&&p.done[l.id])d++}return [d,n]}
function courseCards(c){return Object.keys(ST.cards).filter(k=>k.startsWith(c.id+"|"))}
function knowOf(keys){const now=Date.now();const rs=keys.map(k=>ST.cards[k]).filter(c=>c&&c.state!==0).map(c=>retr(c,now));return rs.length?rs.reduce((a,b)=>a+b,0)/rs.length:null}
function renderHome(){
  migrateDone(ST,ST.progress,COURSES,Date.now());saveLocal();
  const q=buildQueue(ST,COURSES,Date.now());const n=q.counts.due,L=q.lesson;
  const parts=[`${n} move${n>1?"s":""} to review`];if(L)parts.push(`then a new lesson: ${esc(L.lessonObj.title)}`);
  const nd=nextDue(ST,Date.now());
  const cs=countStates(ST,null,Date.now());let nb=null;
  $("today").innerHTML=`<p class="big">${n||(L?"New lesson":"All caught up")}</p>
<p class="sub">${n?parts.join(", "):L?`${esc(L.module.title)}: ${esc(L.lessonObj.title)}`:restText(nd)}</p>
<div class="counts" aria-label="Due today"><span class="cn" title="New"><b>${cs.new}</b>New</span><span class="cl" title="Learning"><b>${cs.learn}</b>Learning</span><span class="cr" title="Review"><b>${cs.review}</b>Review</span></div>
${n||L?`<button class="btn pri start" id="startBtn">Start</button>`:(nb=nextBatch(ST,Date.now()))?`<button class="btn pri start" id="aheadBtn">Review ahead</button><p class="lmeta">${nb.count} move${nb.count>1?"s":""} due ${fmtWhen(nb.first)}. Reviewing early is fine, FSRS accounts for it.</p>`:`<button class="btn pri start" disabled>Start</button>`}`;
  if($("startBtn"))$("startBtn").onclick=()=>startSession();
  if($("aheadBtn"))$("aheadBtn").onclick=()=>startSession({ahead:nb.until});
  const fc=forecast(ST,Date.now(),7),mx=Math.max(1,...fc),DN=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  $("week").innerHTML=fc.some(x=>x)?`<h2>Next 7 days</h2><ol class="fc">${fc.map((x,i)=>{const d=new Date(dayStart(Date.now())+i*864e5+12*36e5);
    return `<li><span class="fn">${x}</span><span class="fb"><i style="height:${Math.round(100*x/mx)}%"></i></span><span class="fd">${i===0?"Today":DN[d.getDay()]}</span></li>`}).join("")}</ol>`:"";
  $("courses").innerHTML=COURSES.map(c=>{const [d,t]=lessonCount(c),k=knowOf(courseCards(c));
    return `<li><button class="crow" data-c="${esc(c.id)}"><span class="side ${c.side}" aria-hidden="true"></span><span class="cname">${esc(c.name)}</span>
<span class="cmeta">${miniCounts(c.id)} ${d} of ${t} lessons${k!=null?`, ${Math.round(k*100)}% recall`:""}</span><span class="bar"><i style="width:${t?100*d/t:0}%"></i></span></button></li>`}).join("")+
  SOON.map(s=>`<li><div class="crow soon"><span class="side ${s.side}" aria-hidden="true"></span><span class="cname">${esc(s.name)}</span><span class="cmeta">${esc(s.note)}</span></div></li>`).join("");
  if(typeof renderGamesRow==="function")renderGamesRow();
}
function restText(nd){const more=COURSES.some(c=>c.modules.some(m=>m.lessons.some(l=>!(ST.progress[c.id]&&ST.progress[c.id].done&&ST.progress[c.id].done[l.id]))));
  const parts=[];if(nd)parts.push(`Next review ${fmtWhen(nd)}.`);if(more)parts.push((ST.cfg.newPerDay??1)>0?"Next lesson tomorrow.":"New lessons are off in Settings.");return parts.join(" ")||"Every lesson is done."}
function miniCounts(cid){const x=countStates(ST,cid,Date.now());return `<span class="mini" title="New, learning, review due today"><span class="cn">${x.new}</span><span class="cl">${x.learn}</span><span class="cr">${x.review}</span></span>`}
let openCourse=null;
function renderCourse(cid){
  const c=COURSES.find(x=>x.id===cid);if(!c)return goHome();openCourse=cid;const p=ST.progress[c.id]||{done:{}},now=Date.now();
  let h=`<div class="chead"><button class="btn quiet" data-a="home">Home</button><h1>${esc(c.name)}</h1>${miniCounts(c.id)}</div><ol class="mods">`;
  c.modules.forEach((m,mi)=>{
    const anyDone=m.lessons.some(l=>p.done&&p.done[l.id]);
    h+=`<li class="mod"><div class="mhead"><h2>${esc(m.title)}</h2>${!m.nocards&&anyDone?`<button class="btn small" data-a="rmod" data-m="${esc(m.id)}">Review module</button>`:""}</div>${m.intro?`<p class="lmeta">${esc(m.intro)}</p>`:""}<ul class="lessons">`;
    m.lessons.forEach((l,li)=>{const done=!!(p.done&&p.done[l.id]);const pos=lessonPositions(c,m,l);
      const rs=pos.map(x=>ST.cards[x.key]).filter(cd=>cd&&cd.state!==0).map(cd=>retr(cd,now));const avg=rs.length?rs.reduce((x,y)=>x+y,0)/rs.length:null;
      const cells=avg==null?"":`<span class="meter"><i style="width:${Math.round(avg*100)}%;--r:${avg.toFixed(2)}"></i></span>${Math.round(avg*100)}%`;
      h+=`<li class="lesson ${done?"done":""}"><span class="tick" aria-label="${done?"Done":"Not started"}"></span><span class="ltitle">${esc(l.title)}</span>
<span class="heat" title="Average recall of this lesson's moves">${done?cells:""}</span>
<span class="lact"><button class="btn small" data-a="learn" data-mi="${mi}" data-li="${li}">${done?"Redo":"Learn"}</button>${done&&pos.length?`<button class="btn small" data-a="rles" data-m="${esc(m.id)}" data-l="${esc(l.id)}">Review</button>`:""}</span></li>`});
    h+=`</ul></li>`});
  $("v-course").innerHTML=h+"</ol>";showView("course");
}
$("v-course").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const a=b.dataset.a,cid=openCourse;
  if(a==="home")goHome();
  if(a==="learn"){showView("play");startLesson(cid,+b.dataset.mi,+b.dataset.li,()=>renderCourse(cid))}
  if(a==="rmod")startSession({course:cid,module:b.dataset.m});
  if(a==="rles")startSession({course:cid,module:b.dataset.m,lesson:b.dataset.l});
});
$("courses").addEventListener("click",e=>{const b=e.target.closest("button.crow");if(b)renderCourse(b.dataset.c)});
/* settings */
function applyTheme(){document.documentElement.dataset.theme=ST.cfg.theme==="system"?(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"):ST.cfg.theme}
function fsrsCfg(){return {...DEFAULTS,...(ST.cfg.fsrs||{})}}
function fillFsrs(){const c=fsrsCfg();$("fRet").value=c.retention;$("fLearn").value=c.learning;$("fRelearn").value=c.relearning;$("fMax").value=c.maxIvl;$("fFuzz").checked=!!c.fuzz;$("fW").value=c.weights||"";$("fErr").textContent=""}
function saveFsrs(){const c={retention:+$("fRet").value,learning:$("fLearn").value.trim(),relearning:$("fRelearn").value.trim(),maxIvl:+$("fMax").value,fuzz:$("fFuzz").checked,weights:$("fW").value.trim()};
  try{configure(c);ST.cfg.fsrs=c;ST.t=Date.now();saveLocal();putMeta();$("fErr").textContent="";renderHome()}catch(e){$("fErr").textContent=e.message;configure(fsrsCfg())}}
for(const id of ["fRet","fLearn","fRelearn","fMax","fFuzz","fW"])$(id).addEventListener("change",saveFsrs);
$("fReset").onclick=()=>{ST.cfg.fsrs={...DEFAULTS};configure(ST.cfg.fsrs);ST.t=Date.now();saveLocal();putMeta();fillFsrs();renderHome()};
function applyFsrs(){try{configure(fsrsCfg())}catch(e){configure({})}}
function openSettings(){untimed();$("xMsg").textContent="";$("xText").value="";$("sNew").value=ST.cfg.newPerDay??1;$("sTheme").value=ST.cfg.theme||"dark";fillFsrs();if(typeof fillGames==="function")fillGames();$("settings").showModal()}
$("gear").onclick=openSettings;$("home").onclick=()=>{if(rv)clearTimeout(rv.timer);goHome()};
$("sNew").onchange=e=>{ST.cfg.newPerDay=Math.max(0,Math.min(10,parseInt(e.target.value)||0));e.target.value=ST.cfg.newPerDay;ST.t=Date.now();saveLocal();putMeta();renderHome()};
$("sTheme").onchange=e=>{ST.cfg.theme=e.target.value;ST.t=Date.now();applyTheme();saveLocal();putMeta()};
$("sSize").onclick=()=>resetBoardSize();
/* export / import */
function xDone(n){$("xMsg").textContent=`Imported: ${n.cards} move${n.cards===1?"":"s"} updated, ${n.log} review${n.log===1?"":"s"} added.`;applyFsrs();applyTheme();renderHome()}
function xImport(text){try{xDone(importText(text))}catch(e){$("xMsg").textContent=e instanceof SyntaxError?"That file isn't valid JSON.":e.message}}
$("xOut").onclick=()=>{const text=JSON.stringify(exportState(ST,Date.now()));$("xText").value=text;
  const name=`opening-trainer-${new Date().toISOString().slice(0,10)}.json`,said=`Exported ${Object.keys(ST.cards).length} moves and ${ST.log.length} reviews.`;$("xMsg").textContent=said;
  if(window.claude&&window.claude.use){window.claude.use("downloads").then(d=>d?d.save({filename:name,data:text}):Promise.reject()).catch(()=>{$("xMsg").textContent=said+" Copy the text below if no file was saved."});return}
  try{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type:"application/json"}));a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}catch(e){}};
$("xIn").onclick=()=>$("xFile").click();
$("xFile").onchange=e=>{const f=e.target.files[0];if(f)f.text().then(xImport);e.target.value=""};
$("xCopy").onclick=()=>{const t=$("xText");t.select();(navigator.clipboard?navigator.clipboard.writeText(t.value):Promise.reject()).then(()=>$("xMsg").textContent="Copied.",()=>{try{document.execCommand("copy");$("xMsg").textContent="Copied."}catch(e){}})};
$("xPaste").onclick=()=>{const t=$("xText").value.trim();if(t)xImport(t)};
matchMedia("(prefers-color-scheme: light)").addEventListener("change",applyTheme);
/* no pinch zoom on iOS, which ignores user-scalable=no */
for(const ev of ["gesturestart","gesturechange"])document.addEventListener(ev,e=>e.preventDefault(),{passive:false});
/* startup */
loadLocal();applyFsrs();applyTheme();initBoard();goHome();
const cloud=typeof Cloud==="function"&&window.SYNC?Cloud(window.SYNC):null;
function footText(ok){if(ok)return "Synced to your Claude account.";if(!cloud)return "Saved on this device.";const s=cloud.status();
  return !s.signedIn?"Saved on this device. Sign in under Settings to sync.":s.pending||s.error?"Changes waiting to sync.":`Synced${s.last?" at "+new Date(s.last).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"}):""}.`}
const lichess=typeof setupGames==="function"?setupGames():null;
if(cloud)setupCloud();
function setupCloud(){
  $("syncBox").hidden=false;let timer=null;
  const run=()=>{clearTimeout(timer);timer=null;if(!navigator.onLine)return;cloud.sync(ST).then(r=>{saveLocal();if(r&&r.got.rows){applyFsrs();applyTheme();if(document.body.dataset.view==="home")renderHome()}if(lichess)lichess.auto()}).catch(()=>{saveLocal()})};
  const soon=()=>{if(!timer)timer=setTimeout(run,4000)};
  onChange((kind,id)=>{cloud.mark(kind,id);soon()});
  addEventListener("online",run);document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")run()});
  setInterval(()=>{if(document.visibilityState==="visible")run()},5*60000);
  function paint(s){$("syncOut").hidden=s.signedIn;$("syncIn").hidden=!s.signedIn;
    $("cWho").textContent=s.signedIn?`Signed in as ${s.email}. ${s.busy?"Syncing…":s.last?"Last synced "+new Date(s.last).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})+".":""}`:"";
    if(s.error)$("cMsg").textContent=/fetch|network|load failed/i.test(s.error)?"Offline. Changes will sync when you're back online.":s.error;else if(s.signedIn)$("cMsg").textContent="";
    if(document.body.dataset.view==="home")$("foot").textContent=footText(false)}
  cloud.onStatus(paint);paint(cloud.status());
  const go=up=>{const e=$("cEmail").value.trim(),pw=$("cPass").value;
    if(!/^\S+@\S+\.\S+$/.test(e)){$("cMsg").textContent="Enter your email address.";return}
    if(pw.length<(up?8:1)){$("cMsg").textContent=up?"Use a password of at least 8 characters.":"Enter your password.";return}
    $("cIn").disabled=$("cUp").disabled=true;$("cMsg").textContent=up?"Creating your account…":"Signing in…";
    (up?cloud.signUp(e,pw,ST):cloud.signIn(e,pw,ST)).then(()=>{saveLocal();$("cPass").value="";$("cMsg").textContent="Signed in and synced.";applyFsrs();applyTheme();renderHome()},
      err=>{$("cMsg").textContent=/fetch|load failed/i.test(err.message)?"You're offline.":/invalid login/i.test(err.message)?"Wrong email or password. New here? Use Create account.":/not confirmed/i.test(err.message)?"Click the confirmation link Supabase emailed you first.":err.message})
      .finally(()=>{$("cIn").disabled=$("cUp").disabled=false})};
  $("cIn").onclick=()=>go(false);$("cUp").onclick=()=>go(true);
  $("cPass").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();go(false)}});
  $("cNow").onclick=run;$("cOut").onclick=()=>cloud.signOut().then(()=>{$("cMsg").textContent="Signed out. Your progress stays on this device."});
  run();
}
connect().then(ok=>{$("foot").textContent=footText(ok);applyFsrs();applyTheme();if(document.body.dataset.view==="home")renderHome()});
