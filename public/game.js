/* Ruin & Dagger in the browser: art, controls, menus, and guessing your own hero's next move.
   The server has the final say on everything that matters. */
import{TAU,clamp,DT,TICK,T,MW,MH,FL,WL,cell,ROOM,STAIRS,MAX,B,CHARACTERS,WEAPONS,blocked,makeGates,makeProps,newHero,stepHero,inSwing,touches,pushOf,crateAt,packInput,readInput,pivot}from'/shared/sim.js';
import{api,Net}from'/net.js';
const $=i=>document.getElementById(i),cv=$('g'),main=cv.getContext('2d',{alpha:false});
const rnd=(a,b)=>a+Math.random()*(b-a);
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
let touch=matchMedia('(pointer: coarse)').matches;

/* ---------- drawing helpers: every r() call is in art pixels ---------- */
let c=main;
const r=(x,y,w,h,f)=>{c.fillStyle=f;c.fillRect(Math.round(x),Math.round(y),w,h)};
const mk=(w,h,fn)=>{const k=document.createElement('canvas');k.width=w;k.height=h;const o=c;c=k.getContext('2d');fn();c=o;return k};
const flipped=s=>{const k=document.createElement('canvas');k.width=s.width;k.height=s.height;const x=k.getContext('2d');x.scale(-1,1);x.drawImage(s,-s.width,0);return k};
const P={k:'#1a1622',s:'#f0c49a',S:'#cf9a70',h:'#c8602b',H:'#e5874a',t:'#2f8f8a',T:'#226b6b',b:'#8a5a3a',B:'#4a3020',y:'#f0c750',e:'#5fd068',E:'#3da650',w:'#f4f4f0',g:'#a3abbc',G:'#666e80',u:'#8fe0f8',r:'#d8404a',R:'#8f2434',n:'#e6dfc8',N:'#b3a98a'};
/* small pictures are painted once and kept: drawing one image is far cheaper than dozens of squares */
const kept=new Map();
function keep(key,w,h,fn){
  let k=kept.get(key);
  if(k)kept.delete(key);else{k=mk(w,h,fn);if(kept.size>=400)kept.delete(kept.keys().next().value)}
  kept.set(key,k);return k;
}
const ids=new Map(),idOf=a=>{let n=ids.get(a);if(!n)ids.set(a,n=ids.size+1);return n};
const spr=(a,x,y,fl,m)=>{
  if(c!==main)return paint(a,x,y,fl,m);
  c.drawImage(keep('s'+idOf(a)+(fl?'!':'')+(m?JSON.stringify(m):''),a[0].length,a.length,()=>paint(a,0,0,fl,m)),Math.round(x),Math.round(y));
};
const paint=(a,x,y,fl,m)=>a.forEach((row,j)=>[...row].forEach((ch,i)=>{const f=(m&&m[ch])||P[ch];if(f)r(x+i,y+j,1,1,fl&&ch!=='k'?'#ffffff':f)}));
const HEAD=["....kkkkkk....","..kkhhhhhhkk..",".khhHHhhhhhhk.",".khHhhhhhhhhk.",".khhhhhhhhhhk.",".khhhsshhsshk.",".khhssssssshk.",".khssksssks"+"hk",".khssksssks"+"hk",".kksssssssskk."];
const CLOAK=["..kkTTyyTTkk..",".kTttttttttTk.",".kTttttttttTk.","kTttttttttttTk","kTtttTttTtttTk","kTtttTttTtttTk","kTttTtttttTtTk","kkTTTkTTTkTTkk"];
const SLIME=["....kkkkkk....","..kkeeeeeekk..",".keewweeeeeek.",".kewweeeeeeek.","keeeeeeeeeeeek","keeekkeekkeeek","keeekkeekkeeek","keeeeeeeeeeeEk","kEeeeekkeeeeEk","kEEEEEEEEEEEEk",".kkkkkkkkkkkk."];
const SHROOM=["....kkkkkk....","..kkrrrrrrkk..",".krrwwrrrrrrk.","krrrwwrrrwwrrk","krrrrrrrrwwrrk","kRRRrrrrrrRRRk",".kkkkkkkkkkkk.","..knnnnnnnnk..","..knknnnnknk..","..knknnnnknk..","..knnnkknnnk..","...kNNNNNNk...","....kkkkkk...."];
const HEART=[".kk...kk.","krrk.krrk","krwrkrrrk","krrrrrrrk","krrrrrRRk",".krrrRRk.","..krRRk..","...kkk..."];
const POTION=["...kkk...","...kbk...","..kkkkk..","...kwk...","..kwrrk..",".kwrrrrk.","kwrrrrrrk","krrrrrrRk","krrrrrRRk",".kRRRRRk.","..kkkkk.."];
const SHIELD=["kkkkkkk","kwwkggk","kwwkggk","kwwkggk","kwwkggk",".kwkgk.","..kkk.."];
const GEM=["..kkk..",".kuuuk.","kuwuuuk","kuuuuuk",".kuuuk.","..kuk..","...k..."];
const COIN=[".kkk.","kywyk","kyyyk","kyyyk",".kkk."];
const FONT={A:'25755',B:'65656',C:'34443',D:'65556',E:'74647',F:'74644',G:'34553',H:'55755',I:'72227',J:'11152',K:'55655',L:'44447',M:'57755',N:'65555',O:'75557',P:'65644',Q:'25563',R:'65655',S:'34216',T:'72222',U:'55557',V:'55552',W:'55775',X:'55255',Y:'55222',Z:'71247',0:'75557',1:'26227',2:'71747',3:'71717',4:'55711',5:'74717',6:'74757',7:'71122',8:'75757',9:'75717','+':'02720','-':'00700','/':'11244','!':'22202',':':'02020','.':'00002'};
function text(s,x,y,col='#f7ead2',mid=true){
  s=String(s).toUpperCase();const w=s.length*4-1;if(w<1)return;
  x=Math.round(x-(mid?w/2:0));y=Math.round(y);
  c.drawImage(keep('t'+col+s,w+2,7,()=>{
    for(const pass of[0,1])[...s].forEach((ch,i)=>{const g=FONT[ch];if(g)for(let j=0;j<5;j++)for(let k=0;k<3;k++)if(+g[j]>>(2-k)&1){if(pass)r(1+i*4+k,1+j,1,1,col);else r(i*4+k,j,3,3,P.k)}});
  }),x-1,y-1);
}
const disc=(x,y,R,f)=>{
  if(c!==main)return dot(x,y,R,f);
  c.drawImage(keep('d'+R+f,R*2+3,R*2+3,()=>dot(R+1,R+1,R,f)),Math.round(x)-R-1,Math.round(y)-R-1);
};
const dot=(x,y,R,f)=>{for(let j=-R;j<=R;j++){const h=Math.floor(Math.sqrt(R*R-j*j+.5));r(x-h,y+j,h*2+1,1,f)}};
/* ---------- hero frames ---------- */
const CYC=[[4,0],[1,0],[-2,0],[-4,1],[-1,2],[3,1]],BOB=[0,-1,0,0,-1,0],SWAY=[0,-1,-2,-2,-1,0];
function still(x,y,far){r(x,y,4,6,P.k);r(x+3,y+3,2,3,P.k);r(x+1,y,2,4,far?'#5f3f2b':P.b);r(x+1,y+4,3,1,far?'#33211a':P.B)}
function leg(hx,hy,gy,dx,lift,far){
  const m=new Map(),cl=far?'#5f3f2b':P.b,bt=far?'#33211a':P.B,ax=hx+dx,ay=gy-1-lift,kx=hx+dx/2+(lift?1:0),ky=(hy+ay)/2;
  const tr=(x0,y0,x1,y1)=>{for(let i=0;i<=8;i++){const x=Math.round(x0+(x1-x0)*i/8),y=Math.round(y0+(y1-y0)*i/8);m.set(x+','+y,cl);m.set((x+1)+','+y,cl)}};
  tr(hx,hy,kx,ky);tr(kx,ky,ax,ay);for(let i=0;i<3;i++)m.set((ax+i)+','+(ay+1),bt);
  const p=[...m].map(([k,f])=>[...k.split(',').map(Number),f]);
  p.forEach(([x,y])=>{r(x-1,y,3,1,P.k);r(x,y-1,1,3,P.k)});p.forEach(([x,y,f])=>r(x,y,1,1,f));
}
const heroFrame=(f,b,fl)=>mk(20,25,()=>{
  const X=3,Y=2;
  if(f<0){still(X+3,Y+16,true);still(X+7,Y+16,false)}
  else{const g=(f+3)%6;leg(X+5,Y+14+b,Y+20,CYC[g][0],CYC[g][1],true);leg(X+6,Y+14+b,Y+20,CYC[f][0],CYC[f][1],false)}
  CLOAK.forEach((row,j)=>spr([row],X+(f<0||j<4?0:j<6?Math.round(SWAY[f]/2):SWAY[f]),Y+10+b+j,fl));
  spr(HEAD,X,Y+b,fl);
});
const kneelFrame=d=>mk(20,25,()=>{
  spr(CLOAK,3,16);spr(HEAD,4,6+d);
  r(9,13+d,1,2,P.s);r(13,13+d,1,2,P.s);r(8,14+d,3,1,P.k);r(12,14+d,3,1,P.k);
});
const pair=s=>[s,flipped(s)];
const makeHero=()=>({walk:[0,1].map(fl=>CYC.map((_,f)=>pair(heroFrame(f,BOB[f],fl)))),idle:[0,1].map(fl=>[0,1].map(b=>pair(heroFrame(-1,b,fl)))),kneel:[0,1,2].map(d=>pair(kneelFrame(d)))});
/* one cloak colour per player in a party */
const CLOAKS=[['#2f8f8a','#226b6b'],['#8a5ab0','#643f86'],['#b8902f','#8a6a20'],['#5a78c0','#41578f']];
const HEROES=CLOAKS.map(([a,b])=>{P.t=a;P.T=b;return makeHero()});[P.t,P.T]=CLOAKS[0];
const MOB={slime:[0,1].map(fl=>mk(14,11,()=>spr(SLIME,0,0,fl))),flat:[0,1].map(fl=>mk(16,9,()=>{spr(SLIME.slice(0,1),1,0,fl);spr(["..kkkeeeeeekkk..",".keewweeeeeeeek.","keeeeeeeeeeeeeek","keeeekkeekkeeeek","keeeekkeekkeeeek","kEeeeeekkeeeeeEk","kEEEEEEEEEEEEEEk",".kkkkkkkkkkkkkk."],0,1,fl)})),shroom:[0,1].map(fl=>mk(14,13,()=>spr(SHROOM,0,0,fl)))};

