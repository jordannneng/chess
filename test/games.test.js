const test=require('node:test'),assert=require('node:assert');
const G=require('../app/games.js');
const S=require('../app/sched.js');
const COURSES=require('../vendor/courses.json'),ALTS=require('../vendor/alts.json');
const book=G.makeBook(COURSES);
const DAY=864e5,T=new Date(2026,11,20,18).getTime();
const walk=(side,m)=>G.walkGame(book,ALTS,{id:'g',t:T,side,m});
const pick=(r,...ks)=>Object.fromEntries(ks.map(k=>[k,r[k]]));

/* ---------- following a game through a course ---------- */
test('you left first: gives the move you played, the course move and its card',()=>{
  const r=walk('w','e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nc3 Bb4');
  assert.deepStrictEqual(pick(r,'course','kind','ply','san','want'),{course:'scotch',kind:'you',ply:8,san:'Nc3',want:['Nxc6']});
  assert.match(r.key,/^scotch\|/);assert.ok(!r.keys.includes(r.key));
});
test('opponent left first: nothing about you, just their move',()=>{
  const r=walk('b','e4 c5 Nf3 d6 h4 Nf6 Nc3 g6');
  assert.deepStrictEqual(pick(r,'course','kind','ply','san'),{course:'sicilian-najdorf',kind:'them',ply:4,san:'h4'});
  assert.strictEqual(r.key,undefined);assert.strictEqual(r.keys.length,2,'1...c5 and 2...d6 were yours and right');
});
test('early sidelines 2...Bc5 and 2...Qf6 are in the Scotch course',()=>{
  assert.deepStrictEqual(pick(walk('w','e4 e5 Nf3 Bc5 Bc4 Nc6'),'course','kind','san','want'),{course:'scotch',kind:'you',san:'Bc4',want:['Nxe5']});
  assert.deepStrictEqual(pick(walk('w','e4 e5 Nf3 Qf6 Nc3 c6 Bc4 d6'),'course','kind','san','want'),{course:'scotch',kind:'you',san:'Bc4',want:['d4']});
});
test('playing a whole line is the end of the course, not a mistake',()=>{
  assert.strictEqual(walk('w','e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Qh4 Nc3 Bb4 Be2 Bxc3+ bxc3 Qxe4 O-O d6 Re1').kind,'end');
});
test('a game that stops inside the course is not a mistake',()=>{assert.strictEqual(walk('w','e4 e5 Nf3 Nc6').kind,'end')});
test('choosing another opening is not a mistake',()=>{
  for(const [s,m] of [['w','d4 d5 c4'],['w','e4 c5 Nf3 d6'],['w','e4 e5 Nf3 Nc6 Bc4 Bc5'],['w','e4 e5 f4 exf4'],['b','d4 Nf6 c4 e6'],['b','e4 e5 Nf3 Nc6']])
    assert.strictEqual(walk(s,m),null,s+' '+m);
});
test('a playable alternative is not a mistake',()=>{
  const fen4=Object.keys(ALTS);let hit=null;const {Chess}=require('../vendor/chess.js');
  for(const c of COURSES)for(const m of c.modules)for(const l of m.lessons)for(const line of l.lines){const g=new Chess(),mv=line.split(' ');
    mv.forEach((san,i)=>{if(!hit&&i>6&&g.turn()===c.side){const f=g.fen().split(' ').slice(0,4).join(' ');
      for(const a of ALTS[f]||[]){const r=walk(c.side,mv.slice(0,i).concat(a[0]).join(' '));if(r&&r.kind!=='end'){hit=r;break}}}g.move(san)})}
  assert.ok(hit,'found an alternative to try');assert.strictEqual(hit.kind,'alt');
});
test('another move order into a course position carries on from there',()=>{
  // 5...g6 6.Nc3 in the course; here Black gets ...d6 in before White reaches the usual setup
  const r=walk('b','e4 c5 Nf3 d6 d4 cxd4 Nxd4 a6 Nc3 Nf6 Be2 e5 Nb3 Be7');
  assert.strictEqual(r.kind,'end');assert.ok(r.keys.length>=5);
});

