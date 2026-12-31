/* Drawing helpers, colours, font, sound and settings.
   Everything is drawn in "art pixels"; SC says how many screen pixels one art pixel covers. */
import { TAU, rnd } from '/shared/state.js';
export const $=i=>document.getElementById(i),cv=$('g'),mainCtx=cv.getContext('2d',{alpha:false});
export const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;

/* what the screen is doing. me: your hero as drawn. mine: the same hero one step ahead, as predicted. */
export const G={me:null,mine:null,phase:'menu',room:null,msg:null,banner:null,fade:0,fading:false,shake:0,user:null,party:null,stats:null,over:null,touch:matchMedia('(pointer: coarse)').matches,mouse:{x:0,y:0,on:false,down:false},stick:null,fire:null};
export const cam={x:0,y:0,fx:0,fy:0,lx:0,ly:0,ox:0,oy:0};

/* ---------- settings, kept in this browser only ---------- */
export const SET={vol:.4,shake:true,autoaim:true,nums:true,zoom:1,btn:1};
try{Object.assign(SET,JSON.parse(localStorage.getItem('ruin-dagger-settings')||'{}'))}catch{}
export const saveSet=()=>{try{localStorage.setItem('ruin-dagger-settings',JSON.stringify(SET))}catch{}};

/* ---------- drawing ---------- */
export let c=mainCtx,VW=320,VH=180,SC=3;
export const r=(x,y,w,h,f)=>{c.fillStyle=f;c.fillRect(Math.round(x),Math.round(y),w,h)};
export const mk=(w,h,fn)=>{const k=document.createElement('canvas');k.width=w;k.height=h;const o=c;c=k.getContext('2d',{willReadFrequently:true});c.imageSmoothingEnabled=false;fn&&fn();c=o;return k};
/* the part of the picture clear of notches and rounded corners: left, top, width, height */
export const SAFE={l:0,t:0,w:320,h:180};
export function size(){
  const box=$('scr').getBoundingClientRect(),d=window.devicePixelRatio||1,w=Math.max(200,box.width||innerWidth)*d,h=Math.max(200,box.height||innerHeight)*d,base=[165,195,235][SET.zoom]||195;
  /* big: screen pixels per art pixel. On very sharp screens the picture is drawn at a half or a third of that and enlarged exactly, which is much faster */
  let big=Math.max(1,Math.round(Math.min(w,h)/base)),k=1;if(w<h&&w/big<176)big=Math.max(1,Math.floor(w/176));
  if(big>=6){k=big>=9?3:2;big=Math.max(k*3,Math.round(big/k)*k);if(w<h&&w/big<176)big-=k}
  SC=big/k;VW=Math.ceil(w/big);VH=Math.ceil(h/big);cv.width=VW*SC;cv.height=VH*SC;cv.style.width=VW*big/d+'px';cv.style.height=VH*big/d+'px';
  const q=getComputedStyle($('safe')),pad=k=>Math.ceil((parseFloat(q['padding'+k])||0)*d/big),R=pad('Right'),B=Math.ceil(pad('Bottom')*.6);SAFE.l=pad('Left');SAFE.t=pad('Top');SAFE.w=Math.floor(w/big)-SAFE.l-R;SAFE.h=Math.floor(h/big)-SAFE.t-B}
export const snap=v=>Math.round(v*SC)/SC;
/* positions are rounded once, relative to the camera, so nothing trembles while the camera glides */
let offX=0,offY=0;
/* start a new picture. look: the art pixel at the top left */
export function begin(){c=mainCtx;c.setTransform(SC,0,0,SC,0,0);c.imageSmoothingEnabled=false;c.globalAlpha=1}
export function look(x,y){offX=x;offY=y}
export const sx_=v=>snap(v-offX)+snap(offX),sy_=v=>snap(v-offY)+snap(offY);
export const pic=(s,x,y)=>c.drawImage(s,sx_(x),sy_(y));
export const sub=(x,y,fn)=>{const dx=sx_(x)-Math.round(x),dy=sy_(y)-Math.round(y),a=offX,b=offY;c.save();c.translate(dx,dy);offX=offY=0;fn();offX=a;offY=b;c.restore()};
const flipped=s=>mk(s.width,s.height,()=>{c.scale(-1,1);c.drawImage(s,-s.width,0)});
export const tint=(s,f)=>mk(s.width,s.height,()=>{c.drawImage(s,0,0);c.globalCompositeOperation='source-in';c.fillStyle=f;c.fillRect(0,0,s.width,s.height)});
export const INK='#1a1622';
/* adds a one-pixel dark outline round whatever fn draws */
export const outlined=(w,h,fn)=>{
  const s=mk(w,h,fn),x=s.getContext('2d'),d=x.getImageData(0,0,w,h).data,on=(i,j)=>i>=0&&j>=0&&i<w&&j<h&&d[(j*w+i)*4+3]>40;
  x.fillStyle=INK;for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(!on(i,j)&&(on(i+1,j)||on(i-1,j)||on(i,j+1)||on(i,j-1)))x.fillRect(i,j,1,1);
  return s};
