/* Moving everything one step: shots, bombs, warnings, turrets, pickups, rooms and levels.
   stepShots and stepThings also run in the browser, on its own copies. Everything marked "server" decides something. */
import { FLOORS, T, addChest, addItem, blocked, dress, fights, humans, kitOf, stepPlates, hitProp, makeLevel, makeLobby, moveBody, nudge, propsNear } from './world.js';
import { L, TAU, W, angDiff, clamp, dist, free, inGap, jolt, later, num, pick, puff, ri, rnd, roll, say, sfx, show, shuffle, spawn, tell } from './state.js';
import { WEAPONS, chainBolt, rollWeapon, shotFrom, view } from './weapons.js';
import { addBoss, clearFoes, enemies, hitMob, prey } from './mobs.js';
import { BIDS, BUFFLEVELS, giveBuff, has } from './meta.js';
import { PETS } from './profile.js';
import { abPow, canSee, count, drink, flowTo, hurt, needs, newHero, takeWeapon } from './heroes.js';
export const roomAt=(x,y)=>{const i=Math.floor(x/T),j=Math.floor(y/T);return L.rooms.find(q=>i>=q.x0&&i<=q.x1&&j>=q.y0&&j<=q.y1)};
const standing=()=>W.heroes.filter(h=>h.state==='ok');
/* a shot is used up before it would have run out by itself */
export function pop(s){if(W.mute||s.l<=0)return;s.l=0;puff(s.x,s.y,4,s.col);if(W.server&&s.foe)free(()=>show('pop',s.id))}
/* damage in a circle. own: a hero (hurts mobs), 'foe' (hurts heroes) or null. all: hurts everyone */
export function area(x,y,R,d,own,fx){for(const m of [...W.mobs]){const v=view(m,own?.lag);if(!m.dead&&Math.hypot(v.x-x,v.y-m.mid*.4-y)<R+m.rad*.7)hitMob(m,d,Math.atan2(v.y-y,v.x-x),150,own,fx)}}
export function boom(x,y,R,d,own,fx,col='#f28a3a',all){
  if(W.mute)return;show('boom',x,y,R,col);
  if(own!=='foe'||all)area(x,y,R,d,own==='foe'?null:own,fx);
  if((own==='foe'||all)&&W.server){for(const h of W.heroes)if(Math.hypot(h.x-x,h.y-3-y)<R+3)hurt(h,1,Math.atan2(h.y-y,h.x-x));for(const t of W.turrets)if(Math.hypot(t.x-x,t.y-y)<R+6){t.hp-=3;t.fl=.1}}
  for(const p of propsNear(x,y,R))if(p.hp)hitProp(p,own==='foe'?4:Math.max(4,d))}
export function stepTimers(dt){for(const t of W.timers)t.t-=dt;const due=W.timers.filter(t=>t.t<=0);if(due.length){W.timers=W.timers.filter(t=>t.t>0);for(const t of due){W.actor=t.a;t.fn()}W.actor=0}}

/* ---------- shots. In the browser, "ghost" shots belong to someone else: they fly, but the server says what they hit ---------- */
const bend=(s,tx,ty,k)=>{const a=Math.atan2(s.vy,s.vx),v=Math.hypot(s.vx,s.vy),b=a+clamp(angDiff(Math.atan2(ty-s.y,tx-s.x),a),-k,k);s.vx=Math.cos(b)*v;s.vy=Math.sin(b)*v};
const turnBy=(s,a)=>{const x=s.vx;s.vx=x*Math.cos(a)-s.vy*Math.sin(a);s.vy=x*Math.sin(a)+s.vy*Math.cos(a)};
export function stepShots(dt){
  for(const s of [...W.shots]){W.actor=s.foe||s.tur?0:s.own?.id||0;W.src=s;stepShot(s,dt)}
  W.actor=0;W.shots=W.shots.filter(s=>s.l>0)}
