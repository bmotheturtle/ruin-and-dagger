/* Sign-in, title, settings, pause and the other panels */
import { $, G, GLY, INK, SET, c, cv, mk, pline, r, saveSet, size, textW, wakeSound } from '/draw.js';
import { FX, LEAF } from '/fx.js';
import { editPads, facts, letGo, net, sharePads, sizePad } from '/game.js';
import { PADS } from '/render.js';
import { petArt } from '/home.js';
import { CRAFTLVL, PETS, QUEST, QUEST3, UNLOCKS, lookOf, lvl, openQuests, xpAt } from '/shared/profile.js';
import { Net, api, fresh } from '/net.js';
import { THEMES, stageName } from '/shared/world.js';
import { L, W } from '/shared/state.js';
import { BOSS } from '/shared/mobs.js';
import { CHARS, CIDS, abOf } from '/shared/heroes.js';
import { ABICON, ANVIL, CASH, COIN, CRYSB, GEM, GRAVE, HEART, PARTART, PINE, SHIELDI, SKULL, buffPic, frames, icon, treeArt } from '/art.js';
import { bossPic } from '/bossart.js';
import { ABPRICE, BUFFLEVELS, BUFFS, CHARPRICE, NEED, knows, PARTS, PASSIVE, SKINS, START2, UPS, craftCost } from '/shared/meta.js';
import { RAR, WEAPONS, WIDS } from '/shared/weapons.js';
const el=(t,o={},...k)=>{const e=document.createElement(t);for(const a in o)if(a==='class')e.className=o[a];else if(a.startsWith('on')||a in e)e[a]=o[a];else e.setAttribute(a,o[a]);e.append(...k.flat(9).filter(q=>q!=null&&q!==false));return e};
const btn=(s,f,cls='')=>el('button',{type:'button',class:cls,onclick:()=>{wakeSound();FX.sfx('click');f()}},s);
/* a picture s times its size, enlarged by the browser so it always stays sharp */
const big=(k,s)=>{const e=mk(k.width,k.height,()=>c.drawImage(k,0,0));e.style.width=k.width*s+'px';e.style.height=k.height*s+'px';return e};
/* the title, drawn in the game's own pixels */
function logo(){
  const cn=mk(152,58,()=>{
    const word=(s,x,y,z,top,bot)=>{const k=mk(textW(s)+4,10,()=>{let q=1;for(const ch of s){const g=GLY[ch.charCodeAt(0)-32];g.forEach((b,i)=>{for(let j=0;j<8;j++)if(b>>j&1)r(q+i,1+j,1,1,'#fff')});q+=g.length+1}}),d=k.getContext('2d').getImageData(0,0,k.width,10).data;
      for(const p of[0,1])for(let j=0;j<10;j++)for(let i=0;i<k.width;i++)if(d[(j*k.width+i)*4+3]){if(!p)r(x+i*z-1,y+j*z-1,z+2,z+3,INK);else{r(x+i*z,y+j*z,z,z,j<4?top:bot);if(j===1)r(x+i*z,y+j*z,z,1,'#fff6d8')}}};
    word('Ruin',8,0,3,'#f0a04a','#d8672e');word('&',88,8,2,'#cfc3ae','#a27a78');word('Dagger',24,28,3,'#d5dae4','#8a92a6');
    c.save();c.translate(20,0);pline(100,24,121,3,INK,7);pline(100,24,121,3,'#f4f4f0',3);pline(102,24,122,4,'#a3abbc',1);pline(96,20,104,28,INK,5);pline(97,21,103,27,'#f0c750',3);pline(93,31,98,26,INK,5);pline(94,30,98,26,'#8a5a3a',3);c.restore();
    [[14,28,0],[6,34,2],[20,38,1],[118,30,3],[112,48,0],[78,3,1],[70,24,2]].forEach(([x,y,k])=>{r(x-2,y-1,6,4,INK);r(x-1,y,4,2,LEAF[k]);r(x+1,y,1,1,'#fff0a0')})});
  cn.setAttribute('role','img');cn.setAttribute('aria-label','Ruin & Dagger');return el('div',{class:'logo'},cn)}
const HELP=()=>G.touch?[['Move','Drag on the left side'],['Attack','Hold the right side. Drag to aim yourself'],['Bows, charged weapons','Hold, then let go'],['Ability','Round button'],['Swap','Tap the weapon boxes'],['Open, buy, grab','Yellow button'],['Revive','Stand by a fallen friend']]:[['Move','WASD or arrows'],['Aim','Mouse'],['Attack','Hold left click or Space'],['Bows, charged weapons','Hold, then let go'],['Ability','Shift or K'],['Swap','Q or right click'],['Open, buy, grab','E'],['Revive','Stand by a fallen friend'],['Menu','P']];
const pairs=l=>el('dl',{},l.flatMap(([a,b])=>[el('dt',{},a),el('dd',{},b)]));
const row=(...k)=>el('div',{class:'bt'},...k),para=(...s)=>el('p',{},...s),div=(cls,...k)=>el('div',{class:cls},...k);
/* ---------- the little floating window. Point at something (or hold it on a phone) to read about it ---------- */
export function showTip(title,text,pic,x,y){
  const t=$('tip');t.replaceChildren(...[pic&&big(pic,2),el('div',{},el('b',{},title),el('span',{},text))].filter(Boolean));t.hidden=false;
  const w=t.offsetWidth,h=t.offsetHeight,X=Math.max(6,Math.min(innerWidth-w-6,x-w/2)),up=y-h-18;t.style.left=X+'px';t.style.top=(up>6?up:Math.min(innerHeight-h-6,y+26))+'px'}
