/* Draws the world and everything on the screen. Nothing here changes the game. */
import { RAR, WEAPONS, costOf, pivot } from '/shared/weapons.js';
import { GAPS, GAPW, L, TAU, W, clamp, pick, rnd } from '/shared/state.js';
import { ABICON, ANVIL, BADGE, BARREL, CASH, CHESTART, COIN, COINS, CRATE, CROWN, CRYSB, CRYSP, DEADTREE, ENCHUNK, EPOT, GEM, GHOSTS, GOLDCHUNK, GRAVE, HEART, HPOT, ICEROCK, PARTART, PINE, SHIELDI, SKULL, buffPic, drawRot, frames, icon, mobArt, pillar, treeArt } from '/art.js';
import { G, INK, P, SAFE, SET, VH, VW, begin, c, cam, disc, label, look, mk, pic, pline, r, ringPx, snap, sub, sx_, sy_, text, textW, tint } from '/draw.js';
import { aimOf } from '/shared/mobs.js';
import { CAMP, FL, LQ, T, WL, cell, fights, stageName, thash } from '/shared/world.js';
import { LEAF } from '/fx.js';
import { drawCan, drawCanSpot, drawDeco, drawFurn, drawPet, paintHome, seatFront } from '/home.js';
import { lightAt } from '/shared/step.js';
import { BH, BW, TURRETBASE, bossPic, ring, turretGun } from '/bossart.js';
import { BUFFS, CHARPRICE, PASSIVE, has } from '/shared/meta.js';
import { abOf, abWait, freeEnergy, nearItem, priceFor } from '/shared/heroes.js';
/* a charged weapon shines, and blinks when it is ready to let go */
const glowOf=h=>!(h.chg>0)?0:h.chg>=1?(Math.floor(W.time*12)%2?.75:.3):h.chg*.35;
/* where in its swing a blade is: pulls back to -A, sweeps to A, comes home */
const swingAt=(q,A)=>q<.18?-A*(q/.18):q<.52?-A+2*A*((q-.18)/.34):q<1?A*(1-(q-.52)/.48):0;
function drawWeapon(h){
  const id=h.slots[h.cur],w=WEAPONS[id],flip=h.flip;if(!w)return;
  if(w.t==='melee'){
    /* the grip stays put for the whole attack, and the trail is drawn from that same grip, so it always follows the blade */
    const q=h.sw>=0?h.sw/h.swT:-1,dir=(flip?-1:1)*(h.side||1),A=Math.min(1.5,w.arc),p=pivot(h,h.aim,false),tip=w.len0-w.g[0];let a=q<0?h.aim+.1*(flip?-1:1):h.aim,out=1;
    if(q<0&&h.chg>0)a=h.aim-1.7*h.chg*dir;
    if(q>=0){if(w.thrust)out=q<.2?-5*(q/.2):q<.5?-5+18*((q-.2)/.3):13*(1-(q-.5)/.5);else a=h.aim+(w.spin?q*TAU:swingAt(q,A))*dir}
    const gx=p.x+Math.cos(a)*out,gy=p.y+Math.sin(a)*out;
    if(q>.16&&q<.8){
      const col=w.fx?.burn?['#fff0a0','#f28a3a']:w.fx?.freeze?['#ffffff','#8fe0f8']:w.rar==='unique'?['#ffffff','#7cff9a']:['#ffffff','#f8d878'],R=Math.max(tip+2,w.range*(has(h,'long')?1.25:1)-6);c.globalAlpha=q>.55?.45:.95;
      if(w.thrust){const cs=Math.cos(h.aim),sn=Math.sin(h.aim),far=out+tip;for(const i of[-1,0,1]){const o=i*3,e=far+(i?-3:Math.max(3,(R-tip)*.6)),b=far-(i?tip*.55:-1);pline(p.x+cs*b-sn*o,p.y+sn*b+cs*o,p.x+cs*e-sn*o,p.y+sn*e+cs*o,col[i?1:0])}}
      else{const to=w.spin?q*TAU:q<.52?swingAt(q,A):A,from=w.spin?Math.max(0,to-2.6):Math.max(-A,to-2);const seen=new Set(),n=w.d>8?8:6,O=Math.min(R,tip+n-1);
        for(let k=from;k<to;k+=.7/R){const e=(k-from)/(to-from),z=Math.ceil(n*Math.min(1,e*1.15)*Math.min(1,(1-e)*9)),b=h.aim+k*dir;for(let j=0;j<z;j++){const X=Math.round(p.x+Math.cos(b)*(O-j)),Y=Math.round(p.y+Math.sin(b)*(O-j)),id=X*4096+Y;if(!seen.has(id)){seen.add(id);r(X,Y,1,1,col[j<2?0:1])}}}}
      c.globalAlpha=1}
    drawRot(id,gx,gy,a,flip,glowOf(h));
  }else{
    if(w.hide&&h.cd>w.cd*.35)return;
    const p=pivot(h,h.aim,true);if(w.bow){p.x+=Math.cos(h.aim)*5;p.y+=Math.sin(h.aim)*5}const k=h.kick+(w.bow?0:h.chg*2)+(h.chg>=1&&Math.floor(W.time*30)%2?.6:0);drawRot(id,p.x-Math.cos(h.aim)*k,p.y-Math.sin(h.aim)*k,h.aim,flip,glowOf(h));
    if(w.bow){const pull=(h.chg||0)*6,nx=-Math.sin(h.aim),ny=Math.cos(h.aim),H=w.a.length/2-1,bx=p.x-Math.cos(h.aim)*(w.g[0]-1),by=p.y-Math.sin(h.aim)*(w.g[0]-1),mx=bx-Math.cos(h.aim)*pull,my=by-Math.sin(h.aim)*pull;
      pline(bx+nx*H,by+ny*H,mx,my,'#f4f4f0');pline(mx,my,bx-nx*H,by-ny*H,'#f4f4f0');if(h.chg>0){pline(mx,my,mx+Math.cos(h.aim)*13,my+Math.sin(h.aim)*13,INK,3);pline(mx,my,mx+Math.cos(h.aim)*13,my+Math.sin(h.aim)*13,w.col[0])}}
    else if(w.charge&&h.chg>0){const u=w.len0-w.g[0]+2,x=p.x+Math.cos(h.aim)*u,y=p.y+Math.sin(h.aim)*u,R=1+h.chg*3;disc(x,y,R+1,w.col[0]);disc(x,y,R,h.chg>=1?'#ffffff':w.col[1]||'#ffffff');for(let i=0;i<4;i++){const a=i*1.57+W.time*9,d=(1-(W.time*3+i*.25)%1)*12*h.chg+3;r(x+Math.cos(a)*d,y+Math.sin(a)*d,1,1,w.col[1]||'#ffffff')}}
    if(h.flash){const f=h.flash,q=f.big?2:1;r(f.x-q-1,f.y-q,3+q*2,1+q*2,f.col);r(f.x-q,f.y-q-1,1+q*2,3+q*2,f.col);r(f.x-1,f.y-1,3,3,'#ffffff')}
  }
}
function drawHero(h){
  const flip=h.flip,x=Math.round(h.x),y=Math.round(h.y),F=frames(h.who,h.skin||0),fp=flip?1:0;
  if(h.state==='poof'){
    const t=h.st;if(t<.75){const up=Math.round(Math.sin(Math.min(1,t/.75)*1.6)*7);shade(x,y,14);pic(F.idle[0][t<.1?1:0][Math.floor(t*14)%2],x-13,y-31-up)}
    else{r(x-4,y-1,9,2,'rgba(28,24,36,.4)');drawRot(h.slots[h.cur],x,y-13,Math.PI/2,false);const s=t-.75;if(s<.7){const R=Math.max(1,Math.round(8*(1-s/.75)));[[0,0],[-7,-4],[7,-5],[-6,5],[6,5],[0,-9]].forEach(([a,b],k)=>disc(x+a*(1+s*2),y-12+b*(1+s*2)-s*8,R,k%2?'#d8d4e0':P.w))}}
    return}
  if(h.state==='kneel'||h.state==='down'){
    shade(x,y,18);const t=h.st;pic(F.kneel[t<.35?0:1+Math.floor(t*(h.state==='down'?1.6:3))%2][0][0],x-13,y-31);
    r(x+4,y-1,8,2,'rgba(28,24,36,.4)');drawRot(h.slots[h.cur],x+9,y-13,Math.PI/2,false);
    if(h.state==='down'){const w=26;r(x-w/2-1,y-34,w+2,5,INK);r(x-w/2,y-33,w,3,'#3a2b36');r(x-w/2,y-33,Math.round(w*h.rev),3,'#7cff9a');if(Math.floor(h.st*3)%2||h.rev>0)text(h.rev>0?'Reviving':'Revive!',x,y-45,h.rev>0?'#7cff9a':'#ff7a86');ringPx(x,y-2,22,'#7cff9a',4,Math.floor(h.st*20),.6)}
    return}
  if(h.sit){ /* resting: feet tucked away behind the arm of the chair, or hanging off the sofa */
    const s=F.idle[Math.floor(W.time*1.6)%2][0][fp],up=h.sit===4?5:7;c.drawImage(s,0,0,s.width,s.height-3,sx_(x-13),sy_(y-31-up),s.width,s.height-3);if(h.sit<3)seatFront(h);if(h!==G.me&&h.name)text(h.name,x,y-48,'#d5f6ff');return}
  shade(x,y,14);
  if(h.buff>0){for(let i=0;i<3;i++){const a=W.time*4+i*2.1;r(x+Math.cos(a)*11,y-3+Math.sin(a)*4-((W.time*18+i*7)%16),1,2,'#f0c750')}}
  if(h.bonus>0){c.globalAlpha=.55;ringPx(x,y-10,14,'#f0c750',3,Math.floor(W.time*14),1.05);c.globalAlpha=1}
  if(!(h.inv>0&&h.inv<.78&&Math.floor(h.inv*14)%2)){
    const fl=h.fl>0?1:0,s=h.moving||h.rush>0?F.walk[Math.floor(h.walk)%6][fl][fp]:F.idle[Math.floor(W.time*2.4)%2][fl][fp];
    if(h.rush>0)c.globalAlpha=.8;if(h.veil>0)c.globalAlpha=h===G.me?.45:.25;pic(s,x-13,y-31);c.globalAlpha=1}
  if(h.veil>0)c.globalAlpha=.5;
  if(h.can)drawCan(x,y,flip);else if(h.rush<=0&&h.slots[h.cur])drawWeapon(h);c.globalAlpha=1;
  if(h.orbit||has(h,'orbit'))for(let i=0;i<2;i++){const[a,b]=lightAt(h,i,W.time),[a2,b2]=lightAt(h,i,W.time-.06);disc(a2,b2,2,'#c8a04a');disc(a,b,3,INK);disc(a,b,2,'#ffe58a');r(a-1,b-1,2,2,'#ffffff')}
  if(h.chg>0){const w=18,f=h.chg>=1;r(x-w/2-1,y+3,w+2,5,INK);r(x-w/2,y+4,w,3,'#3a2b36');r(x-w/2,y+4,Math.round(w*h.chg),3,f?(Math.floor(W.time*12)%2?'#ffffff':'#ffe88a'):'#f0c04a')}
  if(h!==G.me){if(h.name)text(h.name,x,y-41,'#d5f6ff');if(L.kind==='lobby')return;const w=16;r(x-w/2-1,y-31,w+2,4,INK);r(x-w/2,y-30,Math.round(w*h.hp/h.max),2,'#d8404a');if(h.sh>0)r(x-w/2,y-30,Math.round(w*h.sh/h.maxSh),1,'#d5dae4')}
}

