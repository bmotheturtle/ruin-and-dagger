/* Monsters, bosses and everything they throw at you */
import { DT, L, TAU, W, angDiff, clamp, dist, free, jolt, later, pick, puff, ri, rnd, roll, say, sfx, show, spawn } from './state.js';
import { T, addChest, addItem, addPortal, blocked, dropCoins, dropPart, moveBody } from './world.js';
import { boom, roomAt } from './step.js';
import { canSee, count, hurt, note } from './heroes.js';
import { CRIT, chainBolt } from './weapons.js';
import { has } from './meta.js';
/* ai: how it behaves (see AI below). col: its shots and sparks. Each biome has its own five */
export const MOBS={
  /* Autumn Courtyard: things made of old stone and moss */
  mossling:{n:'Mossling',hp:7,rad:8,mid:6,spd:82,ai:'hop',col:['#62d46a','#d8ffd0']},
  stonecap:{n:'Stonecap',hp:9,rad:7,mid:6,spd:30,ai:'shoot',near:105,wind:.55,num:3,sp:.6,v:76,look:'foe',col:['#e85aa0','#ffd5ea']},
  mossboar:{n:'Mossback Boar',hp:12,rad:9,mid:6,spd:34,ai:'charge',v:210,run:.55,col:['#a3683a','#dba566']},
  gargoyle:{n:'Gargoyle',hp:8,rad:8,mid:8,spd:60,ai:'swoop',fly:1,stone:1,col:['#8f999d','#d2d6c8']},
  sentry:{n:'Ruin Sentry',hp:9,rad:7,mid:8,spd:36,ai:'shoot',near:130,wind:.55,num:1,sp:0,v:155,look:'fline',aimed:1,col:['#f0c04a','#fff6c8']},
  /* Sunken Garden: plants and crawling things */
  snapjaw:{n:'Snapjaw',hp:13,rad:8,mid:8,spd:0,ai:'plant',num:8,v:66,bite:1,col:['#cc3a46','#ffd850']},
  toadstool:{n:'Toadstool',hp:9,rad:8,mid:6,spd:26,ai:'lob',R:20,pool:'goo',fall:'goo',col:['#86d058','#d8ffd0']},
  potling:{n:'Firepot',hp:7,rad:8,mid:6,spd:62,ai:'bomb',pool:'fire',col:['#ff8a28','#ffd850']},
  frog:{n:'Pond Frog',hp:8,rad:8,mid:5,spd:120,ai:'hop',far:1,spit:3,col:['#36984c','#d8ffd0']},
  beetle:{n:'Bramble Beetle',hp:14,rad:9,mid:6,spd:30,ai:'charge',v:170,run:1.5,roll:1,front:1,col:['#3f7f8f','#d8ffd0']},
  /* Frozen Halls: cold and quick */
  frostling:{n:'Frostling',hp:8,rad:8,mid:6,spd:88,ai:'hop',spikes:4,col:['#5cb8f0','#ffffff']},
  wolf:{n:'Snow Wolf',hp:9,rad:9,mid:7,spd:78,ai:'charge',v:250,run:.32,pack:1,col:['#a4b8d0','#ffffff']},
  spirit:{n:'Snow Spirit',hp:8,rad:8,mid:8,spd:34,ai:'drift',fly:1,num:1,slow:1,col:['#8fe0f8','#ffffff']},
  yeti:{n:'Young Yeti',hp:17,rad:9,mid:9,spd:28,ai:'lob',R:24,num:2,fall:'snow',slow:1,col:['#c4f0ff','#ffffff']},
  icearcher:{n:'Frozen Guard',hp:9,rad:7,mid:8,spd:36,ai:'shoot',near:135,wind:.6,num:2,sp:.16,v:150,look:'fline',aimed:1,col:['#5cb8f0','#ffffff']},
  /* Crystal Cavern: hard shells and light */
  crab:{n:'Shard Crab',hp:15,rad:10,mid:5,spd:58,ai:'crab',front:1,num:5,sp:1.1,v:92,look:'fline',col:['#cf8aff','#ffffff']},
  spinner:{n:'Prism Spinner',hp:10,rad:8,mid:9,spd:26,ai:'spin',fly:1,v:74,col:['#4fd8c0','#ffffff']},
  mole:{n:'Gem Mole',hp:12,rad:8,mid:6,spd:95,ai:'dig',num:7,v:80,col:['#cf8aff','#dba566']},
  gembat:{n:'Gem Bat',hp:7,rad:8,mid:8,spd:70,ai:'swoop',fly:1,spit:3,col:['#9a62e4','#dcb8ff']},
  relic:{n:'Waking Relic',hp:14,rad:8,mid:8,spd:26,ai:'drift',fly:1,num:2,col:['#4fd8c0','#ffffff']},
  /* Lava Forge: heavy and hot */
  magma:{n:'Magma Blob',hp:11,rad:9,mid:6,spd:84,ai:'hop',pool:'fire',col:['#ff8a28','#ffd850']},
  skullbomb:{n:'Skull Bomb',hp:8,rad:8,mid:6,spd:80,ai:'bomb',big:1,col:['#ff8a28','#fff8e2']},
  golem:{n:'Forge Golem',hp:26,rad:10,mid:9,spd:30,ai:'smash',col:['#ff8a28','#ffd850']},
  imp:{n:'Cinder Imp',hp:9,rad:7,mid:8,spd:60,ai:'shoot',fly:1,near:95,wind:.35,num:1,sp:.1,burst:3,v:125,look:'orb',col:['#cc3a46','#ffd850']},
  cannon:{n:'Living Cannon',hp:18,rad:9,mid:7,spd:0,ai:'cannon',v:140,col:['#ff8a28','#fffbe0']},
  /* Haunted Crypt: bones and shadows */
  gloom:{n:'Gloom',hp:12,rad:9,mid:6,spd:80,ai:'hop',split:2,col:['#6a5a94','#dccb9c']},
  nightwing:{n:'Nightwing',hp:8,rad:8,mid:8,spd:80,ai:'swoop',fly:1,twice:1,col:['#40365e','#cc3a46']},
  boneguard:{n:'Hooded Archer',hp:11,rad:7,mid:8,spd:40,ai:'shoot',near:140,wind:.55,num:3,sp:.34,v:160,look:'fline',aimed:1,col:['#e6dfc8','#ffffff']},
  shade:{n:'Shade',hp:12,rad:8,mid:9,spd:40,ai:'drift',fly:1,num:1,blink:1,col:['#cc3a46','#ffb0a0']},
  bonehog:{n:'Bone Hog',hp:16,rad:9,mid:6,spd:38,ai:'charge',v:230,run:.7,trail:1,col:['#dccb9c','#ffffff']},
  acolyte:{n:'Acolyte',hp:14,rad:7,mid:9,spd:34,ai:'summon',col:['#86d058','#fff8e2']},
  /* only made by others */
  gloomlet:{n:'Gloomlet',hp:5,rad:6,mid:4,spd:98,ai:'hop',col:['#6a5a94','#dccb9c']},
  gloopling:{n:'Gloopling',hp:6,rad:6,mid:4,spd:90,ai:'hop',col:['#62d46a','#d8ffd0']},
  dummy:{n:'Dummy',hp:999,rad:7,mid:8,spd:0,ai:'dummy',col:['#e6dfc8','#d8404a']}
};
export const KINDS=Object.keys(MOBS);
/* elites: 1 fierce (faster, shoots more), 2 armoured (its armour must break first), 3 volatile (bursts when beaten) */
export const ELITE=['','Fierce','Armoured','Volatile'];
/* Badass mode, chosen before a run: tougher and faster enemies, more elites, bosses furious from the start. In return, better loot and double cash */
export const bad=()=>!!W.run?.bad;
export const toughness=n=>1+.19*n+.009*n*n;
export function addMob(kind,x,y,o={}){
  const M=MOBS[kind],el=o.el||0,hp=Math.round(M.hp*toughness(L.n)*(1+.25*(W.heroes.length-1))*(el?2.3:1)*(bad()?1.35:1));
  const m={id:W.nid++,past:[],at:0,kind,M,x,y,el:0,arm:0,hp,max:hp,rad:M.rad,mid:M.mid,z:0,t:rnd(.3,.9),load:rnd(.8,2),a:rnd(0,TAU),fl:0,kx:0,ky:0,side:0,sideT:0,hop:false,act:0,face:1,step:0,burn:0,poison:0,slow:0,stun:0,...o};
  if(el===2)m.arm=m.armMax=Math.round(hp*.6);W.mobs.push(m);return m}