/* white "I was hit" version that keeps the dark outline */
export const flashOf=s=>{const k=mk(s.width,s.height,()=>c.drawImage(s,0,0)),x=k.getContext('2d'),m=x.getImageData(0,0,k.width,k.height),d=m.data;
  for(let i=0;i<d.length;i+=4)if(d[i+3]>40&&d[i]+d[i+1]+d[i+2]>120)d[i]=d[i+1]=d[i+2]=255;x.putImageData(m,0,0);return k};
/* a sprite set: [normal, flash] each with [right, left] */
export const setOf=s=>{const f=flashOf(s);return[[s,flipped(s)],[f,flipped(f)]]};
export const P={k:INK,s:'#f0c49a',S:'#cf9a70',h:'#f2c53d',H:'#fff09a',t:'#2f8f8a',T:'#226b6b',b:'#8a5a3a',B:'#5f3f2b',y:'#f0c750',Y:'#b8862c',e:'#5fd068',E:'#3da650',w:'#f4f4f0',g:'#a3abbc',G:'#666e80',u:'#8fe0f8',U:'#3f86d0',r:'#d8404a',R:'#8f2434',n:'#e6dfc8',N:'#b3a98a',o:'#f28a3a',O:'#f8b860',p:'#a562d8',Q:'#6a3a96',d:'#3a3550',D:'#575078',m:'#33303f',i:'#ff8ac0',c:'#39d0c0',v:'#d8c8ff'};
export const spr=(a,x,y,m)=>a.forEach((row,j)=>{for(let i=0;i<row.length;i++){const ch=row[i],f=(m&&m[ch])||P[ch];if(f)r(x+i,y+j,1,1,f)}});
export const sprite=(a,m)=>mk(Math.max(...a.map(q=>q.length)),a.length,()=>spr(a,0,0,m));
/* circles are painted once per size and colour, then reused */
const DISCS=new Map();
export const disc=(x,y,R,f)=>{x=Math.round(x);y=Math.round(y);R=Math.round(R);if(R<1)return;if(c!==mainCtx)return disc0(x,y,R,f);const k=f+R;let s=DISCS.get(k);if(!s){if(DISCS.size>300)DISCS.clear();s=mk(R*2+3,R*2+3,()=>disc0(R+1,R+1,R,f));DISCS.set(k,s)}c.drawImage(s,x-R-1,y-R-1)};
const disc0=(x,y,R,f)=>{for(let j=-R;j<=R;j++){const h=Math.floor(Math.sqrt(R*R+R*.9-j*j));r(x-h,y+j,h*2+1,1,f)}};
export const ringPx=(x,y,R,f,gap=0,off=0,sq=1)=>{if(R<1)return;c.fillStyle=f;const st=1/R;let i=0;for(let a=0;a<TAU;a+=st,i++)if(!gap||((i+off)%(gap*2)+gap*2)%(gap*2)<gap)c.fillRect(Math.round(x+Math.cos(a)*R),Math.round(y+Math.sin(a)*R*sq),1,1)};
export const pline=(x0,y0,x1,y1,f,w=1)=>{const n=Math.max(1,Math.ceil(Math.max(Math.abs(x1-x0),Math.abs(y1-y0))));c.fillStyle=f;const o=Math.floor(w/2);for(let i=0;i<=n;i++)c.fillRect(Math.round(x0+(x1-x0)*i/n)-o,Math.round(y0+(y1-y0)*i/n)-o,w,w)};

