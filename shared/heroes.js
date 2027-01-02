/* Characters, their abilities, being hurt, being revived, and the computer helper */
import { GAPW, L, TAU, W, angDiff, clamp, dist, feel, free, jolt, later, num, puff, rnd, roll, sfx, showTo, spawn, tell, toGap } from './state.js';
import { FL, T, addItem, blocked, moveBody, propsNear, useThing } from './world.js';
import { RANKS, RAR, WEAPONS, afford, attack, chainBolt, shotFrom, swing, upClose, view } from './weapons.js';
import { PASSIVE, START2, has } from './meta.js';
import { tally } from './profile.js';
import { pop } from './step.js';
import { clearFoes, hitMob } from './mobs.js';
export const abPow=()=>1+.16*(L&&L.n>0?L.n:0); /* abilities grow with depth so they stay useful */
const way=h=>{const[x,y]=h.mv,l=Math.hypot(x,y);return l>.1?[x/l,y/l]:[Math.cos(h.aim),Math.sin(h.aim)]};
const close=(x,y,R)=>[...W.mobs].filter(m=>!m.dead&&Math.hypot(m.x-x,m.y-y)<R+m.rad*.6);
/* each character has two abilities; the second is bought in camp. plus: what the "better ability" upgrade adds.
   mine: also worked out in your own browser at once. The others are left to the server. */
