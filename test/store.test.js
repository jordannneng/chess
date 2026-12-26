const test=require('node:test'),assert=require('node:assert');
const S=require('../app/store.js');
const {dayEnd}=require('../app/sched.js');
const course=require('../vendor/courses.json')[0];
const now=new Date(2026,11,17,18,0).getTime();
test('spreadNew: 40/40/15 across three day starts',()=>{const keys=Array.from({length:95},(_,i)=>'k'+i);const a=S.spreadNew(keys,now,40);const v=Object.values(a);
  assert.equal(v.filter(x=>x===now).length,40);assert.equal(v.filter(x=>x===dayEnd(now)).length,40);assert.equal(v.filter(x=>x===dayEnd(now)+864e5).length,15)});
test('migrateDone creates cards once, new with avail, idempotent',()=>{const m=course.modules.find(m=>m.id==='alapin');const st={cards:{}};
  const progress={[course.id]:{done:{[m.lessons[0].id]:{t:1},[m.lessons[1].id]:{t:2}}}};
  const n=S.migrateDone(st,progress,[course],now);assert.ok(n>0);assert.equal(Object.keys(st.cards).length,n);
  for(const c of Object.values(st.cards)){assert.equal(c.state,0);assert.ok(c.avail>=now)}
  assert.equal(S.migrateDone(st,progress,[course],now),0)});
test('newer t wins',()=>{assert.equal(S.newer({t:5,x:1},{t:3,x:2}).x,1);assert.equal(S.newer({t:1,x:1},{t:3,x:2}).x,2);assert.equal(S.newer(undefined,{t:3,x:2}).x,2)});
test('moves added to a line after its lesson are marked to be shown first',()=>{const m=course.modules.find(m=>m.id==='alapin'),l=m.lessons[0],full=l.lines[0],cut=full.split(' ').slice(0,-4).join(' ');
  const done=lines=>({[course.id]:{done:{[l.id]:{t:1,lines}}}}),C=require('../app/course.js');
  const st={cards:{}};S.migrateDone(st,done([cut,...l.lines.slice(1)]),[course],now);
  const shown=Object.keys(st.cards).filter(k=>st.cards[k].intro),taught=new Set([cut,...l.lines.slice(1)].flatMap(x=>C.keysAlong(course,x.split(' '))));
  assert.ok(shown.length>0);assert.deepEqual(shown.sort(),Object.keys(st.cards).filter(k=>!taught.has(k)).sort());
  for(const p of [done(l.lines),{[course.id]:{done:{[l.id]:{t:1}}}}]){const s2={cards:{}};S.migrateDone(s2,p,[course],now);assert.ok(Object.values(s2.cards).every(c=>!c.intro),'learned in the lesson, or no record of what was')}});