/* ---------- ability art ---------- */
const DASHICON=["kk...kk....","kukk.kukk..","kuuukkuuuk.",".kuuukkuuuk","kuuukkuuuk.","kukk.kukk..","kk...kk...."];
const tint=(p,f)=>mk(p.width,p.height,()=>{c.drawImage(p,0,0);c.globalCompositeOperation='source-in';r(0,0,p.width,p.height,f)});
const GHOST=HEROES[0].walk[0].map(p=>p.map(q=>tint(q,'#8fe0f8')));
/* ---------- weapons ---------- */
const SWORDICON=["..........kkk",".........kwgk","........kwggk",".......kwggk.","......kwggk..",".....kwggk...",".kk.kwggk....",".kykwggk.....","..kyygk......","..kkyyk......",".kbkkkyk.....","kbk...kk.....","kk..........."];
const ART={
  sword:{icon:SWORDICON},
  blunder:{icon:["................kk","..............kkyk","kkkkkkkkkkkkkkgGyk","kbbbbkyggggyggggyk","kbbbbbkbbbbbkkGGyk","kBBkkbbkkkkk..kkyk",".kk.kbbk........kk","....kkkk.........."],col:['#f28a3a','#f0c750']},
  blaster:{icon:["......kkkkkk........",".....kuuuuuuk.......","kkkkkkkkkkkkkkkkkk..","kbbbkggggggggggggguk","kbbbkGGGuuGGGGGGGGuk","kBBkkkkkkkkkkkkkkkk.",".kk..kbbk...........",".....kbbk...........",".....kkkk..........."],col:['#3fa8e0','#d5f6ff']},
};
for(const id in ART){const a=ART[id];Object.assign(WEAPONS[id],a);a.pic=WEAPONS[id].pic=mk(a.icon[0].length,a.icon.length,()=>spr(a.icon,0,0))}
CHARACTERS.wanderer.ability.icon=DASHICON;
/* weapons turn in 128 steps, less than half an art pixel apart at the tip */
const turn=a=>((Math.round(a/TAU*128)%128)+128)%128;
function drawSword(x,y,a){const n=turn(a);c.drawImage(keep('w'+n,39,39,()=>paintSword(19,19,n/128*TAU)),x-19,y-19)}
function drawGun(w,x,y,a,flip){const n=turn(a);c.drawImage(keep('g'+w.name+n+(flip?'<':''),39,39,()=>paintGun(w,19,19,n/128*TAU,flip)),x-19,y-19)}
function paintSword(hx,hy,a){
  const cs=Math.cos(a),sn=Math.sin(a),part=(u,v)=>{
    if(u>=-3.5&&u<-.5&&Math.abs(v)<=.8)return P.b;
    if(u>=-.5&&u<1.2&&Math.abs(v)<=2.6)return P.y;
    if(u>=1.2&&u<=16&&Math.abs(v)<=(u>14.5?.6:1.1))return v<0?P.w:P.g;
    return null};
  const at=(i,j)=>part(i*cs+j*sn,-i*sn+j*cs);
  for(let j=-18;j<=18;j++)for(let i=-18;i<=18;i++){
    if(i*i+j*j>330)continue;const f=at(i,j);
    if(f)r(hx+i,hy+j,1,1,f);else if(at(i+1,j)||at(i-1,j)||at(i,j+1)||at(i,j-1))r(hx+i,hy+j,1,1,P.k);
  }
}
function paintGun(w,px,py,a,flip){
  const cs=Math.cos(a),sn=Math.sin(a);
  for(let y=-18;y<=18;y++)for(let x=-18;x<=18;x++){
    const u=Math.round(x*cs+y*sn);let v=Math.round(-x*sn+y*cs);if(flip)v=-v;
    const ch=(w.icon[w.oy+v]||'')[w.ox+u];if(P[ch])r(px+x,py+y,1,1,P[ch]);
  }
}

/* ---------- map art ---------- */
const hash=(x,y)=>{let n=(x*374761393+y*668265263)|0;n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)%100};
const ground=mk(MW*T,MH*T,()=>{
  const t={f:'#b9a184',fa:'#c6b094',fl:'#98806a',g1:'#8a8f4a',g2:'#a8ab5c',a1:'#d8672e',a2:'#f0953e',c:'#7c5a5e',cl:'#a27a78',cd:'#57404a',wf:'#69494f'};
  for(let j=0;j<MH;j++)for(let i=0;i<MW;i++){
    const x=i*T,y=j*T,q=hash(i,j),v=cell(i,j);
    if(v===FL){
      r(x,y,16,16,t.f);
      if(q<30){r(x+6,y,6,7,t.fa);r(x,y+8,12,7,t.fa)}
      r(x,y+7,16,1,t.fl);r(x,y+15,16,1,t.fl);r(x+5,y,1,7,t.fl);r(x+12,y+8,1,7,t.fl);
      if(q>=30&&q<37){r(x+2,y+3,9,8,t.g1);r(x+4,y+1,6,12,t.g1);r(x+4,y+4,2,2,t.g2);r(x+8,y+7,2,3,t.g2)}
      if(q>=37&&q<62){r(x+3,y+4,2,1,t.a1);r(x+11,y+10,2,2,t.a2);r(x+8,y+13,2,1,t.a1)}
      if(cell(i,j-1)===WL)r(x,y,16,4,'rgba(28,24,36,.3)');
    }else if(v===WL){
      const o=cell(i,j+1)===FL;
      r(x,y,16,16,t.c);r(x+1,y+1,14,1,t.cl);r(x+1,y+1,1,o?6:14,t.cl);r(x+15,y,1,16,t.cd);
      if(o){r(x,y+8,16,8,t.wf);r(x,y+8,16,1,t.cd);r(x,y+12,16,1,t.cd);r(x+4,y+9,1,3,t.cd);r(x+11,y+13,1,3,t.cd)}
      else{r(x,y+15,16,1,t.cd);r(x+5,y+5,6,6,t.cd);r(x+6,y+6,4,4,t.c)}
      if(q<35){r(x+3,y,5,3,t.g1);r(x+4,y+3,2,4,t.g1);r(x+4,y+1,1,3,t.g2)}
    }
  }
});
const TREE=mk(26,37,()=>{
  r(9,23,6,12,P.k);r(10,23,4,11,'#6a452e');const b=disc;
  b(8,17,8,P.k);b(17,17,8,P.k);b(12,10,10,P.k);b(8,17,7,'#b8472a');b(17,17,7,'#b8472a');b(12,10,9,'#d8672e');b(10,8,5,'#f0953e');
  r(7,5,3,2,'#f8c060');r(17,14,3,2,'#f0953e');r(5,17,3,1,'#f0953e')});