export function addDummy(x,y,moving){const m=addMob('dummy',x,y);Object.assign(m,{hp:1e6,max:1e6,home:x,moving,log:[],dps:0});return m}
export const enemies=()=>W.mobs.some(m=>!m.dead&&m.kind!=='dummy');

/* how far a push moves a mob */
export const kbOf=m=>m.boss?.06:m.kind==='dummy'?0:m.M.spd===0?.15:m.M.ai==='smash'?.3:m.el?.5:1;
/* cr: [chance, times] of a critical hit, if it isn't the usual one */
export function hitMob(m,d,a,push,src,fx,cr=CRIT){
  if(m.dead||m.safe||W.mute)return;
  const front=m.M.front&&!m.act&&!m.hop&&push>0&&!(m.stun>0)&&Math.abs(angDiff(a+Math.PI,m.look??0))<1.1; /* shells face you */
  if(W.client)return W.onHit?.(m,m.arm?0:front?d*.35:m.stone&&m.M.stone?d*.4:d,a,push); /* the browser shows its guess; the server decides */
  const k=kbOf(m);let crit=false;
  if(src&&src.bf&&push>0){if(src.sting){src.sting=false;src.veil=Math.min(src.veil,.2);d*=3;crit=true}else if(roll()<cr[0]+(has(src,'focus')?.15:0)){d*=cr[1];crit=true}
    if(has(src,'finish')&&m.hp<m.max*.25)d*=1.5;if(has(src,'giant')&&(m.boss||m.el))d*=1.25;if(has(src,'first')&&m.hp>=m.max&&m.kind!=='dummy')d*=1.6;
    const n=src.hits=(src.hits||0)+1;if(has(src,'cold')&&n%6===0)fx={...fx,freeze:Math.max(.7,fx?.freeze||0)};if(has(src,'venom')&&n%4===0)fx={...fx,poison:Math.max(3,fx?.poison||0)};
    if(has(src,'static')&&n%7===0&&!src.arcing){src.arcing=true;const o=W.mobs.find(q=>q!==m&&!q.dead&&!q.under&&dist(q,m)<90);if(o)free(()=>chainBolt(m.x,m.y-m.mid,o,2,d*.6,src,80,'#f0e070'));src.arcing=false}}
  if(front){d*=.35;free(()=>puff(m.x+Math.cos(a+Math.PI)*m.rad,m.y-m.mid,4,['#ffffff','#a3abbc']))}
  if(m.stone&&m.M.stone)d*=.4;
  if(m.arm>0){m.arm-=d;d=Math.max(0,-m.arm);if(m.arm<=0){m.arm=0;free(()=>{W.src=m;puff(m.x,m.y-m.mid,16,['#a3abbc','#f4f4f0'],110);sfx('door');m.stun=Math.max(m.stun,.7)})}}
  if(src?.sum&&m.kind!=='dummy'){const q=Math.min(d,Math.max(0,m.hp));note(src,'dealt',q);if(crit)note(src,'crits');if(W.server&&L.kind!=='lobby'&&d<1e5&&d>(src.sum.best||0))src.sum.best=d;const w=src.slots?.[src.cur];if(w&&q)note(src,'w_'+w,q)}
  m.hp-=d;m.fl=.09;m.kx+=Math.cos(a)*push*k;m.ky+=Math.sin(a)*push*k;
  if(fx){const hot=has(src,'burnup')?2:1;if(fx.burn){m.burn=Math.max(m.burn,fx.burn);m.hot=hot}if(fx.poison){m.poison=Math.max(m.poison,fx.poison);m.hot=hot}if(fx.slow)m.slow=Math.max(m.slow,fx.slow);if(fx.freeze&&!m.boss)m.stun=Math.max(m.stun,fx.freeze*(m.el?.5:1));else if(fx.freeze)m.slow=1;if(fx.stun)m.stun=Math.max(m.stun,m.boss?fx.stun*.25:fx.stun*(m.el?.6:1))}
  free(()=>{W.src=m;show('hit',m.id,d,src?src.id:0,m.x,m.y,m.kind,crit?1:0);
    if(m.kind==='dummy'){m.log.push([W.time,d]);m.hp=m.max}
    if(m.boss)for(m.fed??=.9;m.hp>0&&m.hp<m.max*m.fed;m.fed-=.1)for(let i=0;i<1+W.heroes.length;i++)addItem({type:'energy',v:5,x:m.x+rnd(-26,26),y:m.y+rnd(6,24)}); /* long fights stay fed */
    if(m.hp<=0&&!m.dead)killMob(m,src)})}
