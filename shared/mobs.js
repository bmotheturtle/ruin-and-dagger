/* Mobs, bosses and everything they throw at you */
import { DT, L, TAU, W, clamp, dist, free, jolt, later, pick, puff, ri, rnd, roll, say, sfx, show, spawn } from './state.js';
import { T, addItem, addPortal, blocked, moveBody } from './world.js';
import { boom, roomAt } from './step.js';
import { canSee, hurt } from './heroes.js';
export const MOBS={
  slime:{hp:7,rad:7,mid:6,spd:82,art:'slime'},shroom:{hp:8,rad:7,mid:6,spd:30,art:'shroom'},boar:{hp:12,rad:8,mid:6,spd:34,art:'boar'},bat:{hp:5,rad:8,mid:8,spd:60,art:'bat',fly:1},
  archer:{hp:8,rad:6,mid:8,spd:38,art:'skel'},wraith:{hp:9,rad:7,mid:8,spd:34,art:'wraith',fly:1},bomber:{hp:6,rad:6,mid:6,spd:66,art:'bomber'},spitter:{hp:11,rad:7,mid:6,spd:0,art:'spitter'},dummy:{hp:999,rad:7,mid:8,spd:0,art:'dummy'}
};
export const KINDS=Object.keys(MOBS);
export function addMob(kind,x,y,o={}){
  const M=MOBS[kind],k=1+.17*L.n,hp=Math.round(M.hp*k*(1+.25*(W.heroes.length-1)));
  const m={id:W.nid++,past:[],at:0,kind,M,x,y,hp,max:hp,rad:M.rad,mid:M.mid,z:0,t:rnd(.3,.9),load:rnd(.8,2),a:rnd(0,TAU),fl:0,kx:0,ky:0,side:0,sideT:0,hop:false,act:0,face:1,step:0,burn:0,poison:0,slow:0,stun:0,...o};W.mobs.push(m);return m}
export function addDummy(x,y,moving){const m=addMob('dummy',x,y);Object.assign(m,{hp:1e6,max:1e6,home:x,moving,log:[],dps:0});return m}
export const enemies=()=>W.mobs.some(m=>!m.dead&&m.kind!=='dummy');

/* how far a push moves a mob */
export const kbOf=m=>m.boss?.06:m.kind==='dummy'?0:m.kind==='spitter'?.2:1;
export function hitMob(m,d,a,push,src,fx){
  if(m.dead||m.safe||W.mute)return;
  if(W.client)return W.onHit?.(m,d,a,push); /* the browser shows its guess; the server decides */
  const k=kbOf(m);m.hp-=d;m.fl=.09;m.kx+=Math.cos(a)*push*k;m.ky+=Math.sin(a)*push*k;
  if(fx){if(fx.burn)m.burn=Math.max(m.burn,fx.burn);if(fx.slow)m.slow=Math.max(m.slow,fx.slow);if(fx.freeze&&!m.boss)m.stun=Math.max(m.stun,fx.freeze);else if(fx.freeze)m.slow=1;if(fx.stun)m.stun=Math.max(m.stun,m.boss?fx.stun*.25:fx.stun);if(fx.poison)m.poison=Math.max(m.poison,fx.poison)}
  free(()=>{W.src=m;show('hit',m.id,d,src?src.id:0,m.x,m.y,m.kind);
    if(m.kind==='dummy'){m.log.push([W.time,d]);m.hp=m.max}
    if(m.boss)for(m.fed??=.9;m.hp>0&&m.hp<m.max*m.fed;m.fed-=.1)for(let i=0;i<1+W.heroes.length;i++)addItem({type:'energy',v:5,x:m.x+rnd(-26,26),y:m.y+rnd(6,24)}); /* long fights stay fed */
    if(m.hp<=0&&!m.dead)killMob(m,src)})}