export function stepShot(s,dt){
  if(s.l<=0)return;s.t+=dt;const ghost=s.ghost;
  if(s.foe){
    if(s.home){const h=prey(s);if(h)bend(s,h.x,h.y-7,s.home*dt)}
    if(s.ret){s.v0=s.v0||[s.vx,s.vy];s.vx-=s.v0[0]*dt*.95;s.vy-=s.v0[1]*dt*.95}
    if(s.curve)turnBy(s,s.curve*dt)
  }else{
    if(s.home){let b=null,q=150;for(const m of W.mobs)if(!m.dead&&!(s.hit&&s.hit.has(m.id))){const v=view(m,s.lag),d=Math.hypot(v.x-s.x,v.y-m.mid-s.y);if(d<q){q=d;b=[v.x,v.y-m.mid]}}if(b)bend(s,b[0],b[1],s.home*dt)}
    if(s.wob)turnBy(s,Math.sin(s.t*9+s.wob)*3.2*dt);
    if(s.look==='bubble'){s.vx*=Math.pow(.6,dt);s.vy*=Math.pow(.6,dt);s.vy-=2*dt}
    if(s.pull&&!ghost){s.tick=(s.tick||0)-dt;if(W.server)for(const m of W.mobs)if(!m.dead&&!m.boss){const d=Math.hypot(m.x-s.x,m.y-s.y-6);if(d<s.pull&&d>5){const a=Math.atan2(s.y+6-m.y,s.x-m.x);m.kx+=Math.cos(a)*620*dt;m.ky+=Math.sin(a)*620*dt}}
      if(s.tick<=0){s.tick=.22;for(const m of [...W.mobs]){const v=view(m,s.lag);if(!m.dead&&Math.hypot(v.x-s.x,v.y-m.mid-s.y)<24+m.rad)hitMob(m,s.d,0,0,s.own)}}for(const o of W.shots)if(o.foe&&Math.hypot(o.x-s.x,o.y-s.y)<30)pop(o)}
    if(s.block)for(const o of W.shots)if(o.foe&&!o.big&&o.l>0&&Math.hypot(o.x-s.x,o.y-s.y)<8){pop(o);s.l=0;return}
    if(s.ret&&!s.back&&s.l<s.l0*.5){s.back=true;s.hit&&s.hit.clear()}
    if(s.back){const h=s.own;if(!h){s.l=0;return}const a=Math.atan2(h.y-7-s.y,h.x-s.x),v=Math.max(220,Math.hypot(s.vx,s.vy));s.vx=Math.cos(a)*v;s.vy=Math.sin(a)*v;s.l=1;if(Math.hypot(h.x-s.x,h.y-7-s.y)<10||s.t>5){s.l=0;return}}
  }
  s.x+=s.vx*dt;s.y+=s.vy*dt;s.l-=dt;if(s.l<=0){endShot(s);return}
  if(!s.back){const w=blocked(s.x,s.y+5,1,1,1);if(w){
    if(!s.foe&&w.kind&&!ghost)hitProp(w,s.pull?s.d*.3:s.d);
    if(s.ret&&!s.foe){s.back=true;s.hit&&s.hit.clear();return}
    if(s.bounce>0){s.bounce--;const px=s.x-s.vx*dt,py=s.y-s.vy*dt,bx=blocked(s.x,py+5,1,1,1),by=blocked(px,s.y+5,1,1,1);if(bx||!by)s.vx*=-1;if(by||!bx)s.vy*=-1;s.x=px;s.y=py;s.hit&&s.hit.clear();return}
    if(s.pull){s.vx=s.vy=0;return}
    s.l=0;if(W.client)W.fx.puff(s.x,s.y,3,s.col,35);endShot(s);return}}
  if(s.foe){
    if(W.client)return;
    for(const t of W.turrets)if(Math.abs(s.x-t.x)<9&&s.y>t.y-18&&s.y<t.y+4&&s.l>0){pop(s);t.hp-=1;t.fl=.1}
    if(s.l>0)for(const h of W.heroes)if(h.state==='ok'&&h.dash<=0&&Math.hypot(s.x-h.x,s.y-(h.y-8))<(s.r||7.5)){const safe=h.inv>0;hurt(h,s.d,Math.atan2(s.vy,s.vx));if(!safe){pop(s);break}}
  }else if(!s.pull)for(const m of W.mobs){
    if(m.dead||m.safe||(s.hit&&s.hit.has(m.id)))continue;
    const big=s.look==='big'||s.look==='spin'?4:s.look==='wave'?9:0,v=view(m,s.lag);
    if(Math.abs(s.x-v.x)<m.rad+2+big&&Math.abs(s.y-(v.y-m.mid-v.z))<Math.max(m.rad,m.mid)+1+big){
      const a=Math.atan2(s.vy,s.vx);if(ghost){if(s.pierce>0){s.pierce--;(s.hit||(s.hit=new Set())).add(m.id)}else s.l=0;break}
      if(s.ex){s.l=0;endShot(s);break}
      hitMob(m,s.d,a,s.kb,s.own,s.fx,s.cr);if(W.server&&s.gold&&roll()<s.gold&&m.kind!=='dummy')addItem({type:'coin',v:1,x:m.x+rnd(-8,8),y:m.y+rnd(0,6)});
      if(s.zap){const o=W.mobs.find(q=>q!==m&&!q.dead&&dist(q,m)<85);if(o)chainBolt(v.x,v.y-m.mid,o,s.zap,s.d*.5,s.own,80,'#f0e070')}
      if(s.pierce>0){s.pierce--;(s.hit||(s.hit=new Set())).add(m.id)}else{s.l=0;break}}}
}
function endShot(s){
  if(s.foe||s.ghost)return;s.l=0;
  if(s.ex){boom(s.x,s.y+5,s.ex,s.d,s.own,s.fx,s.col[0]);
    if(s.kids)for(let i=0;i<s.kids;i++)spawn('shots',{...s,id:null,vx:Math.cos(i*TAU/s.kids+1)*130,vy:Math.sin(i*TAU/s.kids+1)*130,l:.6,d:s.d*.5,ex:14,kids:0,bounce:1,t:0,hit:null})}}

