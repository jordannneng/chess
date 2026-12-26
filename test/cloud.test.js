const test=require('node:test'),assert=require('node:assert');
const {Cloud,rowsFor,stateFromRows}=require('../app/cloud.js');

/* A small stand-in for Supabase: email + password auth, the docs table and push_docs (newer row wins). */
function fakeSupabase(){
  const rows=new Map();let clock=Date.parse('2026-12-19T00:00:00Z'),tokens=0;const users={};
  let offline=false;
  const res=(status,body)=>({ok:status<300,status,headers:new Map(),text:async()=>body==null?'':JSON.stringify(body)});
  async function fetch(url,opt={}){
    if(offline)throw new TypeError('Failed to fetch');
    const u=new URL(url),body=opt.body?JSON.parse(opt.body):null,h=opt.headers||{};
    assert.strictEqual(h.apikey,'pk');
    const session=email=>{const t='a'+(++tokens);return {access_token:t,refresh_token:'r-'+email,expires_in:3600,user:{id:users[email].id,email}}};
    if(u.pathname==='/auth/v1/signup'){if(users[body.email])return res(422,{msg:'User already registered'});users[body.email]={id:'u-'+body.email,pw:body.password};return res(200,session(body.email))}
    if(u.pathname==='/auth/v1/token'&&u.searchParams.get('grant_type')==='password')return users[body.email]&&users[body.email].pw===body.password?res(200,session(body.email)):res(400,{error_description:'Invalid login credentials'});
    if(u.pathname==='/auth/v1/token')return res(200,session(body.refresh_token.slice(2)));
    if(u.pathname==='/auth/v1/logout')return res(204);
    const uid=users[Object.keys(users)[0]].id; // single user in these tests
    if(u.pathname==='/rest/v1/rpc/push_docs'){clock+=1000;const ts=new Date(clock).toISOString();
      for(const x of body.items){const k=uid+'|'+x.id,o=rows.get(k);if(!o||o.t<x.t)rows.set(k,{...x,updated_at:ts})}return res(204)}
    if(u.pathname==='/rest/v1/docs'){
      const gte=(u.searchParams.get('updated_at')||'').replace('gte.','');const lim=+u.searchParams.get('limit'),off=+(u.searchParams.get('offset')||0);
      const all=[...rows.values()].filter(r=>!gte||r.updated_at>=gte).sort((a,b)=>a.updated_at<b.updated_at?-1:a.updated_at>b.updated_at?1:a.id<b.id?-1:1);
      return res(200,all.slice(off,off+lim).map(r=>({...r})));
    }
    return res(404,{message:'no route '+u.pathname});
  }
  return {fetch,rows,setOffline:v=>{offline=v}};
}
const mem=()=>{const m={};return {getItem:k=>m[k]??null,setItem:(k,v)=>{m[k]=v}}};
const state=()=>({cards:{},log:[],cfg:{newPerDay:1,theme:'dark'},lastPlayed:{},progress:{},day:{d:1,lessons:0},t:0});

test('rows round trip',()=>{
  const s=state();s.cards.a={due:5,t:3};s.progress.sic={done:{l1:1},t:4};s.log.push({k:'a',t:3,ok:true,g:2,d:'x'});s.t=9;
  const back=stateFromRows(rowsFor(s,{all:true,cards:[],courses:[]}));
  assert.deepStrictEqual(back.cards.a,{due:5,t:3});assert.deepStrictEqual(back.progress.sic,{done:{l1:1},t:4});
  assert.strictEqual(back.log[0].k,'a');assert.strictEqual(back.log[0].g,2);assert.strictEqual(back.t,9);
});

test('two devices sync through the server, newer move wins',async()=>{
  const sb=fakeSupabase();const mk=()=>Cloud({url:'https://x.supabase.co',key:'pk',fetch:sb.fetch,storage:mem()});
  const A=mk(),B=mk(),sa=state(),sbs=state();
  sa.cards['sic|1']={due:10,t:100};sa.log.push({k:'sic|1',t:100,ok:true,d:'d'});
  await assert.rejects(A.signIn('j@x','pw123456',sa),/Invalid login/);
  await A.signUp('j@x','pw123456',sa);
  assert.ok(A.status().signedIn);assert.strictEqual(sb.rows.size,3);
  sbs.cards['sic|1']={due:1,t:50};sbs.cards['sco|2']={due:2,t:60};
  await assert.rejects(B.signIn('j@x','wrong',sbs),/Invalid login/);await B.signIn('j@x','pw123456',sbs);
  assert.strictEqual(sbs.cards['sic|1'].due,10,'B picks up the newer review from A');
  assert.strictEqual(sbs.log.length,1);
  await A.sync(sa);assert.ok(sa.cards['sco|2'],'A gets B\'s card');
  assert.strictEqual(sa.cards['sic|1'].due,10,'A\'s newer card was not overwritten by B\'s older one');
});

test('offline changes wait in the outbox',async()=>{
  const sb=fakeSupabase();const A=Cloud({url:'https://x.supabase.co',key:'pk',fetch:sb.fetch,storage:mem()});const s=state();
  await A.signUp('j@x','pw123456',s);
  sb.setOffline(true);
  s.cards.k={due:3,t:200};A.mark('card','k');s.log.push({k:'k',t:200,ok:false,d:'d'});
  await assert.rejects(A.sync(s));assert.ok(A.status().pending);assert.match(A.status().error,/fetch/);
  sb.setOffline(false);await A.sync(s);
  assert.ok(!A.status().pending);assert.strictEqual(sb.rows.get('u-j@x|c:k').body.c.due,3);
  assert.ok(sb.rows.has('u-j@x|l:200:k'));assert.ok(s.log.every(x=>x.s));
});

test('paging pulls more than one page',async()=>{
  const sb=fakeSupabase();const A=Cloud({url:'https://x.supabase.co',key:'pk',fetch:sb.fetch,storage:mem()}),B=Cloud({url:'https://x.supabase.co',key:'pk',fetch:sb.fetch,storage:mem()});
  const s=state();for(let i=0;i<2300;i++)s.cards['c|'+i]={due:i,t:i+1};
  await A.signUp('j@x','pw123456',s);
  const t=state();await B.signIn('j@x','pw123456',t);
  assert.strictEqual(Object.keys(t.cards).length,2300);
});

test('sign up with email confirmation on asks to confirm first',async()=>{
  const f=async()=>({ok:true,status:200,headers:new Map(),text:async()=>JSON.stringify({id:'u',email:'j@x',confirmation_sent_at:'now'})});
  const A=Cloud({url:'https://x.supabase.co',key:'pk',fetch:f,storage:mem()});
  await assert.rejects(A.signUp('j@x','pw123456',state()),/confirmation link/);assert.ok(!A.status().signedIn);
});

test('a miss from a Lichess game keeps its game id when it syncs',()=>{
  const st={cards:{},progress:{},cfg:{},lastPlayed:{},day:{},t:1,log:[{k:'x',t:5,ok:false,g:1,d:'d',game:'abc'},{k:'y',t:6,ok:true,g:3,d:'d'}]};
  const back=stateFromRows(rowsFor(st,{cards:[],courses:[]}));
  assert.strictEqual(back.log[0].game,'abc');assert.ok(!('game' in back.log[1]));
});