function killMob(m,src){
  m.dead=true;if(src&&src.id&&!src.bot)src.kills++;show('die',m.id,m.x,m.y,m.kind);if(m.boss)return bossDown(m);
  if(m.kind==='bomber')later(.05,()=>{W.src=m;boom(m.x,m.y,24,6+L.n,null,null,'#f28a3a')});
  if(m.minion)return;
  for(let i=ri(1,2);i>0;i--)addItem({type:'energy',v:4,x:m.x+rnd(-8,8),y:m.y+rnd(-5,5)});
  if(roll()<.55)addItem({type:'coin',v:1+(roll()<L.n*.04?1:0),x:m.x+rnd(-8,8),y:m.y+rnd(-5,5)});
  if(roll()<.018*(1+.5*(W.heroes.length-1)))addItem({type:'hpot',x:m.x,y:m.y});
}
/* the nearest standing hero or turret */
export function prey(m){let b=null,q=1e9;for(const h of W.heroes)if(h.state==='ok'){const d=dist(h,m);if(d<q){q=d;b=h}}for(const t of W.turrets){const d=dist(t,m)*1.15;if(d<q){q=d;b=t}}return b}
const foe=(x,y,a,v,o={})=>spawn('shots',{foe:true,x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:4,d:1,t:0,col:['#e85aa0','#ffd5ea'],look:'foe',...o});
const fanOut=(x,y,a,n,sp,v,o)=>{for(let i=0;i<n;i++)foe(x,y,a+(n>1?(i/(n-1)-.5)*sp:0),v,o)};
const ringOut=(x,y,n,v,off=0,o)=>{for(let i=0;i<n;i++)foe(x,y,off+i/n*TAU,v,o)};
const warn=(x,y,R,t,o={})=>spawn('warns',{x,y,R,t,t0:t,d:1,col:'#ff5a5a',...o});
const FOECOL={slime:['#5fd068','#d8ffd0'],shroom:['#e85aa0','#ffd5ea'],archer:['#e6dfc8','#ffffff'],wraith:['#8fe0f8','#ffffff'],spitter:['#ff8ac0','#fff0a0']};