/* ---------- bombs, fire, warnings, beams, turrets ---------- */
function hazard(x,y,R,d,slow){if(W.client)return;for(const h of W.heroes)if(h.state==='ok'&&Math.hypot(h.x-x,(h.y-y)*1.05)<R+2){if(hurt(h,d,Math.atan2(h.y-y,h.x-x))&&slow)h.slow=1.5}for(const t of W.turrets)if(Math.hypot(t.x-x,t.y-y)<R+5){t.hp-=2;t.fl=.1}}
export function stepThings(dt){
  for(const b of [...W.lobs]){W.src=b;W.actor=b.own?.id||0;b.t+=dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z=8+b.vz0*b.t-130*b.t*b.t;
    if(b.t>=b.T){b.dead=true;if(!b.ghost){boom(b.x,b.y,b.ex,b.d,b.own,b.fx,b.col[0]);if(b.cloud)spawn('zones',{kind:'cloud',own:b.own,x:b.x,y:b.y,R:b.cloud.r,t:b.cloud.t,d:b.cloud.d*b.own.dmul,c:b.cloud.c});
      if(b.split)for(let i=0;i<b.split;i++){const a=i/b.split*TAU,T=.35;spawn('lobs',{...b,id:null,dead:false,split:0,t:0,T,vz0:130*T-8/T,vx:Math.cos(a)*34/T,vy:Math.sin(a)*28/T,ex:19,d:b.d*.5})}}}}
  W.actor=0;W.lobs=W.lobs.filter(b=>!b.dead);
  for(const w of W.warns){w.t-=dt;if(w.t<=0&&!w.soft){W.src=w;if(W.client)W.fx.land(w);
    hazard(w.x,w.y,w.R,w.d);if(w.pool)W.zones.push({id:0,kind:w.pool,x:w.x,y:w.y,R:w.R*.75,t:w.pool==='goo'?4:2.6});if(w.then&&W.server)w.then()}}W.warns=W.warns.filter(w=>w.t>0);
  for(const z of W.zones)z.t-=dt;for(const w of W.waves)if(w.wait>0)w.wait-=dt;else w.R+=w.v*dt;
  for(const b of W.beams){if(!b.own)continue;if(b.warn>0)b.warn-=dt;else{b.t-=dt;b.a+=b.spin*dt;const x=b.own.x,y=b.own.y-14,cs=Math.cos(b.a),sn=Math.sin(b.a);b.L=0;while(b.L<b.len&&!blocked(x+cs*b.L,y+8+sn*b.L,1,1,1))b.L+=5}}
  if(W.server)harm(dt);
  W.zones=W.zones.filter(z=>z.t>0);W.waves=W.waves.filter(w=>w.R<w.max);W.beams=W.beams.filter(b=>b.t>0&&!b.own?.dead)}
