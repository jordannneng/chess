const test=require('node:test'),assert=require('node:assert');
const C=require('../app/course.js');
const course=require('../vendor/courses.json')[0];
test('cardsToCreate skips known positions and has no duplicates',()=>{const m=course.modules.find(m=>m.id==='alapin');
  const all=C.cardsToCreate(course,m,m.lessons[0],new Set());assert.equal(new Set(all).size,all.length);assert.ok(all.length>0);
  const known=new Set(all.slice(0,3));const rest=C.cardsToCreate(course,m,m.lessons[0],known);assert.equal(rest.length,all.length-3);
  const m2=course.modules.find(m=>m.id==='bb5');const b=C.cardsToCreate(course,m2,m2.lessons[0],new Set(all));assert.ok(b.every(k=>!all.includes(k)))});