export function updateMob(m,dt){
  m.fl-=dt;
  if(m.burn>0||m.poison>0){m.dot=(m.dot||0)+dt;if(m.dot>.4){m.dot=0;const d=(m.burn>0?1:0)*(1+L.n*.22)+(m.poison>0?1+L.n*.18:0);hitMob(m,d,0,0)}m.burn-=dt;m.poison-=dt;if(m.dead)return}
  if(m.kind==='dummy'){m.log=m.log.filter(q=>W.time-q[0]<3);if(m.moving)m.x=m.home+Math.sin(W.time*.9)*26;return}
  if(m.slow>0)m.slow-=dt;const sp=m.slow>0?.5:1;
  let vx=m.kx,vy=m.ky;const f=Math.pow(.002,dt);m.kx*=f;m.ky*=f;
  if(m.stun>0){m.stun-=dt;moveBody(m,vx*dt,vy*dt,6,3,m.M.fly?2:0);return}
  if(m.boss){bossStep(m,dt*(m.slow>0?.85:1));return}
  const q=prey(m),dts=dt*sp;m.t-=dts;m.load-=dts;m.sideT-=dt;if(m.sideT<=0)m.side=0;
  const rage=1+Math.min(.5,L.n*.03);
  if(q){
    const dx=q.x-m.x,dy=q.y-m.y,d=Math.hypot(dx,dy)||1,A=Math.atan2(dy,dx);if(Math.abs(dx)>3)m.face=dx>0?1:-1;
    if(m.kind==='slime'){
      if(m.hop){m.z=Math.sin(clamp(1-m.t/.42,0,1)*Math.PI)*8;const v=m.M.spd*sp*rage;vx+=Math.cos(m.a)*v;vy+=Math.sin(m.a)*v;if(m.t<=0){m.hop=false;m.z=0;m.t=rnd(.28,.6)/rage}}
      else if(m.t<=0){m.hop=true;m.t=.42;m.a=A+m.side+rnd(-.25,.25)}
    }else if(m.kind==='shroom'||m.kind==='archer'){
      const ar=m.kind==='archer';
      if(m.act>0){m.act-=dts;if(m.act<=0){m.load=rnd(1.7,2.6)/rage;if(ar)foe(m.x,m.y-8,A,155,{look:'fline',len:7,col:FOECOL.archer});else fanOut(m.x,m.y-6,Math.atan2(dy-1,dx),L.n>6?5:3,L.n>6?1:.6,76,{col:FOECOL.shroom})}}
      else{const s=(d>(ar?130:105)||!canSee(m,q.x,q.y)?1:d<55?-1:0)*m.M.spd*sp,a=A+m.side;vx+=Math.cos(a)*s;vy+=Math.sin(a)*s;m.step+=Math.abs(s)*dt;if(m.load<=0&&d<200&&canSee(m,q.x,q.y))m.act=.55}
    }else if(m.kind==='boar'){
      if(m.hop){vx+=Math.cos(m.a)*210;vy+=Math.sin(m.a)*210;m.step+=dt*200;if(m.t<=0){m.hop=false;m.load=rnd(1.2,2.2)/rage}}
      else if(m.act>0){m.act-=dts;if(m.act<=0){m.hop=true;m.t=.55}}
      else{const a=A+m.side;vx+=Math.cos(a)*m.M.spd*sp;vy+=Math.sin(a)*m.M.spd*sp;m.step+=30*dt;if(m.load<=0&&d<125&&canSee(m,q.x,q.y)){m.act=.55;m.a=A}}
    }else if(m.kind==='bat'){
      m.z=6+Math.sin(W.time*6+m.step)*3;if(m.hop){vx+=Math.cos(m.a)*150*sp;vy+=Math.sin(m.a)*150*sp;if(m.t<=0){m.hop=false;m.load=rnd(1,1.9)/rage}}
      else{const a=A+(d<62?1.7*(m.dir||(m.dir=roll()<.5?1:-1)):.3*m.dir||0);vx+=Math.cos(a)*m.M.spd*sp;vy+=Math.sin(a)*m.M.spd*sp;if(m.load<=0&&d<95){m.hop=true;m.t=.5;m.a=A}}
    }else if(m.kind==='wraith'){
      m.z=4+Math.sin(W.time*3+m.a)*2;if(m.act>0){m.act-=dts;if(m.act<=0){m.load=rnd(2,3)/rage;foe(m.x,m.y-12,A,58,{home:1.5,l:3.4,look:'orb',col:FOECOL.wraith})}}
      else{const s=d>80?m.M.spd:d<45?-m.M.spd:0,a=A+.6*(m.dir||(m.dir=roll()<.5?1:-1));vx+=Math.cos(a)*s*sp;vy+=Math.sin(a)*s*sp;if(m.load<=0&&d<180)m.act=.6}
    }else if(m.kind==='bomber'){
      if(m.act>0){m.act-=dts;if(m.act<=0){m.dead=true;show('die',m.id,m.x,m.y,'');boom(m.x,m.y,30,0,'foe',null,'#f28a3a')}}
      else{const a=A+m.side;vx+=Math.cos(a)*m.M.spd*sp*rage;vy+=Math.sin(a)*m.M.spd*sp*rage;m.step+=60*dt;if(d<22)m.act=.6}
    }else if(m.kind==='spitter'){
      if(m.act>0){m.act-=dts;if(m.act<=0){m.load=rnd(2,2.9)/rage;ringOut(m.x,m.y-6,L.n>8?12:8,66,rnd(0,1),{col:FOECOL.spitter})}}else if(m.load<=0&&d<170)m.act=.6}
    if(d<m.rad+5&&Math.abs(dy)<9&&m.kind!=='bomber'&&m.kind!=='wraith'){if(q.C)hurt(q,1,A,true);else if(!(m.bite>W.time)){m.bite=W.time+.6;q.hp-=2;q.fl=.1}}
  }
  for(const o of W.mobs)if(o!==m&&!o.boss){const ox=m.x-o.x,oy=m.y-o.y;if(Math.abs(ox)<13&&Math.abs(oy)<13){const e=Math.hypot(ox,oy);if(e<13&&e>.1){vx+=ox/e*30;vy+=oy/e*30}}}
  if(m.kind==='spitter'){vx=m.kx;vy=m.ky}
  if(moveBody(m,vx*dt,vy*dt,6,3,m.M.fly?2:0)&&!m.side){m.side=roll()<.5?1.3:-1.3;m.sideT=.9}
}