export const CHARS={
  rogue:{n:'Rogue',desc:'Quick on his feet. Leaves and wind follow every dash.',hp:5,sh:3,en:100,spd:86,start:'sword',abs:[
    {n:'Gust dash',desc:'Dash the way you walk. Nothing can hurt you during it.',plus:'The dash also cuts everything it passes.',icon:'dash',cd:1.6,mine:1,
      use(h){[h.dx,h.dy]=way(h);h.dash=.19;h.kx=h.ky=0;if(!W.mute)h.cut=new Set();sfx('dash')}},
    {n:'Leaf storm',desc:'Throw a ring of sharp leaves around you.',plus:'A second ring follows.',icon:'leaf',cd:5,
      use(h){const ring=o=>{W.src=h;for(let i=0;i<12;i++)shotFrom(h,{id:'sword',v:190,l:1.6,d:4.5*abPow(),pierce:3,look:'leaf',col:['#d8672e','#f0c750']},h.x,h.y-8,i/12*TAU+o,{tur:true,lag:0});sfx('swing',1.6)};ring(0);if(h.lv>4)later(.22,()=>ring(.26))}}]},
  assassin:{n:'Assassin',desc:'Strikes once, very hard, out of the dark.',hp:4,sh:3,en:100,spd:92,start:'dagger',abs:[
    {n:'Shadow rush',desc:'Run incredibly fast until you touch an enemy, then slash for big damage.',plus:'If the slash beats an enemy, you can rush again right away.',icon:'rush',cd:4,mine:1,
      use(h){h.rush=1.5;[h.dx,h.dy]=way(h);sfx('dash');puff(h.x,h.y-6,12,['#1a1622','#4b3a7a'],70)}},
    {n:'Vanish',desc:'Enemies can\'t see you for 3 seconds. Your next hit does triple damage.',plus:'Lasts 5 seconds and makes you faster.',icon:'veil',cd:9,
      use(h){h.veil=h.lv>4?5:3;h.sting=true;puff(h.x,h.y-8,26,['#1a1622','#4b3a7a','#8a84a0'],80);sfx('dash')}}]},
  engineer:{n:'Engineer',desc:'Sturdy, and never works alone.',hp:6,sh:3,en:110,spd:80,start:'pistol',abs:[
    {n:'Turret',desc:'Drop a turret that shoots enemies. It has health and blocks shots, so stand behind it.',plus:'The turret shoots twice as fast and has more health.',icon:'turret',cd:10,
      use(h){let x=h.x+Math.cos(h.aim)*18,y=h.y+Math.sin(h.aim)*15;if(blocked(x,y,8,4)){x=h.x;y=h.y}
        const old=W.turrets.filter(t=>t.own===h);if(old.length>1){old[0].hp=0}
        const hp=Math.round(14*abPow()*(h.lv>4?1.5:1));W.turrets.push({id:W.nid++,own:h,x,y,hp,max:hp,t:16,cd:.3,aim:h.aim,fl:0,up:0,quick:h.lv>4});sfx('door');puff(x,y-4,10,['#a3abbc','#f0c750'])}},
    {n:'Rocket rack',desc:'Launch 5 little rockets that chase enemies.',plus:'Launches 9 rockets.',icon:'rockets',cd:8,
      use(h){const n=h.lv>4?9:5;for(let i=0;i<n;i++)later(i*.07,()=>{W.src=h;shotFrom(h,{id:'pistol',v:170,l:4,d:7*abPow(),home:5,ex:18,look:'rocket',col:['#d8404a','#f0c750']},h.x,h.y-14,h.aim+(i%2?1:-1)*(.4+i*.12),{tur:true,lag:0});sfx('shoot')})}}]},
  priest:{n:'Priest',desc:'Keeps everyone standing.',hp:5,sh:4,en:110,spd:82,start:'mace',abs:[
    {n:'Blessed circle',desc:'Stand on it to heal. Touching it gives a shield plus faster attacks and walking for 10 seconds.',plus:'The circle is bigger and lasts longer.',icon:'circle',cd:16,
      use(h){const R=h.lv>4?54:40;W.circles.push({id:W.nid++,own:h,x:h.x,y:h.y,R,t:h.lv>4?13:9,a:0,got:new Set()});sfx('heal');spawn('ringFx',{x:h.x,y:h.y,R:4,max:R+4,v:120,col:'#fff0a0'})}},
    {n:'Radiant wave',desc:'A burst of light wipes out enemy shots, pushes enemies back and gives everyone near you a shield.',plus:'It also heals 1 health.',icon:'wave',cd:11,
      use(h){W.src=h;sfx('heal',1.4);jolt(3);spawn('ringFx',{x:h.x,y:h.y-4,R:8,max:95,v:260,col:'#fff0a0'});for(const s of W.shots)if(s.foe&&dist(s,h)<100)pop(s);
        for(const m of close(h.x,h.y,90)){const a=Math.atan2(m.y-h.y,m.x-h.x);hitMob(m,6*abPow(),a,420,h,{stun:.5})}
        for(const q of W.heroes)if(q.state==='ok'&&dist(q,h)<110){q.bonus=Math.max(q.bonus,2);q.buff=Math.max(q.buff,4);if(h.lv>4&&q.hp<q.max){q.hp++;num(q.x,q.y-32,'+1','#7cff9a')}}}}]},
  wizard:{n:'Wizard',desc:'Lots of energy and a temper.',hp:4,sh:3,en:150,spd:82,start:'sparkwand',abs:[
    {n:'Chain lightning',desc:'A bolt that jumps through 3 enemies and stuns them.',plus:'It jumps through 6 enemies.',icon:'chain',cd:4,
      use(h){const l=W.mobs.filter(m=>!m.dead&&dist(m,h)<175).sort((a,b)=>dist(a,h)-dist(b,h)),f=l.find(m=>Math.abs(angDiff(Math.atan2(m.y-h.y,m.x-h.x),h.aim))<.8)||l[0];
        if(!f){h.acd=.4;showTo(h,'num',h.x,h.y-32,'No target','#8fe0f8');return}
        chainBolt(h.x,h.y-14,f,h.lv>4?6:3,9*abPow()*h.dmul,h,120,'#8fe0f8',.6);sfx('zap',1.6);jolt(2);puff(h.x,h.y-14,10,['#8fe0f8','#ffffff'])}},
    {n:'Frost nova',desc:'Freeze every enemy around you for a moment.',plus:'It reaches much further and freezes for longer.',icon:'nova',cd:9,
      use(h){const R=h.lv>4?120:78;W.src=h;sfx('zap',1.6);jolt(3);spawn('ringFx',{x:h.x,y:h.y-4,R:8,max:R,v:300,col:'#c4f0ff',fill:'#5cb8f0'});for(const m of close(h.x,h.y,R))hitMob(m,6*abPow(),Math.atan2(m.y-h.y,m.x-h.x),60,h,{freeze:h.lv>4?2.6:1.7})}}]}
};
export const abOf=h=>h.C.abs[h.abi]||h.C.abs[0];
export const abWait=h=>abOf(h).cd*(h.lv>3?.8:1)*(has(h,'skill')?.75:1);
export const CIDS=Object.keys(CHARS);
/* o: what this player has bought for the character: lv upgrades, abi which ability, skin */
export const newHero=(who,id=0,bot=false,o={})=>{
  const C=CHARS[who],lv=o.lv||0,hp=C.hp+(lv>0?1:0),sh=C.sh+(lv>1?1:0),en=C.en+(lv>2?20:0);
  return{id,who,C,bot,lv,abi:o.abi||0,skin:o.skin||0,bf:lv>5?[PASSIVE[who]]:[],x:0,y:0,max:hp,hp,maxSh:sh,sh,maxEn:en,en,inv:0,quiet:9,fl:0,kx:0,ky:0,vx:0,vy:0,mv:[0,0],aim:0,aimD:0,flip:false,walk:0,moving:false,slots:[lv>6?START2[who]:C.start,null],cur:0,cd:0,sw:-1,swT:.3,side:1,fired:false,shotN:0,kick:0,acd:0,ready:0,dash:0,rush:0,dx:0,dy:0,chg:0,pw:1,veil:0,sting:false,state:'ok',st:0,second:true,rev:0,revBy:0,buff:0,bonus:0,healT:0,slow:0,rate:1,dmul:1,gold:0,god:false,offer:null,sit:0,can:0,atkN:0,fist:0,seq:0,lag:0,struck:null,cut:null,think:0,side2:1,fm:0,sum:{}}};