const CRATE=[0,1].map(fl=>mk(16,18,()=>{const F=f=>fl?'#ffffff':f;r(0,0,16,18,P.k);r(1,1,14,10,F('#b87f4c'));r(2,2,12,8,F('#96623a'));for(let i=0;i<8;i++)r(3+i,2+i,3,1,F('#b87f4c'));r(1,12,14,5,F('#6a452e'));r(1,14,14,1,P.B)}));

/* ---------- state ---------- */
let leaves=[],gusts=[],rings=[],parts=[],nums=[],marks=[],shots=[],items=[],mobs=[],others=[],msg=null;
let phase='menu',room=0,cam={x:0,y:0,fx:0,fy:0,lx:0,ly:0,ox:0,oy:0},shake=0,time=0;
let gates=makeGates(),props=makeProps(),seenItems=new Map();
/* me = predicted hero (rules only); H = the same hero as drawn, plus its effects */
let me=null,H=null,user=null,stats=null,party=null;
let seq=0,pending=[],outbox=[],press=0,acc=0,prev={x:0,y:0},err={x:0,y:0},snaps=[],clock=0,live=false;
const world={get gates(){return gates},get props(){return props}};
const heroes=()=>H?[...others,H]:others;
const say=(s,t=1.8)=>{msg=s?{s,t}:msg};
const num=(x,y,s,col)=>nums.push({x,y,s,col,t:.7});
const W=()=>WEAPONS[H.w];

const puff=(x,y,n,cols,sp=50)=>{for(let i=0;i<n;i++){const a=rnd(0,TAU),s=rnd(sp*.3,sp);parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,l:rnd(.25,.55),c:cols[i%cols.length],z:Math.random()<.4?2:1})}};
/* leaves: thrown off by the dash and fade out in the air */
const LEAF=['#d8672e','#f0953e','#b8472a','#f0c750'];
const leaf=(x,y,z,vx,vy)=>leaves.push({x,y,z,vx,vy,vz:rnd(0,22),k:Math.floor(rnd(0,4)),p:rnd(0,TAU),t:0,life:rnd(.4,.7)});
const leafRing=(x,y,n,sp)=>{for(let i=0;i<n;i++){const a=i/n*TAU+rnd(-.2,.2);leaf(x+Math.cos(a)*5,y+Math.sin(a)*2,rnd(4,17),Math.cos(a)*sp*rnd(.6,1),Math.sin(a)*sp*.5)}};
function updateLeaves(dt){
  for(const l of leaves){
    l.t+=dt;
    if(l.z>0){l.vz-=75*dt;l.vz=Math.max(l.vz,-36);l.z+=l.vz*dt;const f=Math.pow(.06,dt);l.vx*=f;l.vy*=f;l.x+=(l.vx+Math.sin(l.t*8+l.p)*16)*dt;l.y+=l.vy*dt;if(l.z<0)l.z=0}
  }
  leaves=leaves.filter(l=>l.t<l.life);
}
/* gusts: thin streaks of wind that follow the dash direction */
function drawGust(g){
  c.globalAlpha=Math.min(1,g.t*5)*.85;c.fillStyle=g.c;
  for(let i=0;i<g.n;i++)c.fillRect(sx_(g.x-g.dx*i),sy_(g.y-g.dy*i),1,1);
  c.globalAlpha=1;
}
function drawLeaf(l){
  c.globalAlpha=clamp(1.8*(1-l.t/l.life),0,1);
  const f=LEAF[l.k],turn=l.z>0?Math.floor(l.t*9+l.p)%2:l.k%2;
  sub(l.x,l.y-l.z,()=>{const x=Math.round(l.x),y=Math.round(l.y-l.z);
    if(turn)r(x,y,2,1,f);else r(x,y,1,2,f)});
  c.globalAlpha=1;
}
const jolt=n=>{if(!calm)shake=Math.max(shake,n)};

/* ---------- input ---------- */
const target=max=>{let b=null,q=max;for(const m of mobs){const d=Math.hypot(m.x-H.x,m.y-H.y);if(d<q){q=d;b=m}}return b};
const near=()=>items.filter(i=>i.type==='weapon'&&Math.hypot(i.x-H.x,i.y-H.y)<28).sort((a,b)=>Math.hypot(a.x-H.x,a.y-H.y)-Math.hypot(b.x-H.x,b.y-H.y))[0];
const tap=b=>{if(phase==='play'&&me?.state==='ok')press|=b};
const keys=new Set();let mouse={x:0,y:0,on:false,down:false},stick=null,fire=null;
function moveDir(){
  let x=0,y=0;
  if(keys.has('KeyA')||keys.has('ArrowLeft'))x--;if(keys.has('KeyD')||keys.has('ArrowRight'))x++;
  if(keys.has('KeyW')||keys.has('ArrowUp'))y--;if(keys.has('KeyS')||keys.has('ArrowDown'))y++;
  if(stick){const d=Math.hypot(stick.dx,stick.dy);if(d>4){const s=Math.min(1,d/18);x=stick.dx/d*s;y=stick.dy/d*s}}
  const l=Math.hypot(x,y);return l>1?[x/l,y/l]:[x,y];
}

function aimNow(mx,my){
  /* aiming jumps straight to: drag > mouse > nearest mob > walking direction */
  if(fire&&Math.hypot(fire.dx,fire.dy)>9)return Math.atan2(fire.dy,fire.dx);
  if(mouse.on&&!touch)return Math.atan2(mouse.y+cam.oy-(H.y-7),mouse.x+cam.ox-H.x);
  const m=target(W().melee?120:190);if(m)return Math.atan2(m.y-6-(H.y-7),m.x-H.x);
  return Math.hypot(mx,my)>.1?Math.atan2(my,mx):me.aim;
}

/* ---------- your hits show at once; the server confirms them a moment later ----------
   guesses: hits it has not confirmed yet. gone: mobs hidden because they look dead. Both expire,
   so if the server disagrees the monster simply carries on. */
let struck=new Set(),guesses=[],shoves=[],crateGuess=[],flash=new Map(),gone=new Map();
const DRAG=-Math.log(.002),slid=(v,t)=>t>0?v/DRAG*(1-Math.exp(-DRAG*t)):0; /* how far a push has moved a mob after t seconds */
function hitFx(x,y,d,kind){num(x,y-16,Math.round(d*10)/10,'#f7ead2');puff(x,y-7,4,slimey(kind)?[P.e,P.E]:[P.n,P.r])}
function dieFx(id,x,y,kind){if(gone.has(id))return;gone.set(id,time+.7);puff(x,y-6,16,slimey(kind)?[P.e,P.E,'#d8ffd0']:[P.r,P.n,P.R],85)}
function strike(m,w,a){
  if(gone.has(m.id))return;
  const late=(ping??60)/1000+Math.max(0,(snaps.at(-1)?.k||0)-clock)/TICK+.03; /* when the real push will reach the screen */
  guesses.push({id:m.id,d:w.dmg,t:time+late+.4});shoves.push({id:m.id,x:Math.cos(a)*pushOf(w),y:Math.sin(a)*pushOf(w),t:0,late});
  flash.set(m.id,time+.1);hitFx(m.x,m.y,w.dmg,m.kind);
  const hp=snaps.at(-1)?.m.find(q=>q[0]===m.id)?.[10]??m.hp;
  if(hp-guesses.reduce((n,g)=>n+(g.id===m.id?g.d:0),0)<=.001)dieFx(m.id,m.x,m.y,m.kind);
}
function knock(p){p.fl=.08;puff(p.x+8,p.y+4,4,['#b87f4c','#6a452e']);crateGuess.push({id:p.id,t:time+.8})}
const claim=(list,id)=>{const i=list.findIndex(g=>g.id===id);if(i<0)return false;list.splice(i,1);return true};
function settle(dt){
  guesses=guesses.filter(g=>{if(g.t>time)return true;gone.delete(g.id);return false});crateGuess=crateGuess.filter(g=>g.t>time);
  for(const s of shoves)s.t+=dt;shoves=shoves.filter(s=>s.t<s.late+.6);
  for(const[k,t]of gone)if(t<time)gone.delete(k);for(const[k,t]of flash)if(t<time)flash.delete(k);
}