/* ---------- what counts against a card ---------- */
const miss=(id,t,m='e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nc3 Bb4')=>({id,t,end:t+6e5,side:'w',m,sp:'rapid',url:''});
const card=last=>({...S.grade(S.newCard(last),3,last).card,state:2,ls:0,due:last+30*DAY,s:20,sd:30});
const state=(last)=>{const k=walk('w',miss('x',T).m).key;return {k,st:{cards:{[k]:{...card(last),t:last}},log:[{k,t:last,g:3,ok:true}],progress:{}}}};
const found=(st,games)=>G.findMisses(st,G.walkAll(book,ALTS,games));
test('a miss counts against a card learned before the game',()=>{
  const {k,st}=state(T-3*DAY);const r=found(st,[miss('a',T)]);
  assert.deepStrictEqual(r.map(x=>pick(x,'key','san','id','t')),[{key:k,san:'Nc3',id:'a',t:T+6e5}]);
});
test('no miss for a move you had not learned, or learned after the game',()=>{
  assert.deepStrictEqual(found({cards:{},log:[],progress:{}},[miss('a',T)]),[]);
  const {st}=state(T+DAY);assert.deepStrictEqual(found(st,[miss('a',T)]),[]);
});
test('no miss for a move the line gained later that has not been shown yet',()=>{
  const {k,st}=state(T-3*DAY);st.cards[k].intro=1;assert.deepStrictEqual(found(st,[miss('a',T)]),[]);
});
test('no miss when you already reviewed the move after the game',()=>{
  const {k,st}=state(T-3*DAY);st.log.push({k,t:T+DAY,g:3,ok:true});st.cards[k].last=T+DAY;
  assert.deepStrictEqual(found(st,[miss('a',T)]),[]);
});
test('two games with the same miss count in the order they were played',()=>{
  const {st}=state(T-3*DAY);assert.deepStrictEqual(found(st,[miss('b',T+DAY),miss('a',T)]).map(x=>x.id),['a','b']);
});

/* ---------- replies worth adding ---------- */
test('a reply your opponents keep playing is listed once it turns up three times',()=>{
  const g=(id,m)=>({id,t:T,end:T,side:'b',m});
  const ws=G.walkAll(book,ALTS,[g('1','e4 c5 Nf3 d6 h4 Nf6'),g('2','e4 c5 Nf3 d6 h4 a6'),g('3','e4 c5 Nf3 d6 h4 g6'),g('4','e4 c5 Nf3 d6 a3 g6')]);
  const r=G.replies(ws,3);assert.strictEqual(r.length,1);
  assert.deepStrictEqual(pick(r[0],'san','n','line'),{san:'h4',n:3,line:['e4','c5','Nf3','d6']});
});

/* ---------- your own frequencies ---------- */
test('your own games pull a position\'s share away from the Lichess average, more so with more games',()=>{
  const g=i=>({id:'g'+i,t:T+i,end:T+i,side:'w',m:'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4'});
  const key=walk('w','e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4').keys[3];
  const few=G.personalShares(G.walkAll(book,ALTS,[g(1)]),{[key]:.1}),many=G.personalShares(G.walkAll(book,ALTS,Array.from({length:50},(_,i)=>g(i))),{[key]:.1});
  assert.ok(few(key)>.1&&few(key)<.15);assert.ok(Math.abs(many(key)-.55)<1e-9);
  assert.strictEqual(G.personalShares([],{[key]:.1})(key),.1,'no games, no change');
  assert.strictEqual(many('scotch|nowhere'),undefined);
});

