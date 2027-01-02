/* Sparks, leaves, numbers and sounds, and what to do with each piece of news from the server.
   Your own hits show at once; the server confirms them a moment later. */
import { G, P, SET, calm, play } from '/draw.js';
import { DT, L, TAU, W, clamp, pick, ri, rnd } from '/shared/state.js';
import { MOBS, kbOf } from '/shared/mobs.js';
import { PARTS } from '/shared/meta.js';
import { menu } from '/menus.js';
import { stepShot } from '/shared/step.js';
const near=(x,y)=>G.me?Math.hypot(x-G.me.x,y-G.me.y):0;
const pal=k=>MOBS[k]?.col||['#e6dfc8','#d8404a'];
const heroOf=id=>G.me&&id===G.me.id?G.mine:W.heroes.find(h=>h.id===id);
const mobOf=id=>known.get(id);
export const LEAF=['#d8672e','#f0953e','#b8472a','#f0c750'];

/* ---------- guesses. hits: not confirmed yet. gone: mobs hidden because they look dead.
   Both run out, so if the server disagrees the monster simply carries on. ---------- */
export const known=new Map(); /* every mob on this level, by id */
let hits=[],shoves=[],propHits=[],gone=new Map(),lit=new Map(),late=.1;
export const setLate=v=>{late=v};
export const clearGuesses=()=>{known.clear();hits=[];shoves=[];propHits=[];gone=new Map();lit=new Map()};
export const isGone=id=>gone.has(id),isLit=id=>lit.has(id);
const DRAG=-Math.log(.002),slid=(v,t)=>t>0?v/DRAG*(1-Math.exp(-DRAG*t)):0; /* how far a push has moved a mob after t seconds */
export const shoved=id=>{let x=0,y=0;for(const s of shoves)if(s.id===id){x+=slid(s.x,s.t)-slid(s.x,s.t-s.late);y+=slid(s.y,s.t)-slid(s.y,s.t-s.late)}return[x,y]};
export function strike(m,d,a,push){
  if(gone.has(m.id))return;const k=kbOf(m);
  hits.push({id:m.id,d,t:W.time+late+.4});if(push>30&&k)shoves.push({id:m.id,x:Math.cos(a)*push*k,y:Math.sin(a)*push*k,t:0,late});
  hitFx(m,m.x,m.y,d);
  if(!m.boss&&m.kind!=='dummy'&&m.hp-hits.reduce((n,g)=>n+(g.id===m.id?g.d:0),0)<=.001)dieFx(m.id,m.x,m.y,m.kind);
}
const claim=(l,id)=>{const i=l.findIndex(g=>g.id===id);if(i<0)return false;l.splice(i,1);return true};
export function settle(dt){
  hits=hits.filter(g=>{if(g.t>W.time)return true;gone.delete(g.id);return false});propHits=propHits.filter(g=>g.t>W.time);
  for(const s of shoves)s.t+=dt;shoves=shoves.filter(s=>s.t<s.late+.6);
  for(const[k,t]of gone)if(t<W.time)gone.delete(k);for(const[k,t]of lit)if(t<W.time)lit.delete(k)}
function hitFx(m,x,y,d){
  const mid=m?m.mid:6,kind=m?m.kind:'';if(m)lit.set(m.id,W.time+.09);
  if(SET.nums){const o=m&&m.lastNum;if(o&&d<4&&o.t>.4&&o.v<40){o.v+=d;o.s=Math.round(o.v);o.t=.7}else{const n={x:x+rnd(-5,5),y:y-mid*2-8,s:d>=10?Math.round(d):Math.round(d*10)/10,col:d>=14?'#ffd34d':'#f7ead2',t:.7,v:d};W.nums.push(n);if(m)m.lastNum=n}}
  FX.puff(x,y-mid,d>8?6:3,m&&m.boss?['#f4f4f0','#f0c750']:pal(kind),55);FX.sfx('hit',Math.min(1.6,.6+d*.06),x,y)}
function dieFx(id,x,y,kind){if(gone.has(id))return;gone.set(id,W.time+Math.max(.7,late+.4));FX.puff(x,y-6,16,[...pal(kind),pal(kind)[0]],85)}