/* ---------- your own hero, one step ahead of the server ---------- */
const mine={
  swingStart(){struck=new Set()},
  swing(h){
    const w=WEAPONS[h.slots[h.cur]];
    for(const m of mobs)if(!struck.has(m.id)&&inSwing(h,m.bx,m.by-6,4)){struck.add(m.id);strike(m,w,Math.atan2(m.by-h.y,m.bx-h.x));jolt(1)}
    for(const p of props)if(p.kind==='crate'&&!struck.has(p)&&inSwing(h,p.x+8,p.y+4,6)){struck.add(p);knock(p)}
  },
  dash:h=>leafRing(h.x,h.y,10,60),
  dashEnd:h=>leafRing(h.x,h.y,14,75),
  swap:h=>num(h.x,h.y-28,WEAPONS[h.slots[h.cur]].name,P.y),
  noSwap:()=>say('Second slot is empty'),
  noEnergy:h=>num(h.x,h.y-28,'No energy',P.u),
  shoot(h,list,f){for(const s of list)shots.push({...s,id:user.id+':'+s.id,col:WEAPONS[s.w].col});H.flash={...f,t:.06,col:WEAPONS[list[0].w].col[0]};if(f.big)jolt(2)},
};
function predict(){
  const on=phase==='play';let[mx,my]=on?moveDir():[0,0];
  const go=on&&((mouse.down&&!touch)||fire||keys.has('Space')||keys.has('KeyJ'));
  const raw=packInput(mx,my,aimNow(mx,my),(go?B.fire:0)|press);press=0;
  const inp=readInput(raw,++seq);
  prev={x:me.x,y:me.y};stepHero(world,me,inp,mine);
  pending.push(inp);outbox.push(raw);if(pending.length>120)pending.shift();
  if(outbox.length>=2){net.send({t:'i',s:seq-outbox.length+1,v:Math.round(clock),a:outbox});outbox=[]}
}
function correct(s){ /* start from the server's truth, then replay what it has not seen yet */
  pending=pending.filter(i=>i.s>s.a);
  if(!me){me={...newHero(),...s.me};prev={x:me.x,y:me.y};err={x:0,y:0};
    H={...me,w:me.slots[me.cur],ghosts:[],gt:0,lt:0,look:lookOf(user.id)};cam.fx=cam.x=H.x;cam.fy=cam.y=H.y-8;cam.lx=cam.ly=0;return}
  const x=me.x,y=me.y;Object.assign(me,s.me);for(const i of pending)stepHero(world,me,i);
  const dx=x-me.x,dy=y-me.y;err.x+=dx;err.y+=dy;prev.x-=dx;prev.y-=dy;
  if(Math.hypot(err.x,err.y)>40){err.x=err.y=0}
}

/* ---------- news from the server ---------- */
const lookOf=id=>Math.max(0,party?party.members.findIndex(m=>m.id===id):0)%4;
const slimey=k=>k==='slime';
const EVENTS={
  hit(e){if(e.p===user.id&&claim(guesses,e.i))return;flash.set(e.i,time+.1);hitFx(e.x,e.y,e.d,e.k)},
  die(e){dieFx(e.i,e.x,e.y,e.k);gone.set(e.i,time+.7)},
  hurt(e){puff(e.x,e.y-10,8,e.sh?[P.g,P.w]:[P.r,'#ff9aa5']);if(e.p===user.id)jolt(3)},
  crate(e){if(!(e.p===user.id&&claim(crateGuess,e.id))){puff(e.x+8,e.y+4,4,['#b87f4c','#6a452e']);const p=props.find(q=>q.id===e.id);if(p)p.fl=.08}if(e.broke)puff(e.x+8,e.y+4,16,['#b87f4c','#96623a','#6a452e'],80)},
  foe(e){shots.push({...e,foe:true,l:3})},
  shot(e){if(e.p===user.id)return;const col=WEAPONS[e.w].col;shots.push({...e,l:WEAPONS[e.w].life,col});const h=others.find(o=>o.id===e.p);if(h&&e.f)h.flash={...e.f,t:.06,col:col[0]}},
  pop(e){const s=shots.find(q=>q.id===e.id);if(s){s.l=0;puff(e.x,e.y,3,s.foe?['#ff9ad0']:s.col,35)}},
  dash(e){if(e.p!==user.id)leafRing(e.x,e.y,10,60)},
  dashEnd(e){if(e.p!==user.id)leafRing(e.x,e.y,14,75)},
  rise(e){jolt(3);puff(e.x,e.y-8,30,[P.y,P.w,'#f0953e'],130);rings.push({x:e.x,y:e.y,t:0})},
  grab(e){num(e.x,e.y-28,WEAPONS[e.w].name,P.y);puff(e.x,e.y-8,8,[P.y,P.w])},
  heal(e){num(e.x,e.y-28,'+2',P.r);puff(e.x,e.y-8,10,[P.r,'#ff9aa5'])},
  say(e){if(!e.p||e.p===user.id)say(e.s,e.l);if(e.shake)jolt(e.shake)},
  mark(e){marks.push({x:e.x,y:e.y,t:e.t})},
  spawn(e){puff(e.x,e.y-4,10,['#e6dfc8',P.w])},
};
function onSnap(s){
  if(!live)return;
  if(s.gates)gates.forEach((g,i)=>g.open=s.gates[i]);
  if(s.room!==undefined)room=s.room;
  if(s.props){const keep=new Set(s.props);props=props.filter(p=>keep.has(p.id))}
  if(s.items){const now=new Map();for(const[n,type,x,y,id]of s.items){const o=seenItems.get(n)||{t:0,x,y};Object.assign(o,{type,id,tx:x,ty:y});now.set(n,o)}seenItems=now;items=[...now.values()]}
  correct(s);snaps.push(s);if(snaps.length>30)snaps.shift();
  if(Math.abs(s.k-clock)>30)clock=s.k-4;
  for(const e of s.ev||[])EVENTS[e.e]?.(e);
}
const mix=(a,b,q)=>a+(b-a)*q;
function between(dt){ /* everyone else is drawn a few ticks in the past, between two known moments */
  if(!snaps.length)return;
  const want=snaps.at(-1).k-4;clock+=dt*TICK;clock+=(want-clock)*(1-Math.exp(-3*dt));
  while(snaps.length>2&&snaps[1].k<=clock)snaps.shift();
  const a=snaps[0],b=snaps[1]||a,q=b===a?1:clamp((clock-a.k)/(b.k-a.k),0,1),ma=new Map(a.m.map(m=>[m[0],m])),pa=new Map(a.p.map(p=>[p.id,p]));
  mobs=b.m.filter(m=>!gone.has(m[0])).map(m=>{
    const o=ma.get(m[0])||m,bx=mix(o[2],m[2],q),by=mix(o[3],m[3],q);let x=bx,y=by;
    for(const s of shoves)if(s.id===m[0]){x+=slid(s.x,s.t)-slid(s.x,s.t-s.late);y+=slid(s.y,s.t)-slid(s.y,s.t-s.late)}
    if(x!==bx&&blocked(world,x,y,6,3)){x=bx;y=by}
    return{id:m[0],kind:m[1]?'shroom':'slime',x,y,bx,by,z:mix(o[4],m[4],q),hop:m[5],t:m[6],aimT:m[7],fl:flash.has(m[0])?1:0,a:m[9],hp:m[10]}});
  const old=new Map(others.map(o=>[o.id,o]));
  others=b.p.filter(p=>p.id!==user.id).map(p=>{const o=pa.get(p.id)||p,far=Math.hypot(o.x-p.x,o.y-p.y)>60?1:q,h=old.get(p.id)||{ghosts:[],gt:0,lt:0};
    return Object.assign(h,p,{x:mix(o.x,p.x,far),y:mix(o.y,p.y,far),look:lookOf(p.id),name:party?.members.find(m=>m.id===p.id)?.name||''})});
}

