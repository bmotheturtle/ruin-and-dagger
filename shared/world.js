/* Themes, level layouts, rooms, scenery and the lobby */
import { L, TAU, W, free, jolt, later, pick, puff, ri, rnd, roll, say, setLevel, sfx, show, showTo, shuffle, tell, withSeed } from './state.js';
import { boom, nextLevel } from './step.js';
import { RAR, WEAPONS, rollWeapon } from './weapons.js';
import { CHARS, CIDS, newHero } from './heroes.js';
import { PARTS, has } from './meta.js';
import { addDummy } from './mobs.js';
import { count } from './heroes.js';
import { CHESTLVL, CHESTLVL2, GREENLVL, TRADELVL, XP, gain, lvl, thirsty } from './profile.js';
export const T=16,FL=1,WL=2,LQ=3; /* floor, wall, liquid (walkers can't cross, shots can) */
const TH=(n,v,f,fa,fl,c1,cl,cd,wf,g1,g2,a1,a2,w,more)=>({n,void:v,f,fa,fl,c:c1,cl,cd,wf,g1,g2,a1,a2,w,...more});
export const THEMES={
  courtyard:TH('Autumn Courtyard','#1c1824','#b9a184','#c6b094','#98806a','#7c5a5e','#a27a78','#57404a','#69494f','#8a8f4a','#a8ab5c','#d8672e','#f0953e',['#4f86a0','#8fc0d0','#35607a'],{big:'autumn',mobs:['mossling','stonecap','mossboar','gargoyle','sentry'],boss:'rustroot',fire:['#f28a3a','#f0c750'],glow:'255,190,90'}),
  garden:TH('Sunken Garden','#12201f','#7f9b6a','#8eab78','#667f58','#5f6f66','#8a9c8c','#3f4d48','#4c5b54','#4f8a4a','#7cba5c','#e8a0c0','#f4f0d0',['#3f8f86','#8fe0c8','#2c6660'],{big:'green',mobs:['frog','snapjaw','toadstool','potling','beetle'],boss:'gloop',fire:['#7cba5c','#e8ffb0'],glow:'190,255,140'}),
  frost:TH('Frozen Halls','#142236','#a9cbdc','#b9d8e6','#86aec4','#5f8fb4','#a6d4ee','#3c6486','#4a779a','#d5eef8','#ffffff','#e6f6fd','#7fb6d4',['#4a90c0','#c4ecff','#2f6a98'],{big:'pine',mobs:['frostling','wolf','spirit','yeti','icearcher'],boss:'warden',fire:['#4a8ae0','#a8e0ff'],glow:'150,210,255'}),
  crystal:TH('Crystal Cavern','#100e1c','#565380','#615e8e','#413f64','#3d3860','#665f96','#27233f','#322d52','#3c6f80','#5fb0b0','#d88af0','#8fe0e8',['#2a7f9c','#7fe0e8','#1c5674'],{big:'crystal',mobs:['crab','spinner','mole','gembat','relic'],boss:'prism',fire:['#a562d8','#f0c0ff'],glow:'200,140,255'}),
  forge:TH('Lava Forge','#1c1216','#6b4d48','#785852','#4f3635','#6b4640','#9a685a','#43292a','#55362f','#5a3d39','#4a302e','#f28a3a','#c23f22',['#e8561f','#f0c750','#a83214'],{big:'anvil',mobs:['magma','skullbomb','golem','imp','cannon'],boss:'guardian',fire:['#f28a3a','#fff0a0'],glow:'255,150,70'}),
  crypt:TH('Haunted Crypt','#0f0f1a','#5b5d72','#66687e','#45475a','#4b4a60','#77768f','#2f2e40','#3b3a4e','#4a7a5a','#6fae7c','#8fd0a0','#8a8ca6',['#3f7a58','#8fe0a0','#285440'],{big:'grave',mobs:['gloom','nightwing','boneguard','shade','bonehog','acolyte'],boss:'baron',fire:['#4fae6a','#c0ffd0'],glow:'140,255,170'}),
  lobby:TH('Camp','#1a1622','#a98a6a','#b69676','#8c7056','#6a4f5a','#94727a','#473543','#58414c','#7a3b4a','#94505e','#c8a884','#8c7056',['#3f86d0','#8fe0f8','#2a5a9c'],{big:'autumn',mobs:[],fire:['#f28a3a','#f0c750'],glow:'255,190,90'})
};
export const FLOORS=[['courtyard','garden'],['frost','crystal'],['forge','crypt']];
export const stageName=n=>(Math.floor(n/5)+1)+'-'+(n%5+1);
export const thash=(x,y,s=0)=>{let n=(x*374761393+y*668265263+s*982451653)|0;n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)%100};
export const cell=(x,y)=>x<0||y<0||x>=L.MW||y>=L.MH?0:L.grid[y*L.MW+x];