/* ---------- everything that can be shown ---------- */
export const FX={
  puff(x,y,n,cols,sp=50){if(near(x,y)>420)return;if(W.parts.length>500)n=Math.min(n,2);for(let i=0;i<n;i++){const a=rnd(0,TAU),s=rnd(sp*.3,sp);W.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,l:rnd(.25,.55),c:cols[i%cols.length],z:Math.random()<.4?2:1})}},
  num(x,y,s,col){W.nums.push({x,y,s,col,t:.7})},
  say(s,t=1.8){G.msg={s,t}},
  sfx(n,mul=1,x,y){const d=x===undefined?0:near(x,y);if(d<460)play(n,mul*clamp(1.4-d/330,.1,1))},
  shake(n){if(!calm&&SET.shake)G.shake=Math.max(G.shake,n)},
  jolt(n,x,y){const d=near(x,y);if(d<300)FX.shake(n*clamp(1.3-d/250,.1,1))},
  flash(id,x,y,t,big,col){const h=G.me&&id===G.me.id?G.me:W.heroes.find(q=>q.id===id);if(h)h.flash={x,y,t,big,col}},
  boom(x,y,R,col){FX.sfx('boom',Math.min(1.4,R/26),x,y);FX.jolt(Math.min(5,R/9),x,y);FX.puff(x,y-3,Math.round(R*.9),[col,'#fff6c8','#f0c750','#8a8494'],R*4.2);W.ringFx.push({x,y:y-3,R:R*.35,max:R,v:R*6,col:'#fff6c8',fill:col})},
  prop(id,mineToo){const p=L.props.find(q=>q.id===id);if(!p)return;p.fl=.08;const x=p.x+p.w/2,y=p.y+p.h/2;FX.puff(p.chunk?x+rnd(-12,12):x,p.chunk?y-rnd(0,16):y,4,p.chunk==='gold'?['#f0c750','#fff6b0']:p.chunk?['#6cc0ee','#e6fbff']:['#b87f4c','#6a452e'],70);FX.sfx('hit',.8,x,y)},
  hit(id,d,by,x,y,kind,crit){const m=known.get(id);if(crit){if(G.me&&by===G.me.id)claim(hits,id);if(SET.nums)W.nums.push({x:(m?m.x:x)+rnd(-4,4),y:(m?m.y:y)-(m?m.mid*2:12)-18,s:(d>=10?Math.round(d):Math.round(d*10)/10)+'!',col:'#ff7a3a',t:.9,crit:1});FX.puff(m?m.x:x,(m?m.y:y)-(m?m.mid:6),9,['#ffffff','#ffd34d','#ff7a3a'],110);if(G.me&&by===G.me.id){FX.sfx('hit',1.9,x,y);FX.shake(1.5)}return}if(G.me&&by===G.me.id&&claim(hits,id))return;if(gone.has(id))return;hitFx(m||null,m?m.x:x,m?m.y:y,d)},
  die(id,x,y,kind){if(!kind){gone.set(id,W.time+.7);return}if(gone.has(id))gone.set(id,W.time+.7);else{const m=known.get(id);dieFx(id,m?m.x:x,m?m.y:y,kind)}},
  clear(){W.warns=[];W.waves=[];W.beams=[];W.zones=W.zones.filter(z=>z.own);for(const s of W.shots)if(s.foe){s.l=0;FX.puff(s.x,s.y,2,s.col)}},
  clearBeams(){W.beams=[]},
  pop(id){const s=W.shots.find(q=>q.id===id&&q.foe);if(s){s.l=0;FX.puff(s.x,s.y,4,s.col)}},
  /* one of your own shots, as the server saw it. Only drawn if this browser did not fire it itself around the same moment */
  mine(q,o){const F=W.fired;if(!F)return;if(W.missed.has(q)){if(W.missed.get(q))arrive('shots',o,0);return}let s=null;for(const[k,used]of F)if(!used&&Math.abs(k-q)<=8&&(s===null||Math.abs(k-q)<Math.abs(s-q)))s=k;if(s!==null)F.set(s,true);if(W.missed.size>60)W.missed.clear();W.missed.set(q,s===null);if(s===null)arrive('shots',o,0)},
  fade(){G.fading=true},
  open(kind,what){menu(kind,'',what)},
  part(p,x,y){W.nums.push({x,y:y-14,s:'+1 '+PARTS[p].toLowerCase(),col:'#dba566',t:1})},
  land(w){ /* a warning circle runs out */
    if(w.spike){W.spikesFx.push({x:w.x,y:w.y,t:.45,k:w.spike});FX.puff(w.x,w.y,3,[w.col,'#e6dfc8']);FX.sfx('hit',.5,w.x,w.y)}
    else if(w.slash){W.slashFx.push({x:w.x,y:w.y-10,a:0,t:.3,R:w.R,col:w.col});FX.sfx('swing',2,w.x,w.y)}
    else{FX.puff(w.x,w.y-2,12,[w.col,'#fff6c8','#8a8494'],w.R*4);W.ringFx.push({x:w.x,y:w.y,R:w.R*.4,max:w.R,v:w.R*6,col:'#fff6c8'});FX.sfx('boom',.7,w.x,w.y);if(w.R>25)FX.jolt(4,w.x,w.y)}}
};
/* something new in the air. lead: how many steps ahead of the server your own hero is, so enemy shots start that far along */
function arrive(list,o,lead){
  if(!Array.isArray(W[list]))return;const e={t:0,x:0,y:0,vx:0,vy:0,l:0,k:0,a:0,pierce:0,d:1,hit:null,...o};
  if(o.o)e.own=heroOf(o.o)||mobOf(o.o)||null;if(list==='beams'&&!e.own)return;
  if(list==='shots'){if(!e.foe)for(const t of W.turrets)if(Math.hypot(t.x-e.x,t.y-10-e.y)<13)t.shot=W.time+.07; /* the turret kicks when it fires */
    e.ghost=!e.foe;W[list].push(e);if(e.foe)for(let i=0;i<lead&&e.l>0;i++)stepShot(e,DT);return}
  if(list==='lobs')e.ghost=true;
  if(list==='zones')e.R=e.R||0;
  if(list==='warns')e.t=Math.max(.02,e.t-lead*DT);if(list==='waves'){const s=lead*DT,k=Math.min(s,e.wait||0);if(k)e.wait-=k;e.R+=e.v*(s-k)}if(list==='beams')e.warn=(e.warn||0)-lead*DT;
  W[list].push(e)}