/* server: what standing in all that does, and what turrets and circles do */
function harm(dt){
  const up=standing(),pal=W.heroes.some(h=>has(h,'friends'))?1.5:1;for(const h of W.heroes)if(h.bot)h.dmul=pal*(1+L.n*.06);
  for(const z of W.zones){z.k=(z.k||0)-dt;if(z.own){if(z.k<=0){z.k=.4;for(const m of [...W.mobs])if(!m.dead&&Math.hypot(m.x-z.x,m.y-z.y)<z.R+m.rad*.5)hitMob(m,z.d,0,0,z.own,z.kind==='cloud'?{poison:1.2}:{burn:1.5})}}else for(const h of up)if(!has(h,'steady')&&Math.hypot(h.x-z.x,h.y-z.y)<z.R){if(z.kind==='goo')h.slow=.3;else hurt(h,1,Math.atan2(h.y-z.y,h.x-z.x))}}
  for(const w of W.waves)if(!(w.wait>0))for(const h of up){const d=Math.hypot(h.x-w.x,(h.y-w.y)/.8);if(Math.abs(d-w.R)<w.w&&!inGap(w,h.x,h.y,.05))if(hurt(h,1,Math.atan2(h.y-w.y,h.x-w.x))&&w.slow)h.slow=1.5}
  for(const b of W.beams)if(!(b.warn>0)){const x=b.own.x,y=b.own.y-14,cs=Math.cos(b.a),sn=Math.sin(b.a);for(const h of up){const u=(h.x-x)*cs+(h.y-6-y)*sn,v=Math.abs(-(h.x-x)*sn+(h.y-6-y)*cs);if(u>10&&u<b.L&&v<b.w+3)hurt(h,1,b.a+Math.PI/2)}}
  for(const m of W.mines){W.src=m;m.t+=dt;if(m.t>.45&&W.mobs.some(q=>!q.dead&&dist(q,m)<q.rad+11)||m.t>22){m.dead=true;boom(m.x,m.y,m.ex,m.d,m.own,null,'#d8404a')}}W.mines=W.mines.filter(m=>!m.dead);
  for(const t of W.turrets){W.src=t;t.t-=dt;t.fl-=dt;t.up=Math.min(1,t.up+dt*5);t.cd-=dt*(t.own.buff>0?1.35:1);let b=null,q=165;for(const m of W.mobs)if(!m.dead&&!m.under){const d=dist(m,t);if(d<q&&canSee(t,m.x,m.y)){q=d;b=m}}if(b){t.aim=Math.atan2(b.y-b.mid-(t.y-10),b.x-t.x);if(t.cd<=0){t.cd=t.quick?.22:.42;shotFrom(t.own,{id:'pistol',v:240,l:.9,d:2.6*abPow()*(has(t.own,'friends')?1.5:1),kb:40,look:'dot',col:['#f0c750','#fff6c8']},t.x+Math.cos(t.aim)*11,t.y-10+Math.sin(t.aim)*10,t.aim+rnd(-.04,.04),{tur:true,lag:0});sfx('shoot',.6)}}if(t.hp<=0||t.t<=0){t.dead=true;boom(t.x,t.y,22,6*abPow(),t.own,null,'#a3abbc')}}W.turrets=W.turrets.filter(t=>!t.dead);
  for(const z of W.circles){z.t-=dt;z.a+=dt;for(const h of up)if(Math.hypot(h.x-z.x,(h.y-z.y)/.62)<z.R){W.src=h;
      if(!z.got.has(h.id)){z.got.add(h.id);h.bonus=3;puff(h.x,h.y-10,14,['#f0c750','#fff6c8']);num(h.x,h.y-32,'Blessed','#f0c750');sfx('heal')}h.buff=10;
      h.healT+=dt;if(h.healT>1.3){h.healT=0;if(h.hp<h.max){h.hp++;num(h.x,h.y-32,'+1','#7cff9a');puff(h.x,h.y-8,6,['#7cff9a','#fff'])}}}}W.circles=W.circles.filter(z=>z.t>0);
}
/* server: the two guardian lights, and pets. A pet can't be hurt and hardly hurts anything, but it is good company */
export const LIGHTR=27,lightAt=(h,i,t)=>[h.x+Math.cos(t*3.2+i*Math.PI)*LIGHTR,h.y-7+Math.sin(t*3.2+i*Math.PI)*LIGHTR*.8];
export const PETIDS=Object.keys(PETS);
export function stepFriends(dt){
  for(const h of W.heroes)if(h.state==='ok'&&has(h,'orbit')){const sting=h.sting2||(h.sting2=new Map());for(let i=0;i<2;i++){const[x,y]=lightAt(h,i,W.time);for(const m of [...W.mobs])if(!m.dead&&!m.under&&(sting.get(m.id)||0)<W.time&&Math.hypot(m.x-x,m.y-m.mid-y)<m.rad+6){sting.set(m.id,W.time+.5);hitMob(m,2.4*abPow()*h.dmul,Math.atan2(m.y-h.y,m.x-h.x),70,null)}}if(sting.size>60)sting.clear()}
  W.pets=W.pets.filter(p=>W.heroes.includes(p.own)&&p.own.acct?.pet===p.kind);
  for(const h of humans())if(h.acct?.pet&&!W.pets.some(p=>p.own===h))W.pets.push({own:h,kind:h.acct.pet,x:h.x-14,y:h.y+4,cd:1,face:1,go:0,back:0});
  for(const p of W.pets){
    const h=p.own,fly=p.kind==='owl'||p.kind==='drake',d=dist(p,h);p.cd-=dt;p.back-=dt;p.go=0;
    if(d>170||!Number.isFinite(d)){p.x=h.x-10;p.y=h.y+4;continue}
    let m=null,q=92;if(L.kind!=='lobby'&&h.state==='ok')for(const o of W.mobs)if(!o.dead&&!o.under&&!o.safe){const e=dist(o,h);if(e<q&&canSee(h,o.x,o.y)){q=e;m=o}}
    let tx,ty,v=0;if(m&&p.back<=0){tx=m.x;ty=m.y+1;v=112;if(dist(p,m)<m.rad+9){v=0;if(p.cd<=0){p.cd=1.1;p.back=.55;W.src=p;hitMob(m,.7+.09*L.n,Math.atan2(m.y-p.y,m.x-p.x),12,null)}}}
    else if(d>24){tx=h.x;ty=h.y+3;v=d>60?118:78}
    if(v){const a=Math.atan2(ty-p.y,tx-p.x);p.go=1;if(Math.abs(Math.cos(a))>.2)p.face=Math.cos(a)<0?-1:1;if(moveBody(p,Math.cos(a)*v*dt,Math.sin(a)*v*dt,4,3,fly?2:0)&&!fly){p.hung=(p.hung||0)+dt;if(p.hung>1.2){p.hung=0;p.x=h.x-8;p.y=h.y+3}}else p.hung=0}}}
