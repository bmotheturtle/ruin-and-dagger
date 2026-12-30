/* Characters, their abilities, being hurt, being revived, and the computer helper */
import { L, W, angDiff, clamp, dist, feel, free, jolt, num, puff, rnd, roll, sfx, showTo, spawn, tell } from './state.js';
import { FL, T, addItem, blocked, moveBody, propsNear, useThing } from './world.js';
import { RAR, WEAPONS, attack, chainBolt, swing, view } from './weapons.js';
import { clearFoes, hitMob } from './mobs.js';
export const abPow=()=>1+.13*(L&&L.n>0?L.n:0); /* abilities grow with depth so they stay useful */
export const CHARS={
  rogue:{n:'Rogue',desc:'Quick on his feet. Leaves and wind follow every dash.',hp:5,sh:3,en:100,spd:86,start:'sword',ab:{n:'Gust dash',desc:'Dash the way you walk. Nothing can hurt you during it.',icon:'dash',cd:1.6,
    use(h){const[x,y]=h.mv,l=Math.hypot(x,y);h.dash=.19;h.dx=l>.1?x/l:Math.cos(h.aim);h.dy=l>.1?y/l:Math.sin(h.aim);h.kx=h.ky=0;sfx('dash')}}},
  assassin:{n:'Assassin',desc:'Strikes once, very hard, out of the dark.',hp:4,sh:3,en:100,spd:92,start:'dagger',ab:{n:'Shadow rush',desc:'Run incredibly fast until you touch an enemy, then slash for big damage.',icon:'rush',cd:4,
    use(h){h.rush=1.5;const[x,y]=h.mv,l=Math.hypot(x,y);h.dx=l>.1?x/l:Math.cos(h.aim);h.dy=l>.1?y/l:Math.sin(h.aim);sfx('dash');puff(h.x,h.y-6,12,['#1a1622','#4b3a7a'],70)}}},
  engineer:{n:'Engineer',desc:'Sturdy, and never works alone.',hp:6,sh:3,en:110,spd:80,start:'pistol',ab:{n:'Turret',desc:'Drop a turret that shoots enemies. It has health and blocks shots, so stand behind it.',icon:'turret',cd:10,
    use(h){let x=h.x+Math.cos(h.aim)*18,y=h.y+Math.sin(h.aim)*15;if(blocked(x,y,8,4)){x=h.x;y=h.y}
      if(W.client)return;const old=W.turrets.filter(t=>t.own===h);if(old.length>1){old[0].hp=0}
      const hp=Math.round(14*abPow());W.turrets.push({id:W.nid++,own:h,x,y,hp,max:hp,t:16,cd:.3,aim:h.aim,fl:0,up:0});sfx('door');puff(x,y-4,10,['#a3abbc','#f0c750'])}}},
  wizard:{n:'Wizard',desc:'Lots of energy and a temper.',hp:4,sh:3,en:150,spd:82,start:'sparkwand',ab:{n:'Chain lightning',desc:'A bolt that jumps through 3 enemies and stuns them.',icon:'chain',cd:4,
    use(h){if(W.client)return;const near=W.mobs.filter(m=>!m.dead&&dist(m,h)<175).sort((a,b)=>dist(a,h)-dist(b,h)),f=near.find(m=>Math.abs(angDiff(Math.atan2(m.y-h.y,m.x-h.x),h.aim))<.8)||near[0];
      if(!f){h.acd=.4;showTo(h,'num',h.x,h.y-32,'No target','#8fe0f8');return}
      chainBolt(h.x,h.y-14,f,3,9*abPow()*h.dmul,h,120,'#8fe0f8',.6);sfx('zap',1.6);jolt(2);puff(h.x,h.y-14,10,['#8fe0f8','#ffffff'])}}},
  priest:{n:'Priest',desc:'Keeps everyone standing.',hp:5,sh:4,en:110,spd:82,start:'mace',ab:{n:'Blessed circle',desc:'Stand on it to heal. Touching it gives a shield plus faster attacks and walking for 10 seconds.',icon:'circle',cd:16,
    use(h){if(W.client)return;W.circles.push({id:W.nid++,own:h,x:h.x,y:h.y,R:40,t:9,a:0,got:new Set()});sfx('heal');spawn('ringFx',{x:h.x,y:h.y,R:4,max:44,v:120,col:'#fff0a0'})}}}
};
export const CIDS=Object.keys(CHARS);
export const newHero=(who,id=0,bot=false)=>{
  const C=CHARS[who];
  return{id,who,C,bot,x:0,y:0,max:C.hp,hp:C.hp,maxSh:C.sh,sh:C.sh,maxEn:C.en,en:C.en,inv:0,quiet:9,fl:0,kx:0,ky:0,vx:0,vy:0,mv:[0,0],aim:0,aimD:0,flip:false,walk:0,moving:false,slots:[C.start,null],cur:0,cd:0,sw:-1,swT:.3,side:1,fired:false,shotN:0,kick:0,acd:0,ready:0,dash:0,rush:0,dx:0,dy:0,state:'ok',st:0,second:true,rev:0,revBy:0,buff:0,bonus:0,healT:0,slow:0,rate:1,dmul:1,gold:0,god:false,seq:0,lag:0,struck:null,think:0,side2:1}};