/* ---------- collisions. mode 0: walking, 1: shots, 2: flying ---------- */
export function blocked(x,y,hw,hh,mode=0){
  const x0=Math.floor((x-hw)/T),x1=Math.floor((x+hw-.01)/T),y0=Math.floor((y-hh)/T),y1=Math.floor((y+hh-.01)/T);
  for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
    const v=cell(i,j);if(v===0||v===WL||(v===LQ&&mode===0))return true;const k=j*L.MW+i,g=L.gg[k];if(g&&!g.open)return true;
    if(mode<2){const a=L.pg.get(k);if(a)for(const p of a)if(!p.gone&&x+hw>p.x&&x-hw<p.x+p.w&&y+hh>p.y&&y-hh<p.y+p.h&&!(mode===1&&p.low))return p}
  }
  return false}
export function moveBody(e,dx,dy,hw,hh,mode=0){
  let hit=false;const n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/3));
  if(blocked(e.x,e.y,hw,hh,mode)&&!e.stuck){const o=nudge(e.x,e.y,hw,hh,mode);if(o){e.x=o[0];e.y=o[1]}}
  for(let i=0;i<n;i++){if(!blocked(e.x+dx/n,e.y,hw,hh,mode))e.x+=dx/n;else hit=true;if(!blocked(e.x,e.y+dy/n,hw,hh,mode))e.y+=dy/n;else hit=true}
  return hit}
/* nearest free spot, for anything that ends up inside something solid */
export function nudge(x,y,hw,hh,mode=0){for(let R=2;R<70;R+=3)for(let a=0;a<TAU;a+=TAU/12)if(!blocked(x+Math.cos(a)*R,y+Math.sin(a)*R,hw,hh,mode))return[x+Math.cos(a)*R,y+Math.sin(a)*R];return null}
export const propsNear=(x,y,R)=>L.props.filter(p=>!p.gone&&p.x<x+R&&p.x+p.w>x-R&&p.y<y+R&&p.y+p.h>y-R);
function addProp(p){p.id=L.pid=(L.pid||0)+1;L.props.push(p);for(let j=Math.floor(p.y/T);j<=Math.floor((p.y+p.h-.01)/T);j++)for(let i=Math.floor(p.x/T);i<=Math.floor((p.x+p.w-.01)/T);i++){const k=j*L.MW+i;if(!L.pg.has(k))L.pg.set(k,[]);L.pg.get(k).push(p)}return p}
export function dropProp(p){p.gone=true;L.broken.push(p.id);L.props=L.props.filter(q=>q!==p);W.flows.clear()}

export const addItem=o=>{if(W.server)W.items.push({n:W.nid++,t:0,...o})};
/* coins are bronze, silver or gold, worth 1, 2 and 3. Deeper levels give better ones */
export function dropCoins(x,y,n){for(let i=0;i<n;i++){const q=roll(),v=q<.03+.022*L.n?3:q<.2+.05*L.n?2:1;addItem({type:'coin',v,x:x+rnd(-16,16),y:y+rnd(-6,14)})}}
/* weapon parts for the workshop. Cores only come from elites and bosses */
const PLAIN=Object.keys(PARTS).filter(p=>p!=='core');
export const dropPart=(x,y,p=pick(PLAIN))=>addItem({type:'part',p,x:x+rnd(-10,10),y:y+rnd(-2,10)});
const addThing=o=>{if(W.server)L.things.push(thing({tid:W.nid++,...o}))};
export function hitProp(p,d){
  if(!p||!p.hp||p.gone||W.mute)return;const x=p.x+p.w/2,y=p.y+p.h/2;show('prop',p.id);W.src={x,y};
  if(W.client)return; /* only the server breaks things */
  p.hp-=d;
  free(()=>{
    if(p.chunk){
      const gold=p.chunk==='gold',coin=()=>({type:gold?'coin':'energy',v:gold?roll()<.3+L.n*.04?3:2:4});p.acc=(p.acc||0)+d;
      while(p.acc>=5&&p.left>0){p.acc-=5;p.left--;addItem({...coin(),x:x+rnd(-20,20),y:y+rnd(8,18)})}
      if(p.hp<=0){dropProp(p);jolt(3);sfx('boom');puff(x,y-6,34,gold?['#f0c750','#fff6b0','#a8741e']:['#6cc0ee','#e6fbff','#2a5a9c'],130);for(let i=0;i<p.left+4;i++)addItem({...coin(),x:x+rnd(-22,22),y:y+rnd(-8,18)});say(gold?'Gold!':'Energy!',1.2)}
    }else if(p.kind==='crate'&&p.hp<=0){
      dropProp(p);puff(x,y-4,16,['#b87f4c','#96623a','#6a452e'],80);sfx('door');const q=roll();
      if(q<.34)for(let i=0;i<2;i++)addItem({type:'energy',v:4,x:x+rnd(-6,6),y:y+rnd(-3,5)});else if(q<.42)addItem({type:'hpot',x,y});else if(q<.5)addItem({type:'epot',x,y});else if(q<.6)dropCoins(x,y,1);else if(q<.615)dropPart(x,y);
    }else if(p.kind==='barrel'&&p.hp<=0){dropProp(p);later(.12,()=>{W.src={x,y};boom(x,y,34,8+L.n*1.5,null,{burn:2},'#f28a3a',true)})}
  })}

/* ---------- making a level ---------- */
function blankLevel(MW,MH,theme,kind,n,seed){
  setLevel({MW,MH,grid:new Uint8Array(MW*MH),gg:[],pg:new Map(),props:[],rooms:[],gates:[],things:[],broken:[],theme:THEMES[theme],tid:theme,kind,n,seed});W.flows.clear();return L}
