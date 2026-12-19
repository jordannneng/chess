const test=require('node:test'),assert=require('node:assert');
const {Cloud,rowsFor,stateFromRows}=require('../app/cloud.js');

/* A small stand-in for Supabase: email code auth, the docs table and push_docs (newer row wins). */
function fakeSupabase(){
  const rows=new Map();let clock=Date.parse('2026-12-19T00:00:00Z'),tokens=0;const users={};
  let offline=false;
  const res=(status,body)=>({ok:status<300,status,headers:new Map(),text:async()=>body==null?'':JSON.stringify(body)});
  async function fetch(url,opt={}){
    if(offline)throw new TypeError('Failed to fetch');
    const u=new URL(url),body=opt.body?JSON.parse(opt.body):null,h=opt.headers||{};
    assert.strictEqual(h.apikey,'pk');
    if(u.pathname==='/auth/v1/otp'){users[body.email]=users[body.email]||'u-'+body.email;return res(200,{})}
    const session=email=>{const t='a'+(++tokens);return {access_token:t,refresh_token:'r-'+email,expires_in:3600,user:{id:users[email],email}}};
    if(u.pathname==='/auth/v1/verify')return body.token==='123456'?res(200,session(body.email)):res(403,{msg:'Token has expired or is invalid'});
    if(u.pathname==='/auth/v1/token')return res(200,session(body.refresh_token.slice(2)));
    if(u.pathname==='/auth/v1/logout')return res(204);
    const uid=users[Object.keys(users).find(e=>h.authorization)]; // single user in these tests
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
  const s=state();s.cards.a={due:5,t:3};s.progress.sic={done:{l1:1},t:4};s.log.push({k:'a',t:3,ok:true,d:'x'});s.t=9;
  const back=stateFromRows(rowsFor(s,{all:true,cards:[],courses:[]}));
  assert.deepStrictEqual(back.cards.a,{due:5,t:3});assert.deepStrictEqual(back.progress.sic,{done:{l1:1},t:4});
  assert.strictEqual(back.log[0].k,'a');assert.strictEqual(back.t,9);
});

test('two devices sync through the server, newer move wins',async()=>{
  const sb=fakeSupabase();const mk=()=>Cloud({url:'https://x.supabase.co',key:'pk',fetch:sb.fetch,storage:mem()});
  const A=mk(),B=mk(),sa=state(),sbs=state();
  sa.cards['sic|1']={due:10,t:100};sa.log.push({k:'sic|1',t:100,ok:true,d:'d'});
  await A.sendCode('j@x');await assert.rejects(A.verify('000000',sa),/invalid/);
  await A.verify('123456',sa);
  assert.ok(A.status().signedIn);assert.strictEqual(sb.rows.size,3);
  sbs.cards['sic|1']={due:1,t:50};sbs.cards['sco|2']={due:2,t:60};
  await B.sendCode('j@x');await B.verify('123456',sbs);
  assert.strictEqual(sbs.cards['sic|1'].due,10,'B picks up the newer review from A');
  assert.strictEqual(sbs.log.length,1);
  await A.sync(sa);assert.ok(sa.cards['sco|2'],'A gets B\'s card');
  assert.strictEqual(sa.cards['sic|1'].due,10,'A\'s newer card was not overwritten by B\'s older one');
});

test('offline changes wait in the outbox',async()=>{
  const sb=fakeSupabase();const A=Cloud({url:'https://x.supabase.co',key:'pk',fetch:sb.fetch,storage:mem()});const s=state();
  await A.sendCode('j@x');await A.verify('123456',s);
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
  await A.sendCode('j@x');await A.verify('123456',s);
  const t=state();await B.sendCode('j@x');await B.verify('123456',t);
  assert.strictEqual(Object.keys(t.cards).length,2300);
});