/* ---------- bosses ---------- */
export const BOSS={
  rustroot:{n:'Old Rustroot',rad:15,mid:18,spd:22,w:46,h:48,drop:'rootcleaver',col:['#d8672e','#f0c750']},
  gloop:{n:'King Gloop',rad:20,mid:14,spd:0,w:48,h:42,drop:'gloopgun',col:['#5fd068','#d8ffd0']},
  warden:{n:'Frostbite Warden',rad:18,mid:18,spd:24,w:50,h:46,drop:'icicle',col:['#6cc0ee','#ffffff']},
  prism:{n:'Prism Queen',rad:15,mid:22,spd:30,w:50,h:48,drop:'prismray',fly:1,col:['#cf8aff','#ffffff']},
  guardian:{n:'Forge Guardian',rad:18,mid:19,spd:28,w:52,h:48,drop:'forgehammer',col:['#f28a3a','#fff0a0']},
  baron:{n:'Bone Baron',rad:14,mid:20,spd:28,w:48,h:50,drop:'baronscythe',fly:1,col:['#e6dfc8','#7cff9a']}
};
const BOSSHP=[340,950,2100];
export function addBoss(id,x,y){
  const B=BOSS[id],f=Math.floor(L.n/5),hp=Math.round(BOSSHP[f]*(1+.7*(W.heroes.length-1)));
  const m={id:W.nid++,past:[],at:0,kind:id,M:{fly:B.fly},B,boss:true,x,y,hp,max:hp,rad:B.rad,mid:B.mid,z:0,t:0,fl:0,kx:0,ky:0,burn:0,poison:0,slow:0,stun:0,face:1,step:0,wait:1.6,gen:null,last:-1,room:roomAt(x,y),rage:false,vx:0,vy:0};W.mobs.push(m);W.boss=m;sfx('roar');jolt(4);say(B.n,2.6);return m}
