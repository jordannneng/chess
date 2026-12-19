const test=require('node:test'),assert=require('node:assert');
const S=require('../app/store.js');
const base=()=>({cards:{},log:[],cfg:{newPerDay:1,theme:'dark'},lastPlayed:{},progress:{},day:{d:5,lessons:1},t:100});
test('import keeps the newer card and unions logs',()=>{
  const a=base(),b=base();
  a.cards.x={due:1,t:10};b.cards.x={due:2,t:20};a.cards.y={due:3,t:30};b.cards.y={due:4,t:5};b.cards.z={due:9,t:1};
  a.log=[{k:'x',t:1,ok:true,d:'d'}];b.log=[{k:'x',t:1,ok:true,d:'d'},{k:'y',t:2,ok:false,d:'d'}];
  b.day.lessons=3;b.t=50;b.cfg.theme='light';
  const n=S.mergeState(a,S.parseExport(JSON.stringify(S.exportState(b,0))));
  assert.deepStrictEqual(n,{cards:2,log:1});
  assert.strictEqual(a.cards.x.due,2);assert.strictEqual(a.cards.y.due,3);assert.strictEqual(a.cards.z.due,9);
  assert.strictEqual(a.log.length,2);assert.strictEqual(a.day.lessons,3);
  assert.strictEqual(a.cfg.theme,'dark','older settings do not overwrite newer ones');
});
test('importing twice changes nothing',()=>{
  const a=base(),b=base();b.cards.x={t:5};b.log=[{k:'x',t:1}];
  S.mergeState(a,b);assert.deepStrictEqual(S.mergeState(a,b),{cards:0,log:0});
});
test('rejects other files',()=>{assert.throws(()=>S.parseExport('{"a":1}'),/not an opening trainer/)});