function killMob(m,src){
  m.dead=true;if(src&&src.id&&!m.minion)src.kills=(src.kills||0)+1;if(src&&!src.bot&&src.acct){count(src,'kill',1,m.kind);if(m.el)count(src,'elite')}show('die',m.id,m.x,m.y,m.kind);if(m.boss)return bossDown(m);
  if(src&&src.bf){if(has(src,'soul'))src.en=Math.min(src.maxEn,src.en+3);if(has(src,'leech')&&roll()<.06&&src.hp<src.max&&src.state==='ok'){src.hp++;show('num',src.x,src.y-32,'+1','#7cff9a')}}
  const M=m.M;
  if(M.ai==='bomb')later(.05,()=>{W.src=m;boom(m.x,m.y,24,6+L.n,null,null,'#f28a3a')});
  if(M.split)for(let i=0;i<M.split+(m.el?1:0);i++){const a=i*TAU/3+roll();addMob('gloomlet',m.x+Math.cos(a)*6,m.y+Math.sin(a)*5,{minion:true,kx:Math.cos(a)*190,ky:Math.sin(a)*190})}
  if(m.el===3){W.src=m;boom(m.x,m.y,34,5+L.n,'foe',null,M.col[0]);ringOut(m.x,m.y-6,10,84,roll(),{col:M.col})}
  if(m.minion)return;
  for(let i=ri(1,2)+(m.el?2:0);i>0;i--)addItem({type:'energy',v:4,x:m.x+rnd(-8,8),y:m.y+rnd(-5,5)});
  const share=1/(1+.45*(W.heroes.length-1)); /* parties meet more enemies and share everything, so each drops less */
  if(m.el)dropCoins(m.x,m.y,ri(1,3));else if(roll()<.3*share)dropCoins(m.x,m.y,1);
  if(roll()<(m.el?.4:.035)*share)dropPart(m.x,m.y);
  if(roll()<.016*(1+.5*(W.heroes.length-1))*(W.heroes.some(h=>has(h,'potion'))?1.7:1)*(m.el?3:1))addItem({type:'hpot',x:m.x,y:m.y});
}
/* the nearest standing hero or turret that can be seen */
export function prey(m){let b=null,q=1e9;for(const h of W.heroes)if(h.state==='ok'&&!(h.veil>0)){const d=dist(h,m);if(d<q){q=d;b=h}}for(const t of W.turrets){const d=dist(t,m)*1.15;if(d<q){q=d;b=t}}return b}
const slowAir=()=>(W.heroes.some(h=>has(h,'calm'))?.8:1)*(1+Math.min(.3,L.n*.022))*(bad()?1.12:1); /* shots get faster as you go deeper */
const foe=(x,y,a,v,o={})=>{v*=slowAir();return spawn('shots',{foe:true,x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:4,d:1,t:0,col:['#e85aa0','#ffd5ea'],look:'foe',...o})};
const fanOut=(x,y,a,n,sp,v,o)=>{for(let i=0;i<n;i++)foe(x,y,a+(n>1?(i/(n-1)-.5)*sp:0),v,o)};
const ringOut=(x,y,n,v,off=0,o)=>{for(let i=0;i<n;i++)foe(x,y,off+i/n*TAU,v,o)};
const warn=(x,y,R,t,o={})=>spawn('warns',{x,y,R,t,t0:t,d:1,col:'#ff5a5a',...o});
const strong=m=>L.n>=(m.el?4:9)?2:1; /* elites hit twice as hard from the first boss on, everything does near the end */