/* ---------- drawing ---------- */
const shade=(x,y,w,h=3)=>r(x-w/2,y-1,w,h,'rgba(20,16,28,.32)');
function drawMob(m){
  const x=Math.round(m.x),y=Math.round(m.y),fl=m.fl>0?1:0,fp=m.face<0?1:0;
  if(m.boss){
    const B=m.B,busy=m.gen||m.shake>0,s=bossPic(m.kind)[busy?1:0][Math.floor(W.time*(m.rage?8:5))%4][fl][fp],sh=m.shake>0?(Math.floor(W.time*30)%2?1:-1):0,bob=B.fly||m.gen?0:Math.floor(m.step/7)%2;shade(x,y,B.w-(m.z>20?16:6),5);
    const X=x-BW/2+sh,Y=y-BH+4-m.z-bob,sq=m.kind==='gloop'&&m.z>4?2:0;
    if(m.rage){c.globalAlpha=.1+.05*Math.sin(W.time*9);disc(x,y-B.mid-m.z,34,'#ff4a3a');c.globalAlpha=1}
    ring(m,x+sh,y-m.z,false);c.drawImage(s,sx_(X+sq),sy_(Y-sq*2),BW-sq*2,BH+sq*2);
    if(m.rage&&Math.floor(W.time*8)%4===0){c.globalAlpha=.4;c.drawImage(tintOf(s,'#ff5a5a'),sx_(X+sq),sy_(Y-sq*2),BW-sq*2,BH+sq*2);c.globalAlpha=1}
    ring(m,x+sh,y-m.z,true);statusFx(m,x,y);return}
  const M=m.M,A=m.pic||(m.pic=mobArt(m.kind,M)),big=A[0][0][0],h=big.height,w=big.width;
  if(m.under){r(x-7,y-3,14,5,INK);r(x-6,y-3,12,3,'#8a84a0');r(x-4,y-5,8,3,'#a8a2be');r(x-5+Math.floor(W.time*9)%8,y-6,2,2,'#cfc8e0');return} /* digging */
  let s=A[0][fl][fp],Y=y-h-m.z+1;shade(x,y,m.z>5?w-7:w-3,2);
  if(m.el){const col=EL[m.el];c.globalAlpha=.16+.06*Math.sin(W.time*5+m.id);disc(x,y-m.mid-m.z,Math.round(w*.62),col);c.globalAlpha=1;ringPx(x,y,Math.round(w*.55),col,3,Math.floor(W.time*10),.4)}
  if(M.ai==='hop'&&!m.hop&&m.t<.14&&m.stun<=0){s=A[1][fl][fp];Y+=2}
  if(A[1]&&M.ai!=='hop'&&!m.stone&&Math.floor(W.time*(m.hop?14:9)+m.id)%2)s=A[1][fl][fp];
  let X=x-s.width/2;if(m.step&&!M.fly)Y-=Math.floor(m.step/6)%2;
  if(M.roll&&m.hop){c.save();c.translate(sx_(x),sy_(y-h/2));c.rotate(W.time*18*m.face);c.drawImage(s,-w/2,-h/2);c.restore();statusFx(m,x,y);return}
  if(m.spin&&M.ai==='spin'){c.save();c.translate(sx_(x),sy_(Y+h/2));c.rotate(W.time*7);c.drawImage(s,-w/2,-h/2);c.restore();statusFx(m,x,y);bar(m,x,y-h-m.z);return}
  if(m.act>0&&m.stun<=0){X+=Math.floor(W.time*24)%2?1:-1;if((M.ai==='bomb'||M.ai==='cannon')&&Math.floor(W.time*16)%2)s=A[0][1][fp];if(M.aimed||M.ai==='cannon'){const a=aimOf(m);pline(x+Math.cos(a)*8,y-8+Math.sin(a)*8,x+Math.cos(a)*18,y-8+Math.sin(a)*18,'#ff6a6a')}r(x-1,Y-10,3,7,INK);r(x,Y-9,1,3,'#ff5a5a');r(x,Y-5,1,1,'#ff5a5a')}
  if(M.ai==='drift')c.globalAlpha=.88;pic(s,X,Y);c.globalAlpha=1;
  if(M.front&&!m.act&&!m.hop){const a=m.look||0;for(let k=-.9;k<.95;k+=.18)r(x+Math.cos(a+k)*(m.rad+5)-1,y-m.mid+Math.sin(a+k)*(m.rad+3)-1,2,2,'#d8dcec')} /* the side its shell covers */
  if(m.kind==='dummy'){if(m.dps)text('DPS '+m.dps,x,y-h-14,'#ffd34d')}else bar(m,x,y-h-m.z);
  if(m.el&&!(m.act>0))pic(CROWN,x-5.5,Y-(m.hp<m.max||m.arm?11:6)+(fp?0:0));
  statusFx(m,x,y)}
const EL=['','#ff5a4a','#9ab8e0','#ffb52e'];
function bar(m,x,y){if(m.dead||m.hp>=m.max&&!m.arm)return;r(x-8,y-4,16,3,INK);r(x-7,y-3,clamp(Math.round(14*m.hp/m.max),1,14),1,'#ff5a5a');if(m.arm){r(x-8,y-6,16,3,INK);r(x-7,y-5,14,1,'#c9d6ee')}}
const TINTS=new Map();const tintOf=(s,f)=>{let k=TINTS.get(s);if(!k){k=tint(s,f);TINTS.set(s,k)}return k};
function statusFx(m,x,y){const R=m.rad;
  if(m.burn>0)for(let i=0;i<(m.boss?4:2);i++){const q=(W.time*2+i*.4)%1;r(x-R+((i*37+3)%(R*2)),y-4-q*14,2,3,q<.5?'#f28a3a':'#f0c750')}
  if(m.poison>0)r(x-3+Math.sin(W.time*7)*4,y-m.mid*2-(W.time*14%8),2,2,'#7ddc4a');
  if(m.stun>0&&m.kind!=='dummy'){for(let i=0;i<3;i++){const a=W.time*5+i*2.1;r(x+Math.cos(a)*8,y-m.mid*2-6+Math.sin(a)*2,2,2,'#fff6c8')}}
  if(m.slow>0){r(x-R,y-2,3,2,'#a8e0ff');r(x+R-4,y-3,3,2,'#a8e0ff')}}