export const hideTip=()=>{$('tip').hidden=true};
export const buffTip=(b,x,y)=>showTip(BUFFS[b][0],BUFFS[b][1],buffPic(b),x,y);
/* give any element a floating window. A long press never counts as a tap */
function tipOn(e,title,text,pic){
  let t=0,held=false;const at=q=>showTip(title,text,pic,q.clientX,q.clientY);
  e.addEventListener('pointerenter',q=>{if(q.pointerType==='mouse')at(q)});e.addEventListener('pointerleave',()=>{clearTimeout(t);hideTip()});
  e.addEventListener('pointerdown',q=>{held=false;if(q.pointerType!=='mouse')t=setTimeout(()=>{held=true;at(q)},e.tagName==='BUTTON'?320:60)});
  for(const k of['pointerup','pointercancel'])e.addEventListener(k,()=>{clearTimeout(t);hideTip()});
  e.addEventListener('click',q=>{if(held){held=false;q.stopImmediatePropagation();q.preventDefault()}},true);return e}
/* a buff as a small square. empty: a slot still to be filled */
const buffBox=(b,mine)=>b?tipOn(el('span',{class:'bx'+(mine?' own':''),tabIndex:0,'aria-label':BUFFS[b][0]+': '+BUFFS[b][1]},big(buffPic(b),Math.min(2,24/buffPic(b).width,22/buffPic(b).height))),BUFFS[b][0],(mine?'Passive. ':'')+BUFFS[b][1],buffPic(b)):el('span',{class:'bx none1'});
const buffRow=(h,slots=0)=>{const p=h.lv>5?PASSIVE[h.who]:null,l=h.bf.filter(b=>b!==p);return div('bxs',p&&buffBox(p,true),l.map(b=>buffBox(b)),Array.from({length:Math.max(0,slots-l.length)},()=>buffBox()))};
let back='title',notice=null,now=null,again=null;
export const shown=()=>$('menu').hidden?null:now;
/* the account changed: draw the open shop again, with every list where it was scrolled to */
export function refresh(){if(!again||!shown())return;const y=[...document.querySelectorAll('.sc')].map(q=>[q.scrollTop,q.scrollLeft]);menu(...again);[...document.querySelectorAll('.sc')].forEach((q,i)=>{if(y[i])[q.scrollTop,q.scrollLeft]=y[i]})}
/* every panel: a slim title bar, the content, and the buttons. Only lists inside it scroll */
function panel(title,kids,{cls='',note='',right=null,foot=null,x=null}={}){
  letGo();hideTip();$('edit').hidden=true;const m=$('menu');m.hidden=false;m.className='ov '+cls;$('pn').className='pn '+cls;notice=el('p',{class:'warn',role:'alert',hidden:!note},note);
  const bar=typeof title==='string'?el('header',{},el('h1',{},title),right,x&&el('button',{type:'button',class:'x','aria-label':'Close',onclick:()=>{wakeSound();FX.sfx('click');x()}},'×')):title;
  $('pn').replaceChildren(...[bar,notice,div('bd',...kids.flat().filter(Boolean)),foot&&el('footer',{},foot)].filter(Boolean));
  $('pn').querySelector(G.touch?'button.go':'input,button.go')?.focus({preventScroll:true})} /* no surprise keyboard on phones */
export const complain=s=>{if(notice&&!$('menu').hidden){notice.textContent=s;notice.hidden=!s}else FX.say(s,3)};
export const hide=()=>{$('menu').hidden=true;hideTip();cv.focus({preventScroll:true})};
const stops=()=>G.party&&(G.party.solo||L.kind==='dungeon'); /* in a run the pause button stops the game for the whole party, in camp it is only a menu */
export function resume(){G.phase='play';if(stops())net.send({t:'pause',on:false});hide()}
export function pause(){G.phase='pause';if(stops())net.send({t:'pause',on:true});menu('pause')}
const seg=(opts,get,set,cls='')=>{const b=opts.map(([k,s])=>{const e=btn(s,()=>{set(k);b.forEach((q,j)=>q.setAttribute('aria-pressed',get()===opts[j][0]))},'opt');e.setAttribute('aria-pressed',get()===k);return e});return div('seg '+cls,b)};
const choice=(name,opts,get,set)=>div('set',el('span',{},name),seg(opts.map((o,i)=>[i,o]),get,i=>{set(i);saveSet()}));
const onoff=(name,k)=>choice(name,['On','Off'],()=>SET[k]?0:1,i=>{SET[k]=!i});
const clockText=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const amt=(p,s,cls='',z=2)=>{const e=el('span',{class:'amt '+cls});e.append(big(p,z),String(s));return e},cash=n=>amt(CASH,n,'cash');
const act=(m,s,price,cls='')=>{const e=btn('',()=>net.send({t:'buy',...m}),cls);if(s)e.append(s);if(price){e.append(' ',cash(price));if(G.acct.cash<price)e.classList.add('poor')}return e};
const partsRow=(p,need)=>div('parts',Object.keys(PARTS).filter(k=>!need||need[k]).map(k=>{const e=amt(PARTART[k],need?`${p[k]||0}/${need[k]}`:p[k]||0,need&&(p[k]||0)<need[k]?'poor':'');e.title=PARTS[k];return e}));

/* ---------- weapons: one card with everything about the chosen one, always in view beside or above the list ---------- */
const named=id=>{const n=el('b',{},WEAPONS[id].n);n.style.color=RAR[WEAPONS[id].rar].c;return n};
const RORD=Object.keys(RAR).sort((a,b)=>RAR[a].price-RAR[b].price);
const tile=(id,f,known=true)=>{const w=WEAPONS[id],e=btn('',f,'wp');e.title=known?w.n:'Not found yet';e.setAttribute('aria-label',e.title);e.style.borderBottomColor=RAR[w.rar].c;const k=big(icon(id),2);if(!known)k.className='hid';e.append(k);return e};
const reach=w=>w.t==='melee'?w.range:w.range||(w.t==='shot'?Math.min(320,w.v*w.l):w.t==='rail'?320:150);
const FXN={burn:'Burns',poison:'Poisons',slow:'Slows',freeze:'Freezes'};
function traits(w){
  const l=[];if(w.charge)l.push('Hold to charge');for(const k in w.fx||{})if(FXN[k])l.push(FXN[k]);if(w.num>1&&w.t!=='chain')l.push(w.num+' at once');if(w.t==='chain')l.push('Jumps to '+w.num);if(w.pierce)l.push('Goes through');if(w.bounce)l.push('Bounces');if(w.home)l.push('Homes in');if(w.ex)l.push('Explodes');if(w.ret)l.push('Comes back');if(w.wave)l.push('Sends a wave');if(w.block)l.push('Blocks shots');if(w.slam)l.push('Slams');return l.slice(0,4)}