export const HELPWAIT=10,GRABTIME=2,GRABREST=3;
/* server: a helper that stands on a weapon for two seconds takes it and drops the one it had. Three seconds later it can take the next, so bringing it a weapon gets the last one back */
export function stepGrab(dt){
  for(const h of W.heroes)if(h.bot){
    if(h.rest>0)h.rest-=dt;let i=null,q=17;if(h.state==='ok'&&!L.fight&&L.kind!=='lobby'&&!(h.rest>0))for(const o of W.items){const d=dist(o,h);if(o.type==='weapon'&&!o.price&&!o.gone&&d<q&&!h.slots.includes(o.id)){q=d;i=o}}
    if(!i||i!==h.over){h.over=i;h.grab=0;if(!i)continue}
    h.grab+=dt/GRABTIME;if(h.grab<1)continue;
    const free=h.slots.indexOf(null),k=free>=0?free:h.took??h.cur,old=h.slots[k],was=h.haulId;h.took=k;if(!h.slots[h.cur]||free<0)h.cur=k;
    i.gone=true;W.src=h;takeWeapon(h,i.id,i.x,i.y);if(old&&old===was){const o=W.items.findLast(o=>o.id===old);if(o)o.fresh=true}h.haulId=i.fresh?i.id:null; /* still counts as a find for whoever takes it next */
    h.over=null;h.grab=0;h.rest=GRABREST;for(const p of humans())tell(p,(h.name||h.C.n)+' took the '+WEAPONS[i.id].n,1.8)}}