/* what your own browser needs to carry on from the server's version of you */
export const OWN='who x y max hp maxSh sh maxEn en inv quiet fl kx ky vx vy mv aim aimD flip walk moving slots cur cd sw swT side fired shotN kick acd ready dash rush dx dy state st second rev revBy buff bonus slow rate dmul gold god'.split(' ');
export const STATES=['ok','kneel','down','poof'];
export const freeEnergy=h=>L.kind==='lobby'||h.god;

const SHIELD_WAIT=6,SHIELD_RATE=.5;
export function hurt(h,d,a,contact){
  if(W.client||h.inv>0||h.dash>0||h.state!=='ok'||W.over||h.god||(contact&&h.rush>0))return false;
  return free(()=>{W.src=h;h.inv=.9;h.quiet=0;h.fl=.12;h.kx=Math.cos(a)*130;h.ky=Math.sin(a)*130;showTo(h,'shake',3);sfx('hurt');
    for(let i=0;i<d;i++){
      if(h.bonus>0){h.bonus--;puff(h.x,h.y-10,7,['#f0c750','#f4f4f0'])}
      else if(h.sh>=1){h.sh-=1;puff(h.x,h.y-10,7,['#a3abbc','#f4f4f0'])}
      else{h.sh=0;h.hp-=1;puff(h.x,h.y-10,8,['#d8404a','#ff9aa5'])}
    }
    if(h.hp<=0)fall(h);return true})}
function fall(h){
  h.hp=0;h.st=0;h.dash=h.rush=0;h.sw=-1;h.vx=h.vy=0;h.moving=false;sfx('down');
  if(W.heroes.length>1){ /* with a teammate there's no Last stand: someone has to revive you */
    h.state='down';h.rev=0;for(const q of W.heroes)tell(q,q===h?'You are down! Hold on':nameOf(h)+' is down! Stand close to revive',2.6);
    if(!W.heroes.some(q=>q.state==='ok'))for(const q of W.heroes){q.state='poof';q.st=0}
  }else{clearFoes();if(h.second){h.state='kneel';h.second=false;tell(h,'Last stand',2)}else h.state='poof'}
}
const nameOf=h=>h.name||h.C.n;
function getUp(h,hp,sh){
  h.state='ok';h.hp=hp;h.sh=sh;h.inv=2;h.rev=0;W.src=h;showTo(h,'shake',3);sfx('clear');puff(h.x,h.y-8,30,['#f0c750','#f4f4f0','#f0953e'],130);spawn('ringFx',{x:h.x,y:h.y-4,R:8,max:75,v:200,col:'#f0c750'});
  for(const m of W.mobs){const a=Math.atan2(m.y-h.y,m.x-h.x),d=dist(m,h);if(d<75&&!m.boss){m.kx+=Math.cos(a)*230;m.ky+=Math.sin(a)*230}}
}
export const canSee=(a,x,y)=>{const dx=x-a.x,dy=y-a.y,n=Math.ceil(Math.hypot(dx,dy)/7);for(let i=1;i<n;i++)if(blocked(a.x+dx*i/n,a.y+dy*i/n,1,1,1))return false;return true};
export function findTarget(h,max){
  let b=null,q=1e9;for(const m of W.mobs){if(m.dead)continue;const d=dist(m,h);if(d>max)continue;const s=d+(canSee(h,m.x,m.y)?0:300);if(s<q){q=s;b=m}}
  if(!b)for(const p of propsNear(h.x,h.y,64))if(p.chunk){const x=p.x+p.w/2,y=p.y+p.h/2;return{x,y,mid:4}}
  return b}
