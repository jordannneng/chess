const test=require('node:test'),assert=require('node:assert');
const {Chess}=require('../vendor/chess.js');
const C=require('../app/course.js');
const {reach,opponentFens}=require('../tools/freq.js');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' vs '+b);
const key=(id,mv)=>{const g=new Chess();mv.split(' ').forEach(s=>assert.ok(g.move(s),s));return C.cardKey(id,g)};
const mk=(side,lines)=>({id:'t',side,modules:[{id:'m',lessons:[{id:'l',lines}]}]});
/* share(fen, san) stands in for the explorer */
const by=table=>(fen,san)=>table[san];
test('opponent choices multiply; your own moves cost nothing',()=>{
  const c=mk('b',['e4 c5 Nf3 d6 d4 cxd4','e4 c5 c3 Nf6']);
  const r=reach(c,by({Nf3:.5,c3:.1,d4:.4}));
  near(r[key('t','e4 c5 Nf3')],.5);near(r[key('t','e4 c5 c3')],.1);near(r[key('t','e4 c5 Nf3 d6 d4')],.2)});
test('moves every line of the course shares count as given',()=>{
  const c=mk('b',['e4 c5 Nf3 d6','e4 c5 c3 Nf6']);
  near(reach(c,by({e4:.6,Nf3:.5,c3:.1}))[key('t','e4')],1)});
test('a position reached by two move orders adds both up, and carries on into either line',()=>{
  const c=mk('b',['e4 c5 Nf3 d6 Nc3 Nf6 d4 cxd4','e4 c5 Nc3 d6 Nf3 Nf6']);
  const r=reach(c,(fen,san)=>san==='d4'?.5:san==='Nf3'?(fen.includes('2N5')?.5:.4):(fen.includes('5N2')?.25:.2));
  near(r[key('t','e4 c5 Nf3 d6 Nc3')],.4*.25+.2*.5);
  near(r[key('t','e4 c5 Nf3 d6 Nc3 Nf6 d4')],(.4*.25+.2*.5)*.5)});
test('opponentFens lists each position where the opponent chooses, once',()=>{
  const c=mk('w',['e4 e5 Nf3 Nc6 d4 exd4','e4 e5 Nf3 Nf6 d4']);
  assert.equal(opponentFens([c]).length,2)});
/* the shipped data */
const FREQ=require('../vendor/freq.json'),COURSES=require('../vendor/courses.json');
test('every card in the courses has a share between 0 and 1',()=>{
  for(const c of COURSES)for(const m of c.modules)for(const l of m.lessons)for(const p of C.lessonPositions(c,m,l)){const x=FREQ[p.key];assert.ok(x>0&&x<=1,p.key+' '+x)}});
test('mainline positions come up more than deep sidelines',()=>{
  const s='sicilian-najdorf';assert.ok(FREQ[key(s,'e4 c5 Nf3')]>.3);
  assert.ok(FREQ[key(s,'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bg5')]<FREQ[key(s,'e4 c5 Nf3 d6 d4')])});
