/* Ruin & Dagger in the browser: controls, guessing your own hero's next move, and drawing everyone else between
   two known moments. The server has the final say on everything that matters. */
import { G, SAFE, SET, VH, VW, saveSet, cam, cv, size, wakeSound } from '/draw.js';
import { WEAPONS, WIDS } from '/shared/weapons.js';
import { CHARS, CIDS, STATES, findTarget, nearItem, newHero, updateHero } from '/shared/heroes.js';
import { B, packInput, readInput } from '/shared/input.js';
import { DT, L, TICK, W, angDiff, clamp, newState, use } from '/shared/state.js';
import { FX, clearGuesses, fadeFx, isGone, isLit, known, news, setLate, settle, shoved, strike, trail } from '/fx.js';
import { CAMP, blocked, dropProp, makeLevel, makeLobby, stageName, thing } from '/shared/world.js';
import { PADS, draw, layKey, paintGround, rad, ui } from '/render.js';
import { BOSS, KINDS, MOBS } from '/shared/mobs.js';
import { PETIDS, roomAt, stepShots, stepThings, stepTimers } from '/shared/step.js';
import { buffTip, compare, complain, editBar, hide, hideTip, landed, loading, menu, pause, refresh, resume, shown } from '/menus.js';
import { Net, api, fresh } from '/net.js';
let seq=0,pending=[],outbox=[],taps=0,acc=0,prev={x:0,y:0},err={x:0,y:0},snaps=[],clock=0,live=false,ping=null,fps=0,known4=new Map();
const tap=b=>{if(G.phase==='play'&&G.mine?.state==='ok')taps|=b};
export const letGo=()=>{keys.clear();G.stick=G.fire=null;G.mouse.down=false;taps=0};
const keys=new Set();
export const facts=()=>({live,ping,fps});

/* ---------- controls ---------- */
function moveDir(){
  let x=0,y=0;if(keys.has('KeyA')||keys.has('ArrowLeft'))x--;if(keys.has('KeyD')||keys.has('ArrowRight'))x++;if(keys.has('KeyW')||keys.has('ArrowUp'))y--;if(keys.has('KeyS')||keys.has('ArrowDown'))y++;
  if(G.stick){const d=Math.hypot(G.stick.dx,G.stick.dy);if(d>3){const s=Math.min(1,d/15);x=G.stick.dx/d*s;y=G.stick.dy/d*s}}
  const l=Math.hypot(x,y);return l>1?[x/l,y/l]:[x,y]}
/* aiming jumps straight to: drag, then mouse, then the nearest enemy, then walking direction */
function aimNow(x,y){
  if(G.fire){if(Math.hypot(G.fire.dx,G.fire.dy)>8)return[G.aimed=Math.atan2(G.fire.dy,G.fire.dx),0];G.aimed=null}
  else if(G.touch&&G.mine.chg>0&&G.aimed!=null)return[G.aimed,0]; /* letting go of a bow shoots where you were pointing */
  if(G.mouse.on&&!G.touch&&!G.fire&&!G.stick){const dx=G.mouse.x+cam.ox-G.me.x,dy=G.mouse.y+cam.oy-(G.me.y-7);return[Math.atan2(dy,dx),Math.hypot(dx,dy)]}
  const w=WEAPONS[G.mine.slots[G.mine.cur]],t=SET.autoaim||!G.touch?findTarget(G.me,w&&w.t==='melee'?120:210):null;
  if(t){const dx=t.x-G.me.x,dy=t.y-(t.mid||0)-(G.me.y-7);return[Math.atan2(dy,dx),Math.hypot(t.x-G.me.x,t.y-G.me.y)]}
  return[Math.hypot(x,y)>.1?Math.atan2(y,x):G.mine.aim,0]}