function drawPortal(x,y,s){const col=L.theme.fire;c.globalAlpha=.18+.08*Math.sin(W.time*4);disc(x,y,22*s,col[1]);c.globalAlpha=1;for(let i=3;i>0;i--)ringPx(x,y,6*i*s,i%2?col[0]:col[1],3+i,Math.floor(W.time*(i%2?22:-16)),.62);disc(x,y,3,P.w);for(let i=0;i<4;i++){const q=(W.time*.7+i*.25)%1,a=i*1.7+W.time;r(x+Math.cos(a)*14*(1-q*.4),y+Math.sin(a)*8-q*26,1,2,col[1])}}

/* ---------- painting the floor and walls once per level ---------- */
export function paintGround(){
  const t=L.theme,s=L.seed;
  L.ground=mk(L.MW*T,L.MH*T,()=>{
    for(let j=0;j<L.MH;j++)for(let i=0;i<L.MW;i++){
      const x=i*T,y=j*T,q=thash(i,j,s),v=cell(i,j);
      if(v===FL){
        r(x,y,16,16,t.f);
        if(L.tid==='frost'||L.tid==='lobby'){if((i+j)%2)r(x,y,16,16,t.fa);r(x,y+15,16,1,t.fl);r(x+15,y,1,16,t.fl)}
        else if(L.tid==='crystal'||L.tid==='garden'){if(q<40)r(x,y,16,16,t.fa);r(x,y+15,16,1,t.fl);r(x+(q%5)*3,y,1,16,t.fl);if(q%3===0)r(x,y+8,16,1,t.fl)}
        else if(L.tid==='forge'){r(x+1,y+1,14,14,q<35?t.fa:t.f);r(x,y,16,1,t.fl);r(x,y,1,16,t.fl);r(x+2,y+2,1,1,t.fl);r(x+13,y+2,1,1,t.fl);r(x+2,y+13,1,1,t.fl);r(x+13,y+13,1,1,t.fl)}
        else{if(q<30){r(x+6,y,6,7,t.fa);r(x,y+8,12,7,t.fa)}r(x,y+7,16,1,t.fl);r(x,y+15,16,1,t.fl);r(x+5,y,1,7,t.fl);r(x+12,y+8,1,7,t.fl)}
        if(L.tid!=='lobby'){
          if(q>=30&&q<37){r(x+2,y+3,9,8,t.g1);r(x+4,y+1,6,12,t.g1);r(x+4,y+4,2,2,t.g2);r(x+8,y+7,2,3,t.g2)}
          if(q>=37&&q<58){r(x+3,y+4,2,1,t.a1);r(x+11,y+10,2,2,t.a2);r(x+8,y+13,2,1,t.a1)}
          if(q===60||q===61){r(x+4,y+3,1,4,t.fl);r(x+5,y+7,3,1,t.fl);r(x+8,y+8,1,4,t.fl);r(x+9,y+12,3,1,t.fl)}
          if(q===62&&L.tid==='crypt'){r(x+4,y+6,7,5,P.n);r(x+5,y+11,5,2,P.n);r(x+5,y+8,2,2,INK);r(x+8,y+8,2,2,INK)}
          if(q===62&&L.tid==='garden'){r(x+5,y+5,2,2,t.a1);r(x+9,y+5,2,2,t.a1);r(x+7,y+3,2,2,t.a1);r(x+7,y+7,2,2,t.a1);r(x+7,y+5,2,2,'#f0c750')}
        }
        if(cell(i,j-1)===WL)r(x,y,16,4,'rgba(20,16,28,.3)');
      }else if(v===LQ){
        r(x,y,16,16,t.w[0]);if(q<40){r(x+3,y+5,6,1,t.w[1]);r(x+6,y+11,7,1,t.w[1])}
        if(cell(i,j-1)!==LQ){r(x,y,16,2,t.fl);r(x,y+2,16,3,t.w[2])}if(cell(i,j+1)!==LQ)r(x,y+15,16,1,t.w[1]);if(cell(i-1,j)!==LQ)r(x,y,1,16,t.fl);if(cell(i+1,j)!==LQ)r(x+15,y,1,16,t.fl);
      }else if(v===WL){
        const o=cell(i,j+1)===FL||cell(i,j+1)===LQ;
        r(x,y,16,16,t.c);r(x+1,y+1,14,1,t.cl);r(x+1,y+1,1,o?6:14,t.cl);r(x+15,y,1,16,t.cd);
        if(o){r(x,y+8,16,8,t.wf);r(x,y+8,16,1,t.cd);r(x,y+12,16,1,t.cd);r(x+4,y+9,1,3,t.cd);r(x+11,y+13,1,3,t.cd)}
        else{r(x,y+15,16,1,t.cd);r(x+5,y+5,6,6,t.cd);r(x+6,y+6,4,4,t.c)}
        if(q<(L.tid==='lobby'?0:35)){r(x+3,y,5,3,t.g1);r(x+4,y+3,2,4,t.g1);r(x+4,y+1,1,3,t.g2)}
      }}
    if(L.kind==='lobby')paintHome();
  })}

/* ---------- drawing scenery ---------- */
function drawFire(p){const f=L.theme.fire,x=p.x-1,y=p.y-14,k=Math.floor(W.time*8+p.x)%3;
  for(const R of[27,17]){c.globalAlpha=.09;disc(x+7,y+5,R+k%2,'rgb('+L.theme.glow+')')}c.globalAlpha=1;
  shade(x+7,y+21,14);r(x,y+8,14,5,INK);r(x+1,y+9,12,3,L.theme.cl);r(x+4,y+13,6,8,INK);r(x+5,y+13,4,7,L.theme.c);r(x+2,y+3,10,6,f[0]);r(x+3+k,y,3,4,f[0]);r(x+9-k,y+1,2,3,f[0]);r(x+4,y+4,6,5,f[1]);r(x+5+k%2,y+6,3,3,'#ffffff')}