/* one step of each kind of behaviour. c: {q target, d how far, A which way, sp slowed, dts, rage faster with depth, go(angle,speed)} */
const AI={
  hop(m,M,c){
    if(m.hop){m.z=Math.sin(clamp(1-m.t/m.air,0,1)*Math.PI)*(M.far?14:8);c.go(m.a,M.spd*c.rage);
      if(m.t<=0){m.hop=false;m.z=0;m.t=rnd(.28,.6)/c.rage+(M.far?.35:0);
        if(M.spikes&&c.d<170)ringOut(m.x,m.y-4,M.spikes+(m.el?4:0),84,Math.PI/4,{look:'fline',len:5,col:M.col});
        if(M.spit&&c.d<170&&roll()<.7)fanOut(m.x,m.y-6,c.A,M.spit+(m.el?2:0),.55,95*c.rage,{look:'goo',col:M.col});
        if(M.pool&&roll()<.6)spawn('zones',{kind:M.pool,x:m.x,y:m.y,R:13+(m.el?6:0),t:1.8})}}
    else if(m.t<=0){m.hop=true;m.t=m.air=M.far?.62:.42;m.a=c.A+m.side+rnd(-.25,.25)}},
  shoot(m,M,c){
    if(M.fly)m.z=6+Math.sin(W.time*5+m.id)*2;
    if(m.act>0){m.act-=c.dts;if(m.act<=0){m.shotsLeft=(M.burst||1)+(m.el&&M.burst?2:0);m.gap=0;m.load=rnd(1.6,2.5)/c.rage}return}
    if(m.shotsLeft>0){if((m.gap-=c.dts)<=0){m.gap=.13;m.shotsLeft--;const n=M.num+(L.n>6&&M.num>1?1:0)+(m.el?2:0);fanOut(m.x,m.y-m.mid-m.z*.5,c.A,n,M.sp||(n>1?.3:0),M.v*(1+(c.rage-1)*.4),{look:M.look,len:7,col:M.col,d:strong(m)})}return}
    const s=c.d>M.near||!canSee(m,c.q.x,c.q.y)?1:c.d<55?-1:M.fly?.6:0;c.go(c.A+m.side+(M.fly&&s===.6?1.5*(m.dir||(m.dir=roll()<.5?1:-1)):0),M.spd*s);m.step+=Math.abs(s)*M.spd*DT;
    if(m.load<=0&&c.d<200&&canSee(m,c.q.x,c.q.y))m.act=M.wind},
  charge(m,M,c){
    if(m.hop){c.go(m.a,M.v);m.step+=DT*200;if(M.trail&&(m.gap=(m.gap||0)-c.dts)<=0){m.gap=.16;foe(m.x,m.y-6,m.a+Math.PI/2,60,{look:'bone',col:M.col});foe(m.x,m.y-6,m.a-Math.PI/2,60,{look:'bone',col:M.col})}
      if(M.roll&&c.hit){m.a=c.A+rnd(-.5,.5);c.hit=false}
      if(m.t<=0){m.hop=false;m.runs=(m.runs||0)+1;if(m.runs<(M.pack?2:1)+(m.el?1:0)){m.act=.28;m.a=c.A}else{m.runs=0;m.load=rnd(1.2,2.2)/c.rage}}}
    else if(m.act>0){m.act-=c.dts;if(m.act<=0){m.hop=true;m.t=M.run;if(!M.roll)m.a+=clamp(angDiff(c.A,m.a),-.35,.35)}}
    else{const s=M.pack&&c.d<70?1.3*(m.dir||(m.dir=roll()<.5?1:-1)):0;c.go(c.A+m.side+s,M.spd);m.step+=M.spd*DT;if(m.load<=0&&c.d<130&&canSee(m,c.q.x,c.q.y)){m.act=M.pack?.38:.55;m.a=c.A}}},
  swoop(m,M,c){
    if(M.stone&&!m.awake){m.stone=true;m.nap=(m.nap??rnd(4,7))-c.dts;if(c.d<115||m.hp<m.max||m.nap<=0){m.awake=true;m.stone=false;puff(m.x,m.y-8,8,M.col)}return} /* pretends to be a statue */
    m.z=6+Math.sin(W.time*6+m.step)*3;
    if(m.hop){c.go(m.a,165*(m.el?1.2:1));if(m.t<=0){m.hop=false;m.runs=(m.runs||0)+1;if(M.twice&&m.runs%2){m.hop=true;m.t=.45;m.a=c.A}else{m.load=rnd(1,1.9)/c.rage;if(M.spit)fanOut(m.x,m.y-12,c.A,M.spit+(m.el?2:0),.7,96,{look:'fline',len:5,col:M.col})}}}
    else{c.go(c.A+(c.d<62?1.7*(m.dir||(m.dir=roll()<.5?1:-1)):.3*m.dir||0),M.spd);if(m.load<=0&&c.d<100){m.hop=true;m.t=.5;m.a=c.A}}},
  drift(m,M,c){
    m.z=4+Math.sin(W.time*3+m.a)*2;
    if(m.act>0){m.act-=c.dts;if(m.act<=0){m.load=rnd(2,3)/c.rage;fanOut(m.x,m.y-12,c.A,M.num+(m.el?1:0),.9,60,{home:1.5,l:3.4,look:'orb',col:M.col,d:strong(m)});
      if(M.blink){puff(m.x,m.y-12,12,M.col);const a=rnd(0,TAU),x=c.q.x+Math.cos(a)*85,y=c.q.y+Math.sin(a)*70;if(!blocked(x,y,7,5,2)&&roomAt(x,y)===roomAt(m.x,m.y)){m.x=x;m.y=y;puff(x,y-12,12,M.col)}}}return}
    c.go(c.A+.6*(m.dir||(m.dir=roll()<.5?1:-1)),c.d>80?M.spd:c.d<45?-M.spd:0);if(m.load<=0&&c.d<180)m.act=.6},
  bomb(m,M,c){
    if(m.act>0){m.act-=c.dts;if(m.act<=0){m.dead=true;show('die',m.id,m.x,m.y,'');boom(m.x,m.y,(M.big?38:30)+(m.el?10:0),0,'foe',null,'#f28a3a');if(M.pool)spawn('zones',{kind:M.pool,x:m.x,y:m.y,R:20,t:3});if(M.big)ringOut(m.x,m.y-4,m.el?12:7,80,roll(),{look:'orb',col:M.col})}return}
    c.go(c.A+m.side,M.spd*c.rage);m.step+=60*DT;if(c.d<(M.big?28:22))m.act=.6},
  plant(m,M,c){
    if(m.act>0){m.act-=c.dts;if(m.act<=0){if(m.lunge){m.load=rnd(.8,1.3);warnHit(m,c)}else{m.load=rnd(1.9,2.8)/c.rage;ringOut(m.x,m.y-8,M.num+(L.n>8?4:0)+(m.el?4:0),M.v,rnd(0,1),{col:M.col})}m.lunge=false}return}
    if(m.load<=0&&c.d<175){m.lunge=c.d<34;m.act=m.lunge?.4:.6;if(m.lunge)warn(m.x+Math.cos(c.A)*18,m.y+Math.sin(c.A)*14,15,.4,{slash:1,col:M.col[0]})}},
  lob(m,M,c){
    if(m.act>0){m.act-=c.dts;if(m.act<=0){m.load=rnd(2,3)/c.rage;const n=(M.num||1)+(m.el?2:0);for(let i=0;i<n;i++){const x=c.q.x+(i?rnd(-34,34):0),y=c.q.y+(i?rnd(-28,28):0);if(!blocked(x,y,2,2,2))warn(x,y,M.R,.85+i*.15,{fall:M.fall,pool:M.pool,slow:M.slow,col:M.col[0],d:strong(m)})}sfx('swing')}return}
    const s=c.d>120?1:c.d<60?-1:0;c.go(c.A+m.side,M.spd*s);m.step+=Math.abs(s)*M.spd*DT;if(m.load<=0&&c.d<190)m.act=.5},
  crab(m,M,c){
    if(m.act>0){m.act-=c.dts;if(m.act<=0){m.load=rnd(1.8,2.8)/c.rage;fanOut(m.x,m.y-6,c.A,M.num+(m.el?3:0),M.sp,M.v,{look:M.look,len:6,col:M.col,d:strong(m)})}return}
    if((m.gap=(m.gap||0)-c.dts)<=0){m.gap=rnd(.7,1.4);m.dir=roll()<.5?1:-1}
    c.go(c.A+1.45*m.dir*(c.d>120?.5:1),M.spd);m.step+=M.spd*DT;if(m.load<=0&&c.d<170&&canSee(m,c.q.x,c.q.y))m.act=.6},
  spin(m,M,c){
    m.z=7+Math.sin(W.time*3+m.id)*2;
    if(m.act>0){m.act-=c.dts;if(m.act<=0)m.spinT=1.5+(m.el?.8:0);return}
    if(m.spinT>0){m.spinT-=c.dts;if((m.gap=(m.gap||0)-c.dts)<=0){m.gap=.17;m.a+=.3;const n=m.el?4:3;for(let k=0;k<n;k++)foe(m.x,m.y-12,m.a+k*TAU/n,M.v,{look:'fline',len:5,col:M.col})}if(m.spinT<=0)m.load=rnd(1.8,2.6)/c.rage;return}
    c.go(c.A+m.side,c.d>75?M.spd:0);if(m.load<=0&&c.d<170)m.act=.6},
  dig(m,M,c){
    if(m.act>0){m.act-=c.dts;if(m.act<=0){m.safe=false;m.under=false;m.load=rnd(1.8,2.7)/c.rage;jolt(1);puff(m.x,m.y,14,['#5b5d72','#cf8aff'],90);ringOut(m.x,m.y-4,M.num+(m.el?4:0),M.v,roll(),{look:'fline',len:5,col:M.col})}return}
    if(m.under){m.safe=true;c.go(c.A,M.spd);if(roll()<.3)puff(m.x,m.y,1,['#5b5d72','#8a84a0'],25);if(c.d<14||(m.t<=0)){m.act=.55;warn(m.x,m.y,17,.55,{d:strong(m),col:M.col[0]})}return}
    if(m.load<=0&&c.d<200){m.under=true;m.t=2.2;puff(m.x,m.y,10,['#5b5d72','#8a84a0'])}},
  smash(m,M,c){
    if(m.act>0){m.act-=c.dts;if(m.act<=0){m.load=rnd(1.1,1.8)/c.rage;quake(m,{x:m.hx,y:m.hy,max:m.el?120:72,col:M.col[0]});jolt(3)}return}
    c.go(c.A+m.side,M.spd*c.rage);m.step+=M.spd*DT*1.4;if(m.load<=0&&c.d<44){m.act=.7;m.hx=m.x+Math.cos(c.A)*20;m.hy=m.y+Math.sin(c.A)*16;warn(m.hx,m.hy,m.el?30:24,.7,{d:strong(m),col:M.col[0]})}},
  cannon(m,M,c){
    if(m.act>0){m.act-=c.dts;if(m.act<=0){m.shotsLeft=2+(m.el?2:0);m.gap=0;m.load=rnd(2,2.8)/c.rage}return}
    if(m.shotsLeft>0){if((m.gap-=c.dts)<=0){m.gap=.38;m.shotsLeft--;foe(m.x+m.face*8,m.y-9,c.A,M.v,{look:'big',r:9,col:M.col,d:strong(m)});sfx('heavy',.8);puff(m.x+m.face*12,m.y-10,6,['#8a8494','#ff8a28'])}return}
    if(m.load<=0&&c.d<230&&canSee(m,c.q.x,c.q.y))m.act=.7},
  summon(m,M,c){
    if(m.act>0){m.act-=c.dts;if(m.act<=0){m.load=rnd(4.2,5.4)/c.rage;if(W.mobs.filter(o=>o.minion&&!o.dead).length<8)for(let i=0;i<2+(m.el?1:0);i++){const a=rnd(0,TAU),x=m.x+Math.cos(a)*26,y=m.y+Math.sin(a)*22;if(!blocked(x,y,7,5))spawn('marks',{x,y,kind:'gloomlet',t:.6,minion:true})}ringOut(m.x,m.y-10,6,62,roll(),{look:'orb',col:M.col})}return}
    c.go(c.A+m.side+(c.d<110&&c.d>70?1.5:0),c.d<70?-M.spd:M.spd);m.step+=M.spd*DT;if(m.load<=0&&c.d<220)m.act=.8},
  dummy(){}
};
function warnHit(){sfx('hit',1.4)}

