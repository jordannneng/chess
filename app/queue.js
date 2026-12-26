/* Session queue: what is due, which lines to play, and whether a lesson fits today. */
(function(root){
const isNode=typeof module!=='undefined'&&module.exports;
const S=isNode?require('./sched.js'):root,C=isNode?require('./course.js'):root,P=isNode?require('./plan.js'):root;
function cardDue(c,now,ahead){
  if(c.state===0)return (c.avail==null||c.avail<=now+(ahead||0))?c.due:null;
  if(c.state===2)return c.due<S.dayEnd(now)?c.due:null;
  return c.due<=now+(ahead||0)?c.due:null;
}
/* how far ahead of the clock cards may be pulled once the due ones are done: up to the 4 AM rollover (at least 15 min) */
function pullAhead(now){return Math.max(15*60e3,S.dayEnd(now)-1-now)}
function rollDay(st,now){const d=S.dayEnd(now);if(st.day.d!==d)st.day={d,lessons:0}}
function buildQueue(st,courses,now,scope,ahead){
  rollDay(st,now);
  const reviews=[];let due=0,lesson=null;
  for(const course of courses){
    const p=st.progress[course.id]||{done:{}};const done=new Set(Object.keys(p.done||{}));
    if(scope&&scope.course&&scope.course!==course.id)continue;
    const lines=C.courseLines(course,done).map(l=>({...l,keys:C.keysAlong(course,l.mv)}));
    const dueMap=new Map(),locked=new Set();
    for(const k in st.cards)if(st.cards[k].miss&&k.startsWith(course.id+'|'))locked.add(k);
    if(scope&&scope.ahead){for(const k in st.cards){if(!k.startsWith(course.id+'|'))continue;const c=st.cards[k],t=c.state===0?(c.avail??c.due):c.due;if(t<scope.ahead)dueMap.set(k,t)}}
    else if(scope){
      for(const m of course.modules){if(m.id!==scope.module)continue;for(const l of m.lessons){if(scope.lesson&&l.id!==scope.lesson)continue;if(!done.has(l.id))continue;
        for(const pos of C.lessonPositions(course,m,l))if(st.cards[pos.key])dueMap.set(pos.key,st.cards[pos.key].due)}}
    }else for(const k in st.cards){if(!k.startsWith(course.id+'|'))continue;const d=cardDue(st.cards[k],now,ahead);if(d!=null)dueMap.set(k,d)}
    /* a scoped review asks each move once; a missed one comes back when its step is up */
    if(scope&&scope.asked)for(const k of [...dueMap.keys()])if(scope.asked.has(k)&&!(st.cards[k].miss&&st.cards[k].due<=now+(ahead||0)))dueMap.delete(k);
    const plan=P.planReviews(lines,dueMap,st.lastPlayed||{},locked);
    /* passes: every due move on the way, so one that another line was going to ask still counts when it is answered here */
    plan.forEach(r=>{r.course=course;r.passes=r.mv.map((m,i)=>i).filter(i=>dueMap.has(r.line.keys[i]))});reviews.push(...plan);
    /* due: also the moves waiting behind a miss, unless that miss only comes back another day */
    const shut=new Set([...locked].filter(k=>!dueMap.has(k)&&cardDue(st.cards[k],now,pullAhead(now))==null)),reach=new Set();
    for(const l of lines)for(const k of l.keys){if(!k)continue;if(shut.has(k))break;if(dueMap.has(k))reach.add(k)}
    due+=reach.size;
    if(!scope&&(!lesson||lesson.course.id===st.cfg.lastLessonCourse)&&(st.day.lessons||0)<(st.cfg.newPerDay??1)){
      // with several courses, new lessons take turns: skip the course that had the last one
      let cand=null;
      for(const m of course.modules){for(const l of m.lessons)if(!done.has(l.id)){cand={course,module:m,lessonObj:l,mi:course.modules.indexOf(m),li:m.lessons.indexOf(l)};break}if(cand)break}
      if(cand&&(!lesson||course.id!==st.cfg.lastLessonCourse))lesson=cand;
    }
  }
  /* lines with a short learning step (1m/10m) come first, in time order; everything else due today is shuffled,
     the same way all day so the order doesn't jump around between reviews */
  const day=S.dayEnd(now);
  for(const r of reviews){r.learn=r.stops.some(i=>{const c=st.cards[r.line.keys[i]];return c&&(c.state===1||c.state===3)});r.rank=parseInt(C.hashStr(r.course.id+'|'+r.lineId+'|'+day),36)}
  reviews.sort((a,b)=>a.learn!==b.learn?(a.learn?-1:1):a.learn?a.first-b.first:a.rank-b.rank);
  return {reviews,lesson,counts:{due}};
}
function nextDue(st,now){let best=Infinity;for(const k in st.cards){const c=st.cards[k];const t=c.state===0?(c.avail??c.due):c.due;if(t>now&&t<best)best=t}return best===Infinity?null:best}
function countStates(st,cid,now){const o={new:0,learn:0,review:0},e=S.dayEnd(now);
  for(const k in st.cards){if(cid&&!k.startsWith(cid+'|'))continue;const c=st.cards[k];
    if(c.state===0){if(c.avail==null||c.avail<=now)o.new++}else if(c.due<e){if(c.state===2)o.review++;else o.learn++}}return o}
function nextBatch(st,now){const e=S.dayEnd(now);let first=Infinity;const ts=[];
  for(const k in st.cards){const c=st.cards[k],t=c.state===0?(c.avail??c.due):c.due;if(t>=e||(c.state!==0&&c.state!==2&&t>now)){ts.push(t);if(t<first)first=t}}
  if(first===Infinity)return null;const until=S.dayEnd(first);return {until,count:ts.filter(t=>t<until).length,first}}
function forecast(st,now,days){const e=S.dayEnd(now),out=Array(days).fill(0);
  for(const k in st.cards){const c=st.cards[k],t=c.state===0?(c.avail??c.due):c.due;const i=t<e?0:Math.floor((t-e)/864e5)+1;if(i<days)out[i]++}return out}
const api={pullAhead,forecast,nextBatch,countStates,buildQueue,cardDue,nextDue};
if(isNode)module.exports=api;else Object.assign(root,api);
})(typeof globalThis!=='undefined'?globalThis:this);
