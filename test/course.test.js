const test=require('node:test'),assert=require('node:assert');
const {Chess}=require('../vendor/chess.js');
const C=require('../app/course.js');
const course=require('../vendor/courses.json')[0];
const allPos=()=>course.modules.flatMap(m=>m.lessons.flatMap(l=>C.lessonPositions(course,m,l)));
test('foundation lessons give no positions',()=>{const m=course.modules.find(m=>m.id==='found');for(const l of m.lessons)assert.equal(C.lessonPositions(course,m,l).length,0)});
test('one move per position across the course',()=>{const seen={};for(const p of allPos()){if(seen[p.key])assert.equal(seen[p.key],p.san,p.key);seen[p.key]=p.san}});
test('first Alapin lesson asks ...c5 after 1.e4',()=>{const m=course.modules.find(m=>m.id==='alapin');const g=new Chess();g.move('e4');const k=C.cardKey(course.id,g);const p=C.lessonPositions(course,m,m.lessons[0]).find(p=>p.key===k);assert.ok(p);assert.equal(p.san,'c5')});
test('shared positions share a key',()=>{const g=new Chess();['e4','c5','Nf3'].forEach(s=>g.move(s));const k=C.cardKey(course.id,g);const hits=new Set();for(const m of course.modules)for(const l of m.lessons)if(C.lessonPositions(course,m,l).some(p=>p.key===k))hits.add(l.id);assert.ok(hits.size>=2)});
test('only your side to move',()=>{for(const p of allPos())assert.equal(p.key.split('|')[1].split(' ')[1],course.side)});
test('courseLines dedupes and uses done lessons only',()=>{const m=course.modules.find(m=>m.id==='alapin');const done=new Set([m.lessons[0].id]);const L=C.courseLines(course,done);assert.equal(L.length,new Set(m.lessons[0].lines).size);assert.ok(L[0].id&&Array.isArray(L[0].mv));assert.equal(C.courseLines(course,new Set()).length,0)});
test('reviews get full lines: no course line has fewer than 6 of your moves',()=>{
  for(const c of require('../vendor/courses.json'))for(const m of c.modules)if(!m.nocards)for(const l of m.lessons)for(const x of l.lines)
    assert.ok(C.keysAlong(c,x.split(' ')).filter(Boolean).length>=6,x)});