/* [name, what to show, how full the bar is, the plain number for comparing, 1 if more is better or -1 if less is] */
function specs(id){
  const w=WEAPONS[id],num=w.t==='chain'?1:w.num||1,hit=w.d*num+(w.slam?.d||0)+(w.wave?.d||0),sec=hit/((w.cd||.4)+(w.charge||0)),R=reach(w),cost=w.e/(w.per||1);
  return[['Damage',(w.d>=20?Math.round(w.d):w.d)+(num>1?' x'+num:''),Math.sqrt(w.d*num/90),hit,1],['Per second',Math.round(sec*10)/10,sec/70,sec,1],['Reach',R<45?'Close':R<180?'Medium':'Far',R/320,R<45?1:R<180?2:3,1],['Energy',w.e?w.e+(w.per?' per '+w.per:''):'None',w.e/12,cost,-1]]}
const pic1=(id,z=3)=>{const p=div('pic',big(icon(id),z));p.style.borderColor=RAR[WEAPONS[id].rar].c;return p};
const barOf=q=>{const i=el('i',{});i.style.width=Math.round((q>0?Math.max(.04,Math.min(1,q)):0)*100)+'%';return el('span',{class:'bar'},i)};
function weaponCard(id,...extra){
  const w=WEAPONS[id];
  return div('card1',div('who',pic1(id),div('',named(id),el('small',{},RAR[w.rar].n+' '+w.k.toLowerCase()))),
    el('dl',{class:'stats'},specs(id).flatMap(([n,v,q])=>[el('dt',{},n),el('dd',{},barOf(q),el('em',{},String(v)))])),
    div('tags',traits(w).map(t=>el('span',{},t)),w.from&&el('span',{class:'gold'},w.from+' drops it')),...extra)}
/* standing by a weapon: the one in your hands next to the one on the ground. swap: taking it means dropping yours */
let cmpKey='';
export function compare(id,held,swap,sale){
  const key=id?id+'|'+held+'|'+swap+'|'+!!sale:'';if(key===cmpKey)return;cmpKey=key;const box=$('cmp');if(!id){box.hidden=true;return}
  const a=held&&held!==id?specs(held):null,b=specs(id),col=(w,s)=>div('cw',pic1(w,2),div('',named(w),el('small',{},s)));
  box.replaceChildren(div('ch',a?col(held,swap?'You drop':'In your hands'):null,col(id,a?(sale?'For sale':'On the ground'):RAR[WEAPONS[id].rar].n+' '+WEAPONS[id].k.toLowerCase())),
    div('cr',b.map(([n,v,q,x,good],i)=>{const o=a?.[i],d=o?Math.sign(Math.round((x-o[3])*100))*good:0;return[a&&el('em',{},String(o[1])),el('span',{class:'nm'},n),el('em',{class:d>0?'up1':d<0?'dn1':''},(d>0?'▲ ':d<0?'▼ ':'')+v)]})),
    div('tags',traits(WEAPONS[id]).map(t=>el('span',{},t))));
  box.className=a?'':'one';box.hidden=false}
/* ---------- player level ---------- */
const lvBar=(a,cls='')=>{const l=lvl(a),from=xpAt(l),to=xpAt(l+1);return div('lv '+cls,el('b',{},'Level '+l),barOf((a.xp-from)/(to-from)),el('small',{},a.xp-from+'/'+(to-from)+' XP'))};
const questTime=()=>{const ms=(Math.floor((Date.now()+10.5*36e5)/864e5)+1)*864e5-10.5*36e5-Date.now(),h=Math.floor(ms/36e5);return'New in '+(h?h+' h':Math.max(1,Math.floor(ms/6e4))+' min')};
/* one sheet of paper for each quest. xp: how much, with a small star */
function questNotes(a){
  const l=openQuests(a).map((q,i)=>{const Q=QUEST(q.i),done=q.have>=Q.n;return div('note n'+i+(q.got?' got':done?' done':''),el('i',{class:'pin'}),el('p',{},Q.s),div('ql',barOf(q.have/Q.n),el('small',{},q.have+'/'+Q.n)),
    div('pay',el('span',{class:'xp'},'+'+Q.xp+' XP'),cash(Q.cash)),q.got?el('b',{class:'stamp'},'Done'):done?btn('Collect',()=>net.send({t:'buy',k:'quest',i}),'go'):null)});
  if(lvl(a)<QUEST3)l.push(div('note n2 blank',el('i',{class:'pin'}),el('p',{},'One more quest opens at level '+QUEST3)));return div('notes',l)}
const petPic=(k,l,z)=>big(petArt(k,l)[0][0][0],z);
/* the bar on top of the screen while the touch buttons are being moved */
export function editBar(on=true){
  const e=$('edit');e.hidden=!on;if(!on){menu('settings');return}
  e.replaceChildren(el('b',{},PADS[G.pad]),btn('−',()=>sizePad(-.1)),btn('+',()=>sizePad(.1)),btn('Reset',()=>{SET.lay={};saveSet()}),btn('Done',()=>editPads(false),'go'),el('small',{},'Drag a button to move it'))}
const twoPane=(left,...right)=>div('two',div('side',left),div('main',...right));