function drawProp(p){
  const x=p.x,y=p.y,b=y+p.h;
  if(p.kind==='crate'){r(x,b,16,2,'rgba(20,16,28,.32)');pic(CRATE[p.fl>0?1:0][0],x,b-18)}
  else if(p.kind==='barrel'){shade(x+7,b,14);pic(BARREL[p.fl>0?1:0][0],x-1,b-19)}
  else if(p.kind==='fire')drawFire(p);
  else if(p.kind==='pillar'){shade(x+9,b,20);pic(pillar(L.theme),x,b-32)}
  else if(p.kind==='chunk'){shade(x+17,b,38,4);const s=p.fl>0?rnd(-1,1):0;pic((p.chunk==='gold'?GOLDCHUNK:ENCHUNK)[p.fl>0?1:0][0],x-3+s,b-33);const k=Math.floor(W.time*3)%5;if(k<3){r(x+6+k*9,b-24+k*3,1,3,'#fff');r(x+5+k*9,b-23+k*3,3,1,'#fff')}}
  else if(p.kind==='counter'){shade(x+30,b,62);r(x-1,y-8,62,p.h+8,INK);r(x,y-7,60,6,'#a87448');r(x,y-7,60,1,'#d0a070');r(x,y,60,p.h-1,'#6a452e');for(let i=0;i<6;i++)r(x+4+i*10,y+1,1,p.h-3,'#4a3020');pic(HPOT,x+6,y-16);pic(EPOT,x+16,y-16);pic(COIN,x+46,y-13)}
  else if(p.kind==='furn')drawFurn(p);
  else if(p.kind==='table'){const m=x+p.w/2;shade(m,b+1,46,4);disc(m,y+4,1,INK);for(let j=-9;j<=9;j++){const h=Math.floor(Math.sqrt(1-(j/9.5)**2)*24);r(m-h-1,y+j,h*2+2,1,INK);if(Math.abs(j)<9)r(m-h,y+j,h*2,1,j<-5?'#b89098':'#7c5a5e')}
    r(m-4,y+9,8,9,INK);r(m-3,y+9,6,8,'#6a452e');r(m-11,y+15,22,4,INK);r(m-10,y+15,20,3,'#6a452e');
    c.globalAlpha=.3+.12*Math.sin(W.time*3);disc(m,y-1,13,'#8fe0f8');c.globalAlpha=1;ringPx(m,y,17,'#8fe0f8',4,Math.floor(W.time*16),.42);ringPx(m,y,11,'#ffffff',3,Math.floor(-W.time*12),.42);
    for(let i=0;i<6;i++){const q=(W.time*.55+i/6)%1,a=i*1.9+W.time*1.3;r(m+Math.cos(a)*13*(1-q*.6),y-2+Math.sin(a)*5-q*30,1,2,i%2?'#8fe0f8':'#ffffff')}const bob=Math.round(Math.sin(W.time*2)*2);r(m-3,y-20+bob,6,10,INK);r(m-5,y-18+bob,10,6,INK);r(m-2,y-19+bob,4,8,'#8fe0f8');r(m-4,y-17+bob,8,4,'#3f86d0');r(m-1,y-18+bob,2,5,'#ffffff')}
  else{const k=p.look,m=x+p.w/2;shade(m,b,18);
    if(k==='autumn')pic(treeArt('#b8472a','#d8672e','#f0953e'),m-12,b-35);else if(k==='green')pic(treeArt('#2f6a44','#4f8a4a','#7cba5c'),m-12,b-35);else if(k==='pine')pic(thash(p.x,p.y)<35?ICEROCK:PINE,m-(thash(p.x,p.y)<35?10:12),b-(thash(p.x,p.y)<35?25:36));else if(k==='crystal')pic(thash(p.x,p.y)<50?CRYSP:CRYSB,m-10,b-25);else if(k==='anvil')pic(ANVIL,m-10,b-17);else if(thash(p.x,p.y)<45)pic(DEADTREE,m-14,b-34);else pic(GRAVE,m-8,b-19)}
}
function drawGate(g){for(let j=0;j<3;j++){const X=(g.x+(g.h?j:0))*T,Y=(g.y+(g.h?0:j))*T;for(let i=0;i<3;i++){const x=X+1+i*5,h=Math.round(g.t*11);r(x,Y+10,4,4,L.theme.cd);r(x+1,Y+11,2,2,INK);if(h>1){r(x,Y+12-h,4,h,INK);r(x+1,Y+12-h,2,h-1,P.g);r(x+1,Y+12-h,1,h-1,P.w);r(x+1,Y+11-h,2,1,INK)}}}}
/* ---------- things you can use ---------- */
function drawThing(t){
  if(t.kind==='portal')drawPortal(t.x,t.y,1);
  else if(t.kind==='can')drawCanSpot(t);
  else if(t.kind==='chest'){shade(t.x,t.y+1,18);const A=CHESTART[t.who||0];if(t.who>1&&!t.off){c.globalAlpha=.15+.07*Math.sin(W.time*4);disc(t.x,t.y-7,17,['','','#cf8aff','#ff9a4a','#4fd8c0'][t.who]);c.globalAlpha=1}pic(A[t.off?1:0],t.x-9,t.y-14);if(t.who===3&&!t.off){r(t.x-3,t.y-15,6,5,INK);r(t.x-2,t.y-14,4,3,'#fff8e2');r(t.x-1,t.y-13,1,1,INK);r(t.x+1,t.y-13,1,1,INK)}if(t.who===4&&!t.off){const n=L.things.filter(q=>q.kind==='plate');text(n.filter(q=>q.off).length+'/'+n.length,t.x,t.y-26,'#8fe0f8')}if(!t.off&&Math.floor(W.time*2+t.x)%4===0){const k=Math.floor(W.time*8)%4;r(t.x-6+k*4,t.y-15,1,3,'#fff');r(t.x-7+k*4,t.y-14,3,1,'#fff')}}
  else if(t.kind==='rack'){shade(t.x,t.y,44);r(t.x-23,t.y-20,46,20,INK);r(t.x-22,t.y-19,44,3,'#8a5a3a');r(t.x-22,t.y-5,44,4,'#6a452e');r(t.x-22,t.y-16,44,11,'#3a2b30');['sword','axe','shortbow','pistol'].forEach((id,i)=>{const k=icon(id);pic(k,t.x-17+i*11-k.width/2+2,t.y-11-k.height/2)})}
  else if(t.kind==='hero'){const x=t.x,y=t.y-4;r(x-12,y-1,24,8,INK);r(x-11,y,22,6,'#94727a');r(x-11,y,22,2,'#b89098');if(G.me&&G.me.who===t.who){c.globalAlpha=.25+.1*Math.sin(W.time*4);disc(x,y-10,16,'#f0c750');c.globalAlpha=1}{const own=G.acct?.chars.includes(t.who);c.globalAlpha=own?1:.55;pic(frames(t.who,G.acct?.skin[t.who]||0).idle[Math.floor(W.time*2.2+x)%2][0][0],x-13,y-31);c.globalAlpha=1;if(!own&&G.acct){const n=CHARPRICE[t.who],w=textW(n);pic(CASH,x-(w+13)/2,y+8);text(n,x-(w+13)/2+13,y+8,G.acct.cash>=n?'#a8f0a0':'#ff9aa5',1)}}}
  else if(t.kind==='plate'){const x=t.x,y=t.y,on=t.off,k=on?'#7cff9a':'#8fe0f8';r(x-11,y-6,22,13,INK);r(x-10,y-5+(on?1:0),20,10,'#7c7f94');r(x-10,y-5+(on?1:0),20,1,'#b8bccc');r(x-7,y-3+(on?1:0),14,6,INK);r(x-6,y-2+(on?1:0),12,4,k);c.globalAlpha=.14+.06*Math.sin(W.time*5);disc(x,y,13,k);c.globalAlpha=1}
}
/* ---------- drawing the world ---------- */
function drawShot(s){
  const X=Math.round(s.x),Y=Math.round(s.y),a=Math.atan2(s.vy,s.vx),[A,B]=s.col||['#fff','#fff'];
  const orb=(q,k)=>{r(X-q,Y-q+1,q*2+1,q*2-1,INK);r(X-q+1,Y-q,q*2-1,q*2+1,INK);r(X-q+1,Y-q+1,q*2-1,q*2-1,A);if(q>2)r(X-q+2,Y-q+1,q*2-3,1,B);r(X-(k||1)+0,Y-(k||1),k||1,k||1,B)};
  const line=n=>{const cs=Math.cos(a),sn=Math.sin(a);for(let i=-1;i<=n;i++)r(X-cs*i-1,Y-sn*i-1,3,3,INK);for(let i=0;i<n;i++)r(X-cs*i,Y-sn*i,1,1,i<Math.max(2,n*.35)?B:A);if(n>6){r(X-cs*(n-1)-sn,Y-sn*(n-1)+cs,1,1,B);r(X-cs*(n-1)+sn,Y-sn*(n-1)-cs,1,1,B)}};
  switch(s.look){
    case'line':line(s.len||6);break;
    case'fline':{const cs=Math.cos(a),sn=Math.sin(a),n=s.len||6;for(let i=-1;i<=n;i++)r(X-cs*i-2,Y-sn*i-2,4,4,INK);for(let i=0;i<n;i++)r(X-cs*i-1,Y-sn*i-1,2,2,i<2?B:A);break}
    case'big':orb(5,2);break;
    case'spin':{const k=s.wid;drawRot(k,s.x,s.y,W.time*24*(s.vx<0?-1:1),false);break}
    case'fly':drawRot(s.wid,s.x,s.y,a,false);break;
    case'rocket':line(6);r(X-Math.cos(a)*8-1,Y-Math.sin(a)*8-1,3,3,'#f0c750');r(X-Math.cos(a)*(10+W.time*40%3),Y-Math.sin(a)*(10+W.time*40%3),2,2,'#f28a3a');break;
    case'star':{const t=Math.floor(s.t*14)%2;r(X-3,Y-1,7,3,INK);r(X-1,Y-3,3,7,INK);if(t){r(X-2,Y,5,1,A);r(X,Y-2,1,5,A)}else{r(X-1,Y-1,3,3,A);r(X-2,Y,5,1,A)}r(X,Y,1,1,B);if(Math.random()<.3)W.parts.push({x:s.x,y:s.y,vx:0,vy:0,l:.25,c:A,z:1});break}
    case'flame':{const q=clamp(1-s.t/(s.foe?1.4:.42),.1,1);disc(s.x,s.y,1+(1-q)*4,q>.6?B:A);if(q<.5)r(X-1,Y-1,2,2,'#c23f22');break}
    case'bubble':ringPx(X,Y,5,INK);ringPx(X,Y,4,A);r(X-2,Y-3,2,1,B);r(X-3,Y-2,1,2,B);break;
    case'orb':orb(4,2);if(Math.random()<.25)W.parts.push({x:s.x+rnd(-2,2),y:s.y+rnd(-2,2),vx:0,vy:-8,l:.3,c:A,z:1});break;
    case'goo':orb(4,2);r(X-1,Y+4,2,1,A);break;
    case'coin':pic(COIN,s.x-3,s.y-3);break;
    case'leaf':{const t=Math.floor(s.t*9)%2;r(X-3,Y-2,7,5,INK);if(t){r(X-2,Y-1,5,3,A);r(X-2,Y,5,1,B)}else{r(X-1,Y-2,3,5,A);r(X,Y-2,1,5,B)}break}
    case'snow':r(X-3,Y-1,7,3,INK);r(X-1,Y-3,3,7,INK);r(X-2,Y,5,1,A);r(X,Y-2,1,5,A);r(X-1,Y-1,3,3,B);break;
    case'skull':r(X-4,Y-4,9,8,INK);r(X-3,Y-3,7,5,A);r(X-2,Y+2,5,1,A);r(X-2,Y-2,2,2,INK);r(X+1,Y-2,2,2,INK);r(X-2,Y-2,1,1,B);r(X+1,Y-2,1,1,B);break;
    case'bone':{const b=W.time*18,cs=Math.cos(b)*5,sn=Math.sin(b)*5;pline(X-cs,Y-sn,X+cs,Y+sn,INK,5);pline(X-cs,Y-sn,X+cs,Y+sn,A,2);disc(X-cs,Y-sn,1,B);disc(X+cs,Y+sn,1,B);break}
    case'wave':{const q=s.t*6;c.globalAlpha=clamp(s.l*5,0,1);for(let k=-1;k<=1;k+=.09){const R=11+q,x=s.x-Math.cos(a)*8+Math.cos(a+k)*R,y=s.y-Math.sin(a)*8+Math.sin(a+k)*R;r(x,y,2,2,A);if(Math.abs(k)<.7)r(x-Math.cos(a)*2,y-Math.sin(a)*2,1,1,B)}c.globalAlpha=1;break}
    case'bird':{const f=Math.floor(s.t*12)%2?3:-2;line(6);const nx=-Math.sin(a),ny=Math.cos(a);for(const d of[1,-1])pline(X-Math.cos(a)*3,Y-Math.sin(a)*3,X-Math.cos(a)*(5+f)+nx*7*d,Y-Math.sin(a)*(5+f)+ny*7*d,A,2);W.parts.push({x:s.x,y:s.y,vx:rnd(-9,9),vy:rnd(-9,9),l:.3,c:pick(s.col),z:1});break}
    case'void':{const R=13+Math.sin(W.time*7)*1.5;c.globalAlpha=.25;disc(s.x,s.y,R+8,'#6a3a96');c.globalAlpha=1;disc(s.x,s.y,R,'#6a3a96');disc(s.x,s.y,R-3,INK);ringPx(X,Y,R+5,'#cf8aff',3,Math.floor(W.time*30),.5);ringPx(X,Y,R+9,'#a562d8',4,Math.floor(-W.time*22),.7);break}
    case'foe':r(X-3,Y-2,6,4,INK);r(X-2,Y-3,4,6,INK);r(X-2,Y-2,4,4,A);r(X-1,Y-1,2,2,B);break;
    default:r(X-Math.cos(a)*3-1,Y-Math.sin(a)*3-1,2,2,A);r(X-2,Y-1,4,2,INK);r(X-1,Y-2,2,4,INK);r(X-1,Y-1,2,2,B)}
}
function drawItem(i){
  const b=Math.round(Math.sin(i.t*4)*1.5),x=Math.round(i.x),y=Math.round(i.y);
  if(i.type==='weapon'){const s=icon(i.id),q=RAR[WEAPONS[i.id].rar].c;c.globalAlpha=.16;disc(x,y-8,12,q);c.globalAlpha=1;ringPx(x,y-1,10,q,3,Math.floor(i.t*10),.4);pic(s,x-s.width/2,y-8-s.height/2+b);if(Math.floor(i.t*3)%5===0){r(x+5,y-14+b,3,1,'#fff');r(x+6,y-15+b,1,3,'#fff')}}
  else if(i.type==='hpot'||i.type==='epot'){shade(x,y+1,9);pic(i.type==='hpot'?HPOT:EPOT,x-4,y-11+b)}
  else if(i.type==='coin')pic(COINS[i.id]||COIN,x-4,y-6);else if(i.type==='part'){shade(x,y+1,9);pic(PARTART[i.id],x-4,y-9+b)}else pic(GEM,x-3,y-6);
  if(i.price){const camp=L.kind==='lobby',p=camp||!G.me?i.price:priceFor(G.me,i.price);pic(camp?CASH:COIN,x-(camp?14:11),y+4);text(p,x-1,y+4,((camp?G.acct?.cash:G.me?.gold)||0)>=p?(camp?'#a8f0a0':'#ffe08a'):'#ff7a86',1)}}