export const aimOf=m=>{const q=prey(m);return q?Math.atan2(q.y-m.y,q.x-m.x):rnd(0,TAU)};
const inRoom=(m,x,y,pad=1)=>{const q=m.room;return[clamp(x,(q.x0+pad)*T,(q.x1+1-pad)*T),clamp(y,(q.y0+pad)*T,(q.y1+1-pad)*T)]};
const someSpot=m=>{const q=m.room;return[rnd((q.x0+1)*T,q.x1*T),rnd((q.y0+1)*T,q.y1*T)]};
const heavy=()=>L.n>=10?2:1; /* the biggest hits do 2 on the last floor */
function*leap(m,x,y,h,secs){[x,y]=inRoom(m,x,y,2);const x0=m.x,y0=m.y;m.safe=h>60;for(let t=0;t<secs;t+=DT){const q=t/secs;m.x=x0+(x-x0)*q;m.y=y0+(y-y0)*q;m.z=Math.sin(q*Math.PI)*h;yield 0}m.x=x;m.y=y;m.z=0;m.safe=false;jolt(4);sfx('boom')}
function*rushAt(m,a,v,secs,each){for(let t=0;t<secs;t+=DT){if(moveBody(m,Math.cos(a)*v*DT,Math.sin(a)*v*DT,m.rad*.7,5,2)&&t>.08){jolt(5);sfx('boom');return}m.step+=DT*v;each&&each(t);yield 0}}
const roots=(m,a,n,gap=15)=>{for(let i=1;i<=n;i++){const x=m.x+Math.cos(a)*i*gap,y=m.y+Math.sin(a)*i*gap;if(!blocked(x,y,2,2,2))warn(x,y,9,.45+i*.055,{spike:1})}};
/* each attack is a small script: "yield 0.5" means wait half a second */
const ATTACKS={
  rustroot:[
    function*(m){for(let i=0;i<3;i++){const a=aimOf(m);roots(m,a,14);if(m.rage){roots(m,a+.45,12);roots(m,a-.45,12)}yield .6}yield .5},
    function*(m){const s=roll()<.5?1:-1;for(let i=0;i<(m.rage?40:28);i++){for(let k=0;k<(m.rage?4:3);k++)foe(m.x,m.y-16,i*.21*s+k*TAU/(m.rage?4:3),82,{look:'leaf',col:['#d8672e','#f0c750']});if(i%3===0)sfx('shoot',.4);yield .085}},
    function*(m){for(let i=0;i<(m.rage?10:7);i++){const h=prey(m),[x,y]=h&&i%2===0?inRoom(m,h.x+rnd(-14,14),h.y+rnd(-14,14)):someSpot(m);warn(x,y,15,.95,{fall:'acorn'});yield .14}yield .8},
    function*(m){warn(m.x,m.y,36,.8,{d:heavy()});yield .8;spawn('waves',{x:m.x,y:m.y,R:20,v:115,max:210,w:7});if(m.rage){yield .5;spawn('waves',{x:m.x,y:m.y,R:20,v:115,max:210,w:7})}yield .5},
    function*(m){say('Seedlings!',1);for(let i=0;i<3;i++){const[x,y]=someSpot(m);spawn('marks',{x,y,kind:'slime',t:.8,minion:true})}yield 1.2}],
  gloop:[
    function*(m){const h=prey(m);if(!h)return;warn(...inRoom(m,h.x,h.y,2),30,.95,{d:heavy()});yield*leap(m,h.x,h.y,70,.95);ringOut(m.x,m.y-8,m.rage?18:12,84,rnd(0,1),{look:'goo',col:m.B.col});spawn('waves',{x:m.x,y:m.y,R:20,v:120,max:110,w:6});yield .5},
    function*(m){for(let i=0;i<(m.rage?7:5);i++){fanOut(m.x,m.y-14,aimOf(m),3,.5,118,{look:'goo',col:m.B.col});sfx('shoot',.7);yield .28}},
    function*(m){for(let i=0;i<(m.rage?5:3);i++){const a=aimOf(m);warn(...inRoom(m,m.x+Math.cos(a)*60,m.y+Math.sin(a)*60,2),26,.5);yield*leap(m,m.x+Math.cos(a)*60,m.y+Math.sin(a)*60,28,.5);ringOut(m.x,m.y-6,8,74,rnd(0,1),{look:'goo',col:m.B.col});yield .12}},
    function*(m){say('Split!',1);for(let i=0;i<(m.rage?4:3);i++){const a=i*TAU/3;puff(m.x,m.y-10,8,m.B.col);addMob('slime',...inRoom(m,m.x+Math.cos(a)*30,m.y+Math.sin(a)*24),{minion:true,kx:Math.cos(a)*200,ky:Math.sin(a)*200})}yield .9},
    function*(m){for(let i=0;i<9;i++){const[x,y]=someSpot(m);warn(x,y,18,.85,{fall:'goo',pool:'goo'});yield .12}yield .7}],
  warden:[
    function*(m){for(let i=0;i<3;i++){fanOut(m.x,m.y-20,aimOf(m)+(i%2?.09:0),m.rage?9:7,1.3,128,{look:'fline',len:7,col:['#6cc0ee','#ffffff']});sfx('zap',.8);yield .42}},
    function*(m){const off=roll()<.5?0:Math.PI/4;for(let k=0;k<(m.rage?8:4);k++){const a=off+k*(m.rage?Math.PI/4:Math.PI/2);for(let i=1;i<14;i++){const x=m.x+Math.cos(a)*i*16,y=m.y+Math.sin(a)*i*16;if(!blocked(x,y,2,2,2))warn(x,y,9,.55+i*.05,{spike:2,col:'#8fe0f8'})}}yield 1.5},
    function*(m){const s=roll()<.5?1:-1;for(let i=0;i<46;i++){for(let k=0;k<3;k++)foe(m.x,m.y-20,(i*.13+k*TAU/3)*s,72,{look:'snow',col:['#a8e0ff','#ffffff']});yield .075}},
    function*(m){const a=aimOf(m);m.shake=.7;for(let i=1;i<12;i++)warn(m.x+Math.cos(a)*i*18,m.y+Math.sin(a)*i*18,8,.7,{soft:1,col:'#8fe0f8'});yield .7;let k=0;yield*rushAt(m,a,270,.8,()=>{if(++k%5===0){foe(m.x,m.y-8,a+Math.PI/2,70,{look:'snow',col:['#a8e0ff','#fff']});foe(m.x,m.y-8,a-Math.PI/2,70,{look:'snow',col:['#a8e0ff','#fff']})}});ringOut(m.x,m.y-12,12,95,0,{look:'fline',len:6,col:['#6cc0ee','#ffffff']});yield .6},
    function*(m){for(let i=0;i<(m.rage?3:2);i++){warn(m.x,m.y,32,.6,{d:heavy(),col:'#8fe0f8'});yield .6;spawn('waves',{x:m.x,y:m.y,R:20,v:125,max:230,w:7,col:'#8fe0f8',slow:1});yield .35}yield .4}],
  prism:[
    function*(m){const n=m.rage?6:4,off=rnd(0,1),s=roll()<.5?1:-1;for(let k=0;k<n;k++)spawn('beams',{own:m,a:off+k*TAU/n,len:240,warn:.9,t:3.1,spin:.42*s,w:5,col:m.B.col});yield 4.2},
    function*(m){for(let i=0;i<3;i++){const[x,y]=someSpot(m);puff(m.x,m.y-20,18,m.B.col,110);m.x=x;m.y=y;[m.x,m.y]=inRoom(m,x,y,3);puff(m.x,m.y-20,18,m.B.col,110);sfx('zap',1.2);yield .4;ringOut(m.x,m.y-20,m.rage?18:13,92,i*.13,{look:'fline',len:6,col:m.B.col});yield .45}},
    function*(m){for(let i=0;i<(m.rage?8:5);i++){const h=prey(m),[x,y]=h&&i%2?inRoom(m,h.x,h.y):someSpot(m);warn(x,y,12,.85,{fall:'shard',col:'#cf8aff',then:()=>ringOut(x,y-4,6,82,rnd(0,1),{look:'fline',len:5,col:m.B.col,l:1.4})});yield .22}yield .9},
    function*(m){for(let i=0;i<(m.rage?10:6);i++){foe(m.x+(i%2?20:-20),m.y-24,aimOf(m)+(i%2?.9:-.9),92,{home:1.7,l:3.6,look:'orb',col:m.B.col});sfx('shoot',.6);yield .2}},
    function*(m){for(let w=0;w<2;w++){const q=m.room,gap=ri(3,q.h-4);for(let j=0;j<q.h;j++)if(Math.abs(j-gap)>1)foe((w?q.x1+.5:q.x0+.5)*T,(q.y0+j+.5)*T-6,w?Math.PI:0,88,{look:'orb',col:m.B.col,l:5});yield 1.1}yield .6}],
  guardian:[
    function*(m){const a=aimOf(m);for(let i=1;i<9;i++)warn(m.x+Math.cos(a)*i*20,m.y+Math.sin(a)*i*20,14,.5+i*.07,{pool:'fire',col:'#f28a3a',d:i<3?heavy():1});yield .6;if(m.rage)for(const o of[-.6,.6])for(let i=1;i<9;i++)warn(m.x+Math.cos(a+o)*i*20,m.y+Math.sin(a+o)*i*20,14,.4+i*.07,{pool:'fire',col:'#f28a3a'});yield 1},
    function*(m){for(let i=0;i<(m.rage?16:10);i++){const h=pick(W.heroes.filter(h=>h.state==='ok'))||m,[x,y]=i%3?inRoom(m,h.x+h.vx*.5+rnd(-10,10),h.y+h.vy*.5+rnd(-10,10)):someSpot(m);warn(x,y,17,.9,{fall:'meteor',pool:i%2?'fire':null,col:'#f28a3a'});yield .2}yield .7},
    function*(m){for(let k=0;k<(m.rage?3:2);k++){const a=aimOf(m);m.shake=.55;for(let i=1;i<11;i++)warn(m.x+Math.cos(a)*i*18,m.y+Math.sin(a)*i*18,8,.55,{soft:1,col:'#f28a3a'});yield .55;let z=0;yield*rushAt(m,a,290,.7,()=>{if(++z%6===0)spawn('zones',{kind:'fire',x:m.x,y:m.y,R:12,t:2.4,d:1})});ringOut(m.x,m.y-8,10,88,rnd(0,1),{look:'orb',col:['#f28a3a','#fff0a0']});yield .45}},
    function*(m){const a=aimOf(m),s=roll()<.5?1:-1;for(let i=0;i<34;i++){const b=a+(-1+i/17)*.95*s;foe(m.x,m.y-10,b+rnd(-.05,.05),rnd(120,150),{look:'flame',l:1.5,col:['#f28a3a','#fff0a0']});if(m.rage)foe(m.x,m.y-10,b+Math.PI+rnd(-.05,.05),130,{look:'flame',l:1.5,col:['#f28a3a','#fff0a0']});if(i%3===0)sfx('boom',.25);yield .055}yield .4},
    function*(m){warn(m.x,m.y,42,.75,{d:heavy(),col:'#f28a3a'});yield .75;for(let i=0;i<(m.rage?3:1);i++){spawn('waves',{x:m.x,y:m.y,R:20,v:130,max:230,w:7,col:'#f28a3a'});yield .55}}],
  baron:[
    function*(m){for(let i=0;i<4;i++){const a=aimOf(m);for(const o of m.rage?[-.7,-.25,.25,.7]:[-.5,.5])foe(m.x,m.y-20,a+o,165,{look:'bone',ret:1,l:2.6,col:['#e6dfc8','#fff'],curve:-o*1.5});sfx('swing');yield .45}yield .6},
    function*(m){for(let i=0;i<(m.rage?9:6);i++){foe(m.x+rnd(-14,14),m.y-30,-Math.PI/2+rnd(-1,1),76,{home:1.9,l:4,look:'skull',col:['#e6dfc8','#7cff9a']});sfx('zap',.6);yield .24}yield .4},
    function*(m){say('Rise!',1);for(let i=0;i<(m.rage?4:3);i++){const[x,y]=someSpot(m);spawn('marks',{x,y,kind:'archer',t:.9,minion:true})}yield 1.2},
    function*(m){for(let k=0;k<(m.rage?4:3);k++){const h=prey(m);if(!h)return;puff(m.x,m.y-20,16,['#43325f','#7cff9a'],90);const a=rnd(0,TAU),[x,y]=inRoom(m,h.x+Math.cos(a)*30,h.y+Math.sin(a)*22,2);m.x=x;m.y=y;sfx('zap');warn(m.x,m.y,36,.55,{d:heavy(),col:'#7cff9a',slash:1});yield .62;fanOut(m.x,m.y-16,aimOf(m),5,1.4,110,{look:'orb',col:['#7cff9a','#fff']});yield .3}},
    function*(m){const s=roll()<.5?1:-1;for(let i=0;i<44;i++){foe(m.x,m.y-20,i*.33*s,88,{look:'orb',col:['#7cff9a','#ffffff']});foe(m.x,m.y-20,-i*.21*s+2,66,{look:'orb',col:['#cf8aff','#ffffff']});if(i%11===0){const h=prey(m);if(h)warn(h.x,h.y,16,.8,{spike:3,col:'#7cff9a'})}yield .075}}]
};
function bossStep(m,dt){
  const q=prey(m);m.shake=Math.max(0,(m.shake||0)-dt);if(q&&!m.gen&&Math.abs(q.x-m.x)>4)m.face=q.x>m.x?1:-1;
  if(!m.rage&&m.hp<m.max*.5){m.rage=true;say(m.B.n+' is furious!',2);sfx('roar');jolt(5);spawn('ringFx',{x:m.x,y:m.y,R:10,max:120,v:260,col:'#ff5a5a'});m.wait=.6;m.gen=null;m.z=0;m.safe=false;clearBeams()}
  if(m.gen){m.hold=(m.hold||0)-dt;let k=0;while(m.hold<=0&&m.gen&&k++<4){const o=m.gen.next();if(o.done){m.gen=null;m.wait=rnd(.7,1.3)*(m.rage?.7:1);m.hold=0;m.safe=false}else{m.hold=Math.max(m.hold,-.05)+o.value;if(!o.value){m.hold=0;break}}}}
  else{
    m.wait-=dt;if(q){const a=Math.atan2(q.y-m.y,q.x-m.x),d=dist(q,m),v=d>70?m.B.spd:d<40?-m.B.spd*.5:0;if(v){moveBody(m,Math.cos(a)*v*dt,Math.sin(a)*v*dt,m.rad*.7,5,2);m.step+=Math.abs(v)*dt}}
    if(m.wait<=0&&q){const A=ATTACKS[m.kind];let i=ri(0,A.length-1);if(i===m.last)i=(i+1)%A.length;m.last=i;m.gen=A[i](m);m.hold=0}}
  if(m.B.fly&&!m.gen)m.z=3+Math.sin(W.time*2.4)*2;
  if(q&&q.C&&m.z<14&&Math.hypot(q.x-m.x,(q.y-m.y)*1.3)<m.rad+4)hurt(q,1,Math.atan2(q.y-m.y,q.x-m.x),true);
}
function bossDown(m){
  W.boss=null;clearFoes();W.marks=[];jolt(8);sfx('roar');sfx('boom',1.5);say(m.B.n+' defeated!',3);
  for(let i=0;i<9;i++)later(i*.09,()=>{W.src=m;puff(m.x+rnd(-20,20),m.y-rnd(0,34),16,[...m.B.col,'#f4f4f0'],120);sfx('boom',.5)});
  for(const o of W.mobs)if(!o.boss&&!o.dead){o.dead=true;show('die',o.id,o.x,o.y,o.kind)}
  later(.9,()=>{
    const[x,y]=inRoom(m,m.x,m.y,3);W.heroes.filter(h=>!h.bot).forEach((h,i,a)=>addItem({type:'weapon',id:m.B.drop,x:x+(i-(a.length-1)/2)*30,y:y+6}));say('Unique weapon!',2.4); /* one each */
    for(let i=0;i<16+L.n;i++)addItem({type:'coin',v:1+Math.floor(L.n/5),x:x+rnd(-34,34),y:y+rnd(-22,26)});for(let i=0;i<W.heroes.length;i++){addItem({type:'hpot',x:x-26-i*10,y:y-4});addItem({type:'epot',x:x+26+i*10,y:y-4})}
    addPortal(m.room.px,m.room.y0*T+38)});
}
/* take every danger off the field */
export function clearFoes(){W.warns=[];W.waves=[];W.beams=[];W.zones=W.zones.filter(z=>z.own);W.shots=W.shots.filter(s=>!s.foe);if(W.server)free(()=>show('clear'))}
function clearBeams(){W.beams=[];if(W.server)show('clearBeams')}
