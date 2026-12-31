/* All pictures: characters, mobs, bosses, scenery and icons */
import { INK, P, c, disc, flashOf, mk, outlined, pic, pline, r, setOf, spr, sprite, sx_, sy_, tint } from '/draw.js';
import { INKS, MOBPIC } from '/mobart.js';
import { TAU } from '/shared/state.js';
import { WEAPONS } from '/shared/weapons.js';

/* ---------- characters ---------- */
const FACE=[".khhhsshhsshk.",".khhssssssshk.",".khssksssks"+"hk.",".khssksssks"+"hk.",".kksssssssskk."];
const CLOAK=["..kkTTyyTTkk..",".kTttttttttTk.",".kTttttttttTk.","kTttttttttttTk","kTtttTttTtttTk","kTtttTttTtttTk","kTttTtttttTtTk","kkTTTkTTTkTTkk"];
/* head: rows end just above the cloak. pal: colours. back/front: extra bits */
const LOOKS={
  rogue:{head:["...kk....kk...", "..khHk.kkhk.kk", "..khhhkhHhkkhk", "kkkhHhhhhhhhhk", "khhhhHhhohhhk.", ".khHhhhhhhHhkk", "khhhohhhohhhhk", "kkhohsshhsshkk", "khhhsssssshhok", ".khsskssskshk.", "kkhsskssskshk.", ".kksssssssskk."],pal:{h:'#c4602a',H:'#f2a83e',o:'#8a3a1c'}},
  assassin:{head:["....kkkkkk....","..kkddddddkk..",".kddDDddddddk.",".kdDddddddddk.",".kddddddddddk.",".kddkkkkkkkdk.",".kdkssssssskk.",".kdkskssskskk.",".kdkrrrrrrrkk.",".kkdrrrrrrrkk."],pal:{t:'#3f3a58',T:'#2b2740',y:'#d8404a',s:'#e8c0a0'},back:(s,p)=>{r(2+s,21,5,2,p.r||P.r);r(0+s,22,4,2,p.R||P.R)}},
  engineer:{head:["....kkkkkk....","..kkooooookk..",".kooOOooooook.",".kGuuGGuuGGok.","kkkkkkkkkkkkkk",".khhhsshhsshk.",".khhssssssshk.",".khssksssks"+"hk.",".khhksssks"+"hhk.",".kkhhhhhhhhkk."],pal:{h:'#6a452e',H:'#8a5a3a',o:'#e07b2e',O:'#f8b860',t:'#5b7fa6',T:'#40597a',y:'#f0c750'}},
  wizard:{head:[".........kk...","........kppk..",".......kpppk..","......kppppk..",".....kpppppk..","....kppvvpppk.","...kpppppppppk","..kyyyyyyyyyyk","kkppppppppppkk",".khhhsshhsshk.",".khhssssssshk.",".khssksssks"+"hk.",".khssksssks"+"hk.",".kksssssssskk."],pal:{h:'#b9c8ff',H:'#e6ecff',s:'#b67a52',S:'#8f5a3a',p:'#7b4fd0',v:'#a98af0',t:'#5a3fa8',T:'#40297e',y:'#8fe0f8'},front:p=>{r(6,20,2,5,INK);r(7,19,1,5,p.h);r(18,20,2,5,INK);r(18,19,1,5,p.h)}},
  priest:{head:["....yyyyyy....","...y......y...","....kkkkkk....","..kkwwwwwwkk..",".kwwwwwwwwwwk.",".kwwwwyywwwwk.",".kwyyyyyyyywk.",".kwhhsshhsswk.",".kwhsssssshwk.",".kwsskssskswk.",".kwsskssskswk.",".kwksssssskwk."],pal:{h:'#5a3527',H:'#7a4a37',s:'#f6d3b3',w:'#fbf6e6',t:'#f3ead0',T:'#cdbb8a',y:'#f0c750'}},
  keeper:{head:["....kkkkkk....","..kkEEEEEEkk..",".kEEeeEEEEEEk.","kkkkkkkkkkkkkk",".kbbbbbbbbbbk.",".kbkkkbkkkbbk.",".kbkukkkukbbk.",".kbkkkbkkkbbk.",".kbbbNNNNNbbk.",".kknnnnnnnnkk."],pal:{t:'#7a3b4a',T:'#5a2836',y:'#f0c750',b:'#a87448',N:'#5f3f2b'}}
};
/* skins: other colours, and sometimes something to wear. On: drawn on top, Behind: drawn first */
const crown=(x,y)=>{r(x-1,y-1,9,5,INK);r(x,y+1,7,2,'#f0c04a');r(x,y,1,1,'#ffe88a');r(x+3,y,1,1,'#ffe88a');r(x+6,y,1,1,'#ffe88a')};
const SKINART={
  rogue:[,{pal:{h:'#e8f4ff',H:'#ffffff',o:'#a8c4e0',t:'#4a8ac0',T:'#2f5f90',y:'#c4f0ff'},on:()=>{r(6,19,14,3,INK);r(7,20,12,1,'#ffffff')}},{pal:{h:'#3e3a4c',H:'#ff8a28',o:'#c83a20',t:'#3a3040',T:'#251e2c',y:'#ff8a28'},on:()=>{r(8,9,1,2,'#ffd850');r(12,8,1,2,'#ffd850');r(16,9,1,2,'#ffd850')}},{pal:{h:'#6a4a2c',H:'#8a6a3a',o:'#4a3220',t:'#4f7a3a',T:'#35562a',y:'#a8d878'},on:()=>crown(10,7)}],
  assassin:[,{pal:{d:'#7a1e34',D:'#a83a4a',t:'#4a1a2a',T:'#33121e',y:'#f0c04a',r:'#2b2233',R:'#1f1828'}},{pal:{d:'#d8e0ec',D:'#ffffff',t:'#aab8cc',T:'#8494ac',y:'#5cb8f0',r:'#5cb8f0',R:'#2f6fc0'}},{pal:{d:'#2b2740',D:'#40365e',t:'#a8741e',T:'#7a5214',y:'#ffe88a',r:'#f0c04a',R:'#a8741e'},on:()=>{r(12,12,2,2,'#ffe88a')}}],
  engineer:[,{pal:{o:'#2f8f8a',O:'#8fe0d0',h:'#e8d0a0',H:'#fff0c8',t:'#c89a4a',T:'#94702e',y:'#8fe0f8'}},{pal:{o:'#3e3a4c',O:'#6c6880',u:'#ff8a28',h:'#2a2440',t:'#7a1e34',T:'#5a1626',y:'#ff8a28'}},{pal:{o:'#a8741e',O:'#ffe88a',u:'#c4f0ff',h:'#d8d8e0',H:'#ffffff',t:'#4d5068',T:'#38325e',y:'#f0c04a'},on:()=>{r(17,24,3,3,INK);r(18,25,1,1,'#ffe88a')}}],
  wizard:[,{pal:{p:'#3c8746',v:'#86d058',t:'#5a3524',T:'#42261a',y:'#dba566',h:'#c83a20',H:'#ff8a28',s:'#f0c49a',S:'#cf9a70'},on:()=>{r(15,13,2,2,'#ffd850')}},{pal:{p:'#c83a20',v:'#ff8a28',t:'#7a1e34',T:'#5a1626',y:'#ffd850',h:'#ffd850',H:'#fffbe0'}},{pal:{p:'#2a2a5a',v:'#5a5aa8',t:'#22224a',T:'#1a1a38',y:'#ffe88a',h:'#ffffff',H:'#ffffff'},on:()=>{r(15,9,1,1,'#ffe88a');r(12,13,1,1,'#ffffff');r(18,14,1,1,'#ffe88a')}}],
  priest:[,{pal:{w:'#f8c8d8',t:'#e08aa8',T:'#b86484',y:'#fff0c8'}},{pal:{w:'#9ab0e0',t:'#4a5a9a',T:'#36427a',y:'#e8f0fa',s:'#e8d0c0'}},{pal:{w:'#4d5068',t:'#38325e',T:'#2a2440',y:'#86d058',s:'#d8d8c8',S:'#a8a890',h:'#d8d8d8'}}]
};
const HW=26,HH=34; /* frame size; feet at (13,31) */
const CYC=[[4,0],[1,0],[-2,0],[-4,1],[-1,2],[3,1]],BOB=[0,-1,0,0,-1,0],SWAY=[0,-1,-2,-2,-1,0];
function leg(hx,hy,gy,dx,lift,far){
  const m=new Map(),cl=far?'#5f3f2b':P.b,bt=far?'#33211a':'#4a3020',ax=hx+dx,ay=gy-1-lift,kx=hx+dx/2+(lift?1:0),ky=(hy+ay)/2;
  const tr=(x0,y0,x1,y1)=>{for(let i=0;i<=8;i++){const x=Math.round(x0+(x1-x0)*i/8),y=Math.round(y0+(y1-y0)*i/8);m.set(x+','+y,cl);m.set((x+1)+','+y,cl)}};
  tr(hx,hy,kx,ky);tr(kx,ky,ax,ay);for(let i=0;i<3;i++)m.set((ax+i)+','+(ay+1),bt);
  const p=[...m].map(([k,f])=>[...k.split(',').map(Number),f]);
  p.forEach(([x,y])=>{r(x-1,y,3,1,INK);r(x,y-1,1,3,INK)});p.forEach(([x,y,f])=>r(x,y,1,1,f));
}
const still=(x,y,far)=>{r(x,y,4,6,INK);r(x+3,y+3,2,3,INK);r(x+1,y,2,4,far?'#5f3f2b':P.b);r(x+1,y+4,3,1,far?'#33211a':'#4a3020')};
function bodyFrame(L,f,b){
  return mk(HW,HH,()=>{
    const X=6,Y=10;
    if(L.back){c.save();c.translate(0,b);L.back(f<0?0:SWAY[f],{...P,...L.pal});c.restore()}
    if(f<0){still(X+3,Y+16,true);still(X+7,Y+16,false)}
    else{const g=(f+3)%6;leg(X+5,Y+14+b,Y+20,CYC[g][0],CYC[g][1],true);leg(X+6,Y+14+b,Y+20,CYC[f][0],CYC[f][1],false)}
    CLOAK.forEach((row,j)=>spr([row],X+(f<0||j<4?0:j<6?Math.round(SWAY[f]/2):SWAY[f]),Y+10+b+j,L.pal));
    if(L.front){c.save();c.translate(0,b);L.front({...P,...L.pal});c.restore()}
    spr(L.head,X,Y+10+b-L.head.length,L.pal);if(L.on){c.save();c.translate(0,b);L.on();c.restore()}
  })}
