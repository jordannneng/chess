const test=require('node:test'),assert=require('node:assert');
const {judgeMove}=require('../app/judge.js');
const {Chess}=require('../vendor/chess.js');
const mv='e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6'.split(' ');
const fk=n=>{const g=new Chess();mv.slice(0,n).forEach(s=>g.move(s));return g.fen().split(' ').slice(0,4).join(' ')};
test('expected move is ok',()=>assert.deepEqual(judgeMove(mv,3,'d6',{}),{kind:'ok'}));
test('alt from ALTS',()=>assert.equal(judgeMove(mv,3,'Nc6',{[fk(3)]:[['Nc6','m']]}).kind,'alt'));
test('anything else is a miss',()=>assert.equal(judgeMove(mv,3,'h6',{}).kind,'miss'));
test('move reaching a later position of the line transposes',()=>{
  const line=['Nf3','Nc6','Ng1','Nb8','Nf3','Nf6','d4'];
  assert.deepEqual(judgeMove(line,1,'Nf6',{}),{kind:'transpose',toPly:6});
});
test('illegal san is a miss',()=>assert.equal(judgeMove(mv,3,'Qh4',{}).kind,'miss'));
const {gradeFor}=require('../app/judge.js');
const [AGAIN,HARD,GOOD,EASY]=[1,2,3,4];
test('due moves are graded both ways; non-due only on a miss',()=>{
  assert.equal(gradeFor(true,'ok',3000),GOOD);assert.equal(gradeFor(true,'transpose',3000),GOOD);assert.equal(gradeFor(true,'miss',3000),AGAIN);
  assert.equal(gradeFor(false,'ok',3000),null);assert.equal(gradeFor(false,'transpose',3000),null);assert.equal(gradeFor(false,'miss',3000),AGAIN);
  assert.equal(gradeFor(true,'alt',3000),null);assert.equal(gradeFor(false,'alt',3000),null)});
test('a right answer is Easy under 2 s, Hard over 5 s, Good in between',()=>{
  assert.equal(gradeFor(true,'ok',0),EASY);assert.equal(gradeFor(true,'ok',1999),EASY);assert.equal(gradeFor(true,'ok',2000),GOOD);
  assert.equal(gradeFor(true,'ok',5000),GOOD);assert.equal(gradeFor(true,'ok',5001),HARD)});
test('speed never rescues a miss',()=>assert.equal(gradeFor(true,'miss',100),AGAIN));
test('an answer with no clean timing is Good',()=>assert.equal(gradeFor(true,'ok',null),GOOD));
