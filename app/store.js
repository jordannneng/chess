/* Store: local state, account sync, and carrying over finished lessons. */
(function(root){
const isNode=typeof module!=='undefined'&&module.exports;
const sched=isNode?require('./sched.js'):root;
const course=isNode?require('./course.js'):root;
const KEY='opening-trainer-v2',OLDLEARN='opening-trainer-v1-learn',DAY=864e5;
function spreadNew(keys,now,perDay){const out={},e=sched.dayEnd(now);keys.forEach((k,i)=>{const d=Math.floor(i/perDay);out[k]=d===0?now:e+(d-1)*DAY});return out}
function newer(a,b){if(!a)return b;if(!b)return a;return (b.t||0)>(a.t||0)?b:a}
/* cards for moves of finished lessons that have none yet. Moves added to a line after you learned it get intro:1:
   the first review shows them instead of asking (session.js) */
function migrateDone(st,progress,courses,now){
  const keys=[],intro=new Set();
  for(const c of courses){const p=progress[c.id];if(!p||!p.done)continue;
    const add=[];
    for(const m of c.modules)for(const l of m.lessons){if(!p.done[l.id])continue;
      for(const pos of course.lessonPositions(c,m,l))if(!st.cards[pos.key]&&!add.includes(pos.key))add.push(pos.key)}
    if(!add.length)continue;
    keys.push(...add);const recs=Object.values(p.done);
    if(recs.every(d=>Array.isArray(d.lines))){const taught=new Set(recs.flatMap(d=>d.lines).flatMap(x=>course.keysAlong(c,x.split(' '))));add.forEach(k=>{if(!taught.has(k))intro.add(k)})}}
  const av=spreadNew(keys,now,40);
  for(const k of keys)st.cards[k]={...sched.newCard(now),avail:av[k],t:now,...(intro.has(k)&&{intro:1})};
  return keys.length;
}
/* Merge another device's saved state into dst (export/import, later sync). Newest card and course progress win, review logs are unioned. */
function mergeState(dst,src){
  const n={cards:0,log:0};if(!src||typeof src!=='object')throw new Error('Not a progress file');
  for(const k in src.cards||{}){const a=dst.cards[k],w=newer(a,src.cards[k]);if(w!==a){dst.cards[k]=w;n.cards++}}
  for(const k in src.progress||{})dst.progress[k]=newer(dst.progress[k],src.progress[k]);
  const have=new Set(dst.log.map(x=>x.k+'|'+x.t));
  for(const x of src.log||[])if(x&&x.k&&!have.has(x.k+'|'+x.t)){dst.log.push(x);have.add(x.k+'|'+x.t);n.log++}
  dst.log.sort((a,b)=>a.t-b.t);
  if((src.t||0)>(dst.t||0)){dst.cfg={...dst.cfg,...src.cfg};dst.lastPlayed={...dst.lastPlayed,...src.lastPlayed};dst.t=src.t}
  if(src.day&&dst.day&&src.day.d===dst.day.d)dst.day.lessons=Math.max(dst.day.lessons||0,src.day.lessons||0);
  return n;
}
function exportState(st,now){return {app:'opening-trainer',v:2,exported:now,state:st}}
function parseExport(text){const o=JSON.parse(text);if(!o||o.app!=='opening-trainer'||!o.state)throw new Error('That is not an opening trainer progress file.');return o.state}
/* ---------- browser state ---------- */
const ST={cards:{},log:[],cfg:{newPerDay:1,theme:'dark'},lastPlayed:{},progress:{},day:{d:0,lessons:0},t:0};
let db=null,uid=null,onSync=null;
const P=k=>'data/users/'+uid+'/'+k;
const dhash=k=>course.hashStr(k)+course.hashStr(k.split('').reverse().join(''));
function loadLocal(){
  try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s)Object.assign(ST,s,{cfg:{...ST.cfg,...s.cfg}})}catch(e){}
  try{const o=JSON.parse(localStorage.getItem(OLDLEARN)||'{}');for(const cid in o)ST.progress[cid]=newer(ST.progress[cid],o[cid])}catch(e){}
}
function saveLocal(){try{localStorage.setItem(KEY,JSON.stringify(ST))}catch(e){}}
const put=(id,doc)=>{if(db&&uid)db.doc(P(id)).set(doc).catch(()=>{})};
/* listeners for changes that should reach other devices (cloud.js) */
const changeHooks=[];const changed=(kind,id)=>{for(const f of changeHooks)try{f(kind,id)}catch(e){}};
function onChange(f){changeHooks.push(f)}
function putCard(key){changed('card',key);const c=ST.cards[key];if(c)put('mc-'+dhash(key),{kind:'mcard',key,c,t:c.t||Date.now()})}
function putCourse(cid){changed('course',cid);const p=ST.progress[cid];if(p)put('course-'+cid,{kind:'course',id:cid,p,t:p.t||Date.now()})}
function putMeta(){changed('meta');put('meta2',{kind:'meta2',cfg:ST.cfg,lastPlayed:ST.lastPlayed,day:ST.day,t:ST.t||Date.now()})}
function logDay(now){return new Date(sched.dayStart(now)).toISOString().slice(0,10)}
function putLog(d){put('rlog-'+d,{kind:'rlog',d,r:ST.log.filter(x=>x.d===d),t:Date.now()})}
/* game: the Lichess game a miss came from, if it did */
function logReview(key,g,now,game){const d=logDay(now);ST.log.push({k:key,t:now,ok:g>1,g,d,...(game&&{game})});changed('log');putLog(d)}
function importText(text){const n=mergeState(ST,parseExport(text));saveLocal();changed('all');
  if(db&&uid){for(const k in ST.cards)putCard(k);for(const k in ST.progress)putCourse(k);for(const d of new Set(ST.log.map(x=>x.d)))putLog(d);putMeta()}
  return n}
