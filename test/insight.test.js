const test=require('node:test'),assert=require('node:assert');
const {Chess}=require('../vendor/chess.js');
const I=require('../app/insight.js');
const E=require('../vendor/evals.json'),M=require('../vendor/mistakes.json'),COURSES=require('../vendor/courses.json'),LN=require('../vendor/ln.json'),ALTS=require('../vendor/alts.json');
const at=mv=>{const g=new Chess();mv.forEach(s=>assert.ok(g.move(s),s+' in '+mv.join(' ')));return g};
const lines=[...new Set(COURSES.flatMap(c=>c.modules.flatMap(m=>m.lessons.flatMap(l=>l.lines))))];
test('material shows only the difference, like lichess',()=>{
  assert.equal(I.materialDiff(new Chess()).score,0);
  const d=I.materialDiff(at('e4 d5 exd5 Qxd5 Nc3 Qxg2 Bxg2'.split(' ')));
  assert.deepEqual(d.n,{p:-1,n:0,b:0,r:0,q:1});assert.equal(d.score,8);
  const x=I.materialDiff(at('e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6'.split(' ')));
  assert.deepEqual([x.n.b,x.n.n,x.score],[-1,1,0]);
});
test('bar follows the winning chances curve',()=>{
  assert.equal(I.whiteShare(0),.5);assert.ok(Math.abs(I.whiteShare(100)-.591)<.001);assert.ok(I.whiteShare(10000)<1&&I.whiteShare(-10000)>0);
  assert.deepEqual([0,-34,250,1240,10000].map(I.barText),['0.0','0.3','2.5','12','#']);
});
test('every position a lesson can show has an eval, matching the one in its facts',()=>{
  assert.ok(I.evalAt(E,new Chess())!=null);
  for(const l of lines){const mv=l.split(' '),g=new Chess();mv.forEach((s,i)=>{const p=mv.slice(0,i+1).join(' '),w=LN[p].w;
    if(w&&w.pv){const h=new Chess(g.fen());for(const x of [w.san,...w.pv.slice(0,6)]){assert.ok(h.move(x));assert.ok(I.evalAt(E,h)!=null,'why not '+p+' '+x)}}
    g.move(s);assert.equal(I.evalAt(E,g),LN[p].e,p)})}
});
test('common mistakes are legal moves the course does not play, each with a note unless the engine calls it equal',()=>{
  const left=new Set(Object.keys(M));
  for(const c of COURSES)for(const m of c.modules)for(const l of m.lessons)for(const x of l.lines){const mv=x.split(' '),g=new Chess();
    for(const s of mv){if(g.turn()===c.side){const ms=M[I.posId(g)];if(ms){left.delete(I.posId(g));
      const alts=(ALTS[g.fen().split(' ').slice(0,4).join(' ')]||[]).map(a=>a[0]);
      for(const san in ms){assert.ok(g.moves().includes(san),san);assert.notEqual(san,s);assert.ok(!alts.includes(san));
        const r=I.mistakeAt(M,g,san);assert.ok(r.share>=5&&r.share<=100);assert.ok(r.drop<15?!/not your line/.test(r.note):r.note.length>10,x+' | '+san)}}}
      g.move(s)}}
  assert.equal(left.size,0);assert.equal(I.mistakeAt(M,new Chess(),'Nh3'),null);
});