/* ---------- your own hero, one step ahead of the server ---------- */
function predict(){
  const on=G.phase==='play';const[x,y]=on?moveDir():[0,0],[aim,d]=on?aimNow(x,y):[G.mine.aim,0];
  const go=on&&((G.mouse.down&&!G.touch)||G.fire||keys.has('Space')||keys.has('KeyJ'));
  const raw=packInput(x,y,aim,d,(go?B.fire:0)|taps),inp=readInput(raw,++seq);taps=0;
  prev={x:G.mine.x,y:G.mine.y};updateHero(G.mine,DT,inp);
  pending.push(inp);outbox.push(raw);if(pending.length>120)pending.shift();
  if(outbox.length>=2){net.send({t:'i',s:seq-outbox.length+1,v:Math.round(clock),a:outbox});outbox=[]}
}
function correct(s,fresh){ /* start from the server's truth, then replay what it has not seen yet */
  pending=pending.filter(i=>i.s>s.a);const x=G.mine?.x,y=G.mine?.y;
  if(!G.mine)G.mine=newHero(s.me.who,G.user.id);
  Object.assign(G.mine,s.me,{C:CHARS[s.me.who]});W.mute=true;for(const i of pending)updateHero(G.mine,DT,i);W.mute=false;
  if(!G.me){G.me={...G.mine,name:G.user.name,ghosts:[],gt:0,lt:0,wasDash:false};W.heroes=[G.me]}
  if(fresh||x===undefined){prev={x:G.mine.x,y:G.mine.y};err={x:0,y:0};G.me.x=G.mine.x;G.me.y=G.mine.y;return}
  const dx=x-G.mine.x,dy=y-G.mine.y;err.x+=dx;err.y+=dy;prev.x-=dx;prev.y-=dy;if(Math.hypot(err.x,err.y)>40)err.x=err.y=0}

/* ---------- a message from the server, 30 times a second ---------- */
function newLevel(v){
  for(const k of['mobs','shots','lobs','mines','zones','warns','waves','beams','rays','bolts','ringFx','spikesFx','slashFx','parts','leaves','gusts','items','nums','marks','turrets','circles','timers'])W[k]=[];
  W.boss=null;clearGuesses();known4=new Map();snaps=[];
  if(v.kind==='lobby')makeLobby();else makeLevel(v.n,v.th,v.seed,v.pp||1);W.fired=new Map();W.missed=new Map();
  for(const g of L.gates)g.t=0;paintGround();G.fade=1;G.fading=false;G.shake=0;G.msg=null;G.room=null;G.bad=!!v.bad;G.banner=null;if(v.kind!=='lobby')FX.sfx('door')}
