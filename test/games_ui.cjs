/* Lichess games in the app, against a stand-in Lichess: python3 build.py && node test/games_ui.cjs [screenshot folder] */
const {chromium}=require('playwright');const path=require('path');
const file='file://'+path.resolve(__dirname,'../dist/index.html'),shots=process.argv[2];
const ok=(c,m)=>{if(!c){console.error('FAIL',m);process.exit(1)}console.log('ok',m)};
const H=36e5,now=Date.now();
const game=(id,ago,moves,side='white',o={})=>({id,variant:'standard',speed:'rapid',status:'resign',createdAt:now-ago,lastMoveAt:now-ago+6e5,moves,
  players:{[side]:{user:{name:'Tester',id:'tester'}},[side==='white'?'black':'white']:{user:{name:'Opp',id:'opp'}}},...o});
const MISS='e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nc3 Bb4';
let list=[game('missed01',5*H,MISS),game('bullet01',4*H,MISS,'white',{speed:'bullet'}),
  ...[1,2,3].map(i=>game('reply00'+i,(10+i)*H,'e4 c5 Nf3 d6 h4 Nf6','black')),game('other001',30*H,'d4 d5 c4')],calls=[],status=200;
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1200,height:900},deviceScaleFactor:2});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await ctx.route('https://lichess.org/**',r=>{const u=new URL(r.request().url());calls.push(u);const since=+(u.searchParams.get('since')||0);
  r.fulfill({status,contentType:'application/x-ndjson',headers:{'access-control-allow-origin':'*'},body:list.filter(g=>g.createdAt>=since).map(g=>JSON.stringify(g)).join('\n')})});
await p.goto(file);await p.waitForTimeout(300);
ok(calls.length===0,'no username, nothing asked of Lichess');
/* the Scotch learned ten days ago, everything next due far off */
const key=await p.evaluate(()=>{const c=COURSES.find(c=>c.id==='scotch'),t0=Date.now()-10*864e5,done={};
  for(const m of c.modules)for(const l of m.lessons){done[l.id]={t:t0,lines:l.lines};for(const x of lessonPositions(c,m,l)){ST.cards[x.key]={...grade(newCard(t0),3,t0).card,state:2,ls:0,s:30,due:Date.now()+20*864e5,t:1};ST.log.push({k:x.key,t:t0,g:3,ok:true,d:'d'})}}
  ST.progress[c.id]={done,t:1};ST.cfg.newPerDay=0;saveLocal();goHome();
  const g=new Chess();'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6'.split(' ').forEach(s=>g.move(s));return cardKey('scotch',g)});
await p.click('#gear');await p.fill('#gUser','tester');await p.press('#gUser','Enter');
await p.waitForFunction(()=>/new game/.test(document.getElementById('gMsg').textContent),null,{timeout:20000});
ok(await p.isVisible('#settings'),'Enter in the username box keeps Settings open');
ok(/^5 new games/.test(await p.textContent('#gMsg')),'bullet left out');
if(shots)await p.screenshot({path:shots+'/settings.png'});
await p.keyboard.press('Escape');
const c=await p.evaluate(k=>({c:ST.cards[k],log:ST.log.filter(x=>x.k===k).pop(),n:ST.log.filter(x=>x.game).length}),key);
ok(c.c.state===3&&c.c.due<now&&c.c.gm.san==='Nc3'&&c.c.miss===1,'the missed move is due now');
ok(c.log.g===1&&c.log.game==='missed01'&&c.n===1,'one Again in the review log, tied to the game');
ok(/^1/.test(await p.textContent('#today .big')),'one move to review on Home');
ok(/1 missed move to review/.test(await p.textContent('#gamesRow')),'Home says it came from a game');
if(shots)await p.screenshot({path:shots+'/home.png'});
await p.click('#gamesRow button');const txt=(await p.innerText('#v-games')).replace(/\n+/g,' | ');
ok(/5\.Nc3 instead of Nxc6/.test(txt),'the page lists the miss: '+txt.slice(0,400));
ok(/3\.h4 \| 3 games/.test(txt),'and the reply that keeps coming up');
ok(await p.getAttribute('#v-games .glist a','href')==='https://lichess.org/missed01#9','links to the move in the game');
if(shots){await p.screenshot({path:shots+'/games.png'});await p.setViewportSize({width:390,height:844});await p.screenshot({path:shots+'/games-phone.png'});await p.setViewportSize({width:1200,height:900})}
/* checking again: only newer games, and the same miss never counts twice */
await p.click('#v-games [data-a=check]');await p.waitForFunction(()=>GAMES.msg==='No new games.');
ok(+calls[calls.length-1].searchParams.get('since')===now-5*H+1,'asks only for newer games');
ok(await p.evaluate(()=>ST.log.filter(x=>x.game).length)===1,'the same miss is not counted again');
status=429;await p.click('#v-games [data-a=check]');await p.waitForFunction(()=>/pause/.test(GAMES.msg));ok(/missed01|Nc3/.test(await p.innerText('#v-games')),'a Lichess error keeps the games it had');status=200;
/* mid-review, a new miss waits until the review is over */
list.push(game('missed02',1*H,'e4 e5 Nf3 Nf6 h3 Nc6'));
await p.click('#v-games [data-a=home]');await p.click('#startBtn');await p.waitForFunction(()=>rv&&rv.waiting);
const at=ply=>p.waitForFunction(i=>rv&&rv.waiting&&rv.ply===i,ply,{timeout:8000}),play=()=>p.evaluate(()=>boardCtl.play(rv.r.mv[rv.ply]));
ok(!/game/.test(await p.innerText('#rNote')),'no note on the moves you got right');
for(const i of [0,2,4,6]){await at(i);await play()}
await at(8);ok(/wrong in a game yesterday|wrong in a game today/.test(await p.innerText('#rNote'))&&!/Nc3/.test(await p.innerText('#rNote')),'the review says you missed this one in a game, without giving it away');
ok(await p.evaluate(()=>rv.r.stops.join()==='8'&&rv.r.mv.length===rv.r.line.mv.length),'the missed move is the one being asked, in a line played to its end');
if(shots)await p.screenshot({path:shots+'/review.png'});
const end=await p.evaluate(()=>rv.r.mv.length);for(let i=8;i<end;i+=2){await at(i);await play()}await p.waitForFunction(()=>rv.ended);
ok(/In the game you played 5\.Nc3/.test(await p.innerText('#rNote')),'afterwards it shows what you played');
ok(await p.evaluate(k=>!ST.cards[k].gm&&!ST.cards[k].miss,key),'a right answer clears it');
await p.evaluate(()=>checkGames());ok(await p.evaluate(()=>ST.log.filter(x=>x.game).length)===1,'nothing changes under a review in progress');
await p.click('#panel [data-r=stop]');await p.click('#panel [data-r=home]');
ok(await p.evaluate(()=>ST.log.filter(x=>x.game).length)===2,'a game miss found mid-review is marked when you are back on Home');
await p.reload();await p.waitForFunction(()=>GAMES.walks.length>0,null,{timeout:20000});ok(true,'games are still there after a reload');
ok(!errs.length,'no page errors '+JSON.stringify(errs));await b.close()})().catch(e=>{console.error(e);process.exit(1)});
