/* How weapons behave. The list itself is in arsenal.js */
import { L, TAU, W, angDiff, clamp, dist, feel, free, later, pick, puff, rnd, roll, sfx, show, spawn, withSeed } from './state.js';
import { blocked, hitProp, propsNear } from './world.js';
import { freeEnergy } from './heroes.js';
import { hitMob } from './mobs.js';
import { area, boom, pop } from './step.js';
import { WEAPONS } from './arsenal.js';
import { has } from './meta.js';
export { WEAPONS };
export const RAR={common:{n:'Common',c:'#d6d0c2',price:12},uncommon:{n:'Uncommon',c:'#8fe070',price:18},rare:{n:'Rare',c:'#6cb4ff',price:26},epic:{n:'Epic',c:'#cf8aff',price:38},mythic:{n:'Mythic',c:'#ff7ac0',price:54},legendary:{n:'Legendary',c:'#ffb52e',price:76},unique:{n:'Unique',c:'#ff6d7a',price:100}};
export const RANKS=Object.keys(RAR);
export const WIDS=Object.keys(WEAPONS);
for(const id of WIDS){const w=WEAPONS[id];w.id=id;w.e=w.e||0;w.kb=w.kb??50;w.num=w.num||1;w.len0=Math.max(...w.a.map(q=>q.length));w.R=Math.ceil(Math.max(w.len0-w.g[0],w.g[0],w.g[1],w.a.length-w.g[1])*1.12)+3}

/* ---------- bare hands: what someone with a ranged weapon uses on an enemy right in front of them. Quick and free, about half as strong as the weapon ---------- */
const FISTS={};[.9,1.3,1.9,2.7,3.8,5.6,6.4].forEach((d,i)=>FISTS[RANKS[i]]={id:'fist',fist:true,t:'melee',rar:RANKS[i],d,cd:.2,range:25,arc:1.2,kb:45,e:0,num:1,col:['#ffffff','#f0c49a']});
/* what a hero is hitting with right now */
export const inHand=h=>{const w=WEAPONS[h.slots[h.cur]];return h.fist&&h.sw>=0?FISTS[w.rar]:w};
const FISTR=15;
export const upClose=h=>{const w=WEAPONS[h.slots[h.cur]];return w.t!=='melee'&&W.mobs.some(m=>{if(m.dead||m.under||m.safe)return false;const v=view(m,h.lag),dx=v.x-h.x,dy=v.y-h.y,d=Math.hypot(dx,dy);return d<m.rad+FISTR&&(d<9||Math.abs(angDiff(Math.atan2(dy,dx),h.aim))<1.25)})};
function punch(h){const w=WEAPONS[h.slots[h.cur]];h.fist=1;h.twice=false;h.chg=0;h.cd=Math.max(h.cd,.1);h.sw=0;h.swT=FISTS[w.rar].cd;if(!W.mute)h.struck=new Set();h.fired=false;h.side=-(h.side||1);sfx('swing',.5)}

/* ---------- which rarity drops: the deeper, the rarer. luck counts like being deeper ---------- */
function rollRarity(n,luck=0){
  const q=n+luck*9,w=[['common',Math.max(3,62-6.5*q)],['uncommon',Math.max(10,29-.9*q)],['rare',9+1.7*q],['epic',2+1.5*q],['mythic',Math.max(0,.75*(q-2))],['legendary',Math.max(.1,.45*(q-4))]];
  let t=roll()*w.reduce((s,k)=>s+k[1],0);for(const[k,v]of w)if((t-=v)<=0)return k;return'common'}
/* least: never worse than this rarity */
export const rollWeapon=(n,luck,not=[],least='common')=>{let q=rollRarity(n,luck+(W.run?.bad?.35:0));if(RANKS.indexOf(q)<RANKS.indexOf(least))q=least;const l=WIDS.filter(i=>WEAPONS[i].rar===q&&!WEAPONS[i].nodrop&&!not.includes(i));return pick(l)};