const carve=(x0,y0,x1,y1,v=FL)=>{for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)L.grid[y*L.MW+x]=v};
function walls(){for(let y=0;y<L.MH;y++)for(let x=0;x<L.MW;x++)if(!cell(x,y)){let n=false;for(let j=-1;j<2&&!n;j++)for(let i=-1;i<2;i++){const v=cell(x+i,y+j);if(v===FL||v===LQ){n=true;break}}if(n)L.grid[y*L.MW+x]=WL}}
const CW=30,CH=23,DIRS=[[1,0],[-1,0],[0,1],[0,-1]];
const ROOMSIZE={start:[11,9],exit:[11,9],chest:[9,9],gold:[11,9],energy:[11,9],shop:[13,9],party:[13,11],boss:[25,17]};
export const fights=q=>q.type==='fight'||q.type==='elite';
/* people: how many players. With two or more, some levels have a room with a chest that needs all of them */
function planRooms(n,people=1){
  const boss=n%5===4,lvl=n%5,both=people>1&&!boss&&roll()<.3;
  for(let tries=0;tries<400;tries++){
    const map=new Map(),path=[],put=(x,y,type)=>{const o={gx:x,gy:y,type,doors:[]};map.set(x+','+y,o);return o},link=(a,b)=>{a.doors.push([b.gx-a.gx,b.gy-a.gy]);b.doors.push([a.gx-b.gx,a.gy-b.gy])};
    let cur=put(0,0,'start');path.push(cur);const types=boss?[...Array(ri(2,3)).fill('fight'),'boss']:[...Array(ri(2,3)+(n>=5?1:0)).fill('fight'),'exit'];let ok=true;
    for(const t of types){const d=shuffle([...DIRS]).find(([a,b])=>!map.has((cur.gx+a)+','+(cur.gy+b)));if(!d){ok=false;break}const o=put(cur.gx+d[0],cur.gy+d[1],t);link(cur,o);cur=o;path.push(o)}
    if(!ok)continue;
    const extra=[];if(boss){extra.push('shop',pick(['chest','energy','gold']));if(roll()<.5)extra.push('elite')}else{if(lvl===1||lvl===3||roll()<.18)extra.push('shop');const o=shuffle(['chest','gold','energy','chest']);extra.push(o[0]);if(roll()<.4)extra.push(o[1]===o[0]?'gold':o[1]);if(lvl>0&&roll()<.62)extra.push('elite');if(both)extra.push('party')} /* elite rooms are dead ends, so they are always optional */
    for(const t of extra){const spots=[];for(const a of path)if(a.type!=='exit'&&a.type!=='boss')for(const[dx,dy]of DIRS)if(!map.has((a.gx+dx)+','+(a.gy+dy)))spots.push([a,a.gx+dx,a.gy+dy]);if(!spots.length){ok=false;break}const[a,x,y]=pick(spots);link(a,put(x,y,t))}
    if(!ok)continue;
    const R=[...map.values()],x0=Math.min(...R.map(q=>q.gx)),y0=Math.min(...R.map(q=>q.gy)),w=Math.max(...R.map(q=>q.gx))-x0+1,h=Math.max(...R.map(q=>q.gy))-y0+1;
    if(w>4||h>4)continue;R.forEach(q=>{q.gx-=x0;q.gy-=y0});return{R,w,h}}
}
export const makeLevel=(n,themeId,seed,people=1)=>withSeed(seed,()=>{
  const plan=planRooms(n,people);blankLevel(plan.w*CW,plan.h*CH,themeId,'dungeon',n,seed);L.gw=plan.w;L.gh=plan.h;L.people=people;
  for(const q of plan.R){
    const[w,h]=ROOMSIZE[q.type]||[ri(7,11)*2+1,ri(5,8)*2+1],cx=q.gx*CW+CW/2,cy=q.gy*CH+(CH-1)/2;
    Object.assign(q,{w,h,cx,cy,x0:cx-(w-1)/2,y0:cy-(h-1)/2,x1:cx+(w-1)/2,y1:cy+(h-1)/2,state:0,seen:false,wave:0,wt:0,px:(cx+.5)*T,py:(cy+.5)*T});
    carve(q.x0,q.y0,q.x1,q.y1);
    if(fights(q)&&roll()<.55){const a=ri(1,3),b=ri(1,2);for(const[sx,sy]of[[0,0],[1,0],[0,1],[1,1]])carve(sx?q.x1-a+1:q.x0,sy?q.y1-b+1:q.y0,sx?q.x1:q.x0+a-1,sy?q.y1:q.y0+b-1,0)}
    L.rooms.push(q)}
  for(const q of L.rooms)for(const[dx,dy]of q.doors)if(dx>0||dy>0){const o=L.rooms.find(z=>z.gx===q.gx+dx&&z.gy===q.gy+dy);if(dx)carve(q.x1+1,q.cy-1,o.x0-1,q.cy+1);else carve(q.cx-1,q.y1+1,q.cx+1,o.y0-1)}
  for(const q of L.rooms)if(fights(q)&&roll()<.5)pools(q);
  walls();
  for(const q of L.rooms)if(fights(q)||q.type==='boss')for(const[dx,dy]of q.doors){
    const g={x:dx>0?q.x1+1:dx<0?q.x0-1:q.cx-1,y:dy>0?q.y1+1:dy<0?q.y0-1:q.cy-1,h:!!dy,open:true,t:0,room:q};L.gates.push(g);for(let i=0;i<3;i++)L.gg[(g.y+(g.h?0:i))*L.MW+g.x+(g.h?i:0)]=g}
  for(const q of L.rooms)furnish(q);
  const s=L.rooms.find(q=>q.type==='start');s.seen=true;return s});