function onSnap(s){
  if(!live)return;
  if(s.lv)newLevel(s.lv);if(!L)return;
  if(s.rs)L.rooms.forEach((q,i)=>{q.state=s.rs[i]&3;q.seen=s.rs[i]>3});
  for(const g of L.gates)g.open=g.room.state!==1;
  if(s.gone)for(const id of s.gone){const p=L.props.find(q=>q.id===id);if(p)dropProp(p)}
  if(s.things)L.things=s.things.map(([tid,kind,x,y,off,who])=>thing({tid,kind,x,y,off:!!off,who}));
  if(s.mines)W.mines=s.mines.map(([id,x,y])=>({id,x,y,t:W.time}));
  if(s.circles)W.circles=s.circles.map(([id,x,y,R,end])=>({id,x,y,R,end,a:0,t:0}));
  if(s.it){if(s.lv)known4=new Map();for(const[n,type,x,y,id,price]of s.it[0]){const o=known4.get(n)||{n,t:0,x,y};Object.assign(o,{type,id:id||undefined,price,fresh:false,tx:x,ty:y});known4.set(n,o)}for(const n of s.it[1])known4.delete(n);W.items=[...known4.values()]}
  if(s.haul!==undefined)G.haul=s.haul;correct(s,!!s.lv);
  if(s.lv?.kind==='dungeon')landed(s.lv.n,s.lv.th);else if(s.me.go&&G.phase!=='over')loading(...s.me.go,s.me.offer,s.me.pick);snaps.push(s);if(snaps.length>30)snaps.shift();
  if(Math.abs(s.k-clock)>30){clock=s.k-4;between(0)}if(s.lv){between(0);snapCam()}
  setLate((ping??60)/1000+Math.max(0,s.k-clock)/TICK+.03);
  if(s.ev)news(s.ev,clamp(pending.length,0,20));
  if(s.h)for(const[id,x,y,vx,vy]of s.h){const q=W.shots.find(o=>o.id===id&&o.foe);if(q){const t=Math.min(20,pending.length)*DT;q.x+=(x+vx*t-q.x)*.3;q.y+=(y+vy*t-q.y)*.3;q.vx+=(vx-q.vx)*.3;q.vy+=(vy-q.vy)*.3}}
}
/* sitting down and getting up is a small hop from one place to the other. x,y: where the hero was drawn a moment ago */
function hop(h,x,y){const s=h.sit||0;if(h.sat===undefined)h.sat=s;if(h.sat===s)return;const was=h.sat;h.sat=s;if(Math.hypot(x-h.x,y-h.y)<60)h.slide={x:x-h.x,y:y-h.y,t:0,up:was===4?5:was?7:0}}
const mix=(a,b,q)=>a+(b-a)*q,turnMix=(a,b,q)=>a+angDiff(b,a)*q;
function between(dt){ /* everyone else is drawn a few steps in the past, between two known moments */
  if(!snaps.length)return;
  const want=snaps.at(-1).k-4;clock+=dt*TICK;clock+=(want-clock)*(1-Math.exp(-3*dt));
  while(snaps.length>2&&snaps[1].k<=clock)snaps.shift();
  const a=snaps[0],b=snaps[1]||a,q=b===a?1:clamp((clock-a.k)/(b.k-a.k),0,1),near=q<.5?a:b,ma=new Map(a.m.map(m=>[m[0],m])),pa=new Map(a.p.map(p=>[p[0],p])),now=new Set();
  W.boss=null;W.mobs=[];
  for(const e of b.m){
    const[id,kind,x1,y1,z1,hp,max,f,step,act,t,dps]=e,o=ma.get(id)||e,far=Math.hypot(o[2]-x1,o[3]-y1)>40?1:q;let m=known.get(id);now.add(id);
    if(!m){const B=BOSS[kind],n=B?kind:KINDS[kind],M=B?{fly:B.fly}:MOBS[n];if(!M)continue;m={id,kind:n,M,B,boss:!!B,rad:(B||M).rad,mid:(B||M).mid};known.set(id,m)}
    const x=mix(o[2],x1,far),y=mix(o[3],y1,far),[sx,sy]=shoved(id),ok=!(sx||sy)||!blocked(x+sx,y+sy,6,3,m.M.fly?2:0);
    Object.assign(m,{x:ok?x+sx:x,y:ok?y+sy:y,z:mix(o[4],z1,far),hp,max,hop:!!(f&1),face:f&2?-1:1,safe:!!(f&4),rage:!!(f&8),gen:!!(f&16),shake:f&32?1:0,burn:f&64?1:0,poison:f&128?1:0,slow:f&256?1:0,stun:f&512?1:0,el:f>>10&3,under:!!(f&4096),stone:!!(f&8192),arm:f&16384?1:0,spin:!!(f&32768),look:t,fl:isLit(id)?1:0,step,act,t,dps,a:m.a??id});
    m.v={x,y,z:m.z};if(m.boss)W.boss=m;if(!isGone(id))W.mobs.push(m)}
  for(const id of known.keys())if(!now.has(id)){known.get(id).dead=true;known.delete(id)}
  const old=new Map(W.heroes.map(h=>[h.id,h])),list=[G.me];
  for(const e of b.p){
    const[id,x1,y1,aim,f,walk,st,sT,sw,swT,side,kick,inv,fl,dash,rush,dx,dy,buff,bonus,rev,who,wid,hp,max,sh,maxSh,chg,veil,skin,grab]=e;if(id===G.user.id){if(G.me)G.me.rev=rev;continue}
    const o=pa.get(id)||e,far=Math.hypot(o[1]-x1,o[2]-y1)>60?1:q,h=old.get(id)||{id,ghosts:[],gt:0,lt:0,wasDash:false,aim,slots:[null,null],cur:0,cd:0};if(!CIDS[who])continue;
    list.push(Object.assign(h,{x:mix(o[1],x1,far),y:mix(o[2],y1,far),aim:turnMix(o[3],aim,far),flip:!!(f&1),moving:!!(f&2),bot:!!(f&4),sit:f>>3&7,can:!!(f&64),orbit:!!(f&128),fist:f&256?1:0,walk:near===a?o[5]:walk,state:STATES[st],st:sT,sw:sw<0?-1:mix(o[8]<0||o[8]>sw?0:o[8],sw,q),swT,side,kick,inv,fl,dash,rush,dx,dy,buff,bonus,rev,who:CIDS[who],C:CHARS[CIDS[who]],slots:[WIDS[wid]||null,null],hp,max,sh,maxSh,chg,veil,skin,grab,name:G.party?.members.find(m=>m.id===id)?.name||CHARS[CIDS[who]].n}))}
  W.heroes=list.filter(Boolean);for(const h of W.heroes){if(h!==G.me&&h.px!==undefined)hop(h,h.px,h.py);h.px=h.x;h.py=h.y}
  const ta=new Map((a.u||[]).map(t=>[t[0],t])),was=new Map(W.turrets.map(t=>[t.id,t]));
  W.turrets=(b.u||[]).map(([id,x,y,hp,max,aim,fl,up])=>Object.assign(was.get(id)||{id},{x,y,hp,max,aim:turnMix(ta.get(id)?.[5]??aim,aim,q),fl,up}));
  const pa2=new Map((a.c||[]).map(t=>[t[0],t]));W.pets=(b.c||[]).map(([id,k,x,y,face,go])=>{const o=pa2.get(id),far=o&&Math.hypot(o[2]-x,o[3]-y)<50?q:1;return{kind:PETIDS[k>>3],look:k&7,x:mix(o?.[2]??x,x,far),y:mix(o?.[3]??y,y,far),face,go}});
  for(const z of W.circles){z.t=Math.max(0,(z.end-clock)/TICK);z.a+=dt}W.circles=W.circles.filter(z=>z.t>0||z.end-clock>-60);
}