export const nearItem=h=>{let b=null,q=30;for(const i of W.items)if(i.type==='weapon'||i.price){const d=dist(i,h);if(d<q){q=d;b=i}}for(const t of L.things){if(t.off)continue;const d=Math.hypot(t.x-h.x,t.y-h.y);if(d<(t.r||26)&&d<q+(t.r||0)){q=d;b=t}}return b};
function takeWeapon(h,id,x,y){
  const free=h.slots.indexOf(null);let old=null;
  if(free>=0){h.slots[free]=id;h.cur=free}else{old=h.slots[h.cur];h.slots[h.cur]=id}
  if(old&&L.kind!=='lobby')addItem({type:'weapon',id:old,x,y});
  h.sw=-1;h.cd=.15;h.side=1;const w=WEAPONS[id];num(h.x,h.y-32,w.n,RAR[w.rar].c);puff(h.x,h.y-8,8,['#f0c750','#f4f4f0']);sfx('pick')}
/* server only */
function interact(h){
  if(h.state!=='ok'||h.sw>=0)return;const it=nearItem(h);if(!it)return;W.src=h;
  if(it.kind){useThing(h,it);return}
  if(it.price){if(h.gold<it.price){tell(h,'Not enough gold',1.2);return}h.gold-=it.price;sfx('coin');
    if(it.bank!=null){h.carry=it.id;W.trade[it.bank]=null;tell(h,'Yours for the next run',1.6);W.save?.(h);if(h.slots[1])h.slots[1]=null}}
  W.items.splice(W.items.indexOf(it),1);
  if(it.type==='weapon')takeWeapon(h,it.id,it.x,it.y);else drink(h,it.type)
}
export function drink(h,type){W.src=h;if(type==='hpot'){h.hp=Math.min(h.max,h.hp+2);num(h.x,h.y-32,'+2 health','#ff7a86')}else{h.en=Math.min(h.maxEn,h.en+45);num(h.x,h.y-32,'+45 energy','#8fe0f8')}sfx('heal');puff(h.x,h.y-8,10,type==='hpot'?['#d8404a','#ff9aa5']:['#4aa0f0','#a8e0ff'])}