function pools(q){
  const a=ri(1,2),b=1,qx=Math.floor((q.w-1)/4)+1,qy=Math.floor((q.h-1)/4)+1;
  if(roll()<.4&&q.w>17&&q.h>11){carve(q.cx-3,q.cy-1,q.cx+3,q.cy+1,LQ);carve(q.cx-2,q.cy-2,q.cx+2,q.cy+2,LQ);q.mid=true;return}
  if(q.w<17||q.h<13)return;
  for(const[sx,sy]of[[-1,-1],[1,-1],[-1,1],[1,1]]){const x=q.cx+sx*qx,y=q.cy+sy*qy;carve(x-a,y-b,x+a,y+b,LQ)}q.quad=true}
const isFree=(tx,ty,w=1,h=1)=>{for(let j=0;j<h;j++)for(let i=0;i<w;i++){if(cell(tx+i,ty+j)!==FL)return false;if((L.pg.get((ty+j)*L.MW+tx+i)||[]).length)return false}return true};
function place(kind,tx,ty){
  const x=tx*T,y=ty*T,t=L.theme;
  if(kind==='crate')return addProp({kind,x,y:y+4,w:16,h:12,hp:5+L.n*.8,fl:0,rot:0});
  if(kind==='barrel')return addProp({kind,x:x+1,y:y+4,w:14,h:11,hp:3,fl:0});
  if(kind==='fire')return addProp({kind,x:x+1,y:y+6,w:14,h:8});
  if(kind==='big'){const k=t.big;return addProp({kind:'big',look:k,x:x+(k==='anvil'?-1:1),y:y+7,w:k==='anvil'?18:14,h:8})}
  if(kind==='pillar')return addProp({kind,x:x-1,y:y+4,w:18,h:12})}