export function updateMob(m,dt){
  m.fl-=dt;const M=m.M;
  if(m.burn>0||m.poison>0){m.dot=(m.dot||0)+dt;if(m.dot>.4){m.dot=0;const d=((m.burn>0?1:0)*(1+L.n*.3)+(m.poison>0?1+L.n*.26:0))*(m.hot||1);hitMob(m,d,0,0)}m.burn-=dt;m.poison-=dt;if(m.dead)return}
  if(m.kind==='dummy'){m.log=m.log.filter(q=>W.time-q[0]<3);if(m.moving)m.x=m.home+Math.sin(W.time*.9)*26;return}
  if(m.slow>0)m.slow-=dt;const sp=m.slow>0?.5:1;
  let vx=m.kx,vy=m.ky;const f=Math.pow(.002,dt);m.kx*=f;m.ky*=f;
  if(m.stun>0){m.stun-=dt;if(m.under){m.under=m.safe=false;m.act=0}moveBody(m,vx*dt,vy*dt,6,3,M.fly?2:0);return}
  if(m.boss){bossStep(m,dt*(m.slow>0?.85:1));return}
  const q=prey(m),dts=dt*sp;m.t-=dts;m.load-=dts;m.sideT-=dt;if(m.sideT<=0)m.side=0;
  if(q){
    const dx=q.x-m.x,dy=q.y-m.y,d=Math.hypot(dx,dy)||1,A=Math.atan2(dy,dx),rage=(1+Math.min(.95,L.n*.07))*(m.el===1?1.3:1)*(bad()?1.2:1);if(Math.abs(dx)>3&&!(M.ai==='charge'&&m.hop))m.face=dx>0?1:-1;
    m.look=(m.look??A)+clamp(angDiff(A,m.look??A),-2.6*dt,2.6*dt); /* shelled ones turn slowly, so you can get behind them */
    AI[M.ai](m,M,{q,d,A,sp,dts,rage,hit:m.bump,go(a,v){vx+=Math.cos(a)*v*sp;vy+=Math.sin(a)*v*sp}});if(m.dead)return;
    if(d<m.rad+5&&Math.abs(dy)<9&&M.ai!=='bomb'&&M.ai!=='drift'&&!m.safe){if(q.C)hurt(q,strong(m),A,true);else if(!(m.bite>W.time)){m.bite=W.time+.6;q.hp-=2;q.fl=.1}}
  }
  for(const o of W.mobs)if(o!==m&&!o.boss){const ox=m.x-o.x,oy=m.y-o.y;if(Math.abs(ox)<14&&Math.abs(oy)<14){const e=Math.hypot(ox,oy);if(e<14&&e>.1){vx+=ox/e*30;vy+=oy/e*30}}}
  if(M.spd===0){vx=m.kx;vy=m.ky}
  m.bump=moveBody(m,vx*dt,vy*dt,6,3,M.fly||m.under?2:0);if(m.bump&&!m.side){m.side=roll()<.5?1.3:-1.3;m.sideT=.9}
}