const kneelFrame=(L,d)=>mk(HW,HH,()=>{spr(CLOAK,6,24,L.pal);spr(L.head,7,24+d-L.head.length,L.pal);
  const s=(L.pal.s||P.s),y=24+d-3;r(12,y,1,2,s);r(16,y,1,2,s);r(11,y+1,3,1,INK);r(15,y+1,3,1,INK)});
/* every character in every skin, made the first time it is seen */
const FRAMES={};
export function frames(who,skin=0){const k=who+skin;if(FRAMES[k])return FRAMES[k];const o=LOOKS[who],q=SKINART[who]?.[skin],L=q?{...o,pal:{...o.pal,...q.pal},on:q.on}:o;
  return FRAMES[k]={walk:CYC.map((_,f)=>setOf(bodyFrame(L,f,BOB[f]))),idle:[0,1].map(b=>setOf(bodyFrame(L,-1,b))),kneel:[0,1,2].map(d=>setOf(kneelFrame(L,d)))}}
export const GHOSTS={blue:frames('rogue').walk.map(p=>p[0].map(q=>tint(q,'#8fe0f8'))),black:frames('assassin').walk.map(p=>p[0].map(q=>tint(q,'#1a1622'))),violet:frames('assassin').walk.map(p=>p[0].map(q=>tint(q,'#4b3a7a')))};