let forgePick=null,forgeTab='Ready',rackPick=null,rackTab='All',heroTab='up',profTab='quests';
/* ---------- between levels ---------- */
let load=null;
const KINDS={hit:['Attack','#ff8a5a'],safe:['Defence','#5cb8f0'],move:['Speed','#7cd86a'],trick:['Special','#c58aff'],gold:['Treasure','#f0c750']};
const KIND={safe:'vital armor plate regen steady nova calm skin chance medic leech potion',move:'haste swift draw tail skill',gold:'rich bargain lucky thrift soul cells',trick:'cold venom static orbit echo friends burnup bounce reflect'};
const kindOf=b=>Object.keys(KIND).find(k=>KIND[k].split(' ').includes(b))||'hit';
const BIGS={autumn:()=>treeArt('#b8472a','#d8672e','#f0953e'),green:()=>treeArt('#2f6a44','#4f8a4a','#7cba5c'),pine:()=>PINE,crystal:()=>CRYSB,anvil:()=>ANVIL,grave:()=>GRAVE};
const TIPS=['Slip through the gaps in a shockwave.','Orange rooms are elite rooms: hard, but worth it.','Your shield comes back if you avoid hits for a moment.','Find a weapon often enough and you can craft it. The rarer it is, the more finds it takes.','Critical hits show up in orange.','A fully drawn bow lands far more critical hits.','Shops sell better weapons the deeper you go.','A glowing ring with a shape in it means a boss is about to appear there.','Attack an enemy right in front of you and you use bare hands. Keep firing and your weapon keeps going.','Lead your helper over a weapon and it picks it up in 2 seconds.','Helper took a weapon you want? Lead it over another one to get it back.','Swap weapons when your energy runs low. Melee costs none.','Armoured enemies must lose their armour first.','Purple warning circles? Walk out, don\'t dash in.'.replace('Purple w','W'),'Point at a buff, or hold it, to read what it does.','Your pet can\'t be hurt. Let it scratch.','Daily quests are on the board in camp.','Coins turn into cash when the run ends. Deeper runs give more.','Party chests open when everyone stands on a plate.','Shelled enemies turn slowly. Get behind them.'];
function scene(th){ /* your party walking through the next place */
  const t=THEMES[th],boss=load.n%5===4,WID=300,H=boss?108:52,cn=el('canvas',{width:WID,height:H,class:'scene'}),x=cn.getContext('2d'),F=H-14;x.imageSmoothingEnabled=false;
  const strip=mk(192,H,()=>{r(0,0,192,H,t.void);r(0,F-22,192,16,t.wf);for(let i=0;i<12;i++){r(i*16,F-22,15,2,t.cl);r(i*16+(i%2)*8,F-14,1,8,t.cd)}r(0,F-6,192,20,t.f);for(let i=0;i<12;i++){r(i*16,F-6,1,20,t.fl);if(i%3===0)r(i*16+1,F+2,15,6,t.fa)}r(0,F-6,192,2,'rgba(20,16,28,.35)');r(0,F+2,192,1,t.fl)});
  const tree=(BIGS[t.big]||BIGS.grave)();
  return{cn,frame(ms){const s=ms/1000,go=boss?0:s*46,off=Math.floor(go)%192;for(let k=0;k<3;k++)x.drawImage(strip,k*192-off,0);if(!boss)for(let k=0;k<4;k++)x.drawImage(tree,k*96-Math.floor(go)%96+20,F-tree.height-2);
    if(boss){const b=bossPic(t.boss)[0][Math.floor(s*5)%4][0][1];x.drawImage(b,190,H-b.height-1)}
    const party=W.heroes.length?W.heroes:[];party.slice(0,4).forEach((h,i)=>{const f=frames(h.who,h.skin||0),k=boss?Math.max(0,1-s/1.1):1,px=Math.round(boss?96-i*24-k*110:138-i*26),pic=boss&&k===0?f.idle[Math.floor(s*2.4)%2][0][0]:f.walk[Math.floor(s*11+i*2)%6][0][0];x.drawImage(pic,px,F-24+(i%2)*3)})}}}
const LOADMS=1700;
/* go: [level, place]. Called for as long as the party is between levels; opens the screen once and keeps it up to date */
export function loading(n,th,offer,left){
  if(!load||shown()!=='load'){
    G.phase='load';now='load';again=null;load={n,th,t0:performance.now(),here:false,offer:null,pick:-1};const S=scene(th);load.scene=S;
    const path=div('path');for(let i=0;i<15;i++){const e=el('i',{class:(i<n?'done':i===n?'now':'')+(i%5===4?' boss':'')});path.append(e);if(i%5===4&&i<14)path.append(el('u',{}))}
    load.box=div('pick');load.bar=el('i',{});const t=THEMES[th],boss=n%5===4;
    panel(el('header',{},el('h1',{},stageName(n)),el('span',{class:'place'},boss?BOSS[t.boss].n:t.n),G.bad?amt(SKULL,'Badass','badass'):null),[S.cn,path,load.box,el('p',{class:'tip'},TIPS[Math.floor(Math.random()*TIPS.length)]),el('span',{class:'bar load'},load.bar)],{cls:'loading'});
    const loop=()=>{if(shown()!=='load'||!load)return;const q=performance.now()-load.t0;S.frame(q);load.bar.style.width=Math.round(Math.min(load.here?1:load.offer?.some?.(Boolean)&&load.pick<0?.35:.85,q/LOADMS)*100)+'%';if(load.here&&q>LOADMS)return arrived();requestAnimationFrame(loop)};loop()}
  const num=BUFFLEVELS.filter(k=>k<n-1).length+1,all=BUFFLEVELS.length;
  if(offer&&!load.offer){load.offer=offer;const cards=offer.map((b,i)=>{const e=btn('',()=>{if(load.pick>=0)return;load.pick=i;load.t0=performance.now()-LOADMS*.35;net.send({t:'buff',i});cards.forEach((q,j)=>{q.setAttribute('aria-pressed',j===i);q.disabled=j!==i});load.box.classList.add('picked');load.head.textContent=G.party?.solo?'Good choice':'Waiting for the others'},'card');const k=buffPic(b);const K=KINDS[kindOf(b)];e.style.setProperty('--k',K[1]);e.append(el('em',{},K[0]),el('span',{class:'bx'},big(k,Math.min(5,54/k.width,50/k.height))),el('b',{},BUFFS[b][0]),el('span',{},BUFFS[b][1]));return e});
    $('pn').classList.add('picking');load.head=el('h2',{},'Choose a buff');load.box.replaceChildren(div('ph',load.head,el('small',{},'Buff '+num+' of '+all+'. Yours for the rest of the run.')),div('cards',cards),G.mine?buffRow(G.mine,all):'')}
  if(load.offer&&load.pick<0&&!offer)load.pick=9;
  if(load.offer&&load.pick<0&&left<=10)load.head.textContent='Choose a buff ('+left+')';
  if(G.mine&&load.offer&&load.pick>=0&&!load.filled&&G.mine.bf.includes(load.offer[load.pick])){load.filled=true;load.box.lastChild.replaceWith(buffRow(G.mine,all))}}