/* ---------- bosses ---------- */
export const BOSS={
  rustroot:{n:'Old Rustroot',rad:20,mid:26,spd:22,w:66,drop:['rootcleaver','acornmortar'],col:['#d8672e','#f0c750']},
  gloop:{n:'King Gloop',rad:25,mid:19,spd:0,w:72,drop:['gloopgun','crownrang'],col:['#5fd068','#d8ffd0']},
  warden:{n:'Frostbite Warden',rad:20,mid:27,spd:24,w:52,drop:['icicle','blizzardhorn'],col:['#6cc0ee','#ffffff']},
  prism:{n:'Prism Queen',rad:17,mid:31,spd:30,w:36,drop:['prismray','queenscepter'],fly:1,col:['#cf8aff','#ffffff']},
  guardian:{n:'Forge Guardian',rad:22,mid:25,spd:28,w:58,drop:['forgehammer','moltenrepeater'],col:['#f28a3a','#fff0a0']},
  baron:{n:'Bone Baron',rad:18,mid:28,spd:28,w:38,drop:['baronscythe','gravebell'],fly:1,col:['#e6dfc8','#7cff9a']}
};
const BOSSHP=[380,1350,3600];
export function addBoss(id,x,y){
  const B=BOSS[id],f=Math.floor(L.n/5),hp=Math.round(BOSSHP[f]*(1+.7*(W.heroes.length-1))*(bad()?1.3:1));
  const m={id:W.nid++,past:[],at:0,el:0,arm:0,kind:id,M:{fly:B.fly,col:B.col},B,boss:true,x,y,hp,max:hp,rad:B.rad,mid:B.mid,z:0,t:0,fl:0,kx:0,ky:0,burn:0,poison:0,slow:0,stun:0,face:1,step:0,wait:1.6,gen:null,last:-1,room:roomAt(x,y),rage:bad(),vx:0,vy:0};W.mobs.push(m);W.boss=m;sfx('roar');jolt(4);say(B.n,2.6);return m}
export const aimOf=m=>{const q=prey(m);return q?Math.atan2(q.y-m.y,q.x-m.x):rnd(0,TAU)};
const inRoom=(m,x,y,pad=1)=>{const q=m.room;return[clamp(x,(q.x0+pad)*T,(q.x1+1-pad)*T),clamp(y,(q.y0+pad)*T,(q.y1+1-pad)*T)]};
const someSpot=m=>{const q=m.room;return[rnd((q.x0+1)*T,q.x1*T),rnd((q.y0+1)*T,q.y1*T)]};
const heavy=()=>L.n>=10?2:1; /* the biggest hits do 2 on the last floor */
function*leap(m,x,y,h,secs){[x,y]=inRoom(m,x,y,2);const x0=m.x,y0=m.y;m.safe=h>60;for(let t=0;t<secs;t+=DT){const q=t/secs;m.x=x0+(x-x0)*q;m.y=y0+(y-y0)*q;m.z=Math.sin(q*Math.PI)*h;yield 0}m.x=x;m.y=y;m.z=0;m.safe=false;jolt(4);sfx('boom')}
function*rushAt(m,a,v,secs,each){for(let t=0;t<secs;t+=DT){if(moveBody(m,Math.cos(a)*v*DT,Math.sin(a)*v*DT,m.rad*.7,5,2)&&t>.08){jolt(5);sfx('boom');return}m.step+=DT*v;each&&each(t);yield 0}}
const roots=(m,a,n,gap=15)=>{for(let i=1;i<=n;i++){const x=m.x+Math.cos(a)*i*gap,y=m.y+Math.sin(a)*i*gap;if(!blocked(x,y,2,2,2))warn(x,y,9,.45+i*.055,{spike:1})}};
/* a shockwave: a ring with four openings to slip through. wait: how long the openings are shown before it sets off.
   The nearest opening is always a short step from the hero it is aimed at, and each ring's openings are close to the last one's. */
function quake(m,o={}){
  const {x=m.x,y=m.y,wait=0,v=100,max=210,col,slow,after}=o,h=prey(m),near=h?Math.atan2((h.y-y)/.8,h.x-x):rnd(0,TAU),g=after===undefined?near+rnd(.5,.72)*(roll()<.5?1:-1):after+.6*(roll()<.5?1:-1);
  spawn('waves',{x,y,R:20,v,max,w:6,g,wait,...(col?{col}:{}),...(slow?{slow}:{})});return g}