/* what your own browser needs to carry on from the server's version of you */
export const OWN='who lv abi skin bf x y max hp maxSh sh maxEn en inv quiet fl kx ky vx vy mv aim aimD flip walk moving slots cur cd sw swT side fired shotN kick acd ready dash rush dx dy chg pw veil state st second rev revBy buff bonus slow rate dmul gold god offer sit can atkN fist fm'.split(' ');
export const STATES=['ok','kneel','down','poof'];
export const freeEnergy=h=>L.kind==='lobby'||h.god;

const SHIELD_WAIT=6,SHIELD_RATE=.5;
export function hurt(h,d,a,contact){
  if(W.client||h.inv>0||h.dash>0||h.state!=='ok'||W.over||h.god||(contact&&(h.rush>0||h.veil>0||has(h,'steady'))))return false;
  return free(()=>{W.src=h;h.inv=has(h,'skin')?1.6:.9;h.quiet=0;h.fl=.12;h.kx=Math.cos(a)*130;h.ky=Math.sin(a)*130;showTo(h,'shake',3);sfx('hurt');h.chg=0;const plate=has(h,'plate')&&h.sh>=1;
    note(h,'hits');for(let i=0;i<d;i++){
      note(h,'taken');if(h.bonus>0){h.bonus--;puff(h.x,h.y-10,7,['#f0c750','#f4f4f0'])}
      else if(h.sh>=1){h.sh-=1;puff(h.x,h.y-10,7,['#a3abbc','#f4f4f0'])}
      else if(plate)break;
      else{h.sh=0;h.hp-=1;puff(h.x,h.y-10,8,['#d8404a','#ff9aa5'])}
    }
    if(has(h,'nova')){spawn('ringFx',{x:h.x,y:h.y-4,R:8,max:60,v:240,col:'#ffd34d'});for(const m of close(h.x,h.y,58))hitMob(m,5*abPow(),Math.atan2(m.y-h.y,m.x-h.x),320,h)}
    if(h.hp<=0&&has(h,'chance')&&h.luck!==W.levelNo){h.luck=W.levelNo;h.hp=1;h.inv=1.8;puff(h.x,h.y-10,24,['#f0c750','#f4f4f0'],110);num(h.x,h.y-32,'One more chance','#f0c750');sfx('clear')}
    if(h.hp<=0)fall(h);return true})}
