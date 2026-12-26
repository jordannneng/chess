/* FSRS-6 scheduling via ts-fsrs. Cards are plain JSON with ms timestamps. */
(function(root){
const F=root.FSRS||require('../vendor/ts-fsrs.umd.js');
const ROLL=4*3600e3;
const DEFAULTS={learning:'1m 10m',relearning:'10m',retention:0.9,maxIvl:365,fuzz:true,weights:''};
function parseSteps(str){const a=String(str||'').trim().split(/[\s,]+/).filter(Boolean);return a.every(x=>/^\d+(\.\d+)?[mhd]$/.test(x))?a:null}
function parseWeights(str){if(!String(str||'').trim())return null;const w=String(str).split(/[\s,]+/).filter(Boolean).map(Number);if(![17,19,21].includes(w.length)||w.some(x=>!isFinite(x)))throw new Error('Weights need 17, 19 or 21 numbers');return w}
let CFG={...DEFAULTS},PARAMS=null,byRet=new Map();
/* one scheduler per target retention, in whole percents */
function fsrsFor(r){r=Math.round(100*Math.min(.99,Math.max(.7,r)))/100;if(!byRet.has(r))byRet.set(r,F.fsrs(F.generatorParameters({...PARAMS,request_retention:r})));return byRet.get(r)}
function configure(o){const c={...DEFAULTS,...(o||{})};const ls=parseSteps(c.learning),rs=parseSteps(c.relearning);if(!ls||!rs)throw new Error('Steps look like 1m 10m 1h 1d');
  c.retention=Math.min(.99,Math.max(.7,+c.retention||.9));const mi=Math.max(1,Math.min(36500,Math.round(+c.maxIvl||365))),w=parseWeights(c.weights);
  const p={maximum_interval:mi,enable_fuzz:!!c.fuzz,learning_steps:ls,relearning_steps:rs};if(w)p.w=w;
  F.fsrs(F.generatorParameters(p));PARAMS=p;byRet=new Map();CFG=c;return c}
/* Target recall for a card from its share of your games in the opening (vendor/freq.json): 95% at 30% of games or more,
   80% at 1 in 200 or less, on a log scale between. The retention setting (90% by default) slides the whole range. */
const OFTEN=.3,RARE=.005,HI=.05,LO=-.1;
function retentionFor(share){if(!(share>0))return CFG.retention;
  const x=Math.log(Math.min(OFTEN,Math.max(RARE,share))/RARE)/Math.log(OFTEN/RARE);
  return Math.min(.99,Math.max(.7,CFG.retention+LO+(HI-LO)*x))}
configure({});
const toMs=c=>({due:+c.due,s:c.stability,d:c.difficulty,el:c.elapsed_days,sd:c.scheduled_days,ls:c.learning_steps||0,reps:c.reps,lapses:c.lapses,state:c.state,last:c.last_review?+c.last_review:null});
const fromMs=c=>({due:new Date(c.due),stability:c.s,difficulty:c.d,elapsed_days:c.el,scheduled_days:c.sd,learning_steps:c.ls||0,reps:c.reps,lapses:c.lapses,state:c.state,last_review:c.last?new Date(c.last):undefined});
function newCard(now){return toMs(F.createEmptyCard(new Date(now)))}
/* g: 1 Again, 2 Hard, 3 Good (or true/false for Good/Again). A miss stays marked on the card (miss:1) until a right answer. */
function grade(card,g,now,retention){g=g===true?3:+g||1;const r=fsrsFor(retention??CFG.retention).next(fromMs(card),new Date(now),g);const c=toMs(r.card);if(g===1)c.miss=1;return {card:c,log:{t:now,ok:g>1,g,state:card.state}}}
function isDue(card,now,horizon){return card.due<=Math.max(now,horizon)}
function retr(card,now){if(!card||card.state===0)return 0;return fsrsFor(CFG.retention).get_retrievability(fromMs(card),new Date(now),false)}
function dayEnd(now){const d=new Date(now-ROLL);return new Date(d.getFullYear(),d.getMonth(),d.getDate()+1).getTime()+ROLL}
function dayStart(now){return dayEnd(now)-864e5}
const api={configure,parseSteps,DEFAULTS,newCard,grade,retentionFor,isDue,retr,dayEnd,dayStart};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else Object.assign(root,api);
})(typeof globalThis!=='undefined'?globalThis:this);