/* ---------- one picture's worth of time ---------- */
function update(dt){
  W.time+=dt;if(G.msg&&(G.msg.t-=dt)<=0)G.msg=null;if(G.banner&&(G.banner.t-=dt)<=0)G.banner=null;G.shake=Math.max(0,G.shake-dt*14);
  if(G.fading)G.fade=Math.min(1,G.fade+dt*3.2);else G.fade=Math.max(0,G.fade-dt*2.4);
  if(!L||!G.mine||!G.me)return;
  for(const g of L.gates)g.t=clamp(g.t+(g.open?-dt:dt)*5,0,1);
  for(const i of W.items){i.t+=dt;const k=1-Math.exp(-25*dt);i.x+=(i.tx-i.x)*k;i.y+=(i.ty-i.y)*k}
  settle(dt);
  between(dt);
  if(G.phase!=='over'){acc=Math.min(acc+dt,.1);while(acc>=DT){acc-=DT;predict();stepTimers(DT);stepShots(DT);stepThings(DT)}}
  const f=Math.exp(-14*dt),q=acc/DT,rev=G.me.rev,wx=G.me.x,wy=G.me.y;err.x*=f;err.y*=f;if((G.me.sat||0)!==(G.mine.sit||0)&&G.me.sat!==undefined){err.x=err.y=0;prev={x:G.mine.x,y:G.mine.y}}
  Object.assign(G.me,G.mine,{x:mix(prev.x,G.mine.x,q)+err.x,y:mix(prev.y,G.mine.y,q)+err.y,name:G.user.name,rev});hop(G.me,wx,wy);for(const h of W.heroes)if(h.slide&&(h.slide.t+=dt/.32)>=1)h.slide=null;
  for(const h of W.heroes)trail(h,dt);fadeFx(dt);
  const q2=roomAt(G.me.x,G.me.y)||G.room;if(q2!==G.room){G.room=q2;G.roomT=W.time}}

/* ---------- camera: glides, while aiming jumps ---------- */
const ease=(k,dt)=>1-Math.exp(-k*dt);
const snapCam=()=>{if(!G.me)return;cam.fx=G.me.x;cam.fy=G.me.y-8;cam.lx=cam.ly=0;cam.x=cam.fx;cam.y=cam.fy};
function camera(dt){
  if(G.phase==='menu'||!G.me){cam.x=CAMP+Math.sin(W.time*.12)*46;cam.y=14*16+Math.sin(W.time*.17)*14;return}
  const h=G.me.state==='poof'&&W.heroes.find(q=>q.state==='ok')||G.me;let lx=0,ly=0; /* watch a friend while you are out */
  if(G.me.state==='ok'){if(G.mouse.on&&!G.touch){lx=clamp((G.mouse.x-VW/2)*.16,-26,26);ly=clamp((G.mouse.y-VH/2)*.16,-20,20)}else{lx=Math.cos(G.me.aim)*14;ly=Math.sin(G.me.aim)*14}}
  if(W.boss&&h===G.me){lx+=clamp((W.boss.x-h.x)*.28,-36,36);ly+=clamp((W.boss.y-34-h.y)*.4,-46,34)} /* keep the boss in view */
  const slow=ease(G.mouse.on&&!G.touch?7:5,dt),fast=ease(11,dt);cam.lx+=(lx-cam.lx)*slow;cam.ly+=(ly-cam.ly)*slow;cam.fx+=(h.x-cam.fx)*fast;cam.fy+=(h.y-8-cam.fy)*fast;cam.x=cam.fx+cam.lx;cam.y=cam.fy+cam.ly}