/* ---------- mobs ---------- */
const DUMMY=["....kkkkkk....","...kOOOOOOk...","..kOOkOOkOOk..","..kOOOOOOOOk..","..kOOkkkkOOk..","...kOOOOOOk...","kkkkkbbbbkkkkk","kOOObbbbbbOOOk","kkkkbrrrrbkkkk","...kbrwwrbk...","...kbrwwrbk...","...kbrrrrbk...","...kbbbbbbk...","....kkbbkk....","......bb......",".....kbbk.....","...kkbbbbkk...","...kkkkkkkk..."];
/* the second picture is made from the first: jumpers are squashed, wings and fins drop */
const paint=(a,m)=>outlined(a[0].length+2,a.length+2,()=>a.forEach((row,j)=>{for(let i=0;i<row.length;i++){const f=m[row[i]];if(f)r(i+1,j+1,1,1,f)}}));
const squash=s=>mk(s.width+2,s.height-2,()=>{const h=s.height;let y=0;for(let j=0;j<h;j++)if(j!==Math.floor(h*.35)&&j!==Math.floor(h*.6)){c.drawImage(s,0,j,Math.ceil(s.width/2),1,0,y,Math.ceil(s.width/2),1);c.drawImage(s,Math.floor(s.width/2),j,Math.ceil(s.width/2),1,Math.floor(s.width/2)+2,y,Math.ceil(s.width/2),1);c.drawImage(s,Math.floor(s.width/2),j,1,1,Math.floor(s.width/2),y,1,1);c.drawImage(s,Math.floor(s.width/2),j,1,1,Math.floor(s.width/2)+1,y,1,1);y++}});
const flap=s=>mk(s.width,s.height+3,()=>{for(let i=0;i<s.width;i++){const d=Math.abs(i-(s.width-1)/2)/(s.width/2);c.drawImage(s,i,0,1,s.height,i,d>.75?3:d>.5?2:d>.32?1:0,1,s.height)}});
const MART={};
export function mobArt(kind,M){if(MART[kind])return MART[kind];const s=kind==='dummy'?sprite(DUMMY):paint(MOBPIC[kind],INKS);
  return MART[kind]=[setOf(s),M.ai==='hop'?setOf(squash(s)):M.ai==='swoop'||kind==='imp'?setOf(flap(s)):null]}
export const CROWN=outlined(11,8,()=>{r(1,4,9,3,'#f0c04a');r(1,2,1,2,'#f0c04a');r(5,1,1,3,'#ffe88a');r(9,2,1,2,'#f0c04a');r(3,3,1,1,'#f0c04a');r(7,3,1,1,'#f0c04a');r(5,5,1,1,'#cc3a46')});