function drawCircle(z){ /* priest's blessed circle */
  const x=Math.round(z.x),y=Math.round(z.y),q=clamp(z.t*2,0,1)*clamp(z.a*4,0,1),R=z.R*Math.min(1,z.a*5),s=.62,a=z.a;
  c.globalAlpha=.16*q;for(let j=-R;j<=R;j+=1){const h=Math.sqrt(R*R-j*j);r(x-h,y+j*s,h*2,1,'#f0c750')}c.globalAlpha=q;
  ringPx(x,y,R,'#ffe58a',0,0,s);ringPx(x,y,R-1,'#f0c750',0,0,s);ringPx(x,y,R-6,'#f0c750',5,Math.floor(a*14),s);ringPx(x,y,R*.42,'#ffe58a',0,0,s);
  const P8=(k,o,q)=>[x+Math.cos(k/8*TAU+o)*q,y+Math.sin(k/8*TAU+o)*q*s];
  for(const o of[a*.5,a*.5+Math.PI/8])for(let k=0;k<8;k+=2){const A=P8(k,o,R-7),B=P8(k+2,o,R-7);pline(...A,...B,'#e0a82e')}
  for(let k=0;k<8;k++){const A=P8(k,-a*.7,R*.42),B=P8(k,-a*.7,R*.68);pline(...A,...B,'#ffe58a');const C=P8(k,-a*.7,R-3.5);r(C[0]-1,C[1]-1,3,2,'#fff6c8')}
  ringPx(x,y,6,'#fff6c8',2,Math.floor(-a*16),s);r(x-1,y-1,3,2,'#ffffff');
  for(let i=0;i<7;i++){const u=(W.time*.6+i/7)%1,k=i*2.4;r(x+Math.cos(k)*R*.8,y+Math.sin(k)*R*.5-u*20,1,2,i%2?'#ffe58a':'#fff')}c.globalAlpha=1}
/* a shockwave: bright where it hurts, clean gaps where you can slip through. While it winds up, faint arcs show where it will go */
function drawWave(w){
  const col=w.col||L.theme.fire[1],s=TAU/GAPS,arc=(R,f,gap=0,off=0)=>{c.fillStyle=f;for(let k=0;k<GAPS;k++){const a0=w.g+k*s+GAPW,n=Math.ceil((s-GAPW*2)*R);for(let i=0;i<=n;i++)if(!gap||((i+off)%gap+gap)%gap<gap/2){const a=a0+i/R;c.fillRect(Math.round(w.x+Math.cos(a)*R),Math.round(w.y+Math.sin(a)*R*.8),2,2)}}};
  if(w.wait>0){const q=1-Math.min(1,w.wait/.9);c.globalAlpha=.25+.45*q;for(let i=0;i<4;i++)if(i<=q*5)arc(28+i*18,col,8,Math.floor(-W.time*16));c.globalAlpha=1;return}
  c.globalAlpha=.3;arc(Math.max(4,w.R-7),col,4);c.globalAlpha=.6;arc(w.R-4,col);c.globalAlpha=1;arc(w.R-2,col);arc(w.R,'#ffffff')}
