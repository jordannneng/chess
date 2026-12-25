/* Board: rendering, click and drag input, arrows, resize. Screens set boardCtl. */
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let game=new Chess(),sel=null,dests=[],flash=null,lastMv=null,arrows=[],boardSide="w";
let pre=null,preSel=false; /* premove: {from,to} queued while the opponent's reply is on its way */
let boardCtl={canMove:()=>false,play:()=>{}};
const FILES="abcdefgh";
const fk=g=>g.fen().split(" ").slice(0,4).join(" ");
function sqXY(s){const f=FILES.indexOf(s[0]),r=+s[1]-1;return boardSide==="w"?[f,7-r]:[7-f,r]}
function renderBoard(){
  const o=boardSide;let h="";
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){
    const f=o==="w"?x:7-x,r=o==="w"?7-y:y,s=FILES[f]+(r+1),p=game.get(s);
    const cls=["sq",(f+r)%2?"l":"d"];
    if(lastMv&&(lastMv.from===s||lastMv.to===s))cls.push("last");
    if(sel===s)cls.push(preSel?"presel":"sel");if(flash===s)cls.push("bad");if(pre&&(pre.from===s||pre.to===s))cls.push("pre");
    h+=`<div class="${cls.join(" ")}" data-s="${s}">`;
    if(x===0)h+=`<span class="co r">${r+1}</span>`;if(y===7)h+=`<span class="co f">${FILES[f]}</span>`;
    if(p)h+=`<div class="pc ${p.color}${p.type.toUpperCase()}"></div>`;
    if(dests.includes(s))h+=p?'<span class="ring"></span>':'<span class="dot"></span>';
    h+="</div>";
  }
  $("board").innerHTML=h;$("arrows").innerHTML=arrows.map(drawArrow).join("");renderMat();renderEval();
}
/* captured pieces, lichess style: only the difference, beside the side that is up */
function renderMat(){
  const d=materialDiff(game),up=boardSide==="w"?1:-1;
  const row=s=>MAT_ROLES.filter(r=>d.n[r]*s>0).map(r=>`<span>${`<i class="${r.toUpperCase()}"></i>`.repeat(Math.abs(d.n[r]))}</span>`).join("")+(d.score*s>0?`<b>+${Math.abs(d.score)}</b>`:"");
  $("matT").innerHTML=row(-up);$("matB").innerHTML=row(up);
}
/* eval bar: always there in a lesson, only once the line is finished in a review */
function renderEval(){
  const el=$("ev"),show=!!ls||!!(rv&&rv.ended),cp=show?evalAt(EVALS,game):null;
  el.className="ev "+boardSide+(cp==null?"":" on");if(cp==null)return;
  const w=whiteShare(cp),[bar,num]=el.children,low=(cp>=0)===(boardSide==="w");
  bar.style.height=(100*w).toFixed(1)+"%";num.textContent=barText(cp);num.className=(low?"lo":"hi")+(cp>=0?" onw":" onb");
  el.setAttribute("aria-label","Engine evaluation "+evalTxt(cp));
}
function drawArrow(a){
  const [x1,y1]=sqXY(a.from),[x2,y2]=sqXY(a.to);const dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy)||1,ux=dx/len,uy=dy/len,w=a.w||.15,hw=w*1.9,hl=w*2.2;
  const tx=x2+.5-ux*.12,ty=y2+.5-uy*.12,bx=tx-ux*hl,by=ty-uy*hl;
  return `<g opacity="${a.o||.85}"><line x1="${x1+.5}" y1="${y1+.5}" x2="${bx}" y2="${by}" stroke="${a.c}" stroke-width="${w}" stroke-linecap="round"/><path d="M${tx},${ty} L${bx-uy*hw},${by+ux*hw} L${bx+uy*hw},${by-ux*hw}z" fill="${a.c}"/></g>`;
}
const ARROW={g:"#3f9a5e",r:"#c4584b",b:"#4a7fc1",y:"#c9a227"};
function sqArrows(list,def){return (list||[]).map(a=>{let c=def||ARROW.g;const m=/^([rby]):/.exec(a);if(m){c=ARROW[m[1]];a=a.slice(2)}return {from:a.slice(0,2),to:a.slice(2,4),c,w:.15,o:.8}})}
function arrowOfSan(g,san,c){const t=new Chess(g.fen());const r=t.move(san,{sloppy:true});return r?{from:r.from,to:r.to,c,w:.15,o:.85}:null}
function setPos(mv,n){pre=null;preSel=false;game=new Chess();const h=[];mv.slice(0,n).forEach(s=>h.push(game.move(s)));lastMv=n?h[n-1]:null;sel=null;dests=[];arrows=[]}
function select(s){sel=s;preSel=false;dests=s?game.moves({square:s,verbose:true}).map(m=>m.to):[];renderBoard()}
/* ---- premoves ---- */
function canPrePick(s){const p=game.get(s);return !!p&&p.color===boardSide&&game.turn()!==boardSide&&!!boardCtl.canPremove&&boardCtl.canPremove()}
function preDests(s){
  /* the moves this piece could make if it were our turn now, plus pawn captures onto empty squares (a recapture you expect) */
  const f=game.fen().split(" ");f[1]=boardSide;f[3]="-";const g=new Chess(f.join(" "));
  const out=new Set((g.moves({square:s,verbose:true})||[]).map(m=>m.to));
  const p=game.get(s);if(p&&p.type==="p"){const fi=FILES.indexOf(s[0]),r=+s[1]+(boardSide==="w"?1:-1);for(const d of [-1,1]){const t=FILES[fi+d];if(t&&r>=1&&r<=8){const q=game.get(t+r);if(!q||q.color!==boardSide)out.add(t+r)}}}
  return [...out];
}
function preSelect(s){sel=s;preSel=true;dests=preDests(s);renderBoard()}
function setPre(from,to){pre={from,to};sel=null;preSel=false;dests=[];renderBoard()}
function cancelPre(){if(!pre&&!preSel)return;pre=null;if(preSel){sel=null;dests=[];preSel=false}renderBoard()}
/* screens call this the moment it becomes our turn */
function firePremove(){if(preSel&&sel&&!pre){select(sel);return} /* piece picked but no square yet: it's a normal pick now */
  if(!pre)return;const p=pre;pre=null;const san=sanOf(p.from,p.to);if(san)boardCtl.play(san);else renderBoard()}
