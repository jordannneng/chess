/* FSRS-6 scheduling via ts-fsrs. Cards are plain JSON with ms timestamps. */
(function(root){
const F=root.FSRS||require('../vendor/ts-fsrs.umd.js');
const ROLL=4*3600e3;
const DEFAULTS={learning:'1m 10m',relearning:'10m',retention:0.9,maxIvl:365,fuzz:true,weights:''};
function parseSteps(str){const a=String(str||'').trim().split(/[\s,]+/).filter(Boolean);return a.every(x=>/^\d+(\.\d+)?[mhd]$/.test(x))?a:null}
function parseWeights(str){if(!String(str||'').trim())return null;const w=String(str).split(/[\s,]+/).filter(Boolean).map(Number);if(![17,19,21].includes(w.length)||w.some(x=>!isFinite(x)))throw new Error('Weights need 17, 19 or 21 numbers');return w}
let f=null,CFG={...DEFAULTS};
function configure(o){const c={...DEFAULTS,...(o||{})};const ls=parseSteps(c.learning),rs=parseSteps(c.relearning);if(!ls||!rs)throw new Error('Steps look like 1m 10m 1h 1d');
  const r=Math.min(.99,Math.max(.7,+c.retention||.9)),mi=Math.max(1,Math.min(36500,Math.round(+c.maxIvl||365))),w=parseWeights(c.weights);
  const p={request_retention:r,maximum_interval:mi,enable_fuzz:!!c.fuzz,learning_steps:ls,relearning_steps:rs};if(w)p.w=w;
  f=F.fsrs(F.generatorParameters(p));CFG=c;return c}
configure({});
const toMs=c=>({due:+c.due,s:c.stability,d:c.difficulty,el:c.elapsed_days,sd:c.scheduled_days,ls:c.learning_steps||0,reps:c.reps,lapses:c.lapses,state:c.state,last:c.last_review?+c.last_review:null});
const fromMs=c=>({due:new Date(c.due),stability:c.s,difficulty:c.d,elapsed_days:c.el,scheduled_days:c.sd,learning_steps:c.ls||0,reps:c.reps,lapses:c.lapses,state:c.state,last_review:c.last?new Date(c.last):undefined});
function newCard(now){return toMs(F.createEmptyCard(new Date(now)))}
function grade(card,ok,now){const r=f.next(fromMs(card),new Date(now),ok?F.Rating.Good:F.Rating.Again);return {card:toMs(r.card),log:{t:now,ok:!!ok,state:card.state}}}
function isDue(card,now,horizon){return card.due<=Math.max(now,horizon)}
function retr(card,now){if(!card||card.state===0)return 0;return f.get_retrievability(fromMs(card),new Date(now),false)}
function dayEnd(now){const d=new Date(now-ROLL);return new Date(d.getFullYear(),d.getMonth(),d.getDate()+1).getTime()+ROLL}
function dayStart(now){return dayEnd(now)-864e5}
const api={configure,parseSteps,DEFAULTS,newCard,grade,isDue,retr,dayEnd,dayStart};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else Object.assign(root,api);
})(typeof globalThis!=='undefined'?globalThis:this);