function drawWorld(){
  const o=0,sx=Math.max(0,Math.floor(cam.ox)-1),sy=Math.max(0,Math.floor(cam.oy)-1),sw=Math.min(L.ground.width-sx,VW+3),sh=Math.min(L.ground.height-sy,VH+3);
  if(sw>0&&sh>0)c.drawImage(L.ground,sx,sy,sw,sh,sx,sy,sw,sh);
  const vis=(x,y,p=50)=>x>cam.ox-p&&x<cam.ox+VW+p&&y>cam.oy-p&&y<cam.oy+VH+p;
  for(const z of W.zones)if(vis(z.x,z.y)){const f=clamp(z.t*2,0,1);if(z.kind==='goo'){c.globalAlpha=.5*f;disc(z.x,z.y,z.R,'#3da650');c.globalAlpha=1}else if(z.kind==='cloud'){for(let i=0;i<9;i++){const a=i*.7+W.time*.5,q=z.R*(.3+.6*((i*37)%10)/10);c.globalAlpha=.24*f;disc(z.x+Math.cos(a)*q,z.y+Math.sin(a)*q*.7-3,8+i%4,z.c);c.globalAlpha=1}}
    else{c.globalAlpha=.3*f;disc(z.x,z.y,z.R,'#c23f22');c.globalAlpha=f;for(let i=0;i<Math.round(z.R*.7);i++){const a=i*2.4,q=z.R*Math.sqrt(((i*53)%97)/97)*.9,u=(W.time*2.2+i*.37)%1;r(z.x+Math.cos(a)*q-1,z.y+Math.sin(a)*q-u*7,2,3-(u>.6?1:0),u<.4?'#fff0a0':u<.75?'#f0c750':'#f28a3a')}c.globalAlpha=1}}
  for(const z of W.circles)drawCircle(z);
  for(const w of W.warns){const q=1-w.t/w.t0;c.globalAlpha=w.soft?.22:.16+.2*q;disc(w.x,w.y,w.soft?w.R:w.R*q,w.col);c.globalAlpha=1;if(!w.soft)ringPx(w.x,w.y,w.R,w.col,3,Math.floor(W.time*12))}
  for(const w of W.waves)drawWave(w);
  for(const m of W.marks){const q=Math.floor(m.t*10)%2,R=Math.round(3+(1-Math.min(1,m.t))*5),f=q?P.r:P.y;r(m.x-R,m.y,R*2+1,1,f);r(m.x,m.y-R,1,R*2+1,f);r(m.x-2,m.y-2,5,5,f);r(m.x-1,m.y-1,3,3,INK)}
  for(const m of W.mines){r(m.x-5,m.y-4,10,7,INK);r(m.x-4,m.y-3,8,5,'#666e80');r(m.x-4,m.y-3,8,1,'#a3abbc');r(m.x-1,m.y-3,2,2,Math.floor(m.t*5)%2?'#ff5a5a':'#8f2434')}
  const D=[];const add=(y,f)=>D.push([y,f]);
  for(const p of L.props)if(vis(p.x,p.y,60))add(p.kind==='counter'?p.y+p.h:p.y+p.h,()=>drawProp(p));
  if(L.keeper){const k=L.keeper;add(k.y,()=>{shade(k.x,k.y,14);pic(frames('keeper').idle[Math.floor(W.time*2)%2][0][(G.me?.x||0)<k.x-10?1:0],k.x-13,k.y-31)})}
  for(const d of L.deco||[])if(vis(d.x,d.y))add(d.y,()=>drawDeco(d));
  for(const g of L.gates)add(g.h?(g.y+1)*T-2:(g.y+1.4)*T,()=>drawGate(g));
  for(const t of L.things)if(vis(t.x,t.y))add(t.kind==='portal'?t.y-14:t.y,()=>drawThing(t));
  for(const i of W.items)if(vis(i.x,i.y))add(i.y,()=>sub(i.x,i.y,()=>drawItem(i)));
  for(const t of W.turrets)add(t.y,()=>sub(t.x,t.y,()=>{const x=Math.round(t.x),y=Math.round(t.y),up=Math.round((1-t.up)*7),hot=t.shot>W.time?1:0;shade(x,y,14);pic(TURRETBASE,x-6,y-7);turretGun(x+.5,y-9+up,t.aim,hot*2,t.fl>0);
    if(hot){const X=x+Math.cos(t.aim)*13,Y=y-9+Math.sin(t.aim)*13;disc(X,Y,2,'#f0a050');r(X-1,Y-1,2,2,'#ffffff')}const w=14;r(x-w/2-1,y-26,w+2,3,INK);r(x-w/2,y-25,Math.max(1,Math.round(w*t.hp/t.max)),1,'#7cff9a')}));
  for(const m of W.mobs)if(vis(m.x,m.y,70))add(m.y,()=>sub(m.x,m.y,()=>drawMob(m)));
  for(const p of W.pets)if(vis(p.x,p.y))add(p.y,()=>drawPet(p));
  for(const l of W.leaves)add(l.y,()=>{c.globalAlpha=clamp(1.8*(1-l.t/l.life),0,1);const t=Math.floor(l.t*9+l.p)%2;sub(l.x,l.y-l.z,()=>r(l.x,l.y-l.z,t?2:1,t?1:2,LEAF[l.k]));c.globalAlpha=1});
  for(const h of W.heroes){for(const g of h.ghosts)add(g.y-.2,()=>{c.globalAlpha=Math.min(.75,g.t*(g.k==='blue'?1.5:2.1));pic(GHOSTS[g.k][g.f][g.flip?1:0],g.x-13,g.y-31);c.globalAlpha=1});add(h.y+.1,()=>sub(h.x,h.y,()=>drawHero(h)))}
  D.sort((a,b)=>a[0]-b[0]).forEach(q=>q[1]());
  for(const s of W.spikesFx){const h=Math.round(Math.sin(Math.min(1,(.45-s.t)/.12)*1.57)*13*Math.min(1,s.t*7)),col=s.k===2?['#8fd0f0','#ffffff']:s.k===3?['#4b3a7a','#7cff9a']:['#8a5a3a','#c08a5a'];for(const[ox,k]of[[-5,.7],[0,1],[5,.75]]){const q=Math.round(h*k);r(s.x+ox-2,s.y-q-1,5,q+2,INK);r(s.x+ox-1,s.y-q,3,q,col[0]);r(s.x+ox-1,s.y-q,1,q,col[1])}}
  for(const w of W.warns)if(w.fall){const q=w.t/w.t0,y=w.y-q*q*130,x=w.x;if(w.fall==='meteor'){disc(x,y-6,7,INK);disc(x,y-6,6,'#c23f22');disc(x-1,y-8,3,'#f0c750');r(x-3,y-22,2,8,'#f28a3a');r(x+2,y-26,2,10,'#f0c750')}else if(w.fall==='shard'){r(x-3,y-16,7,17,INK);r(x-2,y-15,5,15,'#b06af0');r(x-2,y-15,2,13,'#e6c8ff')}else if(w.fall==='snow'){disc(x,y-6,7,INK);disc(x,y-6,6,'#c4f0ff');disc(x-1,y-7,4,'#ffffff')}else if(w.fall==='goo'){disc(x,y-6,6,INK);disc(x,y-6,5,'#5fd068');r(x-2,y-9,2,2,'#fff')}else{disc(x,y-6,6,INK);disc(x,y-5,5,'#b8742e');r(x-5,y-11,10,4,'#6a452e');r(x-1,y-13,2,2,'#6a452e')}}
  for(const b of W.beams){const x=b.own.x,y=b.own.y-14,cs=Math.cos(b.a),sn=Math.sin(b.a);if(b.warn>0){for(let i=14;i<b.len;i+=9)r(x+cs*i,y+sn*i,2,2,Math.floor(W.time*14)%2?'#ff5a5a':b.col[0])}else{const q=b.L||0,w=b.w+Math.round(Math.sin(W.time*40));c.save();c.globalAlpha=.35;pline(x+cs*12,y+sn*12,x+cs*q,y+sn*q,b.col[0],w+6);c.globalAlpha=1;pline(x+cs*12,y+sn*12,x+cs*q,y+sn*q,b.col[0],w);pline(x+cs*12,y+sn*12,x+cs*q,y+sn*q,'#ffffff',Math.max(1,w-3));c.restore()}}
  for(const s of W.shots)if(vis(s.x,s.y,20))sub(s.x,s.y,()=>drawShot(s));
  for(const b of W.lobs){r(b.x-3,b.y-1,6,2,'rgba(20,16,28,.32)');if(b.look==='self')drawRot(b.wid,b.x,b.y-b.z-3,b.t*9,false);else{disc(b.x,b.y-b.z-3,4,INK);disc(b.x,b.y-b.z-3,3,b.col[0]);r(b.x-2,b.y-b.z-5,2,2,b.col[1])}}
  for(const e of W.rays){const q=e.t/e.t0;c.globalAlpha=.4*q;pline(e.x,e.y,e.x1,e.y1,e.col[0],e.w+4);c.globalAlpha=1;pline(e.x,e.y,e.x1,e.y1,e.col[0],Math.max(1,Math.round(e.w*q)));pline(e.x,e.y,e.x1,e.y1,e.col[1],Math.max(1,Math.round((e.w-2)*q)))}
  for(const e of W.bolts){for(let i=1;i<e.p.length;i++){let[x0,y0]=e.p[i-1];const[x1,y1]=e.p[i],n=Math.max(2,Math.ceil(Math.hypot(x1-x0,y1-y0)/11)),bx=x0,by=y0;for(let k=1;k<=n;k++){const j=k<n?rnd(-5,5):0,X=bx+(x1-bx)*k/n+j,Y=by+(y1-by)*k/n+j*.7;pline(x0,y0,X,Y,e.col,3);pline(x0,y0,X,Y,'#ffffff',1);x0=X;y0=Y}}}
  for(const e of W.slashFx){const q=1-e.t/.3,R=e.R||26;c.globalAlpha=clamp(e.t*7,0,1);for(let k=-1.5;k<1.5;k+=.03){const b=e.a+k*(e.R?2.1:1),w=Math.ceil(6*Math.cos(k)*(1-q*.6));for(let j=0;j<w;j++)r(e.x+Math.cos(b)*(R*(.6+q*.4)-j),e.y+Math.sin(b)*(R*(.6+q*.4)-j)*.85,1,1,j<2?'#ffffff':e.col||'#b89aff')}c.globalAlpha=1}
  for(const e of W.ringFx){if(e.fill){c.globalAlpha=.4*(1-e.R/e.max);disc(e.x,e.y,e.R,e.fill);c.globalAlpha=1}ringPx(e.x,e.y,e.R,e.col,0,0,.85);ringPx(e.x,e.y,e.R-1,e.col,2,0,.85)}
  for(const g of W.gusts){c.globalAlpha=Math.min(1,g.t*5)*.85;c.fillStyle=g.c;for(let i=0;i<g.n;i++)c.fillRect(sx_(g.x-g.dx*i),sy_(g.y-g.dy*i),1,1);c.globalAlpha=1}
  for(const p of W.parts){c.fillStyle=p.c;c.fillRect(sx_(p.x),sy_(p.y),p.z,p.z)}
  for(const n of W.nums)sub(n.x,n.y,()=>text(n.s,n.x,n.y,n.col));
}

