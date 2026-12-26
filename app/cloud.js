/* Cloud sync through Supabase: sign in with email and password, then pull other devices' changes
   and push this device's. Works offline: changes wait in an outbox until the next sync.
   The server keeps whichever copy of a row is newer (push_docs), so devices can't undo each other. */
(function(root){
const isNode=typeof module!=='undefined'&&module.exports;
const store=isNode?require('./store.js'):root;
const SKEY='opening-trainer-cloud';

/* ---------- rows <-> state (pure) ---------- */
const rowId={card:k=>'c:'+k,course:k=>'p:'+k,meta:()=>'meta',log:x=>'l:'+x.t+':'+x.k};
function rowsFor(st,out){
  const rows=[];
  const all=out.all;
  for(const k of all?Object.keys(st.cards):out.cards){const c=st.cards[k];if(c)rows.push({id:rowId.card(k),kind:'card',t:c.t||0,body:{k,c}})}
  for(const k of all?Object.keys(st.progress):out.courses){const p=st.progress[k];if(p)rows.push({id:rowId.course(k),kind:'course',t:p.t||0,body:{id:k,p}})}
  if(all||out.meta)rows.push({id:'meta',kind:'meta',t:st.t||0,body:{cfg:st.cfg,lastPlayed:st.lastPlayed,day:st.day}});
  for(const x of st.log)if(all||!x.s)rows.push({id:rowId.log(x),kind:'log',t:x.t,body:{k:x.k,t:x.t,ok:x.ok,...(x.g&&{g:x.g}),...(x.game&&{game:x.game}),d:x.d}});
  return rows;
}
function stateFromRows(rows){
  const s={cards:{},progress:{},log:[],cfg:{},lastPlayed:{},t:0,day:null};
  for(const r of rows){const b=r.body||{};
    if(r.kind==='card'&&b.k&&b.c)s.cards[b.k]={...b.c,t:r.t};
    else if(r.kind==='course'&&b.id&&b.p)s.progress[b.id]={...b.p,t:r.t};
    else if(r.kind==='log'&&b.k)s.log.push({...b,s:1});
    else if(r.kind==='meta'){s.cfg=b.cfg||{};s.lastPlayed=b.lastPlayed||{};s.day=b.day||null;s.t=r.t}}
  return s;
}
const emptyOut=()=>({cards:[],courses:[],meta:false,all:false});
function addOut(out,kind,id){
  if(kind==='all')out.all=true;
  else if(kind==='card'&&!out.cards.includes(id))out.cards.push(id);
  else if(kind==='course'&&!out.courses.includes(id))out.courses.push(id);
  else if(kind==='meta')out.meta=true;
}

/* ---------- client ---------- */
function Cloud({url,key,fetch:f,storage,now}){
  const F=f||root.fetch.bind(root),S=storage||root.localStorage,NOW=now||Date.now;
  let me={};try{me=JSON.parse(S.getItem(SKEY)||'{}')||{}}catch(e){}
  me.out=me.out||emptyOut();
  const save=()=>{try{S.setItem(SKEY,JSON.stringify(me))}catch(e){}};
  const listeners=[];const emit=()=>listeners.forEach(fn=>{try{fn(status())}catch(e){}});
  let busy=null,lastErr='';
  function status(){return {signedIn:!!me.refresh,email:me.email||'',last:me.last||0,pending:!!(me.out.all||me.out.cards.length||me.out.courses.length||me.out.meta),error:lastErr,busy:!!busy}}
  async function call(path,opt={},auth){
    const h={apikey:key,'content-type':'application/json',...(opt.headers||{})};
    if(auth)h.authorization='Bearer '+me.access;
    const r=await F(url+path,{...opt,headers:h});
    const text=await r.text();let body=null;try{body=text?JSON.parse(text):null}catch(e){body=text}
    if(!r.ok){const e=new Error((body&&(body.msg||body.message||body.error_description||body.error))||('HTTP '+r.status));e.status=r.status;throw e}
    return {body,headers:r.headers};
  }
  function keep(b){me.access=b.access_token;me.refresh=b.refresh_token;me.exp=NOW()+((b.expires_in||3600)-60)*1000;me.uid=b.user&&b.user.id||me.uid;if(b.user&&b.user.email)me.email=b.user.email;save()}
  async function token(){
    if(me.access&&NOW()<me.exp)return;
    if(!me.refresh)throw new Error('Not signed in');
    try{keep((await call('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:JSON.stringify({refresh_token:me.refresh})})).body)}
    catch(e){if(e.status===400||e.status===401){signOutLocal();throw new Error('Signed out. Sign in again to keep syncing.')}throw e}
  }
  async function started(st){me.cursor=null;me.out={...emptyOut(),all:true};save();emit();return sync(st)}
  async function signIn(email,password,st){
    keep((await call('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email,password})})).body);me.email=email;return started(st);
  }
  async function signUp(email,password,st){
    const {body}=await call('/auth/v1/signup',{method:'POST',body:JSON.stringify({email,password})});
    if(!body||!body.access_token){const e=new Error('Account made. Click the confirmation link Supabase emailed you, then sign in here.');e.confirm=true;throw e}
    keep(body);me.email=email;return started(st);
  }
  function signOutLocal(){const keepOut=me.out;me={out:keepOut};save();emit()}
  async function signOut(){try{if(me.access)await call('/auth/v1/logout',{method:'POST'},true)}catch(e){}signOutLocal()}
  function mark(kind,id){addOut(me.out,kind,id);save()}
  async function pull(st){
    const rows=[];let cursor=me.cursor,skip=0;
    for(let page=0;page<500;page++){
      const q='/rest/v1/docs?select=id,kind,body,t,updated_at&order=updated_at.asc,id.asc&limit=1000'+(cursor?'&updated_at=gte.'+encodeURIComponent(cursor):'')+(skip?'&offset='+skip:'');
      const {body}=await call(q,{},true);
      rows.push(...body);
      if(body.length<1000)break;
      const next=body[body.length-1].updated_at;
      if(next===cursor)skip+=1000;else{cursor=next;skip=0}
    }
    if(!rows.length)return {cards:0,log:0,rows:0};
    const src=stateFromRows(rows);
    const n=store.mergeState(st,src);
    /* remote log rows are already on the server */
    const remote=new Set(src.log.map(x=>x.k+'|'+x.t));for(const x of st.log)if(remote.has(x.k+'|'+x.t))x.s=1;
    const maxU=rows.reduce((a,r)=>r.updated_at>a?r.updated_at:a,me.cursor||'');
    /* step back a little so rows committed out of order are fetched again next time; merging is idempotent */
    me.cursor=new Date(Date.parse(maxU)-60000).toISOString();
    return {...n,rows:rows.length};
  }
  async function push(st){
    const out=me.out;me.out=emptyOut();
    const rows=rowsFor(st,out);
    try{
      for(let i=0;i<rows.length;i+=500)await call('/rest/v1/rpc/push_docs',{method:'POST',body:JSON.stringify({items:rows.slice(i,i+500)})},true);
    }catch(e){for(const k of out.cards)addOut(me.out,'card',k);for(const k of out.courses)addOut(me.out,'course',k);if(out.meta)me.out.meta=true;if(out.all)me.out.all=true;throw e}
    const pushed=new Set(rows.filter(r=>r.kind==='log').map(r=>r.id));for(const x of st.log)if(pushed.has(rowId.log(x)))x.s=1;
    return rows.length;
  }
  function sync(st){
    if(!me.refresh)return Promise.resolve(null);
    if(busy)return busy.then(()=>sync(st));
    busy=(async()=>{
      try{await token();const got=await pull(st);const sent=await push(st);me.last=NOW();lastErr='';save();return {got,sent}}
      catch(e){lastErr=e.message||String(e);throw e}
      finally{busy=null;save();emit()}
    })();
    emit();return busy;
  }
  return {status,signIn,signUp,signOut,sync,mark,onStatus:fn=>listeners.push(fn)};
}
const api={Cloud,rowsFor,stateFromRows,SKEY};
if(isNode)module.exports=api;else Object.assign(root,api);
})(typeof globalThis!=='undefined'?globalThis:this);