function furnish(q){
  const set=(k,x,y)=>{if(isFree(x,y)&&!(Math.abs(x-q.cx)<2&&(y<=q.y0+2||y>=q.y1-2||q.w<14))&&!(Math.abs(y-q.cy)<2&&(x<=q.x0+2||x>=q.x1-2)))return place(k,x,y)};
  if(fights(q)){
    const qx=Math.floor((q.w-1)/4)+1,qy=Math.floor((q.h-1)/4)+1,quad=(k,ox,oy)=>{for(const[sx,sy]of[[-1,-1],[1,-1],[-1,1],[1,1]])set(k,q.cx+sx*ox,q.cy+sy*oy)};
    if(!q.quad){const m=ri(0,3);if(m===0)quad('big',qx,qy);if(m===1)quad('pillar',qx,qy);if(m===2){quad('big',qx+1,qy);quad('fire',2,2)}if(m===3)quad('pillar',Math.max(3,qx-1),Math.max(2,qy-1))}else quad('fire',2,2);
    if(!q.mid&&roll()<.35)set(pick(['fire','pillar','big']),q.cx,q.cy);
    for(let i=ri(2,4);i>0;i--){const x=pick([q.x0+ri(0,2),q.x1-ri(0,2)]),y=pick([q.y0+ri(0,1),q.y1-ri(0,1)]);for(const[a,b]of shuffle([[0,0],[1,0],[0,1],[1,1],[-1,0]]).slice(0,ri(2,4)))set(roll()<.14?'barrel':'crate',x+a,y+b)}
  }else if(q.type==='boss'){for(const[a,b]of[[-9,-5],[9,-5],[-9,5],[9,5]])set('fire',q.cx+a,q.cy+b);for(const[a,b]of[[-6,-3],[6,-3],[-6,3],[6,3]])if(roll()<.6)set('pillar',q.cx+a,q.cy+b)}
  else if(q.type==='chest'){for(const[a,b]of[[-3,-3],[3,-3],[-3,3],[3,3]])set('fire',q.cx+a,q.cy+b);addChest(q.px,q.py,1)}
  else if(q.type==='party'){for(const[a,b]of[[-5,-4],[5,-4],[-5,4],[5,4]])set('fire',q.cx+a,q.cy+b);addPartyChest(q.px,q.py-10,Math.min(4,L.people))}
  else if(q.type==='gold'||q.type==='energy'){const g=q.type==='gold';addProp({kind:'chunk',chunk:q.type,x:q.px-17,y:q.py-8,w:34,h:18,hp:60+L.n*9,left:g?9:12,fl:0});for(const[a,b]of[[-4,-3],[4,-3],[-4,3],[4,3]])set('big',q.cx+a,q.cy+b)}
  else if(q.type==='shop'){
    addProp({kind:'counter',x:q.px-30,y:(q.y0+1)*T+12,w:60,h:10,low:true});L.keeper={x:q.px,y:(q.y0+1)*T+9};
    const n=L.n,used=[];for(let i=0;i<3;i++){const id=rollWeapon(n,.12+.015*n,used,SHOPLEAST[Math.min(4,Math.floor((n+i*2)/4))]);used.push(id);addItem({type:'weapon',id,fresh:true,price:Math.round(RAR[WEAPONS[id].rar].price*rnd(.85,1.15)*(1+n*.03)),x:q.px+(i-1)*42,y:q.py+18})}
    addItem({type:'hpot',price:8+n,x:q.px-66,y:q.py-8});addItem({type:'epot',price:6+n,x:q.px+66,y:q.py-8});set('fire',q.x0,q.y0);set('fire',q.x1,q.y0)}
  else{for(const[a,b]of[[-4,-3],[4,-3]])set('fire',q.cx+a,q.cy+b);for(const[a,b]of[[-4,3],[4,3]])if(roll()<.7)set('big',q.cx+a,q.cy+b);if(q.type==='exit')addPortal(q.px,q.py)}
}
/* the worst a shop may sell: better on every floor, and the last one on the shelf is always the best */
const SHOPLEAST=['common','uncommon','rare','epic','mythic'];
/* ---------- things you can use. kind decides the words here, the picture in the browser and the effect on the server ---------- */
/* chests: 0 after every fight, 1 in chest rooms, 2 after elite rooms, 3 from bosses, 4 opens only when everyone stands on a plate */
export const CHESTS=['Chest','Fine chest','Elite chest','Boss chest','Party chest'];
export const THINGS={chest:{r:26,label:'Chest',verb:'Open'},plate:{r:0},forge:{r:32,label:'Workshop',verb:'Craft'},portal:{r:24,verb:'Go'},table:{r:22,label:'Teleporter',verb:'Start'},rack:{r:30,label:'Weapon rack',verb:'Browse'},talk:{r:24,label:'New stock',verb:'Refresh'},hero:{r:24,verb:'Look'},board:{r:28,label:'Quest board',verb:'Read'},pets:{r:20,label:'Pets',verb:'Look'},stash:{r:28,label:'Weapon chest',verb:'Open'},can:{r:20,label:'Watering can',verb:'Take'},plant:{r:21,label:'Thirsty plant',verb:'Water'},seat:{r:19,label:'Chair',verb:'Sit'}};
export const thing=o=>({...THINGS[o.kind],...o,...(o.kind==='portal'?{label:L.n===14?'The way out':'To '+stageName(L.n+1)}:o.kind==='hero'?{label:CHARS[o.who].n}:o.kind==='chest'?{label:CHESTS[o.who||0],r:o.who===4?0:26}:{})});
export const addChest=(x,y,grade=0,from=null)=>addThing({kind:'chest',x,y:y+4,who:grade,from});
export const humans=()=>W.heroes.filter(h=>!h.bot);
/* the big chest and one plate for every player: two on its sides, the rest in front */
function addPartyChest(x,y,n){addChest(x,y,4);for(const[a,b]of[[-52,8],[52,8],[n>3?-24:0,48],[24,48]].slice(0,n))addThing({kind:'plate',x:x+a,y:y+b})}
/* server: a party chest opens when every player is on a plate at the same moment */
export function stepPlates(){
  const c=L.things.find(t=>t.kind==='chest'&&t.who===4&&!t.off);if(!c)return;const up=humans().filter(h=>h.state!=='poof'&&!h.away),P=L.things.filter(t=>t.kind==='plate');let on=0;
  for(const t of P){const was=t.off;t.off=up.some(h=>h.state==='ok'&&Math.hypot(h.x-t.x,(h.y-t.y)*1.2)<11);if(t.off)on++;if(t.off&&!was){W.src=t;sfx('door')}}
  if(up.length&&on>=Math.min(P.length,up.length))openChest(c)}
function openChest(t){
  for(const h of humans())count(h,'chest');const luck=W.heroes.some(h=>has(h,'lucky'))?.25:0;const g=t.who||0,n=L.n,people=Math.max(1,humans().length),held=()=>W.heroes.flatMap(q=>q.slots),out=[];t.off=true;W.src=t;sfx('door');sfx('clear');puff(t.x,t.y-8,20,['#f0c750','#f4f4f0'],90);
  if(g===0&&roll()<(luck?.45:.28))out.push(rollWeapon(n,luck,held())); /* the chance never changes, only how rare it is */
  if(g===1)for(let i=0;i<(people>2?2:1);i++)out.push(rollWeapon(n,.4+luck,[...held(),...out],'uncommon'));
  if(g===2&&roll()<.75)out.push(rollWeapon(n,.55+luck,held(),'rare'));
  if(g===3)for(let i=0;i<people;i++)out.push(roll()<.55?pick(t.from):rollWeapon(n,.6,[...held(),...out],'rare'));
  if(g===4)for(let i=0;i<people;i++)out.push(rollWeapon(n,.3+luck,[...held(),...out],'uncommon'));
  out.forEach((id,i)=>{addItem({type:'weapon',id,fresh:true,x:t.x+(i-(out.length-1)/2)*30,y:t.y+22});const q=WEAPONS[id].rar;if(q==='legendary'||q==='mythic'||q==='unique')say(RAR[q].n+' weapon!',2)});
  dropCoins(t.x,t.y+8,[ri(2,3),ri(4,6),ri(8,11),ri(9,13),ri(5,8)][g]);for(let i=[3,4,6,6,5][g];i>0;i--)addItem({type:'energy',v:5,x:t.x+rnd(-20,20),y:t.y+rnd(4,18)});
  for(let i=[roll()<.12?1:0,1,ri(1,3),2,1][g];i>0;i--)dropPart(t.x,t.y+8);if(g===3||g===2&&roll()<.35)dropPart(t.x,t.y+8,'core');
  if(roll()<(g?.4:.14))addItem({type:pick(['hpot','epot']),x:t.x-28,y:t.y+14})}