/* ---------- attacking ---------- */
export function pivot(h,ang,gun){const side=(gun?8:9)*Math.max(0,-Math.sin(ang));return{x:Math.round(h.x)+(h.flip?(gun?-1:1)-side:(gun?0:-2)+side),y:Math.round(h.y)-7}}
function muzzle(h){const w=WEAPONS[h.slots[h.cur]],p=pivot(h,h.aim,true),u=w.len0-w.g[0]-1;return{x:p.x+Math.cos(h.aim)*u,y:p.y+Math.sin(h.aim)*u}}
/* a safe place for a shot to start: never on the far side of a wall */
function origin(h){const m=muzzle(h);return blocked(m.x,m.y+5,1,1,1)?{x:h.x+Math.cos(h.aim)*4,y:h.y-7+Math.sin(h.aim)*4}:m}
const power=h=>h.pw>=1?1.1:.3+.6*h.pw; /* a half-pulled bow is weak and slow */
/* buffs that make every attack stronger */
const might=(h,w)=>!h.bf?1:(has(h,'rage')&&h.hp<=h.max/2?1.3:1)*(has(h,'clean')&&h.sh>=h.maxSh?1.2:1)*(has(h,'sharp')&&w.t==='melee'?1.2:1)*(has(h,'powder')&&w.t!=='melee'?1.15:1);
const dmg=(h,w)=>w.d*h.dmul*(w.charge?power(h):1)*might(h,w);
/* critical hits: [chance, how many times the damage]. Bows aim for weak spots: the further they are pulled, the better, and best of all at full pull */
export const CRIT=[.06,2];
export const critOf=(h,w)=>w.bow?h.pw>=1?[.45,2.3]:[.08+.22*h.pw,2]:CRIT;
/* energy for one attack */
export const costOf=(h,w)=>has(h,'thrift')?Math.round(w.e*7)/10:w.e;
const blast=(h,R)=>R?R*(has(h,'wide')?1.3:1):0;
export const shotFrom=(h,w,x,y,a,o={})=>spawn('shots',{own:h,x,y,vx:Math.cos(a)*w.v*(w.charge?.6+.4*h.pw:1),vy:Math.sin(a)*w.v*(w.charge?.6+.4*h.pw:1),l:w.l,l0:w.l,d:dmg(h,w),kb:w.kb??50,pierce:(w.pierce||0)+(has(h,'pierce')&&!o.tur?1:0),bounce:(w.bounce||0)+(has(h,'bounce')&&!o.tur?1:0),home:w.home||0,ex:blast(h,w.ex),fx:w.fx,look:w.look||'dot',col:w.col||['#a3abbc','#f4f4f0'],len:w.len,wid:w.id,ret:w.ret,pull:w.pull,block:w.block,gold:w.gold,zap:w.zap,kids:w.kids,wob:w.wob?rnd(.1,TAU):0,cr:critOf(h,w),t:0,lag:h.lag||0,...o});
const flash=(h,x,y,t,big,col)=>show('flash',h.id,x,y,t,big,col);
/* where a mob was on this player's screen when they attacked. In the browser that is simply where it is drawn */
export const view=(m,lag)=>W.client?m.v:lag&&m.past?m.past[Math.max(0,m.past.length-1-(m.at-(W.tick-lag)))]||m:m;
/* can this weapon be paid for right now? */
export function afford(h,w){if(!w.e||freeEnergy(h)||h.en>=costOf(h,w))return true;h.cd=.35;feel('num',h.x,h.y-32,'No energy','#8fe0f8');return false}
/* pull: how far a charged weapon was held, 0 to 1 */
export function attack(h,pull=1){
  const w=WEAPONS[h.slots[h.cur]];if(h.state!=='ok')return;if(h.sw<0&&h.chg<=0&&!h.fm&&!(w.charge&&pull>0)&&upClose(h)){punch(h);return}if(h.cd>0||h.fist&&h.sw>=0)return;h.fist=0;h.pw=pull;h.fm=1;
  if(w.e&&!freeEnergy(h)&&!(w.per&&(h.shotN=(h.shotN||0)+1)%w.per&&h.en>=costOf(h,w))){if(!afford(h,w))return;h.en-=costOf(h,w)}
  h.cd=w.cd;const twice=has(h,'echo')&&(h.atkN=((h.atkN||0)+1)%5)===0;h.twice=twice;
  if(w.t==='melee'){h.sw=0;h.swT=Math.min(.3,w.cd*.88);if(!W.mute)h.struck=new Set();h.fired=false;h.side=w.alt?-(h.side||1):1;sfx('swing',w.cd>.5?1.3:.8);return}
  h.kick=w.kick||0;
  if(!W.mute)withSeed(h.seq*7919+h.id*31,()=>{fire(h,w);if(twice&&w.t!=='mine'){const a=h.aim;h.aim+=.13;fire(h,w);h.aim=a}}); /* same spread on both sides */
  if(w.kick>2){h.kx-=Math.cos(h.aim)*18*w.kick;h.ky-=Math.sin(h.aim)*18*w.kick;feel('shake',w.kick*.5)}
}
function fire(h,w){
  const a=h.aim,m=origin(h),N=w.num+(w.num>2&&has(h,'pellets')?2:0),sp=w.num>1?w.sp:w.sp*(has(h,'focus')?.5:1);
  if(w.t==='shot'){
    if(w.num===2&&!w.home)for(const o of[-3,3])shotFrom(h,w,m.x-Math.sin(a)*o,m.y+Math.cos(a)*o,a+rnd(-sp/2,sp/2)*.5); /* two barrels side by side, both on target */
    else for(let i=0;i<N;i++)shotFrom(h,w,m.x,m.y,a+(N>1?(i/(N-1)-.5)*sp:rnd(-sp/2,sp/2)));
    if(w.kick)flash(h,m.x,m.y,.05,w.kick>2,w.col[0]);
    sfx(w.cd>.6?'heavy':w.look==='star'||w.look==='orb'?'zap':'shoot',w.cd<.12?.6:1);
  }else if(w.t==='lob'){
    const tg=aimSpot(h,130),T=clamp(Math.hypot(tg.x-m.x,tg.y-h.y)/190,.3,.75);
    spawn('lobs',{own:h,x:m.x,y:h.y,z:8,vx:(tg.x-m.x)/T,vy:(tg.y-h.y)/T,t:0,T,vz0:130*T-8/T,d:dmg(h,w),ex:blast(h,w.ex),split:w.split,cloud:w.cloud,fx:w.fx,look:w.look,wid:w.id,col:w.col});
    sfx('swing');if(w.kick)flash(h,m.x,m.y,.05,true,w.col[0]);
  }else if(w.t==='mine'){
    const x=h.x+Math.cos(a)*14,y=h.y+Math.sin(a)*12,no=blocked(x,y,4,3);
    if(W.server){W.mines.push({id:W.nid++,own:h,x:no?h.x:x,y:no?h.y:y,t:0,d:dmg(h,w),ex:blast(h,w.ex)});if(W.mines.length>30)W.mines.shift()}sfx('click');
  }else if(w.t==='rail'||w.t==='beam'){
    for(const o of w.tri?[-.26,0,.26]:[0])ray(h,m.x,m.y,a+o,w);
    if(w.t==='rail'){feel('shake',4);sfx('heavy',1.2);flash(h,m.x,m.y,.07,true,w.col[0])}else sfx('zap',.35);
  }else if(w.t==='chain'){
    const f=W.mobs.filter(q=>{const v=view(q,h.lag);return!q.dead&&Math.hypot(v.x-h.x,v.y-h.y)<w.range&&Math.abs(angDiff(Math.atan2(v.y-6-m.y,v.x-m.x),a))<.7}).sort((p,q)=>dist(p,h)-dist(q,h))[0];
    if(f)chainBolt(m.x,m.y,f,N,dmg(h,w),h,80,w.col[0]);else spawn('bolts',{p:[[m.x,m.y],[m.x+Math.cos(a)*45,m.y+Math.sin(a)*45]],t:.12,col:w.col[0]});
    sfx('zap');
  }
}
/* straight-line weapons that hit at once */
function ray(h,x,y,a,w){
  const cs=Math.cos(a),sn=Math.sin(a),max=w.range||360,wide=w.w*(has(h,'wide')?1.7:1);let L=0;while(L<max&&!blocked(x+cs*L,y+5+sn*L,1,1,1))L+=3;
  const p=blocked(x+cs*(L+2),y+5+sn*(L+2),2,2,1);if(p&&p.kind)hitProp(p,dmg(h,w));
  for(const m of [...W.mobs]){const o=view(m,h.lag),u=(o.x-x)*cs+(o.y-m.mid-y)*sn,v=Math.abs(-(o.x-x)*sn+(o.y-m.mid-y)*cs);if(!m.dead&&u>-4&&u<L+6&&v<m.rad+wide)hitMob(m,dmg(h,w),a,w.t==='rail'?220:12,h,w.fx)}
  for(const s of W.shots)if(s.foe&&w.t==='rail'){const u=(s.x-x)*cs+(s.y-y)*sn,v=Math.abs(-(s.x-x)*sn+(s.y-y)*cs);if(u>0&&u<L&&v<6)pop(s)}
  const t=w.t==='rail'?.22:.08;spawn('rays',{x,y,x1:x+cs*L,y1:y+sn*L,t,t0:t,w:Math.round(wide),col:w.col});
}
export function chainBolt(x,y,first,n,d,own,range,col,stun){
  if(W.mute)return;const p=[[x,y]],hit=new Set(),at=m=>view(m,own.lag);let m=first;
  while(m&&n-->0){const v=at(m);hit.add(m);p.push([v.x,v.y-m.mid]);hitMob(m,d,Math.atan2(v.y-y,v.x-x),30,own,stun?{stun}:null);puff(v.x,v.y-m.mid,5,[col,'#ffffff'],60);
    let b=null,q=range;for(const o of W.mobs)if(!o.dead&&!hit.has(o)){const u=at(o),e=Math.hypot(u.x-v.x,u.y-v.y);if(e<q){q=e;b=o}}m=b}
  spawn('bolts',{p,t:.2,col})}