/* server: pickups. Gold and energy are shared by the whole party, so nobody has to race for them */
export function stepItems(dt){
  for(const i of W.items){i.t+=dt;if(i.price)continue;
    if(i.type==='weapon')continue; /* players pick these up themselves, helpers by standing on them: see stepGrab */
    if(i.type==='hpot'||i.type==='epot'){ /* helpers leave potions for a good while first, and longer while a player is looking at one */
      if(L.kind==='lobby')continue;i.wait=(i.wait??HELPWAIT)-dt;if(i.wait<3&&humans().some(h=>h.state==='ok'&&dist(h,i)<32))i.wait=3;
      if(i.wait<=0)for(const h of W.heroes)if(h.bot&&h.state==='ok'&&dist(h,i)<15&&needs(h,i.type)){i.gone=true;drink(h,i.type);break}
      continue}
    if(i.t<.05&&blocked(i.x,i.y,3,2)){const z=nudge(i.x,i.y,3,2);if(z){i.x=z[0];i.y=z[1]}}
    const near=standing().sort((a,b)=>dist(a,i)-dist(b,i));
    for(const h of near){const d=dist(h,i);
      if(h.bot&&i.type!=='energy')continue;
      const far=(L.fight?48:130)*(i.type!=='energy'&&has(h,'rich')?1.8:1);if(i.t>.4&&d<far&&d>1){const v=(L.fight?150:230)*dt;i.x+=(h.x-i.x)/d*v;i.y+=(h.y-i.y)/d*v}
      if(i.t>.4&&d<9){i.gone=true;W.src=h;if(i.type==='coin'){const v=i.v*(W.heroes.some(q=>has(q,'rich'))&&roll()<.25?2:1);for(const q of humans()){q.gold+=v;q.earned+=v;count(q,'coin',v)}sfx('coin')}else if(i.type==='part'){for(const q of humans())q.haul.parts[i.p]=(q.haul.parts[i.p]||0)+1;show('part',i.p,i.x,i.y);sfx('pick')}else for(const q of W.heroes)q.en=Math.min(q.maxEn,q.en+(i.v||3))}break}}
  W.items=W.items.filter(i=>!i.gone)}