/* ---------- bosses: right-facing pictures, feet at the bottom middle ---------- */
export const BOSSART={
  rustroot:setOf(outlined(46,48,()=>{
    r(15,22,16,22,'#7a5236');r(13,40,20,5,'#6a452e');r(9,43,8,3,'#5f3f2b');r(29,43,8,3,'#5f3f2b');r(17,24,2,16,'#8f6443');r(27,26,2,14,'#5f3f2b');r(22,34,1,9,'#5f3f2b');
    r(6,24,9,4,'#7a5236');r(4,20,4,8,'#7a5236');r(2,17,3,5,'#6a452e');r(7,16,2,5,'#6a452e');r(31,24,9,4,'#6a452e');r(38,20,4,8,'#6a452e');r(41,17,3,5,'#5f3f2b');r(37,16,2,5,'#5f3f2b');
    disc(14,14,9,'#b8472a');disc(32,14,9,'#b8472a');disc(23,10,10,'#d8672e');disc(19,8,5,'#f0953e');disc(30,11,4,'#d8672e');r(12,9,3,2,'#f0953e');r(35,15,4,2,'#8f3320');r(18,18,10,3,'#b8472a');
    r(17,27,5,4,INK);r(25,27,5,4,INK);r(19,28,2,2,'#f0c750');r(27,28,2,2,'#f0c750');r(16,25,6,1,'#5f3f2b');r(25,25,6,1,'#5f3f2b');r(18,34,11,4,INK);r(19,34,2,2,P.n);r(23,34,2,2,P.n);r(26,36,2,2,P.n)})),
  gloop:setOf(outlined(48,42,()=>{
    for(let y=0;y<30;y++){const t=(29-y)/30,h=Math.round(22*Math.sqrt(1-t*t));r(24-h,11+y,h*2,1,y>23?'#3da650':'#5fd068')}
    r(12,18,8,3,'#d8ffd0');r(9,21,4,5,'#d8ffd0');r(34,30,3,3,'#8fe88f');r(38,26,2,2,'#8fe88f');r(9,33,3,3,'#8fe88f');
    r(15,25,5,6,INK);r(28,25,5,6,INK);r(16,26,2,2,'#fff');r(29,26,2,2,'#fff');r(18,34,12,3,INK);r(20,34,2,2,'#fff');r(26,34,2,2,'#fff');
    r(14,6,20,6,'#f0c750');r(14,2,3,5,'#f0c750');r(22,0,4,7,'#f0c750');r(31,2,3,5,'#f0c750');r(14,10,20,2,'#b8862c');r(18,7,2,2,'#d8404a');r(23,6,2,3,'#3f86d0');r(28,7,2,2,'#d8404a')})),
  warden:setOf(outlined(50,46,()=>{
    const a='#5f9fd0',b='#8fd0f0',d='#3f6fa6',l='#d5f2ff';
    r(15,16,20,16,a);r(15,16,20,3,b);r(17,30,16,6,d);r(3,14,12,10,a);r(3,14,12,3,b);r(35,14,12,10,a);r(35,14,12,3,b);r(4,24,9,13,d);r(4,24,3,11,a);r(37,24,9,13,d);r(37,24,3,11,a);r(3,35,11,6,a);r(36,35,11,6,a);
    r(17,36,6,8,d);r(27,36,6,8,d);r(16,41,8,3,a);r(26,41,8,3,a);r(18,5,14,12,b);r(18,5,14,3,l);r(20,10,4,3,INK);r(27,10,4,3,INK);r(21,11,2,1,'#ff6a6a');r(28,11,2,1,'#ff6a6a');r(20,1,3,5,l);r(25,0,3,6,l);r(30,2,2,4,l);
    r(5,8,3,7,l);r(10,10,3,5,l);r(38,8,3,7,l);r(43,10,3,5,l);r(22,21,6,6,INK);r(23,22,4,4,'#fff');r(18,20,3,1,l);r(29,27,4,1,l)})),
  prism:setOf(outlined(50,48,()=>{
    const v='#b06af0',V='#7a3fc0',l='#e6c8ff',q='#6fe0f0';
    [[5,8,1],[40,8,-1]].forEach(([x,y,s])=>{for(let i=0;i<14;i++)r(x+(s>0?i>>2:-(i>>2)),y+i,6-(i>>2),1,i<3?l:v)});
    [[1,26],[44,26]].forEach(([x,y])=>{r(x,y,4,9,q);r(x+1,y-2,2,13,q);r(x+1,y,1,7,'#fff')});
    for(let y=0;y<32;y++){const h=y<12?3+y:Math.max(1,15-Math.floor((y-12)*.75));r(25-h,10+y,h,1,y<10?l:v);r(25,10+y,h,1,V)}
    r(19,20,4,4,INK);r(27,20,4,4,INK);r(20,21,2,2,'#fff6c8');r(28,21,2,2,'#fff6c8');r(23,27,5,2,INK);
    r(17,8,3,6,'#f0c750');r(24,3,3,9,'#f0c750');r(31,8,3,6,'#f0c750');r(17,12,17,3,'#f0c750');r(24,5,2,2,'#fff')})),
  guardian:setOf(outlined(52,48,()=>{
    const a='#8d95a8',l='#c9d0de',d='#565d70',o='#f28a3a';
    [[6,3,1],[43,3,-1]].forEach(([x,y,q])=>{r(x,y,3,7,o);r(x+(q>0?1:-1),y+5,5-(q<0?1:0),4,'#d8672e');r(x+(q>0?4:-6),y+7,6,4,'#b8472a')});
    r(16,4,20,16,a);r(16,4,20,3,l);r(16,17,20,3,d);r(18,9,16,6,INK);r(20,10,4,3,'#f0c750');r(28,10,4,3,'#f0c750');r(25,4,2,13,d);
    r(12,20,28,16,a);r(12,20,28,3,l);r(12,33,28,4,d);r(20,24,12,9,INK);r(21,25,10,7,'#c23f22');r(23,26,6,5,o);r(25,27,2,3,'#fff0a0');
    r(2,17,11,9,a);r(2,17,11,3,l);r(39,17,11,9,a);r(39,17,11,3,l);r(3,26,8,10,d);r(41,26,8,10,d);r(1,34,12,8,a);r(1,34,12,2,l);r(39,34,12,8,a);r(39,34,12,2,l);r(3,40,8,1,o);r(41,40,8,1,o);
    r(16,37,8,7,d);r(28,37,8,7,d);r(14,42,11,4,a);r(27,42,11,4,a)})),
  baron:setOf(outlined(48,50,()=>{
    for(let y=0;y<26;y++){const h=9+Math.floor(y*.42);r(24-h,22+y,h*2,1,y%6===5?'#2c2140':'#43325f')}
    for(let i=0;i<6;i++)r(5+i*7,46,4,3,'#43325f');
    r(18,24,12,14,'#2c2140');for(let i=0;i<4;i++)r(19,25+i*3,10,1,P.n);r(23,24,2,12,P.n);
    r(5,24,9,4,P.n);r(3,26,4,7,P.n);r(34,24,9,4,P.n);r(41,26,4,7,P.n);
    disc(24,13,9,P.n);r(18,19,12,4,P.n);r(18,11,5,5,INK);r(26,11,5,5,INK);r(20,12,2,2,'#7cff9a');r(28,12,2,2,'#7cff9a');r(23,17,2,2,INK);for(let i=0;i<5;i++)r(19+i*2+(i>2?1:0),21,1,2,INK);
    r(13,4,22,3,'#6a3a96');r(16,0,16,5,'#8a50c0');r(16,3,16,1,'#f0c750');r(38,19,2,28,P.b);r(28,16,12,3,P.g);r(25,18,6,3,P.g);r(24,21,3,3,P.w)}))
};

