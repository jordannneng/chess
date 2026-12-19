const test=require('node:test'),assert=require('node:assert');
const {newCard,grade,isDue,retr,dayEnd,configure,parseSteps,DEFAULTS}=require('../app/sched.js');
const MIN=6e4,DAY=864e5;
test.beforeEach(()=>configure({learning:'10m',relearning:'10m'}));
const at=(h,m)=>new Date(2026,11,17,h,m).getTime();
test('new card is due at creation; miss -> 10 min step',()=>{const t=at(12,0);const n=newCard(t);assert.equal(n.due,t);const {card}=grade(n,false,t);assert.ok(Math.abs(card.due-(t+10*MIN))<2*MIN,String(card.due-t))});
test('new card + Good graduates to >= 1 day',()=>{const t=at(12,0);const {card}=grade(newCard(t),true,t);assert.ok(card.due-t>=DAY-MIN)});
test('second Good graduates to >= 1 day',()=>{const t=at(12,0);let c=grade(newCard(t),true,t).card;const t2=c.due;c=grade(c,true,t2).card;assert.ok(c.due-t2>=DAY-MIN)});
test('miss on review card adds a lapse',()=>{let t=at(12,0);let c=grade(newCard(t),true,t).card;t=c.due;c=grade(c,true,t).card;t=c.due;c=grade(c,false,t).card;assert.equal(c.lapses,1)});
test('interval capped at 365 days',()=>{let t=at(12,0),c=newCard(t);for(let i=0;i<30;i++){c=grade(c,true,t).card;assert.ok(c.due-t<=366*DAY);t=c.due}});
test('dayEnd rolls at 4 AM',()=>{assert.equal(dayEnd(at(3,59)),at(4,0));assert.equal(dayEnd(at(4,1)),new Date(2026,11,18,4,0).getTime())});
test('retr of a just-reviewed card ~ 1',()=>{let t=at(12,0);let c=grade(newCard(t),true,t).card;t=c.due;c=grade(c,true,t).card;assert.ok(retr(c,t)>0.99)});
test('isDue uses horizon',()=>{const t=at(12,0);const c=grade(newCard(t),false,t).card;assert.equal(isDue(c,t,t),false);assert.equal(isDue(c,t,t+11*MIN),true)});
test('cards are plain JSON',()=>{const t=at(12,0);const c=grade(newCard(t),true,t).card;assert.deepEqual(JSON.parse(JSON.stringify(c)),c)});

test('Anki defaults: 1m 10m learning, 10m relearning, 90%',()=>{assert.equal(DEFAULTS.learning,'1m 10m');assert.equal(DEFAULTS.relearning,'10m');assert.equal(DEFAULTS.retention,0.9)});
test('with 1m 10m: Good on new -> 10 min, Again -> 1 min',()=>{configure({});const t=at(12,0);
  const g=grade(newCard(t),true,t).card;assert.ok(Math.abs(g.due-(t+10*MIN))<2*MIN,String(g.due-t));
  const a=grade(newCard(t),false,t).card;assert.ok(Math.abs(a.due-(t+MIN))<MIN,String(a.due-t));
  const g2=grade(g,true,g.due).card;assert.ok(g2.due-g.due>=DAY-MIN)});
test('parseSteps',()=>{assert.deepEqual(parseSteps('1m 10m 1h 2d'),['1m','10m','1h','2d']);assert.equal(parseSteps('abc'),null);assert.deepEqual(parseSteps(''),[])});
test('lower retention gives longer intervals',()=>{const run=r=>{configure({retention:r});let t=at(12,0),c=newCard(t);for(let i=0;i<4;i++){c=grade(c,true,t).card;t=c.due}return c.due-t};
  const hi=(()=>{configure({retention:.9});let t=at(12,0),c=newCard(t);for(let i=0;i<4;i++){c=grade(c,true,t).card;t=c.due}return c.scheduled_days||c.sd})();
  const lo=(()=>{configure({retention:.8});let t=at(12,0),c=newCard(t);for(let i=0;i<4;i++){c=grade(c,true,t).card;t=c.due}return c.sd})();assert.ok(lo>hi,lo+' '+hi)});
test('max interval and bad weights',()=>{configure({maxIvl:30});let t=at(12,0),c=newCard(t);for(let i=0;i<20;i++){c=grade(c,true,t).card;assert.ok(c.due-t<=31*DAY);t=c.due}
  assert.throws(()=>configure({weights:'1,2,3'}))});