function sanOf(from,to){const m=game.moves({square:from,verbose:true}).find(x=>x.to===to&&(!x.promotion||x.promotion==="q"));return m?m.san:null}
function tryMove(from,to){const san=sanOf(from,to);if(san)boardCtl.play(san);else renderBoard()}
function canPick(s){const p=game.get(s);return !!p&&p.color===game.turn()&&boardCtl.canMove(s)}
let drag=null;
function initBoard(){
  const bw=$("bwrap");
  bw.addEventListener("pointerdown",e=>{
    const el=e.target.closest(".sq");if(!el)return;const s=el.dataset.s;
    if(sel&&dests.includes(s)){const f=sel;if(preSel){setPre(f,s);return}select(null);tryMove(f,s);return}
    if(canPick(s)){select(s);drag={from:s,x:e.clientX,y:e.clientY,el:null,pre:false};bw.setPointerCapture(e.pointerId)}
    else if(canPrePick(s)){pre=null;preSelect(s);drag={from:s,x:e.clientX,y:e.clientY,el:null,pre:true};bw.setPointerCapture(e.pointerId)}
    else if(pre||preSel)cancelPre();else select(null);
  });
  bw.addEventListener("pointermove",e=>{
    if(!drag)return;
    if(!drag.el){if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return;
      const src=bw.querySelector(`[data-s="${drag.from}"] .pc`);if(!src)return;
      const g=document.createElement("div");g.className=src.className.replace("pc","ghost");const w=src.getBoundingClientRect().width,touch=e.pointerType==="touch";
      g.style.width=g.style.height=(touch?w*1.7:w)+"px";drag.lift=touch?w*.75:0;  /* on touch: bigger and above the finger so you can see it */
      document.body.appendChild(g);drag.el=g;src.style.opacity=".25"}
    drag.el.style.left=e.clientX+"px";drag.el.style.top=(e.clientY-drag.lift)+"px";
  });
  bw.addEventListener("pointerup",e=>{
    if(!drag)return;const d=drag;drag=null;if(!d.el)return;d.el.remove();
    const t=document.elementFromPoint(e.clientX,e.clientY-(d.lift||0)),el=t&&t.closest(".sq");
    if(el&&el.dataset.s!==d.from&&dests.includes(el.dataset.s)){if(d.pre){setPre(d.from,el.dataset.s);return}select(null);tryMove(d.from,el.dataset.s)}else renderBoard();
  });
  bw.addEventListener("pointercancel",()=>{if(drag&&drag.el)drag.el.remove();drag=null;renderBoard()});
  /* resize grip */
  const SK="opening-trainer-board";let rs=null;
  const setSize=px=>{if(px)$("bcol").style.setProperty("--bs",px+"px");else $("bcol").style.removeProperty("--bs")};
  try{const v=+localStorage.getItem(SK);if(v)setSize(v)}catch(e){}
  $("grip").addEventListener("pointerdown",e=>{e.preventDefault();e.stopPropagation();rs={x:e.clientX,y:e.clientY,w:$("bwrap").getBoundingClientRect().width};$("grip").setPointerCapture(e.pointerId)});
  $("grip").addEventListener("pointermove",e=>{if(!rs)return;const d=Math.max(e.clientX-rs.x,e.clientY-rs.y);const W=document.body.clientWidth,max=Math.max(240,Math.min(1000,W>860?W-380:W-24));setSize(Math.round(Math.min(max,Math.max(240,rs.w+d))))});
  $("grip").addEventListener("pointerup",()=>{if(!rs)return;rs=null;try{localStorage.setItem(SK,parseInt($("bcol").style.getPropertyValue("--bs"))||"")}catch(e){}});
  window.resetBoardSize=()=>{setSize(0);try{localStorage.removeItem(SK)}catch(e){}};
}
function shakeEl(id){const n=$(id);n.classList.remove("shake");void n.offsetWidth;n.classList.add("shake")}
const mvNum=(i,san)=>`${Math.floor(i/2)+1}${i%2?"...":"."}${san}`;
const fmtLine=(mv,from)=>mv.slice(from).map((s,k)=>{const i=from+k;return i%2===0?`${i/2+1}.${s}`:(k===0?`${Math.floor(i/2)+1}...${s}`:s)}).join(" ");
