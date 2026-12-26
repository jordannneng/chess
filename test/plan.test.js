const test=require('node:test'),assert=require('node:assert');
const {planReviews}=require('../app/plan.js');
const L=(id,keys)=>({id,mv:keys.map((k,i)=>'m'+i),keys});
const lines=[L('a',['k1',null,'k2',null,'k3',null]),L('b',['k1',null,'k2',null,'k4',null,'k5']),L('c',['k1',null,'k6'])];
test('each due key is a stop exactly once',()=>{const due=new Map([['k1',1],['k3',2],['k5',3],['k6',4]]);const p=planReviews(lines,due,{});const stops=p.flatMap(r=>r.stops.map(i=>lines.find(l=>l.id===r.lineId).keys[i]));assert.deepEqual(stops.sort(),['k1','k3','k5','k6'])});
test('lines with nothing due are dropped',()=>{const p=planReviews(lines,new Map([['k6',1]]),{});assert.deepEqual(p.map(r=>r.lineId),['c'])});
test('tie goes to least recently played',()=>{const p=planReviews(lines,new Map([['k2',1]]),{a:500,b:100});assert.deepEqual(p.map(r=>r.lineId),['b'])});
test('a line is played to its end, past the last due move',()=>{const p=planReviews(lines,new Map([['k4',1]]),{});assert.deepEqual(p.map(r=>r.lineId),['b']);assert.deepEqual(p[0].mv,lines[1].mv);assert.deepEqual(p[0].stops,[4])});
test('a line stops short of a locked move that is not due yet',()=>{const p=planReviews(lines,new Map([['k1',1]]),{},new Set(['k2','k6']));assert.equal(p.length,1);assert.equal(p[0].mv.length,1)});
/* n of your moves, sharing the first `shared` with every other line */
const own=(id,n,shared)=>L(id,Array.from({length:n},(_,i)=>i<shared?'s'+i:id+i));
test('a short line gives way to a full one through the same move',()=>{
  const ls=[own('short',4,3),own('full',10,3)];
  assert.deepEqual(planReviews(ls,new Map([['s2',1]]),{full:900}).map(r=>r.lineId),['full'],'even if the full one was just played')});
test('a short line never wins by covering two due moves that full lines cover one each',()=>{
  const s=L('short',['a','b','c']),f=L('fa',['a',...own('x',9,0).keys]),g=L('fb',['b',...own('y',9,0).keys]);
  assert.deepEqual(planReviews([s,f,g],new Map([['a',1],['b',2]]),{}).map(r=>r.lineId).sort(),['fa','fb'])});
test('a short line is still played for a move found nowhere else, and takes its other due moves along',()=>{
  const ls=[own('short',4,3),own('full',10,3)];const p=planReviews(ls,new Map([['s2',1],['short3',2]]),{});
  assert.deepEqual(p.map(r=>r.lineId),['short']);assert.deepEqual(p[0].stops,[2,3])});
test('full lines take turns, whatever their length',()=>{
  const ls=[own('p',9,3),own('q',11,3)];assert.deepEqual(planReviews(ls,new Map([['s2',1]]),{q:500,p:100}).map(r=>r.lineId),['p']);
  assert.deepEqual(planReviews(ls,new Map([['s2',1]]),{q:100,p:500}).map(r=>r.lineId),['q'])});
test('empty due -> empty plan',()=>{assert.deepEqual(planReviews(lines,new Map(),{}),[])});
test('ordered by earliest due among stops',()=>{const p=planReviews(lines,new Map([['k6',1],['k5',9]]),{});assert.deepEqual(p.map(r=>r.lineId),['c','b'])});
const keysOf=p=>p.flatMap(r=>r.stops.map(i=>lines.find(l=>l.id===r.lineId).keys[i])).sort();
test('a locked move that is not due yet holds back everything past it, in every line',()=>{
  const p=planReviews(lines,new Map([['k3',1],['k5',2],['k6',3]]),{},new Set(['k2']));assert.deepEqual(keysOf(p),['k6']);
  assert.deepEqual(planReviews(lines,new Map([['k3',1],['k6',3]]),{},new Set(['k1'])),[])});
test('moves before a locked one are still asked',()=>{const p=planReviews(lines,new Map([['k1',1],['k5',2]]),{},new Set(['k2']));assert.deepEqual(keysOf(p),['k1'])});
test('once the locked move is due, one line asks it with the rest; sibling lines wait for the answer',()=>{
  const p=planReviews(lines,new Map([['k2',1],['k3',1],['k4',1],['k5',1]]),{},new Set(['k2']));
  assert.deepEqual(p.map(r=>r.lineId),['b']);assert.deepEqual(keysOf(p),['k2','k4','k5'])});