/* ---------- server: rooms. Gates shut when someone walks in, waves come, gates open ---------- */
export function stepRooms(dt){
  for(const h of W.heroes){const z=roomAt(h.x,h.y);if(!z)continue;if(!h.bot)z.seen=true;
    if(h.state==='ok'&&!z.state&&(fights(z)||z.type==='boss')&&h.x>z.x0*T+15&&h.x<(z.x1+1)*T-15&&h.y>z.y0*T+13&&h.y<(z.y1+1)*T-9)lock(z,h)}
  stepPlates();const f=L.fight;if(!f)return;
  if(f.wt>0){f.wt-=dt;if(f.wt<=0)spawnWave(f);return}
  if(f.type==='boss'?!W.boss&&f.woke&&!W.marks.length&&!enemies():!enemies()&&!W.marks.length){if(fights(f)&&f.wave<f.waves)f.wt=.8;else unlock(f)}
}
function setGates(q,open){for(const g of L.gates)if(g.room===q)g.open=open;W.flows.clear()}
function lock(q,h){
  q.state=1;L.fight=q;setGates(q,false);W.src=h;jolt(2);sfx('door');q.wave=0;q.wt=q.type==='boss'?1:.6;q.waves=q.type==='elite'?ri(2,3):L.n<2?2:ri(2,3);if(q.type==='elite')say('Elite room!',1.8);
  for(const o of W.heroes){if(o!==h&&roomAt(o.x,o.y)!==q){o.x=h.x;o.y=h.y;o.dash=o.rush=0;o.inv=Math.max(o.inv,1);puff(o.x,o.y-8,12,['#8fe0f8','#f4f4f0'])}
    if(blocked(o.x,o.y,5,3)){const z=nudge(o.x,o.y,5,3);if(z){o.x=z[0];o.y=z[1]}}}}
function spawnWave(q){
  W.src={x:q.px,y:q.py};
  if(q.type==='boss'){q.woke=true;puff(q.px,q.py,40,['#fff6c8',L.theme.fire[0]],140);addBoss(L.theme.boss,q.px,q.py);return}
  const el=q.type==='elite',n=Math.min(el?12:18,Math.round((el?2:3)+L.n*(el?.16:.27)+rnd(0,2.2)+2*(W.heroes.length-1)+(W.run?.bad?2:0))),pool=L.theme.mobs,kinds=[];
  const fav=pick(pool),cap={snapjaw:2,cannon:2,acolyte:1,golem:3,toadstool:3,yeti:3,spinner:3},count={}; /* never too many of the ones that stand still or fill the room */
  for(let i=0;i<n;i++){let k=L.n===0&&q.wave===0&&i<3?pool[0]:roll()<.35?fav:pick(pool);count[k]=(count[k]||0)+1;if(count[k]>(cap[k]||99)+Math.floor(L.n/6))k=pool[0];kinds.push(k)}
  let elites=el?2+Math.floor(L.n/4)+(W.heroes.length>2?1:0):kinds.reduce(s=>s+(roll()<Math.min(.24,.015+.015*L.n)+(W.run?.bad?.1:0)?1:0),0); /* more and more elites the deeper you go */
  const lead=W.heroes.find(h=>h.state==='ok'&&roomAt(h.x,h.y)===q)||W.heroes[0],reach=flowTo(lead.x,lead.y);
  for(const kind of kinds){let x,y,k=0;do{x=rnd((q.x0+1)*T,q.x1*T);y=rnd((q.y0+1)*T,q.y1*T)}while(k++<90&&(blocked(x,y,8,6)||reach[Math.floor(y/T)*L.MW+Math.floor(x/T)]<0||W.heroes.some(h=>Math.hypot(x-h.x,y-h.y)<72)));if(k<90)spawn('marks',{x,y,kind,el:elites-->0?ri(1,3):0,t:.8+roll()*.35})}
  q.wave++;if(q.waves>1)say('Wave '+q.wave+' of '+q.waves,1.3)}
function unlock(q){
  q.state=2;L.fight=null;setGates(q,true);if(q.type==='boss')return;clearFoes();W.src={x:q.px,y:q.py};say('Room clear!',1.6);for(const h of humans())count(h,'room');sfx('clear');jolt(2);
  const[x,y]=blocked(q.px,q.py,10,8)?nudge(q.px,q.py,10,8)||[q.px,q.py]:[q.px,q.py];addChest(x,y,q.type==='elite'?2:0)}

/* ---------- server: levels and camp ---------- */
function wipe(){
  for(const k of['mobs','shots','lobs','mines','zones','warns','waves','beams','marks','items','turrets','circles','timers'])W[k]=[];W.boss=null;W.goNext=false;W.picking=0;
  for(const h of W.heroes)Object.assign(h,{dash:0,rush:0,kx:0,ky:0,vx:0,vy:0,buff:0,bonus:0,slow:0,sw:-1,struck:null})}
