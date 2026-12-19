/* Offline + update check for the built app: python3 build.py && node test/offline.cjs */
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const dist=path.resolve(__dirname,'../dist');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const types={'.html':'text/html','.js':'text/javascript','.webmanifest':'application/manifest+json','.png':'image/png','.woff2':'font/woff2'};
let swOverride=null;
const srv=http.createServer((q,s)=>{let f=decodeURIComponent(q.url.split('?')[0]);if(f.endsWith('/'))f+='index.html';
  if(f==='/sw.js'&&swOverride){s.writeHead(200,{'content-type':'text/javascript'});return s.end(swOverride)}
  fs.readFile(dist+f,(e,b)=>{if(e){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});s.end(b)})});
const ok=(c,m)=>{if(!c){console.error('FAIL',m);process.exit(1)}console.log('ok',m)};
(async()=>{
  await new Promise(r=>srv.listen(0,r));const url=`http://localhost:${srv.address().port}/`;
  const b=await chromium.launch();const ctx=await b.newContext();const p=await ctx.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(url);await p.evaluate(()=>navigator.serviceWorker.ready);
  await p.reload();await p.waitForFunction(()=>navigator.serviceWorker.controller);
  ok(await p.evaluate(()=>caches.keys().then(k=>k.length===1)),'one cache after install');
  ok(await p.evaluate(()=>!!document.querySelector('link[rel=manifest]')),'manifest linked');
  // export -> import round trip through the Settings controls
  await p.evaluate(()=>{ST.cards['x|test']={due:1,t:5};ST.log.push({k:'x|test',t:7,ok:true,d:'2026-01-01'});saveLocal()});
  await p.click('#gear');await p.click('#xOut');const text=await p.inputValue('#xText');
  ok(JSON.parse(text).state.cards['x|test'],'export holds cards');
  await p.evaluate(()=>{delete ST.cards['x|test'];ST.log=ST.log.filter(x=>x.k!=='x|test')});
  await p.fill('#xText',text);await p.click('#xPaste');
  ok(/1 move updated, 1 review added/.test(await p.textContent('#xMsg')),'import message: '+await p.textContent('#xMsg'));
  await p.click('#xPaste');ok(/0 moves updated, 0 reviews added/.test(await p.textContent('#xMsg')),'second import is a no-op');
  await p.keyboard.press('Escape');
  // offline
  await ctx.setOffline(true);await p.reload();await sleep(500);
  ok((await p.textContent('#today')).length>5,'home renders offline: '+(await p.textContent('#today')).slice(0,40));
  ok(await p.evaluate(()=>document.fonts.check('600 16px Inter')&&[...document.fonts].some(f=>f.family.includes('Inter')&&f.status==='loaded')),'Inter loaded offline');
  ok(await p.evaluate(()=>!!ST.cards['x|test']),'progress kept offline');
  await p.click('#startBtn').catch(()=>{});await sleep(400);await p.screenshot({path:'/tmp/offline-play.png'});
  // a new deploy shows the update button, and reloads only when tapped
  await ctx.setOffline(false);await p.goto(url);await sleep(300);
  swOverride=fs.readFileSync(dist+'/sw.js','utf8').replace(/const VERSION='[^']+'/,"const VERSION='next'");
  await p.evaluate(()=>navigator.serviceWorker.getRegistration().then(r=>r.update()));
  await p.waitForSelector('#upd:not([hidden])',{timeout:10000});ok(true,'update button shown');
  await Promise.all([p.waitForNavigation(),p.click('#upd')]);
  ok(await p.evaluate(()=>caches.keys()).then(k=>k.length===1&&k[0].endsWith('next')),'new cache active, old one removed');
  ok(errs.length===0,'no page errors '+JSON.stringify(errs));
  await b.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