/* ---------- scenery ---------- */
const TREES={};
export const treeArt=(a,b,h,tr='#6a452e')=>TREES[a]||(TREES[a]=mk(26,37,()=>{r(9,23,6,12,INK);r(10,23,4,11,tr);disc(8,17,8,INK);disc(17,17,8,INK);disc(12,10,10,INK);disc(8,17,7,a);disc(17,17,7,a);disc(12,10,9,b);disc(10,8,5,h);r(17,14,3,2,h);r(5,17,3,1,h)}));
export const PINE=outlined(24,38,()=>{r(10,29,4,7,'#6a452e');[[11,4],[8,12],[5,20]].forEach(([w,y],i)=>{for(let j=0;j<11;j++){const h=Math.max(1,Math.floor(j*(3+i*1.8)/5)+1);r(12-h,y+j-2,h*2,1,j<4?'#e6f6fd':'#3f7f8f')}})});
export const DEADTREE=outlined(28,36,()=>{r(12,14,4,20,'#4b4256');r(10,31,8,3,'#4b4256');pline(13,16,5,7,'#4b4256',2);pline(6,9,3,4,'#4b4256',2);pline(15,18,23,9,'#4b4256',2);pline(21,11,22,4,'#4b4256',2);pline(14,14,13,3,'#4b4256',2)});
const CRYS=(a,b)=>outlined(20,26,()=>{[[7,2,6,21],[1,10,5,13],[14,8,5,15]].forEach(([x,y,w,h])=>{r(x,y+2,w,h-2,a);r(x+1,y,w-2,3,a);r(x,y+2,2,h-3,b);r(x+1,y+1,w-3,1,b)})});
export const CRYSP=CRYS('#a562d8','#e0b0f8'),CRYSB=CRYS('#3fa8c0','#a8f0f0'),ICEROCK=CRYS('#6cc0ee','#e6f6fd');
const PILLAR=(a,b,d)=>outlined(18,32,()=>{r(1,1,16,6,a);r(1,1,16,2,b);r(3,7,12,18,a);r(3,7,3,18,b);r(12,7,3,18,d);r(1,25,16,6,a);r(1,29,16,2,d)});
const PILLARS={};export const pillar=t=>PILLARS[t.c]||(PILLARS[t.c]=PILLAR(t.c,t.cl,t.cd));
export const GRAVE=outlined(16,20,()=>{r(2,4,12,15,'#7a7f94');r(4,2,8,2,'#7a7f94');r(2,4,3,15,'#9aa0b6');r(6,7,5,1,'#4b4f60');r(8,5,1,7,'#4b4f60');r(1,17,14,2,'#5fa06a')});
export const ANVIL=outlined(20,18,()=>{r(1,3,18,5,'#666e80');r(1,3,18,2,'#a3abbc');r(6,8,8,4,'#4b5262');r(3,12,14,5,'#666e80')});
const crateArt=(a,b,d)=>setOf(mk(16,18,()=>{r(0,0,16,18,INK);r(1,1,14,10,a);r(2,2,12,8,b);for(let i=0;i<8;i++)r(3+i,2+i,3,1,a);r(1,12,14,5,d);r(1,14,14,1,P.B)}));
export const CRATE=crateArt('#b87f4c','#96623a','#6a452e');
export const BARREL=setOf(outlined(16,20,()=>{r(2,2,12,16,'#c23f3a');r(2,2,3,16,'#e86a5a');r(11,2,3,16,'#8f2434');r(1,5,14,2,'#666e80');r(1,13,14,2,'#666e80');r(6,8,4,4,'#f0c750');r(7,9,2,2,INK)}));
const CHUNK=(a,b,d,l)=>setOf(outlined(40,34,()=>{disc(19,20,12,a);r(6,20,28,12,a);r(3,25,34,7,d);disc(13,17,7,b);disc(27,19,7,a);r(11,11,5,3,l);r(8,18,3,3,l);r(24,14,4,3,l);r(18,22,5,2,b);r(29,23,4,2,b);r(12,27,5,2,a);[[17,8],[30,17],[21,17]].forEach(([x,y])=>r(x,y,2,2,l))}));
export const GOLDCHUNK=CHUNK('#e0a82e','#f0c750','#a8741e','#fff6b0'),ENCHUNK=CHUNK('#3f86d0','#6cc0ee','#2a5a9c','#e6fbff');
const chest=m=>[mk(18,15,()=>spr(["...kkkkkkkkkkkk...","..kbbbbbbbbbbbbk..",".kbbbbbbbbbbbbbbk.",".kbbbbbbbbbbbbbbk.",".kyyyyyykkyyyyyyk.",".kkkkkkkyykkkkkkk.",".kbbbbbbkkbbbbbbk.",".kbbbbbbbbbbbbbbk.",".kbbbbbbbbbbbbbbk.",".kBBBBBBBBBBBBBBk.",".kkkkkkkkkkkkkkkk."],0,3,m)),
  mk(18,15,()=>spr(["..kkkkkkkkkkkkkk..",".kbbbbbbbbbbbbbbk.",".kBBBBBBBBBBBBBBk.",".kkkkkkkkkkkkkkkk.",".kmmmmmmmmmmmmmmk.",".kmmmmmmmmmmmmmmk.",".kyyyyyyyyyyyyyyk.",".kkkkkkkkkkkkkkkk.",".kbbbbbbyybbbbbbk.",".kbbbbbbbbbbbbbbk.",".kbbbbbbbbbbbbbbk.",".kBBBBBBBBBBBBBBk.",".kkkkkkkkkkkkkkkk."],0,1,m))];