/* ---------- pointer and keys ---------- */
const at=e=>{const b=cv.getBoundingClientRect();return[(e.clientX-b.left)/b.width*VW,(e.clientY-b.top)/b.height*VH]};
const near2=(x,y,p,R)=>Math.hypot(x-p[0],y-p[1])<R;
cv.addEventListener('pointerdown',e=>{
  e.preventDefault();if(e.pointerType==='mouse'){if(ghost(e))return}else fingerAt=performance.now();wakeSound();cv.focus({preventScroll:true});G.touch=e.pointerType!=='mouse';const[x0,y0]=at(e),x=x0-SAFE.l,y=y0-SAFE.t;if(G.phase==='edit')return grabPad(e,x,y);if(G.phase!=='play'||!G.me)return;const u=ui();try{cv.setPointerCapture(e.pointerId)}catch{}
  if(G.touch){G.mouse.on=G.mouse.down=false;const b=buffUnder(x,y,8);if(b){G.buffTip=b.b;G.tipBy=e.pointerId;buffTip(b.b,e.clientX,e.clientY);return}}
  if(x>SAFE.w-26&&y<22)return pause();
  const z=u.z.slots||1;if(x>u.slots[0]-2-(G.me.can?26*z:0)&&x<u.slots[0]+51*z+2&&y>u.slots[1]-3&&y<u.slots[1]+19*z+1)return tap(B.swap);
  if(near2(x,y,u.skill,(G.touch?rad(u,'skill'):u.q)+3))return tap(B.ab);
  if(near2(x,y,u.act,(G.touch?rad(u,'act'):u.q)+4)&&nearItem(G.me))return tap(B.grab);
  /* in camp the teleporter itself can be tapped too, once you stand by it */
  if(L.kind==='lobby'&&e.button!==2){const it=nearItem(G.me);if(it?.kind==='table'&&Math.hypot(x0+cam.ox-it.x,(y0+cam.oy-it.y)*1.4)<32){tap(B.grab);return}}
  if(!G.touch){G.mouse={x:x0,y:y0,on:true,down:e.button===0};if(e.button===2)tap(B.swap);return}
  /* on a button: that one. Anywhere else: whichever of the two is on that side of the screen */
  const onFire=near2(x,y,u.fire,rad(u,'fire')+2),onStick=near2(x,y,u.stick,rad(u,'stick')+2),left=x<clamp((u.stick[0]+u.fire[0])/2,SAFE.w*.3,SAFE.w*.7);
  if(onStick&&!onFire||!onFire&&left===u.stick[0]<u.fire[0]){G.stick={id:e.pointerId,x:clamp(x,24,SAFE.w),y:clamp(y,24,SAFE.h-22),dx:0,dy:0}}else{G.fire={id:e.pointerId,x,y,dx:0,dy:0};G.aimed=null}}); /* the newest finger always wins: an old one may have gone without the browser saying so */