/* one step of one hero. inp: {s, x, y, aim, d, fire, ab, swap, grab} */
export function updateHero(h,dt,inp){
  W.actor=h.id;W.src=h;h.seq=inp.s;
  h.inv-=dt;h.fl-=dt;h.quiet+=dt;h.ready-=dt;h.kick=Math.max(0,h.kick-dt*26);
  const drag=Math.pow(.0015,dt);h.kx*=drag;h.ky*=drag;
  if(h.buff>0&&(h.buff-=dt)<=0){h.buff=0;h.bonus=0}h.rate=h.buff>0?1.35:1;
  if(h.state==='ok'){
    if(h.acd>0&&(h.acd-=dt)<=0)h.ready=.25;
    h.cd-=dt*h.rate;h.mv=[inp.x,inp.y];const mag=Math.hypot(inp.x,inp.y);h.moving=mag>.1;h.aimD=inp.d;
    if(inp.swap&&h.sw<0){if(h.slots[1-h.cur]){h.cur=1-h.cur;h.cd=Math.max(h.cd*.5,.12);h.side=1;const w=WEAPONS[h.slots[h.cur]];feel('num',h.x,h.y-32,w.n,RAR[w.rar].c);feel('sfx','click',1,h.x,h.y)}else feel('say','Your second slot is empty',1.2)}
    if(inp.grab&&W.server)free(()=>interact(h));
    const sp=h.C.spd*(h.buff>0?1.3:1)*(h.slow>0?.55:1);if(h.slow>0)h.slow-=dt;
    const g=1-Math.exp(-20*dt);h.vx+=(inp.x*sp-h.vx)*g;h.vy+=(inp.y*sp-h.vy)*g;
    if(h.dash>0){
      const q=Math.min(dt,h.dash);moveBody(h,h.dx*340*q,h.dy*340*q,5,3);h.dash-=dt;
      if(h.dash<=1e-9){h.dash=0;h.vx=h.dx*sp;h.vy=h.dy*sp}
    }else if(h.rush>0)rushStep(h,dt,inp,mag);
    else moveBody(h,(h.vx+h.kx)*dt,(h.vy+h.ky)*dt,5,3);
    if(h.moving||h.rush>0)h.walk=(h.walk+dt*(h.rush>0?24:11*Math.max(.5,mag)*(h.buff>0?1.3:1)))%6;else h.walk=0;
    if(h.en<12)h.en=Math.min(12,h.en+dt*2.5); /* a trickle when nearly empty, so nobody is ever stuck with two empty guns */
    if(h.sh<h.maxSh&&h.quiet>SHIELD_WAIT)h.sh=Math.min(h.maxSh,h.sh+dt*SHIELD_RATE);
    if(h.sw<0){h.aim=inp.aim;const co=Math.cos(h.aim);if(Math.abs(co)>.12)h.flip=co<0}
    if(inp.fire&&h.rush<=0)attack(h);
    if(h.sw>=0)swing(h,dt);
    if(inp.ab&&h.acd<=0&&h.dash<=0&&h.rush<=0){h.acd=h.C.ab.cd;const own=h.who==='rogue'||h.who==='assassin';if(own)h.C.ab.use(h);else free(()=>h.C.ab.use(h))}
    if(W.server)free(()=>{const f=W.heroes.find(q=>q!==h&&q.state==='down'&&dist(q,h)<24); /* reviving */
      if(f){f.rev+=dt/2.4;f.revBy=.2;if(f.rev>=1){getUp(f,Math.ceil(f.max/2),1);for(const q of W.heroes)tell(q,q===f?'Back in the fight':nameOf(f)+' is back up',1.6)}}});
  }else{
    h.st+=dt;
    if(W.server&&h.state==='kneel'&&h.st>1.7)free(()=>getUp(h,1,h.maxSh));
    if(W.server&&h.state==='down'){h.revBy-=dt;if(h.revBy<=0)h.rev=Math.max(0,h.rev-dt*.3)}
  }
  W.actor=0;
}
/* assassin: runs until something is touched, bending slightly towards enemies ahead */
function rushStep(h,dt,inp,mag){
  h.rush-=dt;let a=Math.atan2(h.dy,h.dx);if(mag>.2)a+=clamp(angDiff(Math.atan2(inp.y,inp.x),a),-7*dt,7*dt);
  let b=null,q=110;for(const m of W.mobs)if(!m.dead){const v=view(m,h.lag),d=dist(v,h);if(d<q&&Math.abs(angDiff(Math.atan2(v.y-h.y,v.x-h.x),a))<.9){q=d;b=v}}
  if(b)a+=clamp(angDiff(Math.atan2(b.y-h.y,b.x-h.x),a),-9*dt,9*dt);
  h.dx=Math.cos(a);h.dy=Math.sin(a);const hit=moveBody(h,h.dx*265*dt,h.dy*265*dt,5,3);h.flip=h.dx<0;
  const m=W.mobs.find(m=>{const v=view(m,h.lag);return!m.dead&&Math.hypot(v.x-h.x,(v.y-h.y)*1.1)<m.rad+9});
  if(m){
    const v={...view(m,h.lag)};h.rush=0;h.inv=Math.max(h.inv,.45);h.vx=h.vy=0;h.flip=v.x<h.x;if(W.mute)return;const d=13*abPow()*h.dmul,A=Math.atan2(v.y-h.y,v.x-h.x);
    for(const o of [...W.mobs]){const u=view(o,h.lag);if(!o.dead&&Math.hypot(u.x-v.x,u.y-v.y)<26+o.rad)hitMob(o,o===m?d:d*.5,A,220,h)}
    spawn('slashFx',{x:v.x,y:v.y-m.mid,a:A,t:.26});feel('shake',4);sfx('hit',2);sfx('swing',1.6)
  }else if(h.rush<=0||(hit&&mag<.2&&!b))h.rush=0;
}