/* ---------- effects ---------- */
function heroFx(h,dt){
  for(const g of h.ghosts)g.t-=dt;h.ghosts=h.ghosts.filter(g=>g.t>0);
  if(h.flash&&(h.flash.t-=dt)<=0)h.flash=null;
  if(!(h.dash>0))return;
  for(h.lt+=dt;h.lt>0;h.lt-=.0065)leaf(h.x-h.dx*rnd(0,9)+rnd(-5,5),h.y+rnd(-3,3),rnd(1,20),-h.dx*rnd(5,60)+h.dy*rnd(-35,35),-h.dy*rnd(5,60)+h.dx*rnd(-20,20));
  if((h.gt-=dt)<=0){h.gt=.03;const o=rnd(-10,10);gusts.push({x:h.x-h.dx*rnd(4,14)-h.dy*o,y:h.y-10-h.dy*rnd(4,14)+h.dx*o,dx:h.dx,dy:h.dy,n:Math.round(rnd(8,20)),t:rnd(.14,.3),c:Math.random()<.5?'#ffffff':'#8fe0f8'});h.ghosts.push({x:h.x,y:h.y,f:Math.floor(h.walk)%6,flip:h.flip,t:.24})}
}
const swingAng=t=>t<.05?-1.6*(t/.05):t<.15?-1.6+2.8*((t-.05)/.1):t<.27?1.2*(1-(t-.15)/.12):0;
function update(dt){
  time+=dt;if(msg&&(msg.t-=dt)<=0)msg=null;shake=Math.max(0,shake-dt*14);
  for(const g of gates)g.t=clamp(g.t+(g.open?-dt:dt)*5,0,1);
  for(const p of parts){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=Math.pow(.025,dt);p.vy*=Math.pow(.025,dt);p.l-=dt}parts=parts.filter(p=>p.l>0);
  updateLeaves(dt);for(const g of gusts){g.t-=dt;g.x+=g.dx*70*dt;g.y+=g.dy*70*dt}gusts=gusts.filter(g=>g.t>0);
  for(const n of nums){n.t-=dt;n.y-=dt*18}nums=nums.filter(n=>n.t>0);
  for(const q of rings)q.t+=dt;rings=rings.filter(q=>q.t<.35);
  for(const p of props)if(p.fl>0)p.fl-=dt;
  for(const m of marks)m.t-=dt;marks=marks.filter(m=>m.t>0);
  for(const i of items){i.t+=dt;const k=1-Math.exp(-25*dt);i.x+=(i.tx-i.x)*k;i.y+=(i.ty-i.y)*k}
  if(!me)return;
  settle(dt);
  if(phase!=='over'){acc=Math.min(acc+dt,.1);while(acc>=DT){acc-=DT;predict()}}
  between(dt);
  const f=Math.exp(-14*dt),q=acc/DT;err.x*=f;err.y*=f;
  Object.assign(H,me,{x:mix(prev.x,me.x,q)+err.x,y:mix(prev.y,me.y,q)+err.y,w:me.slots[me.cur],look:lookOf(user.id)});
  heroes().forEach(h=>heroFx(h,dt));

  /* shots fly on their own here; the server says when one really hits */
  for(const s of shots){
    s.x+=s.vx*dt;s.y+=s.vy*dt;s.l-=dt;if(s.l<=0)continue;
    const own=!s.foe&&String(s.id).startsWith(user.id+':');
    if(blocked(world,s.x,s.y+5,1,1)){s.l=0;const p=own&&crateAt(world,s.x,s.y+5);if(p)knock(p);puff(s.x,s.y,3,s.foe?['#ff9ad0']:s.col,35)}
    else if(!s.foe){const m=mobs.find(q=>!gone.has(q.id)&&touches(s,q.bx,q.by,q.z));if(m){s.l=0;if(own)strike(m,WEAPONS[s.w],Math.atan2(s.vy,s.vx))}}
  }
  shots=shots.filter(s=>s.l>0);
}

/* ---------- camera ---------- */
const ease=(k,dt)=>1-Math.exp(-k*dt);
function camera(dt){
  if(phase==='menu'||!H)return;
  const f=H.state==='poof'&&others.find(h=>h.state==='ok')||H; /* watch a friend while you are down */
  let lx=0,ly=0;
  if(H.state==='ok'){
    if(mouse.on&&!touch){lx=clamp((mouse.x-VW/2)*.16,-26,26);ly=clamp((mouse.y-VH/2)*.16,-20,20)}
    else{lx=Math.cos(H.aim)*14;ly=Math.sin(H.aim)*14}
  }
  const slow=ease(mouse.on&&!touch?7:5,dt),fast=ease(11,dt);
  cam.lx+=(lx-cam.lx)*slow;cam.ly+=(ly-cam.ly)*slow;
  cam.fx+=(f.x-cam.fx)*fast;cam.fy+=(f.y-8-cam.fy)*fast;
  cam.x=cam.fx+cam.lx;cam.y=cam.fy+cam.ly;
}


/* ---------- drawing ---------- */
let VW=320,VH=180,SC=3;
function size(){
  const d=window.devicePixelRatio||1,w=innerWidth*d,h=innerHeight*d;
  /* big = screen pixels per art pixel. On very sharp screens the picture is drawn at a half or a third
     of that and enlarged exactly, which looks the same with a fraction of the work. */
  let big=Math.max(1,Math.round(Math.min(w,h)/(w>h?185:195))),k=1;
  if(big>=6){k=big>=9?3:2;big=Math.max(k*3,Math.round(Math.min(w,h)/(w>h?185:195)/k)*k)}
  SC=big/k;VW=Math.ceil(w/big);VH=Math.ceil(h/big);
  cv.width=VW*SC;cv.height=VH*SC;cv.style.width=VW*big/d+'px';cv.style.height=VH*big/d+'px';
}
const ui=()=>({stick:[38,VH-40],fire:[VW-32,VH-34],grab:[VW-73,VH-20],skill:touch?[VW-74,VH-52]:[Math.round(VW/2)+45,VH-14],slots:touch?[VW-68,VH-92]:[Math.round(VW/2)-45,VH-25],pause:[VW-20,5]});
const shade=(x,y,w,h=3)=>r(x-w/2,y-1,w,h,'rgba(28,24,36,.32)');
/* snap() lands on real screen pixels, so motion is smooth while art pixels keep one size */
const snap=v=>Math.round(v*SC)/SC;
/* inside the world, positions are rounded once, relative to the camera, so nothing trembles while the camera moves */
let offX=0,offY=0;
const sx_=v=>snap(v-offX)+snap(offX),sy_=v=>snap(v-offY)+snap(offY);
const pic=(s,x,y)=>c.drawImage(s,sx_(x),sy_(y));
const sub=(x,y,fn)=>{const dx=sx_(x)-Math.round(x),dy=sy_(y)-Math.round(y),ox=offX,oy=offY;c.save();c.translate(dx,dy);offX=offY=0;fn();offX=ox;offY=oy;c.restore()};
function drawHero(h){
  const HERO=HEROES[h.look||0],flip=h.flip,x=Math.round(h.x),y=Math.round(h.y);
  if(h.state==='poof'){
    const t=h.st;if(t<.75){const up=Math.round(Math.sin(Math.min(1,t/.75)*1.6)*7);shade(x,y,14);pic(HERO.idle[t<.1?1:0][0][Math.floor(t*14)%2],x-10,y-23-up)}
    else{r(x-4,y-1,9,2,'#98806a');drawSword(x,y-13,Math.PI/2);
      const s=t-.75;if(s<.7){const R=Math.max(1,Math.round(8*(1-s/.75)));[[0,0],[-7,-4],[7,-5],[-6,5],[6,5],[0,-9]].forEach(([a,b],k)=>disc(Math.round(x+a*(1+s*2)),Math.round(y-12+b*(1+s*2)-s*8),R,k%2?'#d8d4e0':P.w))}}
    return;
  }
  if(h.state==='kneel'){
    shade(x,y,18);const t=h.st;pic(HERO.kneel[t<.35?0:1+Math.floor(t*3)%2][0],x-10,y-23);
    r(x+4,y-1,8,2,'#98806a');drawSword(x+8,y-14,Math.PI/2);return;
  }
  shade(x,y,14);
  if(!(h.inv>0&&h.inv<.78&&Math.floor(h.inv*14)%2)){
    const fl=h.fl>0?1:0,s=h.moving?HERO.walk[fl][Math.floor(h.walk)%6]:HERO.idle[fl][Math.floor(time*2.4)%2];
    pic(s[flip?1:0],x-10+(flip?1:0),y-23);
  }
  const w=WEAPONS[h.w];
  if(w.melee){
    const a=h.aim+(h.sw>=0?swingAng(h.sw)*(flip?-1:1):.1*(flip?-1:1)),p=pivot(h,a,flip,false);
    {const X=p.x+Math.cos(a),Y=p.y+Math.sin(a);sub(X,Y,()=>drawSword(Math.round(X),Math.round(Y),a))}
    if(h.sw>.05&&h.sw<.22){
      const q=clamp((h.sw-.05)/.1,0,1),to=-1.4+2.6*q,from=Math.max(-1.4,to-1.9);c.globalAlpha=h.sw>.15?.5:.95;const seen=new Set();
      for(let k=from;k<to;k+=.03){const u=(k-from)/(to-from),n=Math.ceil(5*Math.sin(Math.PI*u));const b=h.aim+k*(flip?-1:1);
        for(let j=0;j<n;j++){const X=Math.round(x+Math.cos(b)*(25-j)),Y=Math.round(y-7+Math.sin(b)*(25-j)),id=X+','+Y;if(!seen.has(id)){seen.add(id);r(X,Y,1,1,j<2?'#ffffff':'#f8d878')}}}
      c.globalAlpha=1;
    }
  }else{
    const p=pivot(h,h.aim,flip,true),k=h.kick,X=p.x-Math.cos(h.aim)*k,Y=p.y-Math.sin(h.aim)*k;
    sub(X,Y,()=>drawGun(w,Math.round(X),Math.round(Y),h.aim,flip));
    if(h.flash){const f=h.flash,q=f.big?2:1;r(f.x-q-1,f.y-q,3+q*2,1+q*2,f.col);r(f.x-q,f.y-q-1,1+q*2,3+q*2,f.col);r(f.x-1,f.y-1,3,3,'#ffffff')}
  }
}
function drawFire(p){
  const x=p.x-1,y=p.y-14,k=Math.floor(time*8+p.x)%3;
  for(const R of[27,17]){c.globalAlpha=.1;disc(Math.round(x+7),Math.round(y+5),R+k%2,'#ffbe5a')}c.globalAlpha=1;
  shade(x+7,y+21,14);r(x,y+8,14,5,P.k);r(x+1,y+9,12,3,'#a27a78');r(x+4,y+13,6,8,P.k);r(x+5,y+13,4,7,'#7c5a5e');
  r(x+2,y+3,10,6,'#f28a3a');r(x+3+k,y,3,4,'#f28a3a');r(x+9-k,y+1,2,3,'#f28a3a');r(x+4,y+4,6,5,P.y);r(x+5+k%2,y+6,3,3,'#fff6c8');
}
const spikes=(g)=>{for(let j=9;j<=11;j++)for(let i=0;i<3;i++){
  const x=g.x*T+1+i*5,y=j*T,h=Math.round(g.t*11);r(x,y+10,4,4,'#57404a');r(x+1,y+11,2,2,P.k);
  if(h>1){r(x,y+12-h,4,h,P.k);r(x+1,y+12-h,2,h-1,P.g);r(x+1,y+12-h,1,h-1,P.w);r(x+1,y+11-h,2,1,P.k)}}};