export const addPortal=(x,y)=>addThing({kind:'portal',x,y});
export function useThing(h,t){
  if(t.kind==='chest'){if(t.who!==4)openChest(t)}
  else if(t.kind==='portal')nextLevel();
  else if(t.kind==='table')showTo(h,'open','start');
  else if(t.kind==='rack')showTo(h,'open','rack');
  else if(t.kind==='talk'){ /* the trader swaps everything on the counter for something else */
    if(!h.acct||h.acct.cash<RESTOCK){tell(h,'New stock costs '+RESTOCK+' cash',1.8);return}
    h.acct.cash-=RESTOCK;W.items=W.items.filter(i=>i.bank==null);restock();stall();for(const i of W.items)if(i.bank!=null)puff(i.x,i.y-6,12,['#f0c750','#f4f4f0','#8fe0f8'],70);sfx('coin');sfx('clear');tell(h,'New stock!',1.6);W.changed?.(h)}
  else if(t.kind==='forge')showTo(h,'open','forge');
  else if(t.kind==='hero')showTo(h,'open','hero',t.who);
  else if(t.kind==='board')showTo(h,'open','board');
  else if(t.kind==='pets')showTo(h,'open','profile','pets');
  else if(t.kind==='can'){if(h.can)putCan(h);else{h.can=1;h.slots=[...h.slots,'watercan'];h.was=h.cur;h.cur=2;h.sw=-1;h.chg=0;tell(h,'Follow the arrows to dry plants',2.4)}sfx('pick')}
  else if(t.kind==='plant')water(h,t);
  else if(t.kind==='stash')freeWeapon(h,t);
  else if(t.kind==='seat'){if(W.heroes.some(q=>q!==h&&q.sit&&Math.hypot(q.x-t.x,q.y-t.y)<7)){tell(h,'Somebody is sitting there',1.4);return}
    Object.assign(h,{sit:t.who,x:t.x,y:t.y,vx:0,vy:0,kx:0,ky:0,sw:-1,chg:0,dash:0,rush:0,flip:t.who===2,aim:t.who===2?Math.PI:0});sfx('pick')}}
/* in camp, the can takes the place of your weapons until you put it back */
/* the can is carried besides your two weapons and never replaces one */
export function putCan(h){if(!h.can)return;h.can=0;h.slots=h.slots.slice(0,2);if(h.cur>1)h.cur=h.slots[h.was]?h.was:0;h.sw=-1;h.chg=0}
/* server, in camp: water from the can also counts when it is shot at a plant */
export function stepSplash(){for(const s of W.shots)if(s.wid==='watercan'&&s.own?.acct&&s.own.can)for(const t of L.things)if(t.kind==='plant'&&!t.off&&Math.abs(s.x-t.x)<11&&s.y>t.y-26&&s.y<t.y+4)water(s.own,t)}
function water(h,t){
  if(!h.can){tell(h,'Take the watering can first',1.8);return}
  t.off=true;for(const q of humans())if(q.acct){q.acct.garden[t.who]=Date.now();if(q!==h)W.changed?.(q)}
  puff(t.x,t.y-10,16,['#6cc0ee','#d5f6ff','#3f86d0'],50);sfx('heal');const green=lvl(h.acct)>=GREENLVL;gain(h.acct,XP.water);if(green)h.acct.cash+=2;show('num',t.x,t.y-34,'+'+XP.water+' XP'+(green?', +2 cash':''),'#8fe0f8');count(h,'water');W.changed?.(h)}
function freeWeapon(h,t){
  const a=h.acct;if(!a)return;if(lvl(a)<CHESTLVL){tell(h,'Opens at level '+CHESTLVL,1.8);return}
  if(a.freebie){tell(h,'Empty. It fills up again after a run',2);return}if(a.carry){tell(h,'You already have a weapon to bring',2);return}
  a.freebie=true;const best=lvl(a)>=CHESTLVL2;a.carry=rollWeapon(0,best?.3:0,[],best&&roll()<.4?'rare':roll()<.5?'uncommon':'common');if(!best&&RAR[WEAPONS[a.carry].rar].price>RAR.uncommon.price)a.carry='gladius';
  puff(t.x,t.y-12,26,['#f0c750','#f4f4f0'],100);sfx('clear');h.slots[1]=a.carry;tell(h,WEAPONS[a.carry].n+' for your next run',2.4);W.changed?.(h)}