async function connect(){
  if(!root.claude||!root.claude.use)return false;
  try{
    db=await root.claude.use('db');const user=await root.claude.use('user');uid=user&&await user.id();if(!db||!uid){db=null;return false}
    const timer=new Promise((_,r)=>setTimeout(()=>r(new Error('timeout')),10000));
    const snap=await Promise.race([db.collection('data/users/'+uid).get(),timer]);
    const seen=new Set(),cseen=new Set(),lseen=new Set();
    for(const d of snap.docs){const r=d.data();if(!r)continue;
      if(r.kind==='mcard'&&r.key&&r.c){seen.add(r.key);const l=ST.cards[r.key];const w=newer(l,{...r.c,t:r.t});ST.cards[r.key]=w;if(l&&w===l&&(l.t||0)>(r.t||0))putCard(r.key)}
      if(r.kind==='course'&&r.id&&r.p){cseen.add(r.id);const p={...r.p,t:r.t||r.p.t};const w=newer(ST.progress[r.id],p);if(w!==p)putCourse(r.id);ST.progress[r.id]=w}
      if(r.kind==='rlog'&&Array.isArray(r.r)){lseen.add(r.d);const have=new Set(ST.log.map(x=>x.k+x.t));for(const x of r.r)if(!have.has(x.k+x.t))ST.log.push(x)}
      if(r.kind==='meta2'&&(r.t||0)>(ST.t||0)){ST.cfg={...ST.cfg,...r.cfg};ST.lastPlayed={...ST.lastPlayed,...r.lastPlayed};if(r.day&&r.day.d===ST.day.d)ST.day.lessons=Math.max(ST.day.lessons,r.day.lessons||0);ST.t=r.t}
    }
    for(const k in ST.cards)if(!seen.has(k))putCard(k);
    for(const k in ST.progress)if(!cseen.has(k))putCourse(k);
    for(const d of new Set(ST.log.map(x=>x.d)))if(!lseen.has(d))putLog(d);
    putMeta();saveLocal();return true;
  }catch(e){db=null;return false}
}
const api={KEY,onChange,mergeState,exportState,parseExport,importText,spreadNew,newer,migrateDone,ST,loadLocal,saveLocal,putCard,putCourse,putMeta,logReview,connect};
if(isNode)module.exports=api;else Object.assign(root,api);
})(typeof globalThis!=='undefined'?globalThis:this);