function drawItem(i){
  const b=Math.round(Math.sin(i.t*4)*1.5);
  if(i.type==='weapon'){const s=WEAPONS[i.id].pic;shade(i.x,i.y+1,14);pic(s,i.x-s.width/2,i.y-10-s.height/2+b+3);if(Math.floor(i.t*3)%5===0){r(i.x+5,i.y-14+b,3,1,'#fff');r(i.x+6,i.y-15+b,1,3,'#fff')}}
  else if(i.type==='potion'){shade(i.x,i.y+1,9);spr(POTION,i.x-4,i.y-11+b)}
  else if(i.type==='coin')spr(COIN,Math.round(i.x)-2,Math.round(i.y)-4);
  else{r(i.x-2,i.y-4,4,4,P.k);r(i.x-1,i.y-5,2,6,P.k);r(i.x-1,i.y-4,2,4,'#6cc0ee');r(i.x-1,i.y-3,1,1,P.w)}
}
function drawMob(m){
  const x=Math.round(m.x),y=Math.round(m.y),fl=m.fl>0?1:0;shade(x,y,m.z>3?9:13,2);
  if(m.kind==='slime'){if(!m.hop&&m.t<.14)pic(MOB.flat[fl],x-8,y-9);else pic(MOB.slime[fl],x-7,y-11-m.z)}
  else{const j=m.aimT>0?(Math.floor(time*24)%2?1:-1):0;pic(MOB.shroom[fl],x-7+j,y-13-(Math.floor(m.a/5)%2?1:0));if(m.aimT>0){r(x-1,y-23,3,5,P.k);r(x,y-22,1,2,P.r);r(x,y-19,1,1,P.r)}}
}
function draw(){
  c=main;c.setTransform(SC,0,0,SC,0,0);c.imageSmoothingEnabled=false;c.globalAlpha=1;
  const sx=shake>.5?snap(rnd(-shake,shake)*.6):0,sy=shake>.5?snap(rnd(-shake,shake)*.6):0;
  offX=cam.x-VW/2;offY=cam.y-VH/2;cam.ox=snap(offX);cam.oy=snap(offY);
  r(0,0,VW,VH,'#1c1824');
  c.save();c.translate(-cam.ox+sx,-cam.oy+sy);
  c.drawImage(ground,0,0);
  {const x=47.5*T,y=10.5*T;r(x-12,y-8,24,16,P.k);r(x-10,y-6,20,12,room===2?'#8a5a3a':'#57404a');for(let i=0;i<4;i++){r(x-10+i*3,y-6+i*3,20-i*3,3,['#a27a78','#7c5a5e','#57404a','#2b2233'][i])}
    if(room===2){c.globalAlpha=.25+.15*Math.sin(time*4);disc(x,y,15,P.y);c.globalAlpha=1}}
  for(const m of marks){const q=Math.floor(m.t*10)%2;const R=Math.round(3+(1-m.t)*5);r(m.x-R,m.y,R*2+1,1,q?P.r:P.y);r(m.x,m.y-R,1,R*2+1,q?P.r:P.y);r(m.x-2,m.y-2,5,5,q?P.r:P.y);r(m.x-1,m.y-1,3,3,P.k)}
  const L=[];
  for(const p of props)L.push([p.y+p.h,()=>{
    if(p.kind==='tree'){shade(p.x+8,p.y+8,18);pic(TREE,p.x-4,p.y-27)}
    else if(p.kind==='crate'){r(p.x,p.y+12,16,2,'rgba(28,24,36,.32)');pic(CRATE[p.fl>0?1:0],p.x,p.y-6)}
    else drawFire(p)}]);
  for(const g of gates)L.push([10*T,()=>spikes(g)]);
  for(const i of items)L.push([i.y,()=>sub(i.x,i.y,()=>drawItem({...i,x:Math.round(i.x),y:Math.round(i.y)}))]);
  for(const m of mobs)L.push([m.y,()=>sub(m.x,m.y,()=>drawMob(m))]);
  for(const l of leaves)L.push([l.z>0?l.y:l.y-6,()=>drawLeaf(l)]);
  for(const h of heroes()){
    for(const g of h.ghosts)L.push([g.y,()=>{c.globalAlpha=g.t*1.5;pic(GHOST[g.f][g.flip?1:0],g.x-10+(g.flip?1:0),g.y-23);c.globalAlpha=1}]);
    L.push([h.y+.1,()=>sub(h.x,h.y,()=>drawHero(h))]);
  }
  L.sort((a,b)=>a[0]-b[0]).forEach(q=>q[1]());
  for(const q of shots)sub(q.x,q.y,()=>{
    const s={...q,x:Math.round(q.x),y:Math.round(q.y)};
    if(s.foe){r(s.x-3,s.y-2,6,4,P.k);r(s.x-2,s.y-3,4,6,P.k);r(s.x-2,s.y-2,4,4,'#e85aa0');r(s.x-1,s.y-1,2,2,'#ffd5ea')}
    else{r(s.x-s.vx*.02-1,s.y-s.vy*.02-1,2,2,s.col[0]);r(s.x-2,s.y-1,4,2,P.k);r(s.x-1,s.y-2,2,4,P.k);r(s.x-1,s.y-1,2,2,s.col[1])}
  });
  gusts.forEach(drawGust);
  for(const p of parts){c.fillStyle=p.c;c.fillRect(sx_(p.x),sy_(p.y),p.z,p.z)}
  for(const q of rings){const R=Math.round(10+q.t*190);for(let a=0;a<TAU;a+=1/R)r(q.x+Math.cos(a)*R,q.y-6+Math.sin(a)*R*.8,2,2,a%.4<.2?P.y:P.w)}
  for(const n of nums)sub(n.x,n.y,()=>text(n.s,Math.round(n.x),Math.round(n.y),n.col));
  for(const h of others)if(h.name)text(h.name,h.x,h.y-31,CLOAKS[h.look][0]);
  const it=phase==='play'&&H&&H.state==='ok'&&near();
  if(it){text(WEAPONS[it.id].name,it.x,it.y-31,P.y);text(touch?'Tap grab':'E to grab',it.x,it.y-24)}
  c.restore();offX=offY=0;
  hud(it);
}
function bar(x,y,w,v,m,col,hi){r(x,y,w,7,P.k);r(x+1,y+1,w-2,5,'#2b2233');const q=Math.round((w-2)*v/m);if(q>0){r(x+1,y+1,q,5,col);r(x+1,y+1,q,1,hi)}}
function hud(it){
  if(phase==='menu'||!H)return;const u=ui();
  r(4,4,74,39,P.k);r(5,5,72,37,'#7c5a5e');r(6,6,70,35,'#57404a');
  for(let i=0;i<MAX.hp;i++)spr(HEART,9+i*11,9,false,i<H.hp?null:{r:'#3a2b36',R:'#2b2233',w:'#3a2b36'});
  spr(SHIELD,9,20);bar(19,20,54,H.sh,MAX.sh,P.g,P.w);
  spr(GEM,9,30);bar(19,30,54,H.en,MAX.en,'#4a8ae0','#a8e0ff');text(Math.floor(H.en),46,31);
  if(!H.second){r(66,9,7,8,P.k);r(67,10,5,6,'#2b2233')}else{r(66,9,7,8,P.k);r(67,10,5,6,P.y);r(69,11,1,4,P.k);r(68,12,3,1,P.k);r(67,13,1,1,P.k);r(71,13,1,1,P.k)}
  spr(COIN,VW-54,8);text(H.coins||0,VW-46+(String(H.coins||0).length*2),8);
  others.forEach((h,i)=>{const y=47+i*11;text(h.name,5,y,CLOAKS[h.look][0],false);if(h.state==='poof')text('Down',9+h.name.length*4,y,P.r,false);else for(let k=0;k<MAX.hp;k++){r(8+h.name.length*4+k*5,y,5,5,P.k);r(9+h.name.length*4+k*5,y+1,3,3,k<h.hp?P.r:'#3a2b36')}});
  const[px,py]=u.pause;r(px,py,16,14,P.k);r(px+1,py+1,14,12,'#7c5a5e');r(px+4,py+4,3,6,'#f7ead2');r(px+9,py+4,3,6,'#f7ead2');
  const[sx,sy]=u.slots;
  for(let i=0;i<2;i++){const x=sx+i*33,on=i===H.cur;r(x,sy,32,21,P.k);r(x+1,sy+1,30,19,on?P.y:'#7c5a5e');r(x+2,sy+2,28,17,'#57404a');
    if(H.slots[i]){const s=WEAPONS[H.slots[i]].pic;pic(s,x+16-s.width/2,sy+10.5-s.height/2)}else text('-',x+16,sy+8,'#a27a78')}
  { /* ability button: fills up from the bottom while it recharges */
    const[x,y]=u.skill,R=touch?14:11,full=1-clamp(H.acd/CHARACTERS[H.who].ability.cd,0,1),ok=full>=1;
    const ring=(q,f,lo=-q)=>{for(let j=Math.max(-q,lo);j<=q;j++){const h=Math.floor(Math.sqrt(q*q-j*j+.5));r(x-h,y+j,h*2+1,1,f)}};
    ring(R,P.k);ring(R-1,H.ready>0?'#ffffff':ok?'#8fe0f8':'#7c5a5e');ring(R-3,'#2b2233');
    if(full>0)ring(R-3,ok?'#226b6b':'#33505a',Math.round((R-3)*(1-2*full)));
    c.globalAlpha=ok?1:.55;spr(CHARACTERS[H.who].ability.icon,x-5,y-3);c.globalAlpha=1;
    if(!touch)text('Shift',x+27,y-2);
  }
  if(touch){
    const pad=(x,y,R,a,f)=>{c.globalAlpha=a;disc(Math.round(x),Math.round(y),R,f);c.globalAlpha=1};
    const s=stick?[stick.x,stick.y]:u.stick;pad(s[0],s[1],23,.22,'#f7ead2');
    let kx=0,ky=0;if(stick){const d=Math.hypot(stick.dx,stick.dy)||1,q=Math.min(d,17);kx=stick.dx/d*q;ky=stick.dy/d*q}pad(s[0]+kx,s[1]+ky,9,.6,'#f7ead2');
    const f=u.fire;pad(f[0],f[1],22,fire?.45:.25,'#d8672e');let ax=0,ay=0;if(fire){const d=Math.hypot(fire.dx,fire.dy)||1,q=Math.min(d,12);ax=fire.dx/d*q;ay=fire.dy/d*q}
    const s2=W().pic;c.globalAlpha=.95;pic(s2,f[0]+ax-s2.width/2,f[1]+ay-s2.height/2);c.globalAlpha=1;
    if(it){pad(u.grab[0],u.grab[1],14,.9,P.k);pad(u.grab[0],u.grab[1],12,1,P.y);text('Grab',u.grab[0]+1,u.grab[1]-2)}
  }else if(mouse.on&&phase==='play'){const x=mouse.x,y=mouse.y;[[-5,0,3,1],[3,0,3,1],[0,-5,1,3],[0,3,1,3]].forEach(([a,b,w,h])=>{r(x+a-1,y+b-1,w+2,h+2,P.k)});[[-5,0,3,1],[3,0,3,1],[0,-5,1,3],[0,3,1,3]].forEach(([a,b,w,h])=>r(x+a,y+b,w,h,P.w))}
  if(msg)text(msg.s,VW/2,Math.round(VH*.24),P.y);
}
/* ---------- pointer and keys ---------- */
const at=e=>{const b=cv.getBoundingClientRect();return[(e.clientX-b.left)/b.width*VW,(e.clientY-b.top)/b.height*VH]};
const inBox=(x,y,a,b,w,h)=>x>=a&&x<=a+w&&y>=b&&y<=b+h;
cv.addEventListener('pointerdown',e=>{
  e.preventDefault();cv.focus({preventScroll:true});touch=e.pointerType!=='mouse';
  if(phase!=='play'||!H)return;const[x,y]=at(e),u=ui();try{cv.setPointerCapture(e.pointerId)}catch{}
  if(inBox(x,y,u.pause[0]-6,0,30,26))return pause();
  if(inBox(x,y,u.slots[0]-2,u.slots[1]-3,70,27))return tap(B.swap);
  if(Math.hypot(x-u.skill[0],y-u.skill[1])<(touch?17:12))return tap(B.dash);
  if(!touch){mouse={x,y,on:true,down:e.button===0};if(e.button===2)tap(B.swap);return}
  if(near()&&Math.hypot(x-u.grab[0],y-u.grab[1])<18)return tap(B.grab);
  if(x<VW*.5){if(!stick)stick={id:e.pointerId,x:clamp(x,26,VW),y:clamp(y,26,VH-26),dx:0,dy:0}}
  else if(!fire)fire={id:e.pointerId,x,y,dx:0,dy:0};
});
cv.addEventListener('pointermove',e=>{
  const[x,y]=at(e);
  if(e.pointerType==='mouse'){touch=false;mouse.x=x;mouse.y=y;mouse.on=true;return}
  for(const s of[stick,fire])if(s&&s.id===e.pointerId){s.dx=x-s.x;s.dy=y-s.y}
});
const lift=e=>{if(e.pointerType==='mouse')mouse.down=false;if(stick&&stick.id===e.pointerId)stick=null;if(fire&&fire.id===e.pointerId)fire=null};
cv.addEventListener('pointerup',lift);cv.addEventListener('pointercancel',lift);
cv.addEventListener('contextmenu',e=>e.preventDefault());
const letGo=()=>{keys.clear();stick=fire=null;mouse.down=false};
addEventListener('keydown',e=>{
  if(e.target.tagName==='INPUT')return;
  if(e.code==='Escape'||e.code==='KeyP'){if(phase==='play')pause();else if(phase==='pause')resume();return}
  if(phase!=='play')return;
  if(/^(Arrow|Space)/.test(e.code))e.preventDefault();
  if(/^(Arrow|Key[WASDJ])/.test(e.code))touch=false;
  if(e.repeat)return;
  if(e.code==='KeyE'||e.code==='KeyF')tap(B.grab);else if(e.code==='KeyQ')tap(B.swap);else if(/^Shift/.test(e.code)||e.code==='KeyK')tap(B.dash);
  else if(e.code==='Digit1'||e.code==='Digit2'){if(me&&me.cur!==+e.code.slice(-1)-1)tap(B.swap)}
  else keys.add(e.code);
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',()=>{letGo();if(phase==='play'&&party?.solo)pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&phase==='play'&&party?.solo)pause()});


/* ---------- menus ---------- */
const el=(tag,o={},...kids)=>{const n=Object.assign(document.createElement(tag),o);n.append(...kids);return n};
const help=()=>touch?[['Move','Drag on the left side'],['Attack','Hold the right side. It aims for you, or drag to aim'],['Dash','Tap the blue button. Nothing can hurt you while dashing'],['Swap','Tap the weapon boxes'],['Pick up','Stand by a weapon, tap Grab']]:[['Move','WASD or arrow keys'],['Attack','Hold left click or Space'],['Dash','Shift or K. Nothing can hurt you while dashing'],['Swap','Q or right click'],['Pick up','E'],['Menu','P']];
/* on small screens the controls get their own page, so the buttons always fit */
const small=()=>innerWidth<500||innerHeight<520;
let again=null,wasSmall=small(); /* again = redraws the open menu when the phone is turned */
const controls=()=>small()?null:pairs(help());
const howTo=back=>small()?btn('How to play',()=>{show('How to play',pairs(help()),row(btn('Back',back,1)));again=null}):null;
const pairs=l=>el('dl',{},...l.flatMap(([a,b])=>[el('dt',{textContent:a}),el('dd',{textContent:b})]));
const btn=(textContent,onclick,go)=>el('button',{type:'button',textContent,onclick,className:go?'go':''});
let warn=null,fps=0,ping=null;
const speed=()=>fps&&ping!==null?para(`Running at ${fps} frames a second${Net.preview?'':`, ${ping} ms to the server and back`}.`):null;
function show(title,...kids){
  letGo();again=null;warn=el('p',{className:'warn',hidden:true});warn.setAttribute('role','alert');
  $('box').replaceChildren(el('h1',{textContent:title}),...kids.filter(Boolean),warn);$('menu').hidden=false;
  $('menu').scrollTop=0;$('box').querySelector(touch?'button':'input,button')?.focus({preventScroll:true}); /* no surprise keyboard on phones */
}
const complain=s=>{if(warn&&!$('menu').hidden){warn.textContent=s;warn.hidden=!s}else say(s,3)};
const hide=()=>{$('menu').hidden=true;cv.focus({preventScroll:true})};
const row=(...b)=>el('div',{className:'bt'},...b.filter(Boolean));
const para=s=>el('p',{textContent:s});
const clockText=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
function signIn(note){
  phase='menu';
  const name=el('input',{name:'username',autocomplete:'username',maxLength:16,required:true,autocapitalize:'none',spellcheck:false}),pw=el('input',{type:'password',name:'password',autocomplete:'current-password',maxLength:128,required:true});
  let busy=false;
  const go=async path=>{
    if(busy)return;if(!name.value.trim()||!pw.value)return complain('Enter a name and a password.');
    busy=true;complain('');
    try{user=(await api(path,{name:name.value,password:pw.value})).user;pw.value='';net.open()}catch(e){complain(e.message)}finally{busy=false}
  };
  const f=el('form',{className:'auth',onsubmit:e=>{e.preventDefault();go('login')}},el('label',{},'Name',name),el('label',{},'Password (8+ characters)',pw),row(el('button',{type:'submit',className:'go',textContent:'Log in'}),btn('Create account',()=>go('register'))));
  show('Ruin & Dagger',para('Log in to play alone or with up to three friends.'),f);if(note)complain(note);
}
function lobby(note){
  phase='menu';live=false;party=null;me=H=null;others=[];mobs=[];shots=[];items=[];marks=[];msg=null;
  cam.x=ROOM.x0+11*T;cam.y=ROOM.y0+8*T;
  const code=el('input',{maxLength:5,autocomplete:'off',autocapitalize:'characters',spellcheck:false,placeholder:'ABCDE'});code.setAttribute('aria-label','Party code');
  const s=stats||{runs:0,wins:0,coins:0,kills:0};
  if(Net.preview)show('Ruin & Dagger',para('Test version. It runs on this device, solo only, and nothing is saved.'),row(btn('Play',()=>net.send({t:'solo'}),1),howTo(lobby)),controls());
  else show('Ruin & Dagger',para(`Welcome, ${user.name}. Runs ${s.runs}, cleared ${s.wins}, kills ${s.kills}, coins ${s.coins}${s.best!=null?', best time '+clockText(s.best):''}.`),
    row(btn('Play alone',()=>net.send({t:'solo'}),1),btn('Start a party',()=>net.send({t:'create'}))),
    el('form',{className:'join',onsubmit:e=>{e.preventDefault();net.send({t:'join',code:code.value})}},code,el('button',{type:'submit',textContent:'Join party'})),
    controls(),row(howTo(lobby),btn('Log out',async()=>{try{await api('logout',{})}catch{}net.close();user=null;signIn()})));
  again=lobby;if(note)complain(note);
}
function pause(){
  phase='pause';if(party?.solo)net.send({t:'pause',on:true});
  show(party?.solo?'Paused':'Menu',party&&!party.solo&&partyNote(),controls(),speed(),row(btn('Keep playing',resume,1),party?.solo&&btn('Restart',()=>net.send({t:'restart'})),btn('Leave run',()=>net.send({t:'leave'})),howTo(pause),...(Net.preview?[btn('Refill everything',()=>{net.cheat('refill');resume()}),btn('Down to one heart',()=>{net.cheat('low');resume()})]:[])));
  again=pause;
}
const partyNote=()=>el('p',{},'Party code ',el('strong',{textContent:party.code}),`. Playing: ${party.members.map(m=>m.name+(m.on?'':' (away)')).join(', ')}. The game keeps going while this is open.`);
function resume(){phase='play';if(party?.solo)net.send({t:'pause',on:false});hide()}
function finished(o){
  phase='over';if(o.stats)stats=o.stats;const got=`${o.coins} ${o.coins===1?'coin':'coins'}`;
  show(o.result==='win'?'Room clear':'Knocked out',para(o.result==='win'?`You made it out with ${got} and ${o.hp||0} of ${MAX.hp} hearts. The next floor would start here.`:`You collected ${got}. In the full game you would wake up back at camp.`),
    row(btn('Play again',()=>net.send({t:'restart'}),1),btn('Leave run',()=>net.send({t:'leave'}))));
}
function begin(){
  me=H=null;pending=[];outbox=[];press=0;acc=0;snaps=[];clock=0;others=[];mobs=[];shots=[];items=[];seenItems=new Map();marks=[];parts=[];nums=[];leaves=[];gusts=[];rings=[];guesses=[];shoves=[];crateGuess=[];flash=new Map();gone=new Map();struck=new Set();
  gates=makeGates();props=makeProps();room=0;live=true;phase='play';hide();
  if(party?.solo)net.send({t:'pause',on:false});else if(party)say('Party code '+party.code,5);
}

/* ---------- connection ---------- */
const net=new Net({
  hello(m){user=m.user;stats=m.stats;lobby()},
  room(m){const old=party;party=m;if(live&&old&&!m.solo&&m.members.length!==old.members.length)say(m.members.length>old.members.length?m.members.at(-1).name+' joined':'A player left')},
  start:begin,s:onSnap,over:finished,
  lobby(m){stats=m.stats;lobby(m.m)},
  err(m){complain(m.m)},
  pong(m){ping=Math.max(0,Math.round(performance.now()-m.n))},
  lost(){if(!user)return;phase='menu';live=false;show('Reconnecting',para('The connection dropped. Your place is held for a minute.'))},
  moved(){live=false;phase='menu';show('Open somewhere else',para('This account started playing in another tab or device.'),row(btn('Play here',()=>net.open(),1)))},
  out(){user=null;live=false;signIn('Please log in again.')},
});


/* ---------- loop ---------- */
let last=0,frames=0,since=0;
setInterval(()=>{if(live&&phase==='play')net.send({t:'ping',n:Math.round(performance.now())})},2000);
function loop(t){
  requestAnimationFrame(loop);
  const dt=Math.min(.1,(t-last)/1000||0);last=t;
  if(phase==='play'){frames++;if(t-since>1000){if(t-since<2000)fps=Math.round(frames*1000/(t-since));since=t;frames=0}}
  if(!(phase==='pause'&&party?.solo)){if(phase==='menu')time+=dt;else update(dt);camera(dt)}
  draw();
}
const fit=()=>{size();if(small()!==wasSmall){wasSmall=small();again?.()}};
addEventListener('resize',fit);visualViewport?.addEventListener('resize',fit);size();cam.x=ROOM.x0+11*T;cam.y=ROOM.y0+8*T;
requestAnimationFrame(loop);
try{user=(await api('me')).user;if(user)net.open();else signIn()}catch(e){signIn(e.message)}