/* where a lobbed weapon should land: the player says how far away they are pointing */
function aimSpot(h,max){const a=h.aim,d=h.aimD?clamp(h.aimD,20,max):max*.8;
  let L=d;while(L>8&&blocked(h.x+Math.cos(a)*L,h.y+Math.sin(a)*L,1,1,1))L-=4;return{x:h.x+Math.cos(a)*L,y:h.y+Math.sin(a)*L}}

/* melee hits, run every step of a swing */
export function swing(h,dt){
  const w=inHand(h);h.sw+=dt*h.rate;const q=h.sw/h.swT;
  if(q>.16&&q<.62){
    if(!W.mute)reach(h,w);
    if(!h.fired&&q>.3){h.fired=true;if(!W.mute)follow(h,w)}
  }
  if(q>=1)h.sw=-1;
}
function reach(h,w){
  const hit=h.struck||(h.struck=new Set()),inArc=(x,y,pad)=>{const dx=x-h.x,dy=y-(h.y-7),d=Math.hypot(dx,dy);return d<w.range*(has(h,'long')?1.25:1)+pad&&(Math.abs(angDiff(Math.atan2(dy,dx),h.aim))<w.arc||d<11)};
  for(const m of [...W.mobs]){const v=view(m,h.lag);if(!m.dead&&!hit.has(m.id)&&inArc(v.x,v.y-m.mid,m.rad-3)){hit.add(m.id);hitMob(m,dmg(h,w)*(h.twice?2:1),Math.atan2(v.y-h.y,v.x-h.x),w.kb,h,w.fx);feel('shake',w.d>8?2.5:1)}}
  for(const p of propsNear(h.x,h.y,w.range+12))if(p.hp&&!hit.has('p'+p.id)&&inArc(clamp(h.x,p.x,p.x+p.w),clamp(h.y-7,p.y-6,p.y+p.h),3)){hit.add('p'+p.id);hitProp(p,dmg(h,w))}
  for(const s of W.shots)if(s.foe&&!s.big&&s.l>0&&inArc(s.x,s.y,3)){pop(s);if(W.server&&has(h,'reflect'))free(()=>shotFrom(h,{v:240,l:4,d:3+L.n*.6,look:'star',col:['#ffffff','#8fe0f8'],num:1},s.x,s.y,h.aim,{tur:true,lag:0}))}}
