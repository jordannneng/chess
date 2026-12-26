/* Your Lichess games in the app: the setting, the row on Home, the page, and marking missed moves. */
const GAMES={api:null,book:null,cache:new Map(),walks:[],share:null,busy:false,ready:false,msg:"",at:0};
const RECHECK=2*60e3,OFTEN_ENOUGH=3;
const gUser=()=>(ST.cfg.lichess||"").trim();
/* how often a position comes up for you; the Lichess average until your games are in */
function shareOf(key){return GAMES.share?GAMES.share(key):FREQ[key]}
async function walkMine(){
  if(!GAMES.book)GAMES.book=await inSlices(bookSteps(COURSES));
  const user=GAMES.api.user().toLowerCase();
  GAMES.walks=user&&user===gUser().toLowerCase()?await inSlices(walkSteps(GAMES.book,ALTS,GAMES.api.games(),GAMES.cache)):[];
  GAMES.share=personalShares(GAMES.walks,FREQ);
}
/* only after a check (and so after a sync), and never in the middle of a review: goHome marks whatever is waiting */
function markMisses(){
  if(sess||!GAMES.ready)return 0;const now=Date.now(),xs=findMisses(ST,GAMES.walks);
  for(const x of xs){ST.cards[x.key]=missedCard(ST.cards[x.key],x,retentionFor(shareOf(x.key)),now);putCard(x.key);logReview(x.key,1,x.t,x.id)}
  if(xs.length)saveLocal();return xs.length;
}
function paintGames(){if(document.body.dataset.view==="home")renderHome();if(document.body.dataset.view==="games")renderGames();$("gMsg").textContent=GAMES.msg}
async function checkGames(){
  const user=gUser();if(!user||GAMES.busy)return;
  GAMES.busy=true;GAMES.msg="Checking Lichess…";GAMES.at=Date.now();paintGames();
  try{const {added}=await GAMES.api.check(user);GAMES.msg=added?`${added} new game${added>1?"s":""}.`:"No new games."}
  catch(e){GAMES.msg=e.message}
  try{await walkMine();if(user===gUser()){GAMES.ready=true;markMisses()}}finally{GAMES.busy=false}
  if(user!==gUser()){GAMES.at=0;return checkGames()}
  paintGames();
}
/* run after a sync, so a review done on another device is known before a game counts against the move */
function autoGames(){if(gUser()&&navigator.onLine&&Date.now()-GAMES.at>RECHECK)checkGames()}
function setupGames(){
  GAMES.api=Lichess();$("gamesBox").hidden=false;
  if(gUser()&&GAMES.api.games().length)walkMine().then(paintGames);
  $("gUser").addEventListener("change",e=>{const u=e.target.value.trim().replace(/^@|^https?:\/\/lichess\.org\/@\/|\/$/g,"");e.target.value=u;if(u===gUser())return;
    ST.cfg.lichess=u;ST.t=Date.now();saveLocal();putMeta();GAMES.cache.clear();GAMES.walks=[];GAMES.share=null;GAMES.ready=false;GAMES.msg="";paintGames();checkGames()});
  $("gUser").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();e.target.blur()}});
  $("gamesRow").addEventListener("click",e=>{if(e.target.closest("button")){renderGames();showView("games")}});
  $("v-games").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;if(b.dataset.a==="home")goHome();if(b.dataset.a==="check")checkGames()});
  return {auto:autoGames};
}
function fillGames(){$("gUser").value=gUser();$("gMsg").textContent=GAMES.msg}
/* one entry per move you keep getting wrong */
function missGroups(){
  const m=new Map();for(const x of learnedMisses(ST,GAMES.walks)){const k=x.key+"|"+x.san,o=m.get(k)||{n:0};o.n++;o.x=x;m.set(k,o)}
  return [...m.values()].sort((a,b)=>b.x.t-a.x.t);
}
function renderGamesRow(){
  if(!gUser()){$("gamesRow").innerHTML="";return}
  const due=Object.values(ST.cards).filter(c=>c.gm).length,n=GAMES.walks.length;
  $("gamesRow").innerHTML=`<button class="crow"><span aria-hidden="true"></span><span class="cname">Your Lichess games</span><span class="cmeta">${due?`<b>${due} missed move${due>1?"s":""}</b> to review`:GAMES.busy?"Checking…":`${n} in your openings`}</span></button>`;
}
/* in a review: before the move, only that you missed it; afterwards, what you played */
function gameNote(gm,ply,after){return `<p class="lmeta">${after?`In the game you played ${esc(mvNum(ply,gm.san))}. ${gameLink(gm,ply,"See the game")}`:`You got this one wrong in a game ${agoText(gm.t)}.`}</p>`}
const gameLink=(g,ply,text)=>`<a href="https://lichess.org/${encodeURIComponent(g.id)}${g.side==="b"?"/black":""}#${ply+1}" target="_blank" rel="noopener">${text}</a>`;
function agoText(t){const d=Math.round((dayEnd(Date.now())-dayEnd(t))/864e5);return d<=0?"today":d===1?"yesterday":d<30?d+" days ago":new Date(t).toLocaleDateString([],{day:"numeric",month:"short"})}
function renderGames(){
  const ws=GAMES.walks,miss=missGroups(),nMiss=miss.reduce((a,o)=>a+o.n,0),nYou=ws.filter(w=>w.r.kind==="you").length;
  const count=k=>ws.filter(w=>w.r.kind===k).length,rep=replies(ws,OFTEN_ENOUGH),cname=id=>COURSES.find(c=>c.id===id).name;
  const tally=[[count("end"),"stayed in the course"],[count("them"),"opponent left first"],[nMiss,"you missed a move you'd learned"],[nYou-nMiss,"you left at a move you hadn't learned yet"],[count("alt"),"you played a sound alternative"]].filter(([n],i)=>n||i<3);
  const last=GAMES.api.last();
  $("v-games").innerHTML=`<div class="chead"><button class="btn quiet" data-a="home">Home</button><h1>Your Lichess games</h1></div>
<p class="lmeta">${esc(gUser())}${last?`, checked ${new Date(last).toLocaleString([],{weekday:"short",hour:"numeric",minute:"2-digit"})}`:""}. ${esc(GAMES.msg)}</p>
<div class="ctl"><button class="btn small" data-a="check" ${GAMES.busy?"disabled":""}>Check now</button></div>
${ws.length?`<ul class="tally">${tally.map(([n,t])=>`<li><b>${n}</b>${t}</li>`).join("")}</ul>
<section class="gsec"><h2>Moves you missed</h2>${miss.length?`<ul class="glist">${miss.map(({x,n})=>{const mv=x.game.m.split(" "),c=ST.cards[x.key];
    return `<li><span class="gm">${esc(mvNum(x.r.ply,x.san))} instead of ${esc(x.r.want.join(" or "))}</span><span class="gn">${n>1?n+" games, ":""}${gameLink(x.game,x.r.ply,agoText(x.t))}</span>
<p class="lmeta">${esc(fmtLine(mv.slice(0,x.r.ply),0))}</p><p class="lmeta">${c.due<=Date.now()?"Up for review now.":`Next review ${fmtWhen(c.due)}.`}</p></li>`}).join("")}</ul>`:`<p class="lmeta">None. Every move you'd learned held up.</p>`}</section>
<section class="gsec"><h2>Replies your courses don't cover</h2>${rep.length?`<p class="lmeta">Your opponents have played each of these at least ${OFTEN_ENOUGH} times.</p><ul class="glist">${rep.map(o=>`<li><span class="gm">${esc(mvNum(o.ply,o.san))}</span><span class="gn">${o.n} games, ${gameLink(o.last,o.ply,"last "+agoText(o.last.t))}</span>
<p class="lmeta">${esc(cname(o.course))}: ${esc(fmtLine(o.line,0))}</p></li>`).join("")}</ul>`:`<p class="lmeta">Nothing has come up ${OFTEN_ENOUGH} times yet.</p>`}</section>`
  :`<p>${GAMES.busy?"Reading your games…":"No games in your openings yet."}</p>`}`;
}