/* ---------- screen layout: sizes are in art pixels, kept inside the edges on every phone ---------- */
/* where the touch buttons go. SET.lay holds places the player chose, for wide and tall screens apart: [x, y, size], x and y as parts of the screen */
export const PADS={stick:'Move',fire:'Attack',skill:'Skill',act:'Use',slots:'Weapons'};
export const layKey=()=>SAFE.w>SAFE.h?'wide':'tall';
export function ui(){
  const b=[.85,1,1.2][SET.btn]||1,R=Math.round(18*b),q=Math.round(12*b),m=6;
  if(!G.touch&&G.phase!=='edit')return{R,q:11,slots:[Math.round(SAFE.w/2)-38,SAFE.h-23],skill:[Math.round(SAFE.w/2)+28,SAFE.h-14],act:[Math.round(SAFE.w/2)+56,SAFE.h-14],pause:[SAFE.w-17,3],z:{}};
  const u={R,q,stick:[m+R+8,SAFE.h-m-R-8],fire:[SAFE.w-m-R,SAFE.h-m-R],skill:[SAFE.w-m-R*2-q-6,SAFE.h-m-q],act:[SAFE.w-m-R*2-q*3-14,SAFE.h-m-q-2],slots:[SAFE.w-m-50,SAFE.h-m-R*2-26],pause:[SAFE.w-17,3],z:{}},own=SET.lay?.[layKey()]||{};
  for(const k in PADS){const o=own[k],s=u.z[k]=o?.[2]||1;if(o&&k==='slots')u[k]=[clamp(Math.round(o[0]*SAFE.w-25.5*s),2,Math.max(2,Math.floor(SAFE.w-51*s-2))),clamp(Math.round(o[1]*SAFE.h-9.5*s),2,Math.max(2,Math.floor(SAFE.h-19*s-2)))];else if(o){const e=rad(u,k)+1;u[k]=[clamp(Math.round(o[0]*SAFE.w),e,SAFE.w-e),clamp(Math.round(o[1]*SAFE.h),e,SAFE.h-e)]}}
  return u}