/* one look for each kind of chest */
export const CHESTART=[chest(),chest({b:'#5b7fa6',B:'#40597a'}),chest({b:'#6a4a9a',B:'#4a3272'}),chest({b:'#a83244',B:'#7a1e34',y:'#ffe88a'}),chest({b:'#3a8f86',B:'#2a6660'})];

/* ---------- little icons ---------- */
export const HEART=sprite([".kk.kk.","krrkrrk","kwrrrrk","krrrrRk",".krrRk.","..kRk..","...k..."]);
export const SHIELDI=sprite(["kkkkkkk","kwwkggk","kwwkggk","kwwkggk",".kwkgk.","..kgk..","...k..."]);
export const GEM=sprite(["..kkk..",".kuuuk.","kuwuuuk","kuuuUUk",".kuUUk.","..kUk..","...k..."]);
const coin=(y,Z,Y)=>outlined(8,8,()=>spr(["..yy..",".yZZy.","yZyyYy","yZyyYy",".yyYy.","..YY.."],1,1,{y,Z,Y}));
export const COINS=[null,coin('#c87a42','#eab07a','#8f4f26'),coin('#a8b0c0','#f2f2ee','#6c7488'),coin('#f0c04a','#ffe88a','#a8741e')],COIN=COINS[3]; /* bronze, silver, gold */
export const CASH=sprite(["kkkkkkkkkkk","kEEEEEEEEEk","kEeeeweeeEk","kEeewwweeEk","kEeeeweeeEk","kEEEEEEEEEk","kkkkkkkkkkk"],{e:'#8fd88a',E:'#3c8746',w:'#e8ffe0'});
export const PARTART={
  iron:sprite(["..kkkk...",".k3322k..","k332222kk","k322k2211k".slice(0,9),"k22k.k11k","k22kk111k",".k21111k.","..kkkkk.."],INKS),
  bone:sprite([".kk...kk.","k66k.k66k","k666k666k",".k66666k.","..k655k..",".k66555k.","k65kkk55k","k55k.k55k",".kk...kk."],{...INKS,k:INK}),
  gear:sprite(["...kkk...",".kkyZykk.","kyyyyyyYk",".kyykyyk.","kZyk.kyYk",".kyykYYk.","kyyyyYYYk",".kkyYYkk.","...kkk..."],{...INKS,k:INK}),
  crystal:sprite(["...kk....","..kwCk...",".kwCAk.kk",".kCCAkkCk",".kCAAkCAk",".kCAakCAk",".kAAakAak","..kAakak.","...kkkk.."],{...INKS,k:INK}),
  core:sprite(["..kkkkk..",".kRrrrRk.","kRrooorRk","kroHHHork","kroHPHork","kroHHHork","kRrooorRk",".kRrrrRk.","..kkkkk.."],{...INKS,k:INK})
};
const potion=(a,b)=>sprite(["...kkk...","...kbk...","..kkkkk..","...kwk...","..kwaak..",".kwaaaak.","kwaaaaaak","kaaaaaaAk","kaaaaaAAk",".kAAAAAk.","..kkkkk.."],{a,A:b});
export const HPOT=potion('#d8404a','#8f2434'),EPOT=potion('#4aa0f0','#2a5a9c');
export const BADGE=sprite(["..k..",".kyk.","kyyyk","kkykk",".kyk.",".kkk."]);
export const ABICON={
  leaf:sprite(["....kk.....","...kgGk.kk.",".kkkGGkkGgk","kgGkkkkGGk.","kGGk.k.kkk.",".kkk.kkkGk.",".kGGkkkkGgk","kgGkkGGk.kk","kkk.kGgk...",".....kk...."],{...INKS,k:INK}),
  veil:sprite(["...kkkkk...","..kxSSSxk..",".kxSSSSSxk.",".kSkkSkkSk.",".kSkrSkrSk.",".kSSSSSSSk.",".kxSSSSSxk.",".kSxSxSxSk.",".kk.k.k.kk."],{...INKS,k:INK}),
  rockets:sprite([".......kkk.","......krrk.",".....k99rk.","..kkk999k..",".krr899k...",".k99r8k.kk.","kk99k.kkrrk","oHkk..k99rk","Ho...k899k.","....oHkkk.."],{...INKS,k:INK}),
  wave:sprite(["....kkk....","..kkyyykk..",".kyykkkyyk.",".kykZZZkyk.","kyykZPZkyyk",".kykZZZkyk.",".kyykkkyyk.","..kkyyykk..","....kkk...."],{...INKS,k:INK}),
  nova:sprite(["....kWk....",".kk.kWk.kk.",".kWkkWkkWk.","..kWWWWWk..","kkkWwwwWkkk","WWWWwwwWWWW","kkkWwwwWkkk","..kWWWWWk..",".kWkkWkkWk.",".kk.kWk.kk.","....kWk...."],{...INKS,k:INK}),
  dash:sprite(["kk...kk....","kukk.kukk..","kuuukkuuuk.",".kuuukkuuuk","kuuukkuuuk.","kukk.kukk..","kk...kk...."]),
  rush:sprite([".........kk","........kwk","..DD...kwgk",".....kkwgk.","DDD.kwwgk..",".....kgk...","..DD.krk...","....krk....","....kk....."]),
  turret:sprite(["...kkkk....","..kggggkkkk","..kgrgGggGk","..kGGGGkkkk","...kkkk....","..kykkyk...",".kyk..kyk..",".kk....kk.."]),
  chain:sprite(["....kkkk...","...kyyk....","..kyyk.....",".kyyykkk...","kkkyyyyk...","..kyyyk....","..kyyk.....",".kyyk......",".kkk......."]),
  circle:sprite(["...kkkkk...",".kkyyyyykk.","kyykkykkyyk","kykyyyyykyk","kyykyyykyyk","kykyyyyykyk","kyykkykkyyk",".kkyyyyykk.","...kkkkk..."])
};
export const TURRET=setOf(outlined(24,24,()=>{r(5,19,4,4,'#8a5a3a');r(15,19,4,4,'#8a5a3a');r(7,15,10,5,'#666e80');r(6,6,12,10,'#a3abbc');r(6,6,12,3,'#d5dae4');r(15,8,8,4,'#666e80');r(20,7,3,6,'#4b5262');r(9,9,4,4,'#d8404a');r(10,10,1,1,'#fff');r(8,3,2,3,'#f0c750')}));