export const landed=(n,th)=>{if(!load||shown()!=='load')loading(n,th);load.here=true}; /* the next level is ready behind the screen */
function arrived(){load=null;if(shown()==='load'){G.phase='play';hide();G.fade=1}}

/* what everybody did in the run, side by side. The best of each row is marked. [name, key, 1 if more is better or -1 if less is] */
const SUMS=[['Damage dealt','dealt',1],['Enemies beaten','kills',1],['Biggest hit','best',1],['Critical hits','crits',1],['Damage taken','taken',-1],['Times hit','hits',-1],['Abilities used','skills',0],['Potions drunk','potions',0],['Weapons found','finds',0],['Knocked down','downs',-1],['Friends revived','revives',1]];
function teamStats(l){
  const many=l.length>1,cols=e=>{e.style.gridTemplateColumns=(many?'minmax(92px,1.1fr) ':'1fr ')+l.map(()=>many?'minmax(0,1fr)':'auto').join(' ');return e},num=n=>n>=1e4?Math.round(n/100)/10+'k':String(n);
  return div('sum sc',el('h2',{},many?'How everyone did':'Your run'),
    many&&cols(div('sr top',el('span',{}),l.map(p=>div('sp',big(frames(p.who,p.skin||0).idle[0][0][0],1.5),el('b',{},p.name))))),
    SUMS.filter(([,k])=>many?l.some(p=>p[k]):k!=='revives'&&k!=='downs'||l[0][k]).map(([n,k,g])=>{const best=g&&many?(g>0?Math.max:Math.min)(...l.map(p=>p[k])):null,all=l.every(p=>p[k]===l[0][k]);return cols(div('sr',el('span',{},n),l.map(p=>el('em',{class:best===p[k]&&!all?'best':''},num(p[k])))))}),
    cols(div('sr',el('span',{},'Favourite weapon'),l.map(p=>{const e=el('em',{class:'fav'});if(p.fav&&WEAPONS[p.fav]){e.append(big(icon(p.fav),1.5),many?'':WEAPONS[p.fav].n);e.title=WEAPONS[p.fav].n}else e.append('Bare hands');return e}))))}