/* what some weapons do halfway through a swing */
function follow(h,w){
  const cs=Math.cos(h.aim),sn=Math.sin(h.aim),x=h.x+cs*12,y=h.y-7+sn*12;
  if(w.wave&&!blocked(x,y+5,1,1,1))shotFrom(h,{...w.wave,id:w.id,kb:60},x,y,h.aim);
  if(w.fan)for(let i=0;i<w.fan.num;i++)shotFrom(h,{...w.fan,num:1,id:w.id},h.x,h.y-7,h.aim+(i/(w.fan.num-1)-.5)*w.fan.sp);
  if(w.slam){const X=h.x+cs*22,Y=h.y+sn*20;boom(X,Y,blast(h,w.slam.r)*(w.charge?.6+.4*h.pw:1),w.slam.d*h.dmul*(w.charge?power(h):1),h,{burn:w.slam.fire?3:0},'#f0c750');if(w.slam.fire)spawn('zones',{kind:'fire',own:h,x:X,y:Y,R:20,t:2.5,d:2*h.dmul})}
  if(w.roots)for(let i=0;i<w.roots.n;i++){const X=h.x+cs*(24+i*13),Y=h.y+sn*(24+i*13);if(blocked(X,Y,2,2,1))break;later(i*.05,()=>{spawn('spikesFx',{x:X,y:Y,t:.45});area(X,Y,11,w.roots.d*h.dmul,h);puff(X,Y,4,['#8a5a3a','#d8672e'])})}
  if(w.skulls)for(let i=0;i<w.skulls.n;i++)shotFrom(h,{v:120,l:2,d:w.skulls.d,home:4,look:'skull',col:['#e6dfc8','#7cff9a'],id:w.id},h.x,h.y-7,h.aim+(w.skulls.n>4?i/w.skulls.n*TAU:(i-1)*.9));
}