/* ---------- computer helper ---------- */
export function flowTo(x,y){ /* walking distance from every tile to one tile */
  const tx=Math.floor(x/T),ty=Math.floor(y/T),key=ty*L.MW+tx,f=W.flows.get(key);if(f&&W.time-f.t<.5&&W.time>=f.t)return f.d;
  const Q=L.MW,N=Q*L.MH,d=new Int16Array(N).fill(-1),q=new Int32Array(N);let a=0,b=0;
  const ok=i=>L.grid[i]===FL&&!(L.gg[i]&&!L.gg[i].open)&&!(L.pg.get(i)||[]).some(p=>!p.gone);
  d[key]=0;q[b++]=key;while(a<b){const i=q[a++],v=d[i]+1;for(const n of[i-1,i+1,i-Q,i+Q])if(n>=0&&n<N&&d[n]<0&&ok(n)){d[n]=v;q[b++]=n}}
  if(W.flows.size>12)W.flows.clear();W.flows.set(key,{t:W.time,d});return d}
function steer(h,x,y){
  if(Math.hypot(x-h.x,y-h.y)<46&&walkLine(h,x,y))return Math.atan2(y-h.y,x-h.x);
  const d=flowTo(x,y),Q=L.MW,cx=Math.floor(h.x/T),cy=Math.floor(h.y/T),i=cy*Q+cx;let b=i,v=d[i]<0?9999:d[i];
  for(const n of[i-1,i+1,i-Q,i+Q])if(d[n]>=0&&d[n]<v){v=d[n];b=n}
  if(b===i)return Math.atan2(y-h.y,x-h.x);
  for(const[ox,oy]of[[1,1],[1,-1],[-1,1],[-1,-1]]){const n=i+ox+oy*Q;if(d[n]>=0&&d[n]<v&&d[i+ox]>=0&&d[i+oy*Q]>=0){v=d[n];b=n}}
  const gx=(b%Q+.5)*T,gy=(Math.floor(b/Q)+.5)*T;return Math.atan2(gy-h.y,gx-h.x)}