/* ---------- weapons: one picture each, turned as a whole. It is flipped over when it points left, so it never hangs upside down ---------- */
const WPIC={};
const weaponPic=id=>WPIC[id]||(WPIC[id]=paint(WEAPONS[id].a.map(q=>q.padEnd(WEAPONS[id].len0,'.')),INKS));
export function drawRot(id,x,y,ang,flip,glow=0){const w=WEAPONS[id],k=weaponPic(id);c.save();c.translate(sx_(x)+.5,sy_(y)+.5);c.rotate(ang);if(flip)c.scale(1,-1);c.drawImage(k,-w.g[0]-1.5,-w.g[1]-1.5);
  if(glow){c.globalAlpha*=glow;c.drawImage(WPIC[id+'*']||(WPIC[id+'*']=tint(k,'#ffffff')),-w.g[0]-1.5,-w.g[1]-1.5)}c.restore()}
/* for boxes, shelves and the ground: blades stand diagonally, the rest lie flat */
const ICON={};
export function icon(id){if(ICON[id])return ICON[id];const w=WEAPONS[id],s=weaponPic(id);if(w.t!=='melee'&&w.look!=='fly')return ICON[id]=s;
  const R=Math.ceil(Math.hypot(s.width,s.height)/2)+1,q=Math.SQRT1_2,cx=w.len0/2,cy=w.a.length/2;
  const k=outlined(R*2,R*2,()=>{for(let y=1;y<R*2-1;y++)for(let x=1;x<R*2-1;x++){const a=x+.5-R,b=y+.5-R,f=INKS[(w.a[Math.floor(cy+(a+b)*q)]||'')[Math.floor(cx+(a-b)*q)]];if(f)r(x,y,1,1,f)}}),d=k.getContext('2d').getImageData(0,0,R*2,R*2).data;let a=99,b=99,e=0,f=0;
  for(let j=0;j<R*2;j++)for(let i=0;i<R*2;i++)if(d[(j*R*2+i)*4+3]){a=Math.min(a,i);b=Math.min(b,j);e=Math.max(e,i);f=Math.max(f,j)}
  return ICON[id]=mk(e-a+1,f-b+1,()=>c.drawImage(k,-a,-b))}