function fall(h){
  h.hp=0;h.st=0;h.dash=h.rush=0;h.sw=-1;h.vx=h.vy=0;h.moving=false;h.chg=0;h.veil=0;sfx('down');note(h,'downs');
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
/* off the chair, on to the floor in front of it. sit: 1 faces right, 2 left, 3 away, 4 towards you */
function standUp(h){const d=h.sit;h.sit=0;const[a,b]=[[0,0],[15,3],[-15,3],[0,-14],[0,12]][d]||[0,0];if(!blocked(h.x+a,h.y+b,5,3)){h.x+=a;h.y+=b}}
export const canSee=(a,x,y)=>{const dx=x-a.x,dy=y-a.y,n=Math.ceil(Math.hypot(dx,dy)/7);for(let i=1;i<n;i++)if(blocked(a.x+dx*i/n,a.y+dy*i/n,1,1,1))return false;return true};
export function findTarget(h,max){
  let b=null,q=1e9;for(const m of W.mobs){if(m.dead||m.under)continue;const d=dist(m,h);if(d>max)continue;const s=d+(canSee(h,m.x,m.y)?0:300);if(s<q){q=s;b=m}}
  if(!b)for(const p of propsNear(h.x,h.y,64))if(p.chunk){const x=p.x+p.w/2,y=p.y+p.h/2;return{x,y,mid:4}}
  return b}
export const nearItem=h=>{let b=null,q=30;for(const i of W.items)if(i.type==='weapon'||i.type==='hpot'||i.type==='epot'||i.price){const d=dist(i,h)+(i.type==='weapon'||i.price?0:6);if(d<q){q=d;b=i}}for(const t of L.things){if(t.off||!t.r)continue;const d=Math.hypot(t.x-h.x,t.y-h.y);if(d<(t.r||26)&&d-8<q){q=d-8;b=t}}return b};
export function takeWeapon(h,id,x,y){
  const free=h.slots.indexOf(null);let old=null;
  if(free>=0){h.slots[free]=id;h.cur=free}else{old=h.slots[h.cur];h.slots[h.cur]=id}
  if(old&&L.kind!=='lobby')addItem({type:'weapon',id:old,x,y});
  h.sw=-1;h.chg=0;h.cd=.15;h.side=1;const w=WEAPONS[id];num(h.x,h.y-32,w.n,RAR[w.rar].c);puff(h.x,h.y-8,8,['#f0c750','#f4f4f0']);sfx('pick')}
/* server: numbers for the end of the run */
export const note=(h,k,n=1)=>{if(W.server&&h?.sum&&L.kind!=='lobby')h.sum[k]=(h.sum[k]||0)+n};
/* server: something a daily quest may be counting */
export function count(h,k,n=1,kind){if(!W.server||h.bot||!h.acct)return;const s=tally(h.acct,k,n,kind);if(!s)return;h.news=true;free(()=>tell(h,'Quest done: '+s,2.8))}
export const needs=(h,type)=>type==='hpot'?h.hp<h.max:h.en<h.maxEn-5;
/* server only */
function interact(h){
  if(h.state!=='ok')return;if(h.sit){standUp(h);return}const it=nearItem(h);if(!it)return;W.src=h;
  if(it.kind){useThing(h,it);return}
  if(it.type!=='weapon'&&!needs(h,it.type)){tell(h,it.type==='hpot'?'You are at full health':'Your energy is full',1.2);return}
  if(it.bank!=null){ /* camp: paid with cash, kept for the next run */
    if(!h.acct||h.acct.cash<it.price){tell(h,'Not enough cash',1.2);return}h.acct.cash-=it.price;h.acct.carry=it.id;sfx('coin');W.trade[it.bank]=null;tell(h,'Yours for the next run',1.6);h.slots[1]=null;if(h.cur===1)h.cur=0;W.changed?.(h)
  }else if(it.price){const cost=priceFor(h,it.price);if(h.gold<cost){tell(h,'Not enough coins',1.2);return}h.gold-=cost;sfx('coin')}
  if(it.fresh&&it.type==='weapon'&&h.haul){note(h,'finds');h.haul.found[it.id]=(h.haul.found[it.id]||0)+1;count(h,'find')} /* counts towards being able to craft it */
  W.items.splice(W.items.indexOf(it),1);
  if(it.type==='weapon')takeWeapon(h,it.id,it.x,it.y);else drink(h,it.type)
}
export const priceFor=(h,p)=>has(h,'bargain')?Math.max(1,Math.round(p*.7)):p;
export function drink(h,type){W.src=h;note(h,'potions');const k=has(h,'potion')?2:1;if(type==='hpot'){h.hp=Math.min(h.max,h.hp+2*k);num(h.x,h.y-32,'+'+2*k+' health','#ff7a86')}else{h.en=Math.min(h.maxEn,h.en+45*k);num(h.x,h.y-32,'+'+45*k+' energy','#8fe0f8')}sfx('heal');puff(h.x,h.y-8,10,type==='hpot'?['#d8404a','#ff9aa5']:['#4aa0f0','#a8e0ff'])}

/* one step of one hero. inp: {s, x, y, aim, d, fire, ab, swap, grab} */
export function updateHero(h,dt,inp){
  W.actor=h.id;W.src=h;h.seq=inp.s;
  h.inv-=dt;h.fl-=dt;h.quiet+=dt;h.ready-=dt;h.kick=Math.max(0,h.kick-dt*26);
  const drag=Math.pow(.0015,dt);h.kx*=drag;h.ky*=drag;
  if(h.buff>0&&(h.buff-=dt)<=0){h.buff=0;h.bonus=0}h.rate=(h.buff>0?1.35:1)*(has(h,'haste')?1.15:1);if(h.veil>0)h.veil=Math.max(0,h.veil-dt);
  if(h.state==='ok'&&h.sit){ /* resting on a chair: walking, attacking or using an ability gets you up */
    if(Math.hypot(inp.x,inp.y)>.1||inp.fire||inp.ab)standUp(h);else{h.mv=[0,0];h.moving=false;h.vx=h.vy=h.kx=h.ky=0;h.walk=0;h.sw=-1;h.chg=0;if(inp.grab&&W.server)free(()=>interact(h));W.actor=0;return}}
  if(h.state==='ok'){
    if(h.acd>0&&(h.acd-=dt)<=0)h.ready=.25;
    h.cd-=dt*h.rate;h.mv=[inp.x,inp.y];const mag=Math.hypot(inp.x,inp.y);h.moving=mag>.1;h.aimD=inp.d;
    if(inp.swap){h.chg=0;let to=h.cur;do to=(to+1)%h.slots.length;while(!h.slots[to]);if(to!==h.cur){h.sw=-1;h.cur=to;h.cd=Math.max(h.cd*.5,.12);h.side=1;const w=WEAPONS[h.slots[h.cur]];feel('num',h.x,h.y-32,w.n,RAR[w.rar].c);feel('sfx','click',1,h.x,h.y)}else feel('say','Your second slot is empty',1.2)}
    if(inp.grab&&W.server){free(()=>interact(h));if(h.sit){W.actor=0;return}}
    const sp=h.C.spd*(h.buff>0?1.3:1)*(h.slow>0?.55:1)*(has(h,'swift')?1.12:1)*(h.veil>0&&h.lv>4?1.25:1)*(h.chg>0?.75:1);if(h.slow>0)h.slow-=dt;
    const g=1-Math.exp(-20*dt);h.vx+=(inp.x*sp-h.vx)*g;h.vy+=(inp.y*sp-h.vy)*g;
    if(h.dash>0){
      const q=Math.min(dt,h.dash);moveBody(h,h.dx*340*q,h.dy*340*q,5,3);h.dash-=dt;if(h.lv>4&&h.who==='rogue')cutPast(h);
      if(h.dash<=1e-9){h.dash=0;h.vx=h.dx*sp;h.vy=h.dy*sp}
    }else if(h.rush>0)rushStep(h,dt,inp,mag);
    else moveBody(h,(h.vx+h.kx)*dt,(h.vy+h.ky)*dt,5,3);
    if(h.moving||h.rush>0)h.walk=(h.walk+dt*(h.rush>0?24:11*Math.max(.5,mag)*(h.buff>0?1.3:1)))%6;else h.walk=0;
    if(h.en<12)h.en=Math.min(12,h.en+dt*2.5); /* a trickle when nearly empty, so nobody is ever stuck with two empty guns */
    if(h.sh<h.maxSh&&h.quiet>(has(h,'regen')?SHIELD_WAIT*.6:SHIELD_WAIT))h.sh=Math.min(h.maxSh,h.sh+dt*SHIELD_RATE*(has(h,'regen')?2.2:1));
    if(h.sw<0){h.aim=inp.aim;const co=Math.cos(h.aim);if(Math.abs(co)>.12)h.flip=co<0}
    const w=WEAPONS[h.slots[h.cur]];if(!inp.fire)h.fm=0; /* once shooting, keep shooting, even if something gets close */
    if(!w.charge){if(inp.fire&&h.rush<=0)attack(h)}
    else if(h.chg<=0&&inp.fire&&h.rush<=0&&(h.sw>=0||!h.fm&&upClose(h)))attack(h,0);
    else if(inp.fire){if(h.cd<=0&&h.sw<0&&h.rush<=0&&(h.chg>0||afford(h,w))){const q=h.chg;h.fm=1;h.chg=Math.min(1,q+dt*h.rate*(has(h,'draw')?1.45:1)/w.charge);if(q<1&&h.chg>=1)feel('sfx','click',1.4,h.x,h.y)}}
    else if(h.chg>0){const q=h.chg;h.chg=0;if(q>.1)attack(h,q)} /* let go: fire */
    if(h.sw>=0)swing(h,dt);
    if(inp.ab&&h.acd<=0&&h.dash<=0&&h.rush<=0){const A=abOf(h);h.acd=abWait(h);h.chg=0;if(has(h,'tail'))h.buff=Math.max(h.buff,2);if(W.server){count(h,'ability');note(h,'skills')}if(A.mine)A.use(h);else if(W.server)free(()=>A.use(h))}
    if(W.server)free(()=>{const f=W.heroes.find(q=>q!==h&&q.state==='down'&&dist(q,h)<24); /* reviving */
      if(f){f.rev+=dt/2.4;f.revBy=.2;if(f.rev>=1){note(h,'revives');getUp(f,Math.ceil(f.max/2),1);for(const q of W.heroes)tell(q,q===f?'Back in the fight':nameOf(f)+' is back up',1.6)}}});
  }else{
    h.st+=dt;
    if(W.server&&h.state==='kneel'&&h.st>1.7)free(()=>getUp(h,1,h.maxSh));
    if(W.server&&h.state==='down'){h.revBy-=dt;if(h.revBy<=0)h.rev=Math.max(0,h.rev-dt*.3)}
  }
  W.actor=0;
}
/* the better dash: hurts whatever it passes */
function cutPast(h){if(W.mute)return;const s=h.cut||(h.cut=new Set());for(const m of [...W.mobs]){const v=view(m,h.lag);if(!m.dead&&!s.has(m.id)&&Math.hypot(v.x-h.x,v.y-h.y)<m.rad+11){s.add(m.id);hitMob(m,6*abPow()*h.dmul,Math.atan2(h.dy,h.dx),90,h)}}}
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
    if(h.lv>4&&W.server&&m.dead)h.acd=.1;
    spawn('slashFx',{x:v.x,y:v.y-m.mid,a:A,t:.26});feel('shake',4);sfx('hit',2);sfx('swing',1.6)
  }else if(h.rush<=0||(hit&&mag<.2&&!b))h.rush=0;
}

