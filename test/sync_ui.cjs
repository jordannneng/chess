/* Two "devices" sign in through the Settings dialog and sync through a stand-in Supabase.
   python3 build.py && node test/sync_ui.cjs */
const {chromium}=require('playwright');const path=require('path');
const file='file://'+path.resolve(__dirname,'../dist/index.html');
const ok=(c,m)=>{if(!c){console.error('FAIL',m);process.exit(1)}console.log('ok',m)};
const rows=new Map();let acct=null;let clock=Date.parse('2026-12-19T00:00:00Z');
async function fake(route){
  const r=route.request(),u=new URL(r.url()),body=r.postData()?JSON.parse(r.postData()):null;
  const json=(s,b)=>route.fulfill({status:s,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:b==null?'':JSON.stringify(b)});
  if(r.method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}});
  const sess={access_token:'a',refresh_token:'r',expires_in:3600,user:{id:'u1',email:body&&body.email}};
  if(u.pathname==='/auth/v1/signup'){if(acct)return json(422,{msg:'User already registered'});acct=body;return json(200,sess)}
  if(u.pathname==='/auth/v1/token')return acct&&body.password===acct.password?json(200,sess):json(400,{error_description:'Invalid login credentials'});
  if(u.pathname==='/rest/v1/rpc/push_docs'){clock+=1000;for(const x of body.items){const o=rows.get(x.id);if(!o||o.t<x.t)rows.set(x.id,{...x,updated_at:new Date(clock).toISOString()})}return json(204)}
  if(u.pathname==='/rest/v1/docs'){const g=(u.searchParams.get('updated_at')||'').replace('gte.','');return json(200,[...rows.values()].filter(x=>!g||x.updated_at>=g).sort((a,b)=>a.updated_at<b.updated_at?-1:1).slice(0,1000))}
  return json(404,{});
}
async function device(b){const ctx=await b.newContext();const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await ctx.route('https://livszjsfkfrxyogyjdfv.supabase.co/**',fake);await p.goto(file);await p.waitForTimeout(300);p.errs=errs;return p}
async function signIn(p,pw,btn='#cIn'){await p.click('#gear');await p.fill('#cEmail','me@example.com');await p.fill('#cPass',pw);await p.click(btn);await p.waitForTimeout(500)}
(async()=>{
  const b=await chromium.launch();
  const A=await device(b);
  ok(/Sign in under Settings/.test(await A.textContent('#foot')),'signed-out footer');
  await A.evaluate(()=>{ST.cards['sicilian|test']={due:1,state:2,t:Date.now()};putCard('sicilian|test');logReview('sicilian|test',true,Date.now());saveLocal()});
  await signIn(A,'secret123');ok(/Wrong email or password/.test(await A.textContent('#cMsg')),'sign in before an account exists is refused');
  await A.click('#cUp');await A.waitForTimeout(500);
  ok(/Signed in as me@example.com/.test(await A.textContent('#cWho')),'A signed in');
  ok(rows.has('c:sicilian|test')&&[...rows.keys()].some(k=>k.startsWith('l:')),'A pushed its card and review');
  await A.screenshot({path:'/tmp/sync-signed-in.png'});
  const B=await device(b);await signIn(B,'secret123');
  ok(await B.evaluate(()=>!!ST.cards['sicilian|test']&&ST.log.some(x=>x.k==='sicilian|test')),'B pulled A\'s card and review');
  // change on B reaches A
  await B.keyboard.press('Escape');
  await B.evaluate(()=>{ST.cards['scotch|b']={due:2,state:2,t:Date.now()};putCard('scotch|b');saveLocal()});
  await B.waitForTimeout(4600);ok(rows.has('c:scotch|b'),'B pushed its change by itself');
  await A.click('#cNow');await A.waitForTimeout(400);ok(await A.evaluate(()=>!!ST.cards['scotch|b']),'A got B\'s change');
  await A.click('#cOut');await A.waitForTimeout(200);ok(!(await A.isHidden('#syncOut'))&&await A.evaluate(()=>!!ST.cards['scotch|b']),'sign out keeps local progress');
  ok(!A.errs.length&&!B.errs.length,'no page errors '+JSON.stringify([A.errs,B.errs]));
  await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