/* one little picture for every buff */
const small={
  arrow:["....kk...","....k9k..","kkkkk99k.","k8888999k","kkkkk99k.","....k9k..","....kk..."],
  boot:["..kkkk...","..kbbk...","..kbbk...","..kbbkkk.",".kkbbbbbk","kckBBBBBk",".kkkkkkk."],up:["...kk....","..kGGk...",".kGGGGk..","kGGGGGGk.","kkkGGkkk.","..kGGk...","..kkkk..."],
  bounce:["k.......k","kk..k..kk","kok.k.kok",".kokkkok.","..kokok..","...kkk...","kkkkkkkkk"],dots:[".kk..kk..","kyyk.kyyk","kyyk.kyyk",".kkkkkk..",".kkyyk.kk","..kyykkyy","...kk.kyy"],
  boom:["k..kkk..k",".k.koHk.k".slice(0,9),"..koHHok.","kkoHPPHok","..koHHok.",".k.kok..k","k...k...."],fire:["....k....","...kok...","..kook.k.",".kooHokok",".koHHook.","koHPHHok.","koHPPHok.",".koHHok..","..kkkk..."],
  mirror:["..kkkk...",".kVWVVk..","kVWVVVVk.","kWVVVVwk.","kVVVVwVk.",".kVVwVk..","..kkkk...","...bb....","...bb...."],slow:["..kkkkk..",".k99999k.","k99k9999k","k99k9999k","k99kkk99k","k9999999k",".k99999k.","..kkkkk.."],
  skull:["..kkkkk..",".k66666k.","k6kk6kk6k","k6kk6kk6k","k6666666k",".kk6k6kk.","..k6k6k..","..kkkkk.."],eye:["..kkkkk..",".k99999k.","k99UUU99k","k9UUkUU9k","k99UUU99k",".k99999k.","..kkkkk.."],ring:["kyyyyyyyk","y.......y","y..kkk..y","y.k66rk.y".slice(0,9),"y..kkk..y","y.......y","kyyyyyyyk"]
};
const tiny=k=>small[k].map?small[k]=sprite(small[k],{...INKS,k:INK}):small[k];
const BUFFPIC={vital:HEART,armor:SHIELDI,cells:GEM,plate:SHIELDI,regen:'up',haste:'dagger',swift:'boot',focus:'eye',pierce:'arrow',bounce:'bounce',pellets:'dots',wide:'boom',draw:'shortbow',long:'spear',reflect:'mirror',burnup:'fire',steady:'boot',nova:'ring',calm:'slow',skill:ABICON.chain,friends:ABICON.turret,soul:'skull',leech:HEART,rich:COIN,bargain:CASH,potion:HPOT};
export function buffPic(b){const k=BUFFPIC[b];return typeof k!=='string'?k:small[k]?tiny(k):WEAPONS[k]?icon(k):tiny('up')}