export const news=(ev,lead)=>{for(const[name,...a]of ev)if(name==='+')arrive(a[0],a[1],lead);else if(Object.hasOwn(FX,name))FX[name](...a)};

/* ---------- what heroes leave behind ---------- */
const leaf=(x,y,z,vx,vy)=>W.leaves.push({x,y,z,vx,vy,vz:rnd(0,22),k:ri(0,3),p:rnd(0,TAU),t:0,life:rnd(.4,.7)});
const leafRing=(x,y,n,sp)=>{for(let i=0;i<n;i++){const a=i/n*TAU+rnd(-.2,.2);leaf(x+Math.cos(a)*5,y+Math.sin(a)*2,rnd(4,17),Math.cos(a)*sp*rnd(.6,1),Math.sin(a)*sp*.5)}};
export function trail(h,dt){
  for(const g of h.ghosts)g.t-=dt;if(h.ghosts.length)h.ghosts=h.ghosts.filter(g=>g.t>0);
  if(h.flash&&(h.flash.t-=dt)<=0)h.flash=null;
  const d=h.dash>0;if(d!==h.wasDash){leafRing(h.x,h.y,d?10:14,d?60:75);h.wasDash=d;h.lt=h.gt=0}
  if(d){
    for(h.lt+=dt;h.lt>0;h.lt-=.0065)leaf(h.x-h.dx*rnd(0,9)+rnd(-5,5),h.y+rnd(-3,3),rnd(1,20),-h.dx*rnd(5,60)+h.dy*rnd(-35,35),-h.dy*rnd(5,60)+h.dx*rnd(-20,20));
    if((h.gt-=dt)<=0){h.gt=.03;const o=rnd(-10,10);W.gusts.push({x:h.x-h.dx*rnd(4,14)-h.dy*o,y:h.y-10-h.dy*rnd(4,14)+h.dx*o,dx:h.dx,dy:h.dy,n:ri(8,20),t:rnd(.14,.3),c:Math.random()<.5?'#ffffff':'#8fe0f8'});h.ghosts.push({x:h.x,y:h.y,f:Math.floor(h.walk)%6,flip:h.flip,t:.24,k:'blue'})}
  }else if(h.rush>0&&(h.gt-=dt)<=0){h.gt=.022;h.ghosts.push({x:h.x,y:h.y,f:Math.floor(h.walk)%6,flip:h.dx<0,t:.36,k:Math.random()<.3?'violet':'black'});
    for(let i=0;i<2;i++)W.parts.push({x:h.x-h.dx*8+rnd(-6,6),y:h.y-rnd(1,18),vx:-h.dx*rnd(10,50),vy:-h.dy*rnd(10,50)-rnd(0,14),l:rnd(.2,.45),c:pick(['#1a1622','#2b2740','#4b3a7a']),z:ri(1,3)})}}

/* things that only fade away */
export function fadeFx(dt){
  for(const p of W.parts){p.x+=p.vx*dt;p.y+=p.vy*dt;const f=Math.pow(.025,dt);p.vx*=f;p.vy*=f;p.l-=dt}W.parts=W.parts.filter(p=>p.l>0);
  for(const l of W.leaves){l.t+=dt;l.vz=Math.max(l.vz-75*dt,-36);l.z=Math.max(0,l.z+l.vz*dt);const f=Math.pow(.06,dt);l.vx*=f;l.vy*=f;l.x+=(l.vx+Math.sin(l.t*8+l.p)*16)*dt;l.y+=l.vy*dt}W.leaves=W.leaves.filter(l=>l.t<l.life);
  for(const g of W.gusts){g.t-=dt;g.x+=g.dx*70*dt;g.y+=g.dy*70*dt}W.gusts=W.gusts.filter(g=>g.t>0);
  for(const n of W.nums){n.t-=dt;n.y-=dt*18}W.nums=W.nums.filter(n=>n.t>0);
  for(const k of['rays','bolts','spikesFx','slashFx']){for(const e of W[k])e.t-=dt;W[k]=W[k].filter(e=>e.t>0)}
  for(const e of W.ringFx)e.R+=e.v*dt;W.ringFx=W.ringFx.filter(e=>e.R<e.max);
  for(const p of L.props)if(p.fl>0)p.fl-=dt;
  for(const m of W.marks)if((m.t-=dt)<=0)FX.puff(m.x,m.y-4,10,['#e6dfc8',P.w]);W.marks=W.marks.filter(m=>m.t>0)}