/* how big a button is, as a radius */
export const rad=(u,k)=>Math.round((k==='stick'?u.R+2:k==='fire'?u.R:u.q)*(u.z[k]||1));
/* one line of the corner display: icon, slim bar, number */
function meter(y,p,v,m,col,hi,txt){pic(p,4,y);const w=40;r(13,y+1,w+2,7,INK);r(14,y+2,w,5,'#2b2233');const q=clamp(Math.round(w*v/m),0,w);if(q>0){r(14,y+2,q,5,col);r(14,y+2,q,1,hi)}text(txt,59,y+1,'#efe4d2',1)}
function hud(it){
  if(G.phase==='menu'||G.phase==='load'||!G.me)return;const u=ui(),h=G.me,free=freeEnergy(h),dun=L.kind==='dungeon';
  meter(4,HEART,h.hp,h.max,'#d8404a','#ff8a94',h.hp+(h.hp<h.max?'/'+h.max:''));
  meter(14,SHIELDI,h.bonus>0?Math.min(1,h.bonus/3)*h.maxSh:h.sh,h.maxSh,h.bonus>0?'#d8a032':'#8a92a6',h.bonus>0?'#ffe58a':'#d5dae4',Math.floor(h.sh)+(h.bonus>0?'+'+h.bonus:''));
  if(!free)meter(24,GEM,h.en,h.maxEn,'#4a8ae0','#a8e0ff',Math.floor(h.en));
  /* buffs: one small row. Point at one, or hold it, to read what it does */
  let by=free?25:35;G.buffAt=[];if(dun&&h.bf.length){h.bf.forEach((b,i)=>{const x=4+(i%6)*11,y=by+Math.floor(i/6)*11,k=buffPic(b),z=Math.min(1,8/k.width,8/k.height),on=G.buffTip===b;r(x,y,10,10,INK);r(x+1,y+1,8,8,on?'#6b5a7c':'#372c44');if(b===PASSIVE[h.who]&&h.lv>5)r(x+1,y+8,8,1,'#f0c750');c.drawImage(k,snap(x+5-k.width*z/2),snap(y+5-k.height*z/2),k.width*z,k.height*z);G.buffAt.push({b,x,y})});by+=Math.ceil(h.bf.length/6)*11+1}
  let bx=5;const row=W.heroes.length<2&&h.second&&dun||h.buff>0;if(W.heroes.length<2&&h.second&&dun){pic(BADGE,bx,by);bx+=9}if(h.buff>0)text(Math.ceil(h.buff)+'s',bx,by,'#f0c750',1);if(!row)by-=10;
  W.heroes.filter(q=>q!==h).forEach((a,i)=>{const y=by+10+i*10;text(a.name.length>7?a.name.slice(0,6)+'.':a.name,4,y,a.state==='ok'?'#efe4d2':'#ff7a86',1);r(45,y+2,20,4,INK);r(46,y+3,clamp(Math.round(18*a.hp/a.max),0,18),2,'#d8404a');if(a.sh>0)r(46,y+3,clamp(Math.round(18*a.sh/a.maxSh),0,18),1,'#d5dae4')});
  /* pause, money, level, map */
  const[px,py]=u.pause;for(const o of[3,8]){r(px+o,py+1,4,9,INK);r(px+o+1,py+2,2,7,'#efe4d2')}
  const money=dun?h.gold:G.acct?.cash||0,gw=textW(money);text(money,px-2,5,dun?'#ffe08a':'#a8f0a0',2);pic(dun?COIN:CASH,px-2-gw-(dun?10:13),5);
  if(dun){const n=stageName(L.n);text(n,SAFE.w-4,17,'#efe4d2',2);if(G.bad)pic(SKULL,SAFE.w-6-textW(n)-10,16);miniMap()}
  /* weapon slots, with the energy cost in the corner */
  c.save();c.translate(u.slots[0],u.slots[1]);const sz=u.z.slots||1;c.scale(sz,sz);const sx=0,sy=0;
  for(let i=0;i<2;i++){const x=sx+i*26,on=i===h.cur,w=WEAPONS[h.slots[i]];c.globalAlpha=on?1:.7;r(x,sy,25,19,INK);r(x+1,sy+1,23,17,on?'#f0c750':'#4a3d57');r(x+2,sy+2,21,15,'#2a2233');
    if(w){r(x+2,sy+16,21,1,RAR[w.rar].c);const s=icon(w.id),k=Math.min(1,20/s.width,13/s.height);c.drawImage(s,snap(x+12.5-s.width*k/2),snap(sy+9-s.height*k/2),s.width*k,s.height*k);if(on&&w.e&&!free)text(Math.round(costOf(h,w)),x+22,sy+9,h.en<costOf(h,w)?'#ff7a86':'#a8e0ff',2)}c.globalAlpha=1}c.restore();
  /* ability button */
  {const[x,y]=u.skill,R=G.touch?rad(u,'skill'):u.q,busy=h.rush>0||h.dash>0,full=busy?0:1-clamp(h.acd/abWait(h),0,1),ok=full>=1,ring=(q,f,lo=-q)=>{for(let j=Math.max(-q,lo);j<=q;j++){const k=Math.floor(Math.sqrt(q*q+q*.9-j*j));r(x-k,y+j,k*2+1,1,f)}};
    ring(R,INK);ring(R-1,h.ready>0?'#ffffff':ok?'#8fe0f8':'#7c5a5e');ring(R-3,'#2b2233');if(full>0)ring(R-3,ok?'#226b6b':'#33505a',Math.round((R-3)*(1-2*full)));
    const k=ABICON[abOf(h).icon];c.globalAlpha=ok?1:.5;pic(k,x-Math.floor(k.width/2),y-Math.floor(k.height/2));c.globalAlpha=1;if(!ok&&h.acd>1)text(Math.ceil(h.acd),x+.5,y-3);if(!G.touch&&!dun)text('Shift',x,y-R-9)}
  if(G.touch){
    const pad=(x,y,R,a,f)=>{c.globalAlpha=a;disc(x,y,R,f);c.globalAlpha=1},s=G.stick?[G.stick.x,G.stick.y]:u.stick;pad(s[0],s[1],rad(u,'stick'),.2,'#f7ead2');
    let kx=0,ky=0;if(G.stick){const d=Math.hypot(G.stick.dx,G.stick.dy)||1,q=Math.min(d,15);kx=G.stick.dx/d*q;ky=G.stick.dy/d*q}pad(s[0]+kx,s[1]+ky,8,.6,'#f7ead2');
    const f=u.fire;pad(f[0],f[1],rad(u,'fire'),G.fire?.5:.28,'#d8672e');let ax=0,ay=0;if(G.fire){const d=Math.hypot(G.fire.dx,G.fire.dy)||1,q=Math.min(d,11);ax=G.fire.dx/d*q;ay=G.fire.dy/d*q}
    const w=icon(h.slots[h.cur]);pic(w,f[0]+ax-w.width/2,f[1]+ay-w.height/2);
    if(it){const[x,y]=u.act,R=rad(u,'act');disc(x,y,R+1,INK);disc(x,y,R,'#f0c750');text(verbOf(it),x+.5,y-3,'#ffffff')}
  }else if(G.mouse.on&&G.phase==='play'){const x=G.mouse.x-SAFE.l,y=G.mouse.y-SAFE.t,q=[[-5,0,3,1],[3,0,3,1],[0,-5,1,3],[0,3,1,3]];q.forEach(([a,b,w,h])=>r(x+a-1,y+b-1,w+2,h+2,INK));q.forEach(([a,b,w,h])=>r(x+a,y+b,w,h,P.w))}
  /* boss: one slim line along the top, with the name inside, so it never covers the boss */
  if(W.boss){const B=W.boss,narrow=SAFE.w<250,w=Math.min(170,narrow?SAFE.w-12:SAFE.w-150),x=Math.round((SAFE.w-w)/2),y=narrow?Math.max(56,34+(L.gh||0)*10):3,q=Math.max(1,Math.round(w*Math.max(0,B.hp)/B.max));r(x-1,y-1,w+2,11,INK);r(x,y,w,9,'#3a1f2a');r(x,y,q,9,B.rage?'#c8402c':'#a8303a');r(x,y,q,1,B.rage?'#ff9a6a':'#e8707a');r(x+(w>>1),y+7,1,2,INK);text(B.B.n,SAFE.w/2,y+1,'#fff0e0')}
  if(!dun&&G.room&&!G.msg){const a=clamp(2.6-(W.time-(G.roomT||0)),0,1);if(a>0){c.globalAlpha=a;text(G.room.n,SAFE.w/2,SAFE.w<250?44:6,'#efe4d2');c.globalAlpha=1}}
  if(G.msg)text(G.msg.s,SAFE.w/2,Math.max(34,Math.round(SAFE.h*.19)),'#f0c750');
}
/* ---------- the map: every room in its real shape, joined by its corridors, with a small picture of what is inside ---------- */
const MI={boss:['r.r.r','rrrrr','r.r.r','rrrrr','.r.r.'],elite:['o.o.o','ooooo','ooooo','ooooo'],shop:['.yyy.','yyZyy','yZyyy','yyyyy','.yyy.'],chest:['.bbb.','bbbbb','yyZyy','bbbbb'],gold:['..y..','.yZy.','yZyyy','.yyy.'],energy:['..u..','.uwu.','uwuuu','.uuu.'],exit:['.ccc.','c...c','c.w.c','c...c','c...c'],fight:['g...g','.g.g.','..g..','.g.g.','g...g']},MC={r:'#ff6a5a',o:'#ff9a3a',y:'#f0c04a',Z:'#fff0b0',b:'#b87a48',u:'#4a9af0',w:'#ffffff',c:'#7fd8f0',g:'#e6c0b0'};
const roomSize=q=>[Math.max(7,Math.round(q.w/2.1)),Math.max(5,Math.round(q.h/2.1))];
function miniMap(){
  const px=14,py=10,X=SAFE.w-4-L.gw*px,Y=29,mid=q=>[X+q.gx*px+7,Y+q.gy*py+5],known=q=>q.seen||q.doors.some(([a,b])=>L.rooms.some(o=>o.seen&&o.gx===q.gx+a&&o.gy===q.gy+b)),list=L.rooms.filter(known);
  for(const q of list)if(q.seen)for(const[a,b]of q.doors){const[x,y]=mid(q);for(const[w,f]of[[4,INK],[2,'#8f8498']])r(Math.min(x,x+a*px)-(a?0:w/2),Math.min(y,y+b*py)-(b?0:w/2),a?px:w,b?py:w,f)}
  for(const q of list){
    const[x,y]=mid(q),[w,h]=roomSize(q),l=x-(w>>1),t=y-(h>>1),here=q===G.room,busy=fights(q)||q.type==='boss',done=q.state===2;
    r(l-1,t-1,w+2,h+2,here?'#ffffff':INK);r(l,t,w,h,!q.seen?'#3a3246':busy&&!done?'#7d3f46':L.theme.c);if(q.seen)r(l,t,w,1,busy&&!done?'#a85a5c':L.theme.cl);
    const I=MI[q.type==='fight'?(q.seen&&!done?'fight':''):done&&(q.type==='elite'||q.type==='boss')?'':q.type];if(I&&!here){const a=x-2,b=y-(I.length>>1);c.globalAlpha=q.seen?1:.65;I.forEach((s,j)=>{for(let i=0;i<5;i++)if(s[i]!=='.')r(a+i,b+j,1,1,MC[s[i]])});c.globalAlpha=1}
    if(here&&G.me&&q.x0!==undefined){const u=clamp((G.me.x/T-q.x0)/(q.x1-q.x0+1),0,1),v=clamp((G.me.y/T-q.y0)/(q.y1-q.y0+1),0,1);if(Math.floor(W.time*3)%4)r(l+Math.round(u*(w-2)),t+Math.round(v*(h-2)),2,2,'#ffe58a')}}}
/* what the button would do */
const verbOf=it=>it.price?'Buy':it.kind==='can'&&G.me.can?'Put back':it.verb||'Grab';
/* placing the touch buttons: every button as a labelled ring, the chosen one bright */
function drawEdit(){
  const u=ui();c.globalAlpha=.6;r(-SAFE.l,-SAFE.t,VW,VH,'#0f0b14');c.globalAlpha=1;
  for(const k in PADS){const on=G.pad===k,f={stick:'#f7ead2',fire:'#d8672e',skill:'#8fe0f8',act:'#f0c750',slots:'#b0a0c0'}[k];if(k==='slots'){const[x,y]=u.slots,s=u.z.slots;r(x-1,y-1,51*s+2,19*s+2,on?'#ffffff':INK);r(x,y,51*s,19*s,'#4a3d57');text(PADS[k],x+25.5*s,y+9.5*s-4,'#ffffff');continue}
    const[x,y]=u[k],R=rad(u,k);disc(x,y,R+1,on?'#ffffff':INK);c.globalAlpha=.75;disc(x,y,R,f);c.globalAlpha=1;text(PADS[k],x+.5,y-4,'#ffffff')}}
export function draw(){
  begin();if(!L)return r(0,0,VW,VH,'#1a1622');
  const sx=G.shake>.5?snap(rnd(-G.shake,G.shake)*.6):0,sy=G.shake>.5?snap(rnd(-G.shake,G.shake)*.6):0;look(cam.x-VW/2,cam.y-VH/2);cam.ox=snap(cam.x-VW/2);cam.oy=snap(cam.y-VH/2);
  r(0,0,VW,VH,L.theme.void);c.save();c.translate(-cam.ox+sx,-cam.oy+sy);drawWorld();
  const it=G.phase==='play'&&G.me?.state==='ok'?nearItem(G.me):null;
  if(it&&!G.me.sit){const x=it.x,w=it.type==='weapon'?WEAPONS[it.id]:null,y=it.y-(it.kind==='hero'?56:it.kind==='table'?64:it.kind==='portal'?40:it.kind==='forge'?52:it.kind==='board'?58:it.kind==='seat'||it.kind==='stash'?44:it.kind==='plant'?50:36);
    if(!w)text(it.label||(it.type==='hpot'?'Health potion':'Energy potion'),x,y-(G.touch?0:9),'#f0c750');
    if(!G.touch)text('E: '+verbOf(it),x,y)}
  c.restore();look(0,0);c.save();c.translate(SAFE.l,SAFE.t);G.phase==='edit'?drawEdit():hud(it);c.restore();if(G.fade>0){c.globalAlpha=clamp(G.fade,0,1);r(0,0,VW,VH,'#0c0a12');c.globalAlpha=1}}