/* ---------- talking to lichess ---------- */
const row=o=>({id:'abcd1234',variant:'standard',speed:'rapid',status:'mate',createdAt:T,lastMoveAt:T+6e5,players:{white:{user:{name:'Me',id:'me'},rating:1400},black:{user:{name:'Opp',id:'opp'},rating:1390}},moves:'e4 e5 Nf3',...o});
test('reads games and which side you had; drops bullet, variants and games without moves',()=>{
  const text=[row(),row({id:'b',speed:'bullet'}),row({id:'c',variant:'chess960'}),row({id:'d',moves:''}),row({id:'e',players:{white:{user:{name:'Opp',id:'opp'}},black:{user:{name:'Me',id:'me'}}}})].map(x=>JSON.stringify(x)).join('\n')+'\n';
  const r=G.parseGames(text,'ME');
  assert.deepStrictEqual(r.map(x=>[x.id,x.side,x.opp]),[['abcd1234','w','Opp'],['e','b','Opp']]);
  assert.strictEqual(r[0].end,T+6e5);
});
test('keeps only the opening of a long game',()=>{
  const r=G.parseGames(JSON.stringify(row({moves:Array(120).fill('Nf3').join(' ')})),'me');assert.strictEqual(r[0].m.split(' ').length,40);
});
const mem=()=>{const o={};return {getItem:k=>o[k]??null,setItem:(k,v)=>{o[k]=v}}};
const reply=(status,text)=>({ok:status<400,status,text:async()=>text});
test('asks for blitz, rapid and classical, and next time only for newer games',async()=>{
  const urls=[];const L=G.Lichess({fetch:async u=>{urls.push(new URL(u));return reply(200,JSON.stringify(row()))},storage:mem(),now:()=>T+DAY});
  assert.strictEqual((await L.check('me')).added,1);assert.strictEqual((await L.check('me')).added,0,'same game again is not new');
  assert.strictEqual(urls[0].pathname,'/api/games/user/me');assert.strictEqual(urls[0].searchParams.get('perfType'),'blitz,rapid,classical');
  assert.strictEqual(urls[0].searchParams.get('since'),null);assert.strictEqual(+urls[1].searchParams.get('since'),T+1);
  assert.strictEqual(L.games().length,1);
});
test('another username starts over',async()=>{
  const L=G.Lichess({fetch:async u=>reply(200,u.includes('/me?')?JSON.stringify(row()):''),storage:mem(),now:()=>T});
  await L.check('me');await L.check('opp');assert.strictEqual(L.games().length,0);
});
test('says what went wrong in plain words and keeps the games it had',async()=>{
  let st=200;const L=G.Lichess({fetch:async()=>{if(st===0)throw new TypeError('Failed to fetch');return reply(st,st===200?JSON.stringify(row()):'')},storage:mem(),now:()=>T});
  await L.check('me');
  st=404;await assert.rejects(L.check('me'),/No Lichess account called me/);
  st=429;await assert.rejects(L.check('me'),/minute/);
  st=0;await assert.rejects(L.check('me'),/offline/i);
  assert.strictEqual(L.games().length,1);
});
test('spreading the work over slices gives the same answer',async()=>{
  const b=await G.inSlices(G.bookSteps(COURSES));assert.deepStrictEqual(b,book);
  const gs=[miss('a',T)];assert.deepStrictEqual(await G.inSlices(G.walkSteps(b,ALTS,gs,new Map())),G.walkAll(book,ALTS,gs));
});
test('a miss you have reviewed since is still listed, but no longer counts',()=>{
  const {k,st}=state(T-3*DAY);st.log.push({k,t:T+DAY,g:3,ok:true});st.cards[k].last=T+DAY;
  assert.deepStrictEqual(G.learnedMisses(st,G.walkAll(book,ALTS,[miss('a',T)])).map(x=>[x.id,x.counts]),[['a',false]]);
});
/* ---------- marking ---------- */
test('marking a miss sends the card back to relearning, due at once, and says which game',()=>{
  const {k,st}=state(T-3*DAY);const m=found(st,[miss('a',T)])[0];
  const c=G.missedCard(st.cards[k],m,.9,T+DAY);
  assert.strictEqual(c.state,3);assert.ok(c.due<T+DAY);assert.strictEqual(c.last,T+6e5);assert.strictEqual(c.lapses,1);
  assert.deepStrictEqual(c.gm,{id:'a',san:'Nc3',t:T+6e5,side:'w'});assert.strictEqual(c.t,T+DAY);
  st.cards[k]=c;assert.deepStrictEqual(found(st,[miss('a',T)]),[],'the same game never counts twice');
  assert.strictEqual(S.grade(c,3,T+DAY).card.gm,undefined,'the note goes once you have reviewed the move');
});