/* server, in camp: which plants are dry right now. The garden shown is the first player's */
export function stepGarden(){const a=humans()[0]?.acct;for(const t of L.things)if(t.kind==='plant')t.off=!thirsty(a,t.who)}
/* server, in camp: standing on the teleporter for a moment asks where to go. Step off and on again to be asked again */
export function stepPad(dt){const t=L.things.find(q=>q.kind==='table');if(t)for(const h of humans()){const on=h.state==='ok'&&!h.sit&&Math.hypot(h.x-t.x,(h.y-t.y)*1.45)<19,was=h.pad||0;h.pad=on?was+dt:0;if(on&&was<.25&&h.pad>=.25){W.src=t;sfx('zap');showTo(h,'open','start')}}}
/* what this player has bought for a character */
export const kitOf=(a,who)=>({lv:a?.ups[who]||0,abi:a?.ab[who]||0,skin:a?.skin[who]||0});
/* in camp: become the character the account says, with everything bought for them */
export function dress(h){
  const who=h.acct.who,changed=h.who!==who||h.skin!==(h.acct.skin[who]||0),o=newHero(who,h.id,false,kitOf(h.acct,who));for(const k of['x','y','aim','flip','god','sit','can'])o[k]=h[k];o.slots[1]=h.acct.carry||null;if(h.can){o.slots.push('watercan');o.cur=h.cur;if(!o.slots[o.cur])o.cur=2}Object.assign(h,o);
  if(changed){W.src=h;puff(h.x,h.y-10,26,['#f0c750','#f4f4f0','#8fe0f8'],90);sfx('clear')}}