/* ---------- computer helper ---------- */
/* helpers take what nobody else wants: a weapon that has been lying around for a while and is rarer than one of theirs. Returns the slot it would go in, or -1 */
export function wantsIn(h,id){
  const free=h.slots.indexOf(null);if(free>=0)return h.slots.includes(id)?-1:free;const R=q=>RANKS.indexOf(WEAPONS[q].rar);let b=-1;
  h.slots.forEach((q,i)=>{if(R(id)>R(q)&&(!WEAPONS[id].e||!WEAPONS[h.slots[1-i]].e)&&(b<0||R(q)<R(h.slots[b])))b=i});return b}
const spare=h=>L.fight||L.kind==='lobby'?null:W.items.filter(i=>i.type==='weapon'&&!i.price&&i.wait<=0&&dist(i,h)<230&&wantsIn(h,i.id)>=0&&flowTo(i.x,i.y)[Math.floor(h.y/T)*L.MW+Math.floor(h.x/T)]>=0).sort((a,b)=>dist(a,h)-dist(b,h))[0];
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
  if(t){o.aim=Math.atan2(t.y-(t.mid||0)-(h.y-7),t.x-h.x);const d=dist(t,h),far=w.t==='melee'?w.range-6+(t.rad||4):w.range||150;o.d=d;o.fire=(!w.charge||h.chg<1)&&d<far+6&&(w.t==='melee'||w.t==='lob'||canSee(h,t.x,t.y));
    if(mob&&h.acd<=0&&(h.who!=='priest'||h.abi||h.hp<h.max||t.boss)&&(h.who!=='rogue'||d<(h.abi?70:40)))o.ab=true;
    if(fallen&&(d>60||!mob)||!mob&&fallen){const a=steer(h,fallen.x,fallen.y);vx=Math.cos(a);vy=Math.sin(a);if(dist(fallen,h)<14)vx=vy=0}
    else if(mob){const want=w.t==='melee'?w.range*.6+(t.rad||0)*.7:88;if(d>want+14||!canSee(h,t.x,t.y)){const a=steer(h,t.x,t.y);vx=Math.cos(a);vy=Math.sin(a)}else{const a=Math.atan2(h.y-t.y,h.x-t.x),k=d<want?1:.15;vx=Math.cos(a)*k-Math.sin(a)*h.side2*.8;vy=Math.sin(a)*k+Math.cos(a)*h.side2*.8}}
    else if(goal){const a=steer(h,goal.x,goal.y);vx=Math.cos(a);vy=Math.sin(a)}
  }else{
    const loot=h.bot&&!fallen&&!goal&&W.server?spare(h):null,g=fallen||goal||loot;let far=fallen?12:loot?4:h.bot&&!goal?0:6;
    if(g&&dist(g,h)>far){const a=steer(h,g.x,g.y);vx=Math.cos(a);vy=Math.sin(a);o.aim=a}
    else if(!g){const l=W.heroes.filter(q=>q!==h&&q.state==='ok').sort((a,b)=>dist(a,h)-dist(b,h))[0];if(l&&dist(l,h)>34){const a=steer(h,l.x,l.y);vx=Math.cos(a);vy=Math.sin(a);o.aim=a}}
  }
  /* get out of the way of shots and warning circles */
  for(const s of W.shots)if(s.foe){const dx=h.x-s.x,dy=h.y-7-s.y,d=Math.hypot(dx,dy);if(d<44&&dx*s.vx+dy*s.vy>0){const l=Math.hypot(s.vx,s.vy)||1,side=Math.sign(dx*-s.vy+dy*s.vx)||1,k=(44-d)/44*2.4;vx+=-s.vy/l*side*k;vy+=s.vx/l*side*k;if(d<20&&h.who==='rogue')o.ab=true}}
  for(const z of W.warns){const d=Math.hypot(h.x-z.x,h.y-z.y);if(d<z.R+10){const a=Math.atan2(h.y-z.y,h.x-z.x)||0;vx+=Math.cos(a)*2.6;vy+=Math.sin(a)*2.6}}
  for(const w of W.waves){const d=Math.hypot(h.x-w.x,(h.y-w.y)/.8);if(w.g!==undefined&&d>w.R-8&&d<w.max+10){const k=toGap(w,h.x,h.y);if(Math.abs(k)>GAPW-.12){const a=Math.atan2(h.y-w.y,h.x-w.x),q=-Math.sign(k)*3.2;vx+=-Math.sin(a)*q;vy+=Math.cos(a)*q}}}
  for(const z of W.zones)if(!z.own&&Math.hypot(h.x-z.x,h.y-z.y)<z.R+6){const a=Math.atan2(h.y-z.y,h.x-z.x);vx+=Math.cos(a)*2;vy+=Math.sin(a)*2}
  const l=Math.hypot(vx,vy);if(l>1){vx/=l;vy/=l}
  /* wants to walk but gets nowhere: step aside for a moment */
  h.idle=(h.idle||0)+dt;if(!h.was||dist(h.was,h)>10){h.was={x:h.x,y:h.y};h.idle=0}else if(l<.2)h.idle=0;
  if(h.idle>.9){h.idle=-.5;h.detour=rnd(0,TAU)}if(h.idle<0){o.x=Math.cos(h.detour);o.y=Math.sin(h.detour);return o}
  if(l>.2&&blocked(h.x+vx*8,h.y+vy*8,5,3)){if(!blocked(h.x+Math.sign(vx)*8,h.y,5,3)){vy=0;vx=Math.sign(vx)}else if(!blocked(h.x,h.y+Math.sign(vy)*8,5,3)){vx=0;vy=Math.sign(vy)}else{const q=vx;vx=-vy*h.side2;vy=q*h.side2}}
  o.x=vx;o.y=vy;return o}
