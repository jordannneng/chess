const test=require('node:test'),assert=require('node:assert');
const C=require('../app/course.js');
const {lookalikes,accepted,SOUND}=require('../tools/lookalikes.js');
const courses=require('../vendor/courses.json'),alts=require('../vendor/alts.json'),checked=require('../vendor/lookalikes.json');
for(const course of courses){
  test(course.id+': the same position always wants the same move',()=>{const seen={};
    for(const m of course.modules)for(const l of m.lessons)for(const p of C.lessonPositions(course,m,l)){assert.equal(seen[p.key]||p.san,p.san,p.line);seen[p.key]=p.san}});
  test(course.id+': a sound move from a lookalike position is never a miss',()=>{
    for(const x of lookalikes(course)){const r=checked[x.id],at=`${x.pos.path}: ${x.pos.san}, but the lookalike ${x.from} wants ${x.move}`;
      assert.ok(r&&r.line===x.pos.san,'not engine-checked, run node tools/lookalikes.js: '+at);
      assert.ok(r.loss>=SOUND||accepted(alts,x),`only loses ${r.loss}, use one move for both or add it to vendor/alts.json: `+at)}});
}