/* bosses that vanish show where they will come out first. secs: how long the sign stays */
const appear=(m,x,y,secs)=>{spawn('warns',{x,y,R:m.rad+8,t:secs,t0:secs,soft:1,tele:1,col:m.B.col[0]});puff(m.x,m.y-20,8,m.B.col,60);sfx('zap',.7)};
/* each attack is a small script: "yield 0.5" means wait half a second */
const ATTACKS={
  rustroot:[
    function*(m){for(let i=0;i<3;i++){const a=aimOf(m);roots(m,a,14);if(m.rage){roots(m,a+.45,12);roots(m,a-.45,12)}yield .6}yield .5},
    function*(m){const s=roll()<.5?1:-1;for(let i=0;i<(m.rage?40:28);i++){for(let k=0;k<(m.rage?4:3);k++)foe(m.x,m.y-16,i*.21*s+k*TAU/(m.rage?4:3),82,{look:'leaf',col:['#d8672e','#f0c750']});if(i%3===0)sfx('shoot',.4);yield .085}},
    function*(m){for(let i=0;i<(m.rage?10:7);i++){const h=prey(m),[x,y]=h&&i%2===0?inRoom(m,h.x+rnd(-14,14),h.y+rnd(-14,14)):someSpot(m);warn(x,y,15,.95,{fall:'acorn'});yield .14}yield .8},
    function*(m){warn(m.x,m.y,36,.9,{d:heavy()});const g=quake(m,{wait:.9});yield .9;if(m.rage){quake(m,{wait:.8,after:g});yield .8}yield .5},
    function*(m){say('Seedlings!',1);for(let i=0;i<3;i++){const[x,y]=someSpot(m);spawn('marks',{x,y,kind:'mossling',t:.8,minion:true})}yield 1.2}],
  gloop:[
    function*(m){const h=prey(m);if(!h)return;const[tx,ty]=inRoom(m,h.x,h.y,2);warn(tx,ty,30,.95,{d:heavy()});quake(m,{x:tx,y:ty,wait:.95,max:110});yield*leap(m,tx,ty,70,.95);ringOut(m.x,m.y-8,m.rage?12:8,84,rnd(0,1),{look:'goo',col:m.B.col});yield .5},
    function*(m){for(let i=0;i<(m.rage?7:5);i++){fanOut(m.x,m.y-14,aimOf(m),3,.5,118,{look:'goo',col:m.B.col});sfx('shoot',.7);yield .28}},
    function*(m){for(let i=0;i<(m.rage?5:3);i++){const a=aimOf(m);warn(...inRoom(m,m.x+Math.cos(a)*60,m.y+Math.sin(a)*60,2),26,.5);yield*leap(m,m.x+Math.cos(a)*60,m.y+Math.sin(a)*60,28,.5);ringOut(m.x,m.y-6,8,74,rnd(0,1),{look:'goo',col:m.B.col});yield .12}},
    function*(m){say('Split!',1);for(let i=0;i<(m.rage?4:3);i++){const a=i*TAU/3;puff(m.x,m.y-10,8,m.B.col);addMob('gloopling',...inRoom(m,m.x+Math.cos(a)*30,m.y+Math.sin(a)*24),{minion:true,kx:Math.cos(a)*200,ky:Math.sin(a)*200})}yield .9},
    function*(m){for(let i=0;i<9;i++){const[x,y]=someSpot(m);warn(x,y,18,.85,{fall:'goo',pool:'goo'});yield .12}yield .7}],
  warden:[
    function*(m){for(let i=0;i<3;i++){fanOut(m.x,m.y-20,aimOf(m)+(i%2?.09:0),m.rage?9:7,1.3,128,{look:'fline',len:7,col:['#6cc0ee','#ffffff']});sfx('zap',.8);yield .42}},
    function*(m){const off=roll()<.5?0:Math.PI/4;for(let k=0;k<(m.rage?8:4);k++){const a=off+k*(m.rage?Math.PI/4:Math.PI/2);for(let i=1;i<14;i++){const x=m.x+Math.cos(a)*i*16,y=m.y+Math.sin(a)*i*16;if(!blocked(x,y,2,2,2))warn(x,y,9,.55+i*.05,{spike:2,col:'#8fe0f8'})}}yield 1.5},
    function*(m){const s=roll()<.5?1:-1;for(let i=0;i<46;i++){for(let k=0;k<3;k++)foe(m.x,m.y-20,(i*.13+k*TAU/3)*s,72,{look:'snow',col:['#a8e0ff','#ffffff']});yield .075}},
    function*(m){const a=aimOf(m);m.shake=.7;for(let i=1;i<12;i++)warn(m.x+Math.cos(a)*i*18,m.y+Math.sin(a)*i*18,8,.7,{soft:1,col:'#8fe0f8'});yield .7;let k=0;yield*rushAt(m,a,270,.8,()=>{if(++k%5===0){foe(m.x,m.y-8,a+Math.PI/2,70,{look:'snow',col:['#a8e0ff','#fff']});foe(m.x,m.y-8,a-Math.PI/2,70,{look:'snow',col:['#a8e0ff','#fff']})}});ringOut(m.x,m.y-12,12,95,0,{look:'fline',len:6,col:['#6cc0ee','#ffffff']});yield .6},
    function*(m){let g;for(let i=0;i<(m.rage?3:2);i++){warn(m.x,m.y,32,.95,{d:heavy(),col:'#8fe0f8'});g=quake(m,{wait:.95,max:230,col:'#8fe0f8',slow:1,after:g});yield .95}yield .6}],
  prism:[
    function*(m){const n=m.rage?6:4,off=rnd(0,1),s=roll()<.5?1:-1;for(let k=0;k<n;k++)spawn('beams',{own:m,a:off+k*TAU/n,len:240,warn:.9,t:3.1,spin:.42*s,w:5,col:m.B.col});yield 4.2},
    function*(m){for(let i=0;i<3;i++){const[x,y]=inRoom(m,...someSpot(m),3);appear(m,x,y,.75);yield .75;puff(m.x,m.y-20,18,m.B.col,110);m.x=x;m.y=y;puff(m.x,m.y-20,18,m.B.col,110);sfx('zap',1.2);yield .3;ringOut(m.x,m.y-20,m.rage?18:13,92,i*.13,{look:'fline',len:6,col:m.B.col});yield .45}},
    function*(m){for(let i=0;i<(m.rage?8:5);i++){const h=prey(m),[x,y]=h&&i%2?inRoom(m,h.x,h.y):someSpot(m);warn(x,y,12,.85,{fall:'shard',col:'#cf8aff',then:()=>ringOut(x,y-4,6,82,rnd(0,1),{look:'fline',len:5,col:m.B.col,l:1.4})});yield .22}yield .9},
    function*(m){for(let i=0;i<(m.rage?10:6);i++){foe(m.x+(i%2?20:-20),m.y-24,aimOf(m)+(i%2?.9:-.9),92,{home:1.7,l:3.6,look:'orb',col:m.B.col});sfx('shoot',.6);yield .2}},
    function*(m){for(let w=0;w<2;w++){const q=m.room,gap=ri(3,q.h-4);for(let j=0;j<q.h;j++)if(Math.abs(j-gap)>1)foe((w?q.x1+.5:q.x0+.5)*T,(q.y0+j+.5)*T-6,w?Math.PI:0,88,{look:'orb',col:m.B.col,l:5});yield 1.1}yield .6}],
  guardian:[
    function*(m){const a=aimOf(m);for(let i=1;i<9;i++)warn(m.x+Math.cos(a)*i*20,m.y+Math.sin(a)*i*20,14,.5+i*.07,{pool:'fire',col:'#f28a3a',d:i<3?heavy():1});yield .6;if(m.rage)for(const o of[-.6,.6])for(let i=1;i<9;i++)warn(m.x+Math.cos(a+o)*i*20,m.y+Math.sin(a+o)*i*20,14,.4+i*.07,{pool:'fire',col:'#f28a3a'});yield 1},
    function*(m){for(let i=0;i<(m.rage?16:10);i++){const h=pick(W.heroes.filter(h=>h.state==='ok'))||m,[x,y]=i%3?inRoom(m,h.x+h.vx*.5+rnd(-10,10),h.y+h.vy*.5+rnd(-10,10)):someSpot(m);warn(x,y,17,.9,{fall:'meteor',pool:i%2?'fire':null,col:'#f28a3a'});yield .2}yield .7},
    function*(m){for(let k=0;k<(m.rage?3:2);k++){const a=aimOf(m);m.shake=.55;for(let i=1;i<11;i++)warn(m.x+Math.cos(a)*i*18,m.y+Math.sin(a)*i*18,8,.55,{soft:1,col:'#f28a3a'});yield .55;let z=0;yield*rushAt(m,a,290,.7,()=>{if(++z%6===0)spawn('zones',{kind:'fire',x:m.x,y:m.y,R:12,t:2.4,d:1})});ringOut(m.x,m.y-8,10,88,rnd(0,1),{look:'orb',col:['#f28a3a','#fff0a0']});yield .45}},
    function*(m){const a=aimOf(m),s=roll()<.5?1:-1;for(let i=0;i<34;i++){const b=a+(-1+i/17)*.95*s;foe(m.x,m.y-10,b+rnd(-.05,.05),rnd(120,150),{look:'flame',l:1.5,col:['#f28a3a','#fff0a0']});if(m.rage)foe(m.x,m.y-10,b+Math.PI+rnd(-.05,.05),130,{look:'flame',l:1.5,col:['#f28a3a','#fff0a0']});if(i%3===0)sfx('boom',.25);yield .055}yield .4},
    function*(m){warn(m.x,m.y,42,.9,{d:heavy(),col:'#f28a3a'});let g;for(let i=0;i<(m.rage?3:1);i++){g=quake(m,{wait:.9,v:105,max:230,col:'#f28a3a',after:g});yield .9}yield .4}],
  baron:[
    function*(m){for(let i=0;i<4;i++){const a=aimOf(m);for(const o of m.rage?[-.7,-.25,.25,.7]:[-.5,.5])foe(m.x,m.y-20,a+o,165,{look:'bone',ret:1,l:2.6,col:['#e6dfc8','#fff'],curve:-o*1.5});sfx('swing');yield .45}yield .6},
    function*(m){for(let i=0;i<(m.rage?9:6);i++){foe(m.x+rnd(-14,14),m.y-30,-Math.PI/2+rnd(-1,1),76,{home:1.9,l:4,look:'skull',col:['#e6dfc8','#7cff9a']});sfx('zap',.6);yield .24}yield .4},
    function*(m){say('Rise!',1);for(let i=0;i<(m.rage?4:3);i++){const[x,y]=someSpot(m);spawn('marks',{x,y,kind:'boneguard',t:.9,minion:true})}yield 1.2},
    function*(m){for(let k=0;k<(m.rage?4:3);k++){const h=prey(m);if(!h)return;const a=rnd(0,TAU),[x,y]=inRoom(m,h.x+Math.cos(a)*30,h.y+Math.sin(a)*22,2);appear(m,x,y,.6);yield .6;puff(m.x,m.y-20,16,['#43325f','#7cff9a'],90);m.x=x;m.y=y;sfx('zap');warn(m.x,m.y,36,.55,{d:heavy(),col:'#7cff9a',slash:1});yield .62;fanOut(m.x,m.y-16,aimOf(m),5,1.4,110,{look:'orb',col:['#7cff9a','#fff']});yield .3}},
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
  W.boss=null;clearFoes();W.marks=[];jolt(8);sfx('roar');sfx('boom',1.5);say(m.B.n+' defeated!',3);for(const h of W.heroes)count(h,'boss');
  for(let i=0;i<9;i++)later(i*.09,()=>{W.src=m;puff(m.x+rnd(-20,20),m.y-rnd(0,34),16,[...m.B.col,'#f4f4f0'],120);sfx('boom',.5)});
  for(const o of W.mobs)if(!o.boss&&!o.dead){o.dead=true;show('die',o.id,o.x,o.y,o.kind)}
  later(.9,()=>{
    const q=m.room;dropCoins(m.x,m.y,ri(6,9)+Math.floor(L.n/2));for(let i=0;i<W.heroes.length;i++){addItem({type:'hpot',x:q.px-50-i*10,y:q.py+30});addItem({type:'epot',x:q.px+50+i*10,y:q.py+30})}
    addChest(q.px-26,q.py+8,0);addChest(q.px+26,q.py+8,3,m.B.drop);say('Two chests!',2); /* an ordinary one and the boss's own */
    addPortal(q.px,q.y0*T+38)});
}
/* take every danger off the field */
export function clearFoes(){W.warns=[];W.waves=[];W.beams=[];W.zones=W.zones.filter(z=>z.own);W.shots=W.shots.filter(s=>!s.foe);if(W.server)free(()=>show('clear'))}
function clearBeams(){W.beams=[];if(W.server)show('clearBeams')}