/* tablets sometimes report a mouse that isn't there, often in the corner. While fingers are in use, or just were, it is ignored */
let fingerAt=-9999;const ghost=e=>!e.clientX&&!e.clientY||G.stick||G.fire||performance.now()-fingerAt<2000;
cv.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')fingerAt=performance.now();const[x0,y0]=at(e),x=x0-SAFE.l,y=y0-SAFE.t;if(G.phase==='edit')return dragPad(e,x,y);if(e.pointerType==='mouse'){if(ghost(e))return;{const b=G.phase==='play'?buffUnder(x,y,1):null;if((b?.b||null)!==(G.buffTip||null)){G.buffTip=b?.b||null;if(b)buffTip(b.b,e.clientX,e.clientY);else hideTip()}}G.touch=false;G.mouse.x=x0;G.mouse.y=y0;G.mouse.on=true;return}for(const s of[G.stick,G.fire])if(s&&s.id===e.pointerId){s.dx=x-s.x;s.dy=y-s.y}});
const buffUnder=(x,y,m)=>{let best=null,d=1e9;for(const b of G.buffAt||[]){const q=Math.max(Math.abs(x-b.x-5),Math.abs(y-b.y-5));if(q<5+m&&q<d){d=q;best=b}}return best};
/* ---------- placing the touch buttons ---------- */
let drag=null;
const putPad=(k,x,y,s)=>{const key=layKey();SET.lay={...SET.lay,[key]:{...SET.lay?.[key],[k]:[clamp(x/SAFE.w,0,1),clamp(y/SAFE.h,0,1),s]}}},padAt=(u,k)=>k==='slots'?[u.slots[0]+25.5*u.z.slots,u.slots[1]+9.5*u.z.slots]:u[k];
function grabPad(e,x,y){const u=ui();let best=null,d=1e9;for(const k in PADS){const p=padAt(u,k),q=Math.hypot(x-p[0],y-p[1])-(k==='slots'?22*u.z.slots:rad(u,k));if(q<d){d=q;best=k}}if(d>12)return;G.pad=best;const p=padAt(u,best);drag={id:e.pointerId,k:best,dx:p[0]-x,dy:p[1]-y};try{cv.setPointerCapture(e.pointerId)}catch{}editBar()}
function dragPad(e,x,y){if(!drag||drag.id!==e.pointerId)return;putPad(drag.k,x+drag.dx,y+drag.dy,ui().z[drag.k])}
/* the touch buttons belong to the account, so they are the same on every device. The newest change counts */
const myPads=()=>({btn:SET.btn,wide:SET.lay?.wide||{},tall:SET.lay?.tall||{}});
export function sharePads(){if(G.acct)G.acct.pads=myPads();net.send({t:'pads',p:myPads()})}
function fromAccount(p){if(p){SET.btn=p.btn;SET.lay={wide:p.wide,tall:p.tall};saveSet()}else if(Object.values(SET.lay||{}).some(l=>Object.keys(l).length))sharePads()}
export function sizePad(by){const u=ui(),k=G.pad,p=padAt(u,k);putPad(k,p[0],p[1],clamp(Math.round((u.z[k]+by)*10)/10,.6,2));saveSet()}
export function editPads(on){G.phase=on?'edit':G.me?'pause':'menu';G.pad='fire';drag=null;if(on)hide();saveSet();if(!on)sharePads();editBar(on)}
const lift=e=>{if(drag?.id===e.pointerId){drag=null;saveSet()}if(G.tipBy===e.pointerId){G.tipBy=null;G.buffTip=null;hideTip()}if(e.pointerType==='mouse')G.mouse.down=false;if(G.stick&&G.stick.id===e.pointerId)G.stick=null;if(G.fire&&G.fire.id===e.pointerId)G.fire=null};
for(const k of['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(k,lift);
/* no fingers left on the glass: nothing can still be held */
for(const k of['touchend','touchcancel'])addEventListener(k,e=>{if(!e.touches.length){G.stick=G.fire=null;if(G.tipBy!=null){G.tipBy=G.buffTip=null;hideTip()}}},{passive:true});
cv.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('keydown',e=>{
  if(e.target.tagName==='INPUT')return;wakeSound();
  if(e.code==='Escape'||e.code==='KeyP'){if(G.phase==='play')pause();else if(G.phase==='pause')resume();return}
  if(G.phase!=='play')return;if(/^(Arrow|Space)/.test(e.code))e.preventDefault();if(/^(Arrow|Key[WASDJ])/.test(e.code))G.touch=false;if(e.repeat)return;
  if(e.code==='KeyE'||e.code==='KeyF')tap(B.grab);else if(e.code==='KeyQ')tap(B.swap);else if(/^Shift/.test(e.code)||e.code==='KeyK')tap(B.ab);
  else if(e.code==='Digit1'||e.code==='Digit2'){if(G.mine&&G.mine.cur!==+e.code.slice(-1)-1)tap(B.swap)}else keys.add(e.code)});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',()=>{letGo();if(G.phase==='play'&&G.party?.solo)pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&G.phase==='play'&&G.party?.solo)pause()});

/* ---------- connection ---------- */
const quiet=()=>{ /* an empty camp behind the menus */
  live=false;G.me=G.mine=null;use(newWorld());newLevel({kind:'lobby'});W.heroes=[];G.fade=0};
const newWorld=()=>({...newState({client:true,fx:FX,onHit:strike}),fired:new Map(),missed:new Map(),parts:[],leaves:[],gusts:[],nums:[]});
function begin2(){
  G.me=G.mine=null;pending=[];outbox=[];taps=0;acc=0;snaps=[];clock=0;G.over=null;G.held=false;live=true;G.phase='play';hide();
  if(G.party?.solo)net.send({t:'pause',on:false})}
export const net=new Net({
  hello(m){G.user=m.user;G.stats=m.stats;G.acct=m.acct;fromAccount(m.acct?.pads);quiet();menu('title')},
  acct(m){G.acct=m.a;refresh()},
  room(m){const old=G.party;G.party=m;if(live&&old&&!m.solo&&m.members.length!==old.members.length)FX.say(m.members.length>old.members.length?m.members.at(-1).name+' joined':'A player left')},
  start:begin2,s:onSnap,
  parties(m){G.parties=m.l;if(shown()==='find')menu('find','','still')},
  paused(m){G.held=m.on;G.heldBy=m.on?m.by:'';if(m.on){if(G.phase==='play'||shown()==='pause'){G.phase='pause';menu('pause')}}else if(G.phase==='pause'||shown()==='pause'){G.phase='play';hide()}},
  over(m){if(m.stats)G.stats=m.stats;G.over=m;menu('over')},
  lobby(m){G.stats=m.stats;G.acct=m.acct;G.party=null;quiet();menu('title',m.m)},
  err(m){complain(m.m)},
  pong(m){ping=Math.max(0,Math.round(performance.now()-m.n))},
  lost(){if(!G.user)return;quiet();menu('lost')},
  moved(){quiet();menu('moved')},
  updated(){ /* the server has a newer version: fetch it, but never reload in circles */
    const now=Date.now();let last=0;try{last=+sessionStorage.getItem('ruin-reload')||0;sessionStorage.setItem('ruin-reload',now)}catch{last=now}
    if(now-last>15000)fresh().catch(()=>{quiet();menu('updated')});else{quiet();menu('updated')}},
  out(){G.user=null;quiet();menu('signin','Please log in again.')},
});

api.old=()=>net.on.updated();
/* coming back to the game after a while: was there an update? */
document.addEventListener('visibilitychange',()=>{if(!document.hidden)api('me').catch(()=>{})});

/* ---------- loop ---------- */
let last=0,frames=0,since=0;
setInterval(()=>{if(live&&G.phase==='play')net.send({t:'ping',n:Math.round(performance.now())})},2000);
function loop(t){
  requestAnimationFrame(loop);const dt=Math.min(.1,(t-last)/1000||0);last=t;
  if(G.phase==='play'){frames++;if(t-since>1000){if(t-since<2000)fps=Math.round(frames*1000/(t-since));since=t;frames=0}}
  if(!(G.held||(G.phase==='pause'||G.phase==='edit')&&G.party?.solo)){update(dt);camera(dt)}draw();
  const it=G.phase==='play'&&G.me?.state==='ok'&&!G.me.sit?nearItem(G.me):null;compare(it?.type==='weapon'?it.id:null,G.me?.slots[G.me.cur]||null,!!G.me&&!G.me.slots.includes(null),it?.price)}
new ResizeObserver(size).observe(document.getElementById('scr'));/* phones report the old size for a moment after turning, and iPhones can keep reading touches from where the screen used to be.
   Setting the viewport again makes them measure it afresh. */
const vp=document.querySelector('meta[name=viewport]'),vpText=vp?.content;
const settleScreen=()=>{scrollTo(0,0);size()};
addEventListener('orientationchange',()=>{letGo();if(vp)vp.content=vpText.replace(',viewport-fit=cover','');setTimeout(()=>{if(vp)vp.content=vpText;settleScreen()},60);for(const t of[200,450,900,1500])setTimeout(settleScreen,t)});
/* no copy menu, magnifier, zoom or text selection while playing */
for(const t of['touchstart','touchmove','touchend'])cv.addEventListener(t,e=>e.preventDefault(),{passive:false});
for(const t of['selectstart','contextmenu','gesturestart','dblclick'])document.addEventListener(t,e=>{if(e.target.tagName!=='INPUT')e.preventDefault()});
addEventListener('resize',size);visualViewport?.addEventListener('resize',size);size();quiet();requestAnimationFrame(loop);menu('loading');
try{G.user=(await api('me')).user;if(G.user)net.open();else menu('signin')}catch(e){menu('signin',e.message)}
