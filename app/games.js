/* Your Lichess games: fetch them, follow each one through the courses, and find where someone left. */
(function(root){
const isNode=typeof module!=='undefined'&&module.exports;
const Chess=root.Chess||require('../vendor/chess.js').Chess;
const C=isNode?require('./course.js'):root,S=isNode?require('./sched.js'):root;
/* Your moves that pick the opening. Playing something else here is a choice, not a mistake, so the game isn't counted. */
const ENTRY={'sicilian-najdorf':'e4 c5','scotch':'e4 e5 Nf3 Nc6 d4'};
const REJOIN=10;   /* plies to look ahead for a different move order back into the course */
const KEEP=40;     /* plies kept from each game */
const MAX=300;     /* games kept, newest first */
const PRIOR=50;    /* how many of your games weigh as much as the Lichess average */

/* ---------- following a game (pure) ---------- */
/* Every position in the courses: position -> the moves the course knows there and where they lead.
   Takes a second or more, so bookSteps yields after every new move and a page can spread the work out. */
function* bookSteps(courses){
  const book=[];
  for(const course of courses){
    const g=new Chess(),start=C.fen3(g),pos=new Map(),tree={next:{}};
    for(const m of course.modules)for(const l of m.lessons)for(const line of l.lines){
      let n=tree;for(const san of line.split(' '))n=n.next[san]=n.next[san]||{next:{}};
    }
    const visit=function*(n,at){
      for(const san in n.next){g.move(san);const to=C.fen3(g);
        if(!pos.has(at))pos.set(at,new Map());pos.get(at).set(san,to);yield;
        yield* visit(n.next[san],to);g.undo()}
    };
    yield* visit(tree,start);
    book.push({id:course.id,side:course.side,start,pos,entry:(ENTRY[course.id]||'').split(' ').filter(Boolean)});
  }
  return book;
}
function drain(it){let s;do s=it.next();while(!s.done);return s.value}
const makeBook=courses=>drain(bookSteps(courses));
/* run a stepper in slices short enough that the page stays responsive */
function inSlices(it,ms=8){return new Promise((done,fail)=>{(function go(){try{const end=Date.now()+ms;let s;do s=it.next();while(!s.done&&Date.now()<end);s.done?done(s.value):setTimeout(go)}catch(e){fail(e)}})()})}
/* How a game went against its course, or null if it was another opening.
   kind: 'you' left first, 'them' (opponent left first), 'alt' (you played a sound alternative), 'end' (course or game ran out).
   keys: the cards you answered right. key: the card you got wrong ('you' only). */
function walkGame(book,alts,game){
  const mv=game.m.split(' ').filter(Boolean),b=book.find(x=>x.side===game.side&&x.entry.slice(0,2).every((s,i)=>mv[i]===s));
  if(!b)return null;
  const out={course:b.id,kind:'end',keys:[],ply:0},mine=i=>(i%2===0)===(b.side==='w');
  let at=b.start;
  for(let i=0;i<mv.length;i++){
    out.ply=i;const next=b.pos.get(at);if(!next)return out;
    const key=b.id+'|'+at;
    if(next.has(mv[i])){if(mine(i))out.keys.push(key);at=next.get(mv[i]);continue}
    if(mine(i)&&i<b.entry.length&&b.entry.slice(0,i).every((s,j)=>s===mv[j]))return null;
    const g=new Chess();mv.slice(0,i).forEach(s=>g.move(s));
    const fen4=g.fen().split(' ').slice(0,4).join(' ');
    let j=i,back=null;
    for(;j<mv.length&&j<i+REJOIN;j++){if(!g.move(mv[j]))break;const f=C.fen3(g);if(b.pos.has(f)){back=f;break}}
    if(back){at=back;i=j;continue}
    out.san=mv[i];
    if(!mine(i))out.kind='them';
    else if((alts[fen4]||[]).some(x=>x[0]===mv[i]))out.kind='alt';
    else{out.kind='you';out.key=key;out.want=[...next.keys()]}
    return out;
  }
  out.ply=mv.length;return out;
}
/* -> [{game, r}] for the games that were in one of your openings, oldest first */
function* walkSteps(book,alts,games,cache){
  const out=[];
  for(const game of [...games].sort((a,b)=>a.t-b.t)){
    let r=cache&&cache.get(game.id);
    if(r===undefined){r=walkGame(book,alts,game);if(cache)cache.set(game.id,r);yield}
    if(r)out.push({game,r});
  }
  return out;
}
const walkAll=(...a)=>drain(walkSteps(...a));
/* Games where you got a move wrong that you had already learned, oldest first.
   counts: you haven't reviewed the move since, so the miss still says something about your memory. */
function learnedMisses(st,walks){
  const first={};for(const x of st.log)if(!(first[x.k]<=x.t))first[x.k]=x.t;
  const out=[];
  for(const {game,r} of walks){
    if(r.kind!=='you')continue;const c=st.cards[r.key];if(!c||c.intro)continue;
    const learned=Math.min(first[r.key]??Infinity,c.last??Infinity,c.state===0?c.t??Infinity:Infinity);
    if(learned<game.t)out.push({key:r.key,san:r.san,id:game.id,t:game.end,counts:(c.last||0)<game.end,game,r});
  }
  return out.sort((a,b)=>a.t-b.t);
}
/* The card after a miss in a game: Again, at the time the game ended. gm is there until your next review of the move. */
function missedCard(card,x,retention,now){return {...S.grade(card,1,x.t,retention).card,t:now,gm:{id:x.id,san:x.san,t:x.t,side:x.game.side}}}
const findMisses=(st,walks)=>learnedMisses(st,walks).filter(x=>x.counts);
/* opponents' moves the courses don't answer yet, seen at least min times, most common first */
function replies(walks,min){
  const m=new Map();
  for(const {game,r} of walks){if(r.kind!=='them')continue;
    const line=game.m.split(' ').slice(0,r.ply),k=r.course+'|'+line.join(' ')+'|'+r.san,o=m.get(k)||{course:r.course,san:r.san,line,ply:r.ply,n:0};
    o.n++;o.last=game;m.set(k,o)}
  return [...m.values()].filter(o=>o.n>=min).sort((a,b)=>b.n-a.n);
}
/* how often each position comes up: the Lichess average, pulled towards your own games as they add up */
function personalShares(walks,freq){
  const n={},hit={};
  for(const {r} of walks){n[r.course]=(n[r.course]||0)+1;for(const k of new Set(r.key?r.keys.concat(r.key):r.keys))hit[k]=(hit[k]||0)+1}
  return key=>{const f=freq[key],games=n[key.split('|')[0]]||0;
    return f===undefined?undefined:(f*PRIOR+(hit[key]||0))/(PRIOR+games)};
}

/* ---------- lichess ---------- */
const SPEEDS=['blitz','rapid','classical'];
function parseGames(text,user){
  const me=user.toLowerCase(),out=[];
  for(const l of text.split('\n')){
    if(!l.trim())continue;const g=JSON.parse(l);
    if(g.variant!=='standard'||!SPEEDS.includes(g.speed)||!g.moves)continue;
    const who=s=>g.players&&g.players[s]&&g.players[s].user,id=s=>((who(s)||{}).id||'').toLowerCase();
    const side=id('white')===me?'w':id('black')===me?'b':null;if(!side)continue;
    const opp=who(side==='w'?'black':'white');
    out.push({id:g.id,t:g.createdAt,end:g.lastMoveAt||g.createdAt,side,sp:g.speed,opp:opp?opp.name:'',m:g.moves.split(' ').slice(0,KEEP).join(' ')});
  }
  return out;
}
const GKEY='opening-trainer-games';
function Lichess({fetch:f,storage,now}={}){
  const F=f||root.fetch.bind(root),S=storage||root.localStorage,NOW=now||Date.now;
  let me={};try{me=JSON.parse(S.getItem(GKEY)||'{}')||{}}catch(e){}
  me.games=me.games||[];
  let busy=null;
  async function run(user){
    const same=(me.user||'').toLowerCase()===user.toLowerCase(),have=same?me.games:[];
    const newest=have.reduce((a,g)=>Math.max(a,g.t),0);
    const q=new URLSearchParams({perfType:SPEEDS.join(','),max:MAX,tags:'false',evals:'false',...(newest&&{since:newest+1})});
    let r;try{r=await F('https://lichess.org/api/games/user/'+encodeURIComponent(user)+'?'+q,{headers:{Accept:'application/x-ndjson'}})}
    catch(e){throw new Error("Couldn't reach Lichess. You may be offline.")}
    if(r.status===404)throw new Error('No Lichess account called '+user+'.');
    if(r.status===429)throw new Error('Lichess asked for a pause. Try again in a minute.');
    if(!r.ok)throw new Error('Lichess had a problem ('+r.status+'). Try again later.');
    const ids=new Set(have.map(g=>g.id)),got=parseGames(await r.text(),user).filter(g=>!ids.has(g.id));
    me={user,last:NOW(),games:have.concat(got).sort((a,b)=>b.t-a.t).slice(0,MAX)};
    try{S.setItem(GKEY,JSON.stringify(me))}catch(e){}
    return {added:got.length};
  }
  return {games:()=>me.games,last:()=>me.last||0,user:()=>me.user||'',
    check(user){return busy||(busy=run(user).finally(()=>{busy=null}))}};
}
const api={bookSteps,walkSteps,inSlices,makeBook,walkGame,walkAll,learnedMisses,findMisses,missedCard,replies,personalShares,parseGames,Lichess};
if(isNode)module.exports=api;else Object.assign(root,api);
})(typeof globalThis!=='undefined'?globalThis:this);