/* ---------- lobby ---------- */
const PADY=11.5*T;
export const CAMP=38.5*T; /* the middle of the camp hall */
/* solid furniture: how much floor each piece takes up (width, depth) */
const FURN={hearth:[56,12],chairL:[20,10],chairR:[20,10],board:[34,8],stash:[24,11],fern:[10,7],rose:[10,7],tulip:[10,7],daisy:[10,7],planter:[34,8],books:[34,9],potions:[34,9],plant:[10,7],table:[26,9],sofa:[44,10],sacks:[24,9],hay:[28,10],arrows:[11,7],candles:[8,6],furnace:[52,14],anvil:[18,9],bench:[54,11],grind:[18,8],quench:[18,10],coal:[26,8],ingots:[26,8],parts:[38,9]};
const LOWF=new Set(['chairL','chairR','stash','fern','rose','tulip','daisy','planter','plant','table','sofa','sacks','hay','arrows','candles','anvil','bench','grind','quench','coal','ingots']); /* shots fly over these */
export function makeLobby(){
  blankLevel(76,44,'lobby','lobby',0,1);
  const R=(type,x0,y0,x1,y1,n)=>({type,x0,y0,x1,y1,n}),rooms=[R('hall',29,9,47,19,'Camp'),R('train',9,9,22,19,'Training room'),R('trade',54,9,67,18,'Trading grounds'),R('heroes',29,25,47,32,'Hall of heroes'),R('forge',53,24,67,33,'Workshop')];
  L.halls=[R('',23,14,28,16),R('',48,14,53,16),R('',37,20,39,24),R('',48,28,52,30)];
  for(const q of[...rooms,...L.halls])carve(q.x0,q.y0,q.x1,q.y1);walls();
  L.rooms=rooms.map(q=>({...q,cx:(q.x0+q.x1)/2,cy:(q.y0+q.y1)/2,state:2,seen:true}));
  /* x: the middle, y: the foot, both in tiles */
  const put=(k,x,y)=>{const[w,h]=FURN[k];return addProp({kind:'furn',k,x:Math.round(x*T-w/2),y:Math.round(y*T-h),w,h,low:LOWF.has(k)})},fire=(x,y)=>place('fire',x,y);
  let pots=0;const grow=(k,x,y)=>{const p=put(k,x,y);p.pot=pots;addThing({kind:'plant',who:pots++,x:p.x+p.w/2,y:p.y+3})},
    seat=(k,x,y)=>{const p=put(k,x,y);if(k==='sofa')for(const d of[-9,9])addThing({kind:'seat',who:4,x:p.x+p.w/2+d,y:p.y+p.h+.5});else addThing({kind:'seat',who:k==='chairL'?1:2,x:p.x+p.w/2+(k==='chairL'?2:-2),y:p.y+p.h+.5})};
  L.deco=[{k:'cat',x:33.3*T,y:12.2*T},{k:'pad',x:CAMP,y:PADY}].map(d=>({...d,x:Math.round(d.x),y:Math.round(d.y)}));
  /* camp: a hearth with chairs round it, books, a sofa, and the teleporter in the floor */
  put('hearth',33,10.5);seat('chairL',30.7,14.2);seat('chairR',35.8,14.2);put('table',33.25,14.9);put('board',41.9,9.9);put('books',44.4,9.9);put('books',46.7,9.9);grow('plant',29.6,19.8);grow('plant',47.4,19.8);seat('sofa',44.3,14);put('table',44.3,16.3);put('candles',29.5,10.2);
  grow('planter',44.3,19.8);grow('daisy',31.5,19.8);grow('rose',47.4,18.1);grow('tulip',29.5,12);put('stash',30.1,17.9);
  addThing({kind:'board',x:41.9*T,y:10.9*T});addThing({kind:'pets',x:33.3*T,y:12.5*T});addThing({kind:'stash',x:30.1*T,y:18.4*T});addThing({kind:'can',x:47*T,y:12.2*T});
  addThing({kind:'table',x:CAMP,y:PADY});
  /* training room */
  put('hay',10.2,19.6);put('hay',12.2,19.9);put('arrows',20.6,19.6);put('arrows',21.6,19.9);put('hay',21.6,10.3);grow('plant',9.6,10.2);grow('daisy',22.4,12.8);fire(10,9);fire(20,9);addThing({kind:'rack',x:15.8*T,y:18.6*T});
  /* trading grounds */
  addProp({kind:'counter',x:61*T-30,y:11*T,w:60,h:10,low:true});L.keeper={x:61*T,y:11*T-2};addThing({kind:'talk',x:61*T,y:12*T+8});
  put('potions',56.4,9.9);put('potions',65.5,9.9);put('sacks',55.2,18.5);put('sacks',66.6,13);grow('fern',67.3,10.4);grow('tulip',54.5,12.8);put('candles',54.6,10.4);place('crate',66,17).hp=0;place('crate',67,17).hp=0;place('crate',67,16).hp=0;place('barrel',54,16).hp=0;
  /* hall of heroes */
  fire(29,25);fire(47,25);put('candles',35.3,25.9);put('candles',41.7,25.9);grow('plant',29.7,32.8);grow('fern',47.3,32.8);grow('rose',33.2,32.8);grow('tulip',43.8,32.8);seat('chairL',36.4,32.6);seat('chairR',40.6,32.6);put('table',38.5,32.8);
  CIDS.forEach((who,i)=>addThing({kind:'hero',who,x:(32+i*3.25)*T,y:28*T+4}));
  /* workshop */
  put('furnace',58.4,25.9);addThing({kind:'forge',x:60.6*T,y:28*T+4});put('anvil',62.2,27);put('bench',65.6,26.6);put('quench',55.2,27.2);put('coal',54.6,24.95);put('parts',66.2,33.7);put('ingots',62.6,33.6);put('grind',54.2,33.4);put('ingots',56.6,33.8);put('sacks',67,29.4);grow('daisy',53.5,32);
  /* what lies on the floor and hangs on the walls: only the picture uses these */
  L.rugs=[['oval',33.2*T,14.2*T,52,28,[[0,'#4a1f2c'],[2,'#b9655c'],[4,'#702f3a'],[12,'#cda250'],[13,'#702f3a'],[20,'#95434a']]],['',CAMP-22,13.1*T,44,78,'RD'],['',41.9*T,12.9*T,78,64,'BL'],['',57*T,14.6*T,8*T,40,'GN'],['',30.6*T,29.2*T,15.8*T,36,'PU'],['',59.4*T,30*T,70,32,'RD']];
  L.rings=[8,12.5,17].map(x=>[Math.round((x+3.3)*T),12.6*T+4]);L.soot=[[58.4*T,27*T],[62.2*T,27.2*T]];
  L.wall=[['lights',29.2*T,9*T,1],['lights',35.2*T,9*T,1],['painting',36*T,9*T],['shields',12.8*T,9*T],['window',15.8*T,9*T],['shields',18.8*T,9*T],['lights',57.8*T,9*T,3],['window',59*T,9*T],['window',63.2*T,9*T],...CIDS.map((_,i)=>i===2?null:['banner',(32+i*3.25)*T,25*T,[0,5,2,3,1][i]]).filter(Boolean),['tools',65.2*T,24*T],['plan',61.6*T,24*T],['window',55*T,24*T]];
  L.lights=[[33*T,10*T,120],[CAMP,10.4*T,85],[44*T,14*T,110],[31*T,17*T,70],[10.5*T,9.5*T,105],[20.5*T,9.5*T,105],[15.8*T,17*T,95],[60.5*T,12.4*T,130],[55*T,11*T,70],[66*T,12*T,70],[60.5*T,18*T,70],[29.5*T,25.5*T,90],[47.5*T,25.5*T,90],[CAMP,27*T,100],[58*T,25.5*T,120],[63*T,27*T,110],[60*T,32*T,80],[25.5*T,15*T,40],[50.5*T,15*T,40],[CAMP,22*T,40],[50*T,29*T,40]];
  if(W.server){
    if(!W.trade.length)restock();
    stall();
    for(const x of[8,12.5,17])addDummy((x+3.3)*T,12.8*T,x===12.5)}
  L.start={x:CAMP,y:16.4*T};return L}
export const RESTOCK=25; /* what fresh stock costs in camp */
const stall=()=>W.trade.forEach((q,i)=>{if(q)addItem({type:'weapon',id:q.id,price:q.price,cash:true,bank:i,x:[57,59.7,62.4,65][i]*T,y:16.2*T})});
function restock(){const used=[],more=W.heroes.some(h=>lvl(h.acct)>=TRADELVL)?4:0;W.trade=[0,1,2,3].map(i=>{const id=rollWeapon(3+i+more,.1*i,used);used.push(id);return{id,price:Math.round(RAR[WEAPONS[id].rar].price*rnd(1.1,1.5))}})}