const walkLine=(h,x,y)=>{const n=Math.ceil(Math.hypot(x-h.x,y-h.y)/6);for(let i=1;i<=n;i++)if(blocked(h.x+(x-h.x)*i/n,h.y+(y-h.y)*i/n,5,3))return false;return true};
export function botInput(h,dt,goal){
  const o={s:h.seq+1,x:0,y:0,aim:h.aim,d:0,fire:false,ab:false},w=WEAPONS[h.slots[h.cur]];
  if(h.state!=='ok')return o;
  h.think-=dt;if(h.think<=0){h.think=rnd(.5,1.3);h.side2=roll()<.5?1:-1;
    if(h.slots[1-h.cur]&&h.sw<0){const u=WEAPONS[h.slots[1-h.cur]];if(w.e&&h.en<w.e*3&&u.e===0)h.cur=1-h.cur;else if(!w.e&&u.e&&h.en>h.maxEn*.5)h.cur=1-h.cur}}
  const fallen=W.heroes.find(q=>q!==h&&q.state==='down'),t=findTarget(h,230),mob=t&&t.kind;let vx=0,vy=0;
  if(t){o.aim=Math.atan2(t.y-(t.mid||0)-(h.y-7),t.x-h.x);const d=dist(t,h),far=w.t==='melee'?w.range-6+(t.rad||4):w.range||150;o.d=d;o.fire=d<far+6&&(w.t==='melee'||w.t==='lob'||canSee(h,t.x,t.y));
    if(mob&&h.acd<=0&&(h.who!=='priest'||h.hp<h.max||t.boss)&&(h.who!=='rogue'||d<40))o.ab=true;
    if(fallen&&(d>60||!mob)||!mob&&fallen){const a=steer(h,fallen.x,fallen.y);vx=Math.cos(a);vy=Math.sin(a);if(dist(fallen,h)<14)vx=vy=0}
    else if(mob){const want=w.t==='melee'?w.range*.6+(t.rad||0)*.7:88;if(d>want+14||!canSee(h,t.x,t.y)){const a=steer(h,t.x,t.y);vx=Math.cos(a);vy=Math.sin(a)}else{const a=Math.atan2(h.y-t.y,h.x-t.x),k=d<want?1:.15;vx=Math.cos(a)*k-Math.sin(a)*h.side2*.8;vy=Math.sin(a)*k+Math.cos(a)*h.side2*.8}}
    else if(goal){const a=steer(h,goal.x,goal.y);vx=Math.cos(a);vy=Math.sin(a)}
  }else{
    const g=fallen||goal;let far=fallen?12:h.bot&&!goal?0:6;
    if(g&&dist(g,h)>far){const a=steer(h,g.x,g.y);vx=Math.cos(a);vy=Math.sin(a);o.aim=a}
    else if(!g){const l=W.heroes.filter(q=>q!==h&&q.state==='ok').sort((a,b)=>dist(a,h)-dist(b,h))[0];if(l&&dist(l,h)>34){const a=steer(h,l.x,l.y);vx=Math.cos(a);vy=Math.sin(a);o.aim=a}}
  }
  /* get out of the way of shots and warning circles */
  for(const s of W.shots)if(s.foe){const dx=h.x-s.x,dy=h.y-7-s.y,d=Math.hypot(dx,dy);if(d<44&&dx*s.vx+dy*s.vy>0){const l=Math.hypot(s.vx,s.vy)||1,side=Math.sign(dx*-s.vy+dy*s.vx)||1,k=(44-d)/44*2.4;vx+=-s.vy/l*side*k;vy+=s.vx/l*side*k;if(d<20&&h.who==='rogue')o.ab=true}}
  for(const z of W.warns){const d=Math.hypot(h.x-z.x,h.y-z.y);if(d<z.R+10){const a=Math.atan2(h.y-z.y,h.x-z.x)||0;vx+=Math.cos(a)*2.6;vy+=Math.sin(a)*2.6}}
  for(const z of W.zones)if(!z.own&&Math.hypot(h.x-z.x,h.y-z.y)<z.R+6){const a=Math.atan2(h.y-z.y,h.x-z.x);vx+=Math.cos(a)*2;vy+=Math.sin(a)*2}
  const l=Math.hypot(vx,vy);if(l>1){vx/=l;vy/=l}
  if(l>.2&&blocked(h.x+vx*8,h.y+vy*8,5,3)){if(!blocked(h.x+Math.sign(vx)*8,h.y,5,3)){vy=0;vx=Math.sign(vx)}else if(!blocked(h.x,h.y+Math.sign(vy)*8,5,3)){vx=0;vy=Math.sign(vy)}else{const q=vx;vx=-vy*h.side2;vy=q*h.side2}}
  o.x=vx;o.y=vy;return o}