/* ---------- font: 5x7 with upper and lower case and a slashed zero, so letters and numbers don't look alike ---------- */
const FONT5=('0000000000 00005F0000 0007000700 147F147F14 242A7F2A12 2313086462 3649562050 0008070300 001C224100 0041221C00 2A1C7F1C2A 08083E0808 0040300000 0808080808 0000600000 00601C0300 3E5149453E 00427F4000 4261514946 2141454B31 1814127F10 2745454539 3C4A494930 0171090503 3649494936 064949291E 0000140000 0040340000 0008142241 1414141414 0041221408 0201510906 324979413E 7E1111117E 7F49494936 3E41414122 7F4141221C 7F49494941 7F09090901 3E41415132 7F0808087F 00417F4100 2040413F01 7F08142241 7F40404040 7F0204027F 7F0408107F 3E4141413E 7F09090906 3E4151215E 7F09192946 4649494931 01017F0101 3F4040403F 1F2040201F 7F2018207F 6314081463 0304780403 6151494543 00007F4141 0204081020 41417F0000 0402010204 4040404040 0001020400 2054545478 7F48444438 3844444420 384444487F 3854545418 087E090102 18A4A49C78 7F08040478 00447D4000 2040443D00 007F102844 00417F4000 7C04180478 7C08040478 3844444438 FC18242418 18242418FC 7C08040408 4854545420 043F444020 3C4040207C 1C2040201C 3C4030403C 4428102844 4C9090907C 4464544C44').split(' ');
export const GLY=FONT5.map((h,i)=>{let a=[];for(let k=0;k<5;k++)a.push(parseInt(h.substr(k*2,2),16));if(i===0)return[0,0,0];while(a.length>1&&!a[0])a.shift();while(a.length>1&&!a[a.length-1])a.pop();return a});
const LS=2; /* gap between letters */
export const textW=s=>{let w=-1;for(const ch of String(s))w+=(GLY[ch.charCodeAt(0)-32]||GLY[0]).length+LS;return w-LS+1};
const labels=new Map();
export function label(s,col){
  const key=col+s;let k=labels.get(key);if(k)return k;
  if(labels.size>500)labels.clear();
  const all=f=>{let x=1;for(const ch of s){const g=GLY[ch.charCodeAt(0)-32]||GLY[0];g.forEach((b,i)=>{for(let j=0;j<8;j++)if(b>>j&1)f(x+i,1+j)});x+=g.length+LS}};
  k=mk(textW(s)+2,10,()=>{all((x,y)=>r(x-1,y-1,3,3,INK));all((x,y)=>r(x,y,1,1,col))});
  labels.set(key,k);return k}
/* al: 0 centre, 1 left, 2 right. y is the top of the letters */
export function text(s,x,y,col='#f7ead2',al=0){if(s==='')return 0;const k=label(String(s),col);c.drawImage(k,Math.round(al===1?x-1:al===2?x-k.width+1:x-k.width/2),Math.round(y)-1);return k.width-2}

/* ---------- sound: small synth, no files ---------- */
let AC=null;const lastS={};
export function wakeSound(){if(!AC){try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch{}}if(AC&&AC.state==='suspended')AC.resume().catch(()=>{})}
const SND={shoot:[520,180,.07,'square',.18],heavy:[190,50,.2,'square',.3],swing:[420,160,.08,'triangle',.3],hit:[260,120,.05,'square',.16],boom:[120,30,.35,'noise',.5],hurt:[200,70,.2,'sawtooth',.3],coin:[900,1500,.07,'square',.12],pick:[500,1000,.12,'triangle',.3],zap:[1200,200,.12,'sawtooth',.16],dash:[300,900,.14,'noise',.22],door:[110,60,.18,'square',.25],heal:[600,1200,.25,'sine',.3],down:[400,60,.7,'sawtooth',.25],click:[700,500,.04,'square',.15],roar:[90,40,.6,'sawtooth',.4],clear:[520,1040,.35,'triangle',.35]};
export function play(n,mul=1){
  if(!AC||!SET.vol||AC.state!=='running')return;const t=AC.currentTime;if(t-(lastS[n]||0)<.045)return;lastS[n]=t;
  const[a,b,d,ty,v]=SND[n],g=AC.createGain();g.gain.setValueAtTime(v*SET.vol*mul*.5,t);g.gain.exponentialRampToValueAtTime(.0008,t+d);g.connect(AC.destination);
  if(ty==='noise'){const q=AC.createBuffer(1,Math.ceil(AC.sampleRate*d),AC.sampleRate),z=q.getChannelData(0);for(let i=0;i<z.length;i++)z[i]=Math.random()*2-1;const s=AC.createBufferSource(),f=AC.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(a*14,t);f.frequency.exponentialRampToValueAtTime(b*6,t+d);s.buffer=q;s.connect(f);f.connect(g);s.start(t)}
  else{const s=AC.createOscillator();s.type=ty;s.frequency.setValueAtTime(a*rnd(.95,1.05),t);s.frequency.exponentialRampToValueAtTime(b,t+d);s.connect(g);s.start(t);s.stop(t+d)}
}