let finding=0;
const toTitle=()=>menu('title');
export function menu(kind,note='',what){
  now=kind;again=null;if(kind!=='load')load=null;const X={x:resume};
  if(kind==='loading'){G.phase='menu';panel(logo(),[el('p',{class:'c'},'Loading')],{cls:'title'})}
  if(kind==='lost'){G.phase='menu';panel('Reconnecting',[para('The connection dropped. Your place is held for a minute.')])}
  if(kind==='updated'){G.phase='menu';panel('New version',[para('The game was updated. If this keeps showing, close the game completely and open it again. Your money and runs are safe.')],{foot:[btn('Load it',()=>fresh().catch(e=>complain(e.message)),'go')]})}
  if(kind==='moved'){G.phase='menu';panel('Open somewhere else',[para('This account started playing in another tab or device.')],{foot:[btn('Play here',()=>net.open(),'go')]})}
  if(kind==='signin'){
    G.phase='menu';let busy=false;
    const name=el('input',{name:'username',autocomplete:'username',maxLength:16,required:true,autocapitalize:'none',spellcheck:false}),pw=el('input',{type:'password',name:'password',autocomplete:'current-password',maxLength:128,required:true});
    const go=async path=>{if(busy)return;if(!name.value.trim()||!pw.value)return complain('Enter a name and a password.');busy=true;complain('');
      try{G.user=(await api(path,{name:name.value,password:pw.value})).user;pw.value='';net.open()}catch(e){complain(e.message)}finally{busy=false}};
    panel(logo(),[el('form',{class:'auth',onsubmit:e=>{e.preventDefault();go('login')}},el('label',{},'Name',name),el('label',{},'Password (8+ characters)',pw),row(el('button',{type:'submit',class:'go'},'Log in'),btn('Create account',()=>go('register'))))],{cls:'title',note})}
  if(kind==='title'){
    G.phase='menu';const s=G.stats||{},code=el('input',{maxLength:5,autocomplete:'off',autocapitalize:'characters',spellcheck:false,placeholder:'Party code','aria-label':'Party code'});
    const old=G.acct?.run,runs=[old&&btn('Continue '+stageName(old.n)+(old.party?' (party)':''),()=>net.send({t:old.party&&!Net.preview?'create':'solo',cont:true}),'go'),btn(old?'New run':Net.preview?'Play':'Play alone',()=>net.send({t:'solo'}),old?'':'go')];
    const extra=[btn('Settings',()=>{back='title';menu('settings')},'ln'),btn('How to play',()=>{back='title';menu('help')},'ln')];
    if(Net.preview)panel(logo(),[el('p',{class:'c'},'Test version, solo only'),div('col',runs),row(extra)],{cls:'title',note});
    else panel(logo(),[div('c line',G.user.name,cash(G.acct?.cash||0),s.level!=null&&el('span',{},'Best '+stageName(s.level))),
      G.acct&&el('button',{type:'button',class:'lvb','aria-label':'Your profile',onclick:()=>{wakeSound();FX.sfx('click');back='title';menu('profile')}},lvBar(G.acct)),
      div('col',runs,btn('Start a party',()=>net.send({t:'create'})),btn('Find a party',()=>{G.parties=null;menu('find')})),
      el('form',{class:'join',onsubmit:e=>{e.preventDefault();net.send({t:'join',code:code.value})}},code,el('button',{type:'submit'},'Join party')),
      row(extra,btn('Log out',async()=>{try{await api('logout',{})}catch{}net.close();G.user=null;menu('signin')},'ln'))],{cls:'title',note})}
  if(kind==='find'){ /* every party that lets anyone in. Asks again every few seconds while it is open */
    G.phase='menu';const l=G.parties;if(what!=='still'){clearInterval(finding);net.send({t:'list'});finding=setInterval(()=>{if(shown()==='find')net.send({t:'list'});else clearInterval(finding)},3000)}
    panel('Find a party',[div('sc list',!l?el('p',{class:'dim c'},'Looking for parties'):!l.length?el('p',{class:'c'},'No open parties right now. Start one and others can find you.'):l.map(q=>div('pt',el('span',{},el('b',{},q.host+'\u2019s party'),el('small',{},(q.at<0?'In camp':'Playing '+stageName(q.at))+(q.bad?', Badass mode':''))),div('dots',Array.from({length:q.max},(_,i)=>el('i',{class:i<q.n?'on':''})),el('small',{},q.n+'/'+q.max)),btn('Join',()=>net.send({t:'join',code:q.code}),'go'))))],{x:()=>menu('title'),note,foot:[btn('Start an open party',()=>net.send({t:'create',open:true}),l&&!l.length?'go':'')]})}
  if(kind==='help')panel('How to play',[div('sc',pairs(HELP()),para('Clear rooms from 1-1 to 3-5. Every fifth level is a boss. You carry two weapons, and your run is saved at the start of every level.'),para('Coins are for shops during a run. What is left becomes cash for camp: characters, upgrades, abilities, skins and crafting.'),para('Alone, you get one Last stand per floor. With friends or a helper, you revive each other.'))],{x:()=>menu(back)});
  if(kind==='settings'){
    const b=btn('Refresh',()=>{b.disabled=true;b.textContent='Loading';fresh().catch(x=>{b.disabled=false;b.textContent='Refresh';complain(x.message)})});
    const vol=el('input',{type:'range',min:0,max:100,id:'vol',value:Math.round(SET.vol*100),oninput(){SET.vol=this.value/100;saveSet()},onchange(){wakeSound();FX.sfx('coin')}});
    panel('Settings',[div('sc',div('set',el('label',{htmlFor:'vol'},'Sound'),vol),choice('View',['Close','Normal','Far'],()=>SET.zoom,i=>{SET.zoom=i;size()}),choice('Touch buttons',['Small','Medium','Large'],()=>SET.btn,i=>{SET.btn=i;sharePads()}),(G.touch||navigator.maxTouchPoints>0)&&div('set',el('span',{},'Button places',el('small',{},'The same on all your devices')),btn('Move and resize',()=>{G.touch=true;editPads(true)})),onoff('Aim for me (touch)','autoaim'),onoff('Screen shake','shake'),onoff('Damage numbers','nums'),!Net.preview&&div('set',el('span',{},'Newest version',el('small',{},'Loads the game again. Your progress is safe.')),b))],{x:()=>menu(back)})}
  if(kind==='pause'&&G.me){
    const d=L.kind==='dungeon',solo=G.party?.solo,{fps,ping}=facts(),h=G.me,A=abOf(h),info=[];
    info.push(div('who',div('pic',big(frames(h.who,h.skin||0).idle[0][0][0],2)),div('',el('b',{},h.C.n),el('small',{},A.n+'. '+A.desc+(h.lv>4?' '+A.plus:'')))));
    if(G.held)info.unshift(el('p',{class:'held'},(G.heldBy===G.user?.name?'You':G.heldBy||'Somebody')+' paused the game for everyone.'));
    if(d)info.push(buffRow(h,BUFFLEVELS.length));
    if(d&&G.haul&&Object.keys(G.haul.parts).length)info.push(partsRow(G.haul.parts));
    if(!solo&&G.party)info.push(para('Party code ',el('b',{class:'code'},G.party.code),el('br'),G.party.members.map(m=>m.name+(m.on?'':' (away)')).join(', ')),div('set',el('span',{},'Who can join',el('small',{},G.party.open?'Shown in the party list.':'Hidden from the party list.')),seg([[true,'Anyone'],[false,'Code']],()=>!!G.party.open,on=>{G.party.open=on;net.send({t:'open',on});menu('pause')})));
    const acts=[btn(G.held?'Carry on, everyone':'Keep playing',resume,'go'),btn('Settings',()=>{back='pause';menu('settings')}),btn('Profile',()=>{back='pause';menu('profile')}),btn('How to play',()=>{back='pause';menu('help')}),solo&&d&&btn('End run for cash',()=>net.send({t:'camp'})),btn(solo?(d?'Save and quit':'Main menu'):'Leave the party',()=>net.send({t:'leave'}))];
    if(Net.preview){const t=(s,k)=>btn(s,()=>{resume();net.cheat(k)});info.push(el('h2',{},'Test tools'),div('tools',d&&[t('Refill everything','refill'),t('One heart','low'),t('Beat this room','beat'),t('Next level','next'),t('Skip to boss','boss')],t('Can or can\'t be hurt','god'),t('Money','gold'),t('Weapon parts','parts'),t('5 levels up','level'),t('Dry plants','dry'),btn('Any weapon',()=>menu('rack'))))}
    if(fps)info.push(el('small',{class:'dim'},fps+' fps'+(Net.preview||ping===null?'':', '+ping+' ms')));
    panel(solo||G.held?'Paused':'Menu',[div('pz',div('acts',acts),div('sc',info))],{...X,cls:'paus',right:d&&el('span',{class:'place'},stageName(L.n)+' '+L.theme.n)})}
  if(kind==='start'&&G.me){
    G.phase='pause';let helper=null;const alone=G.party.members.length<2,carry=G.acct?.carry,old=G.acct?.run,who=G.me.who,pickRow=div('helps'),draw=()=>pickRow.replaceChildren(...[null,...CIDS].map(id=>{const e=btn('',()=>{helper=id;draw()},'hero');e.setAttribute('aria-pressed',helper===id);e.append(id?big(frames(id).idle[0][0][0],1.5):el('span',{class:'none'},'Solo'),id?el('span',{},CHARS[id].n):'');return e}));draw();
    const bad=btn('',()=>{SET.bad=!SET.bad;saveSet();show()},'mode'),state=el('i',{}),show=()=>{bad.setAttribute('aria-pressed',!!SET.bad);state.textContent=SET.bad?'On':'Off'};const open=(G.acct?.wins||0)>0;bad.append(big(SKULL,3),el('span',{},el('b',{},'Badass mode'),el('small',{},open?'Tougher enemies, more elites, furious bosses. Double cash and better loot.':'Finish a normal run once to unlock this.')),state);show();if(!open){bad.disabled=true;bad.setAttribute('aria-pressed',false);state.textContent='Locked'}
    panel('New run',[div('sc',div('who',div('pic',big(frames(who,G.me.skin||0).idle[0][0][0],2)),div('',el('b',{},G.me.C.n),el('small',{},carry?['Bringing the ',named(carry)]:'Buy or craft a weapon to bring one along'))),
      old&&el('p',{class:'dim'},'Your saved run ('+stageName(old.n)+') turns into ',cash(old.cash)),
      bad,alone?[el('h2',{},'Helper'),pickRow,el('small',{class:'dim'},'With a helper you revive each other, but get no Last stand.')]:el('p',{class:'dim'},'Everyone in the party goes together.'))],
      {...X,foot:[btn('Teleport',()=>{G.phase='play';hide();net.send({t:'go',helper:alone?helper:null,bad:!!SET.bad&&(G.acct?.wins||0)>0})},'go')]})}
  if(kind==='board'&&G.acct){ /* the quest board in camp: a wooden board with today's quests pinned to it */
    G.phase='pause';again=['board'];panel('Quest board',[questNotes(G.acct)],{x:resume,note,right:el('span',{class:'left'},questTime()),cls:'board'})}
  if(kind==='profile'&&G.acct){ /* level, unlocks, daily quests and pets */
    if(G.me)G.phase='pause';if(what)profTab=what;again=['profile'];const a=G.acct,l=lvl(a),out=()=>G.me&&back!=='pause'?resume():menu(back);if(what)back=G.me?'':'title';let main;
    if(profTab==='quests')main=[questNotes(a)];
    if(profTab==='unlocks')main=UNLOCKS.map(([n,t,d])=>div('up'+(l>=n?' got':''),el('b',{},l>=n?'✓':String(n)),el('span',{},t,el('small',{},d)),l>=n?null:el('small',{},'Level '+n)));
    if(profTab==='pets')main=[...Object.entries(PETS).flatMap(([k,P])=>[el('h2',{},P.n),div('heroes pets',P.looks.map(([n,at],i)=>{const has=l>=at,on=a.pet===k&&lookOf(a,k)===i,e=btn('',()=>net.send({t:'buy',k:'pet',p:on?null:k,l:i}),'hero'),pic=petPic(k,i,2);if(!has)pic.className='lock';
      e.append(pic,el('span',{},n),el('em',{},on?'With you':has?'':'Level '+at));e.setAttribute('aria-pressed',on);e.disabled=!has;tipOn(e,n+' '+P.n.split(' ').pop().toLowerCase(),has?P.d+'.':'You get this one at level '+at+'.',null);return e}))])];
    panel(G.user?.name||'Profile',[lvBar(a,'wide1'),seg([['quests','Quests'],['unlocks','Unlocks'],['pets','Pets']],()=>profTab,k=>{profTab=k;refresh()},'tabs'),div('sc list',main)],{x:out,note,right:cash(a.cash),cls:'prof'})}
  if(kind==='rack'&&G.me){
    G.phase='pause';again=[kind];const cats=['All',...new Set(WIDS.map(i=>WEAPONS[i].k))],pick=rackPick||G.me.slots[G.me.cur]||WIDS[0];
    const list=WIDS.filter(i=>rackTab==='All'||WEAPONS[i].k===rackTab).sort((a,b)=>RORD.indexOf(WEAPONS[a].rar)-RORD.indexOf(WEAPONS[b].rar));
    const grid=div('grid sc',list.map(id=>{const e=tile(id,()=>{rackPick=id;if(L.kind==='lobby')net.send({t:'try',w:id});else net.cheat('give',id);refresh()});e.setAttribute('aria-pressed',id===pick);return e}));
    panel('Weapon rack',[twoPane(weaponCard(pick,btn('Try it out',resume,'go')),seg(cats.map(k=>[k,k]),()=>rackTab,k=>{rackTab=k;refresh();document.querySelector('.grid').scrollTop=0},'chips sc'),grid)],{...X,cls:'wide'})}
  if(kind==='hero'&&G.me&&G.acct){ /* one character: unlock, upgrade, abilities, skins */
    G.phase='pause';again=[kind,note,what];const a=G.acct,C=CHARS[what],own=a.chars.includes(what),lv=a.ups[what]||0,skin=a.skin[what]||0,using=a.who===what,two=a.ab2.includes(what),abi=a.ab[what]||0;
    const faces=div('faces',CIDS.map(id=>{const e=btn('',()=>menu('hero','',id),'hero');e.title=CHARS[id].n;e.setAttribute('aria-label',CHARS[id].n);e.setAttribute('aria-pressed',id===what);const k=big(frames(id,a.skin[id]||0).idle[0][0][0],1.5);if(!a.chars.includes(id))k.className='lock';e.append(k);return e}));
    const side=div('card1',faces,div('who',div('pic',big(frames(what,skin).idle[0][0][0],2)),div('',el('b',{},C.n),el('small',{},C.desc))),div('line',amt(HEART,C.hp+(lv>0?1:0)),amt(SHIELDI,C.sh+(lv>1?1:0)),amt(GEM,C.en+(lv>2?20:0))),
      !own?act({k:'char',who:what},'Unlock',CHARPRICE[what],'go'):using?el('p',{class:'dim'},'You are playing as '+C.n):act({k:'pick',who:what},'Play as '+C.n,0,'go'));
    let main;if(heroTab==='up')main=UPS.map((u,i)=>{const d=i===4?C.abs[0].plus+(two?' '+C.abs[1].n+': '+C.abs[1].plus:''):i===5?BUFFS[PASSIVE[what]][0]+': '+BUFFS[PASSIVE[what]][1]:i===6?WEAPONS[START2[what]].n:u.d;
      return div('up'+(i<lv?' got':i>lv||!own?' later':''),el('b',{},i<lv?'✓':String(i+1)),el('span',{},u.n,d&&el('small',{},d)),i<lv?null:own&&i===lv?act({k:'up',who:what},'',u.cash,'go'):cash(u.cash))});
    if(heroTab==='ab')main=C.abs.map((b,i)=>{const has=i===0||two,on=own&&abi===i;return div('up'+(on?' got':''),big(ABICON[b.icon],2),el('span',{},b.n,el('small',{},b.desc)),!own?null:on?el('em',{},'In use'):has?act({k:'useab',who:what,i},'Use'):act({k:'ab',who:what},'',ABPRICE,'go'))});
    if(heroTab==='skin')main=div('heroes',SKINS[what].map((k,i)=>{const has=i===0||(a.skins[what]||[]).includes(i),e=act({k:'skin',who:what,i},'',0,'hero');e.append(big(frames(what,i).idle[0][0][0],2),el('span',{},k.n),has?el('em',{},own&&skin===i?'Wearing':'Owned'):cash(k.cash));e.setAttribute('aria-pressed',own&&skin===i);e.disabled=!own;if(!has&&a.cash<k.cash)e.classList.add('poor');return e}));
    panel('Heroes',[twoPane(side,seg([['up','Upgrades'],['ab','Abilities'],['skin','Skins']],()=>heroTab,k=>{heroTab=k;refresh()},'tabs'),div('sc list',main))],{...X,cls:'wide',note,right:cash(a.cash)})}
  if(kind==='forge'&&G.me&&G.acct){
    G.phase='pause';again=[kind];const a=G.acct,L0=lvl(a),n=id=>a.found[id]||0,can=id=>L0>=CRAFTLVL[WEAPONS[id].rar],open=id=>can(id)&&knows(a,id),all=WIDS.filter(i=>!WEAPONS[i].nodrop).sort((x,y)=>RORD.indexOf(WEAPONS[x].rar)-RORD.indexOf(WEAPONS[y].rar));
    if(!all.some(open)&&forgeTab==='Ready')forgeTab='Found';
    const list=all.filter(i=>forgeTab==='Ready'?open(i):forgeTab==='Found'?n(i)>0:forgeTab==='All'||WEAPONS[i].rar===forgeTab),pick=forgePick&&list.includes(forgePick)?forgePick:list.find(open)||list.find(i=>n(i))||null,w=pick&&WEAPONS[pick];
    let side;if(!pick)side=div('card1',L0<CRAFTLVL.common?[el('b',{},'Opens at level '+CRAFTLVL.common),para('Until then, every weapon you pick up still counts. You are level '+L0+'.')]:para('Pick up a weapon a few times on runs, then build it here for your next one. Parts come from chests and enemies.'));
    else if(!n(pick))side=div('card1',el('b',{},'Not found yet'),el('small',{},RAR[w.rar].n+(w.from?'. '+w.from+' drops it':'')));
    else{const k=craftCost(pick);side=weaponCard(pick,...(open(pick)?[partsRow(a.parts,k.parts),a.carry===pick?el('p',{class:'dim'},'Ready for your next run'):act({k:'craft',w:pick},'Craft',k.cash,'go')]:[el('p',{class:'dim'},!can(pick)?'Crafting '+RAR[w.rar].n.toLowerCase()+' weapons opens at level '+CRAFTLVL[w.rar]:'Picked up '+n(pick)+' of '+NEED[w.rar]+' needed')]))}
    const grid=div('grid sc',list.length?list.map(id=>{const e=tile(id,()=>{forgePick=id;refresh()},n(id)>0);if(!open(id)&&n(id))e.append(el('i',{},can(id)?n(id)+'/'+NEED[WEAPONS[id].rar]:'Lv '+CRAFTLVL[WEAPONS[id].rar]));e.setAttribute('aria-pressed',id===pick);if(!open(id))e.classList.add('shut');return e}):el('p',{class:'dim none2'},'Nothing here yet'));
    panel('Workshop',[twoPane(side,seg([['Ready','Ready'],['Found','Found'],['All','All'],...RORD.map(k=>[k,RAR[k].n])],()=>forgeTab,k=>{forgeTab=k;refresh();document.querySelector('.grid').scrollTop=0},'chips sc'),grid,partsRow(a.parts))],{...X,cls:'wide',note,right:cash(a.cash)})}
  if(kind==='over'&&G.over){
    G.phase='over';const o=G.over,win=o.result==='win',st=(n,v)=>div('',el('b',{},String(v)),el('small',{},n));
    panel(win?'You made it out!':'Knocked out',[div('earn',cash(o.cash||0),el('small',{},o.bad?'Badass mode: doubled':'cash earned')),
      div('nums',o.level!=null&&st('Reached',win?'The end':stageName(o.level)),st('Beaten',o.kills||0),st('Time',clockText(o.seconds||0)),st('Coins left',o.coins||0)),
      o.xp!==undefined&&G.acct&&div('gain',el('b',{},'+'+o.xp+' XP'),lvBar(G.acct),o.newLevel>o.level0&&el('p',{class:'new'},'Level '+o.newLevel+'!'+(o.unlocked?.length?' New: '+o.unlocked.join(', '):''))),
      o.parts&&Object.keys(o.parts).length>0&&partsRow(o.parts),o.learned?.length>0&&para('New to craft: ',o.learned.flatMap((id,i)=>[i?', ':'',named(id)])),o.team?.length>0&&teamStats(o.team)],
      {right:el('span',{class:'place'},CHARS[o.who]?.n||''),cls:'ended'+(o.team?.length>2?' many':''),foot:[btn('Back to camp',()=>net.send({t:'camp'}),'go'),btn(G.party?.solo?'Main menu':'Leave the party',()=>net.send({t:'leave'}))]})}
}