export const spotFor=(i,s)=>({x:s.x+[0,20,-20,40][i%4],y:s.y+[0,3,3,8][i%4]});
export function enter(n){
  wipe();W.run.n=n;W.levelNo=(W.levelNo||0)+1;const s=makeLevel(n,W.run.themes[Math.floor(n/5)],1+Math.floor(Math.random()*2e9),humans().length);
  W.heroes.forEach((h,i)=>{if(h.state!=='ok'){h.state='ok';h.hp=1;h.st=0}Object.assign(h,spotFor(i,{x:s.px,y:s.py+4}));if(n&&!W.run.back){h.hp=Math.min(h.max,h.hp+(has(h,'medic')?3:1));h.en=Math.min(h.maxEn,h.en+35)}h.inv=1.2;h.offer=null;h.acd=0; /* the ability is ready again on every new level */
    
    if(h.bot&&n&&n%5===0&&!W.run.back)h.slots[1]=rollWeapon(n,.4,h.slots)}); /* helpers find something better each floor */
  W.run.back=false;W.saveRun?.()}
export function nextLevel(){
  if(W.goNext||L.kind!=='dungeon')return;
  if(L.n%5===4)for(const h of W.heroes)h.second=true;
  for(const h of humans())count(h,'level');
  if(L.n>=14){W.over='win';return}W.goNext=true;
  if(BUFFLEVELS.includes(L.n)){W.picking=25;for(const h of W.heroes){h.offer=offerFor(h);if(h.bot||h.away)takeBuff(h,0)}}else go()}
const go=()=>{later(.5,()=>enter(L.n+1))};
/* ---------- buffs: everyone picks one of three before the next level starts ---------- */
export function offerFor(h){const l=BIDS.filter(b=>!has(h,b)&&(b!=='friends'||h.who==='engineer'||W.heroes.some(q=>q.bot))&&!(h.bot&&(b==='rich'||b==='bargain'||b==='lucky')));return shuffle(l).slice(0,3)}
export function takeBuff(h,i){const b=h.offer?.[i];if(!b)return;h.offer=null;W.src=h;giveBuff(h,b);sfx('clear');puff(h.x,h.y-8,20,['#f0c750','#f4f4f0','#8fe0f8'],90)}
export function stepPicking(dt){
  if(!(W.picking>0))return;W.picking-=dt;const left=W.heroes.filter(h=>h.offer);
  if(W.picking<=0)for(const h of left)takeBuff(h,ri(0,h.offer.length-1));
  if(!W.heroes.some(h=>h.offer)){W.picking=0;go()}}
export const newHaul=()=>({parts:{},found:{}});
/* a hero at the start of a run */
export function outfit(h){
  const o=newHero(h.who,h.id,h.bot,h.bot?{lv:h.lv}:kitOf(h.acct,h.who));Object.assign(o,{name:h.name,god:h.god});
  if(h.bot)o.slots[1]=pick(['shortbow','pistol','knives','sparkwand'].filter(q=>q!==o.slots[0]));else{o.slots[1]=h.acct?.carry||null;if(h.acct)h.acct.carry=null}
  Object.assign(h,o,{earned:0,kills:0,gold:0,sum:{},haul:newHaul(),offer:null,secs:0})}
export function startRun(bad=false){
  W.run={n:0,bad,themes:FLOORS.map(pick),rid:Math.floor(Math.random()*2**50)};for(const h of W.heroes)outfit(h);W.trade=[];enter(0)}
export function toCamp(){
  W.heroes=W.heroes.filter(h=>!h.bot);wipe();W.over=null;W.run=null;W.picking=0;W.levelNo=(W.levelNo||0)+1;makeLobby();
  W.heroes.forEach((h,i)=>{if(h.acct)dress(h);Object.assign(h,{gold:0,offer:null},spotFor(i,L.start))})}
