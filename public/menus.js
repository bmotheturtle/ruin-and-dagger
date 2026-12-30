/* Sign-in, title, settings, pause and the other panels */
import { $, G, GLY, INK, SET, c, cv, mk, pline, r, saveSet, size, textW, wakeSound } from '/draw.js';
import { FX, LEAF } from '/fx.js';
import { facts, letGo, net } from '/game.js';
import { Net, api } from '/net.js';
import { stageName } from '/shared/world.js';
import { L } from '/shared/state.js';
import { CHARS, CIDS } from '/shared/heroes.js';
import { FR, icon } from '/art.js';
import { RAR, WEAPONS, WIDS } from '/shared/weapons.js';
const el=(t,o={},...k)=>{const e=document.createElement(t);for(const a in o)if(a==='class')e.className=o[a];else if(a.startsWith('on')||a in e)e[a]=o[a];else e.setAttribute(a,o[a]);e.append(...k.flat().filter(q=>q!=null&&q!==false));return e};
const btn=(s,f,cls='')=>el('button',{type:'button',class:cls,onclick:()=>{wakeSound();FX.sfx('click');f()}},s);
const big=(k,s)=>mk(k.width*s,k.height*s,()=>{c.scale(s,s);c.drawImage(k,0,0)});
/* the title, drawn in the game's own pixels */
function logo(){
  const cn=mk(152,58,()=>{
    const word=(s,x,y,z,top,bot)=>{const k=mk(textW(s)+4,10,()=>{let q=1;for(const ch of s){const g=GLY[ch.charCodeAt(0)-32];g.forEach((b,i)=>{for(let j=0;j<8;j++)if(b>>j&1)r(q+i,1+j,1,1,'#fff')});q+=g.length+1}}),d=k.getContext('2d').getImageData(0,0,k.width,10).data;
      for(const p of[0,1])for(let j=0;j<10;j++)for(let i=0;i<k.width;i++)if(d[(j*k.width+i)*4+3]){if(!p)r(x+i*z-1,y+j*z-1,z+2,z+3,INK);else{r(x+i*z,y+j*z,z,z,j<4?top:bot);if(j===1)r(x+i*z,y+j*z,z,1,'#fff6d8')}}};
    word('Ruin',8,0,3,'#f0a04a','#d8672e');word('&',88,8,2,'#cfc3ae','#a27a78');word('Dagger',24,28,3,'#d5dae4','#8a92a6');
    c.save();c.translate(20,0);pline(100,24,121,3,INK,7);pline(100,24,121,3,'#f4f4f0',3);pline(102,24,122,4,'#a3abbc',1);pline(96,20,104,28,INK,5);pline(97,21,103,27,'#f0c750',3);pline(93,31,98,26,INK,5);pline(94,30,98,26,'#8a5a3a',3);c.restore();
    [[14,28,0],[6,34,2],[20,38,1],[118,30,3],[112,48,0],[78,3,1],[70,24,2]].forEach(([x,y,k])=>{r(x-2,y-1,6,4,INK);r(x-1,y,4,2,LEAF[k]);r(x+1,y,1,1,'#fff0a0')})});
  cn.setAttribute('role','img');cn.setAttribute('aria-label','Ruin & Dagger');return el('div',{class:'logo'},cn)}
const HELP=()=>G.touch?[['Move','Drag on the left side'],['Attack','Hold the right side. It aims for you, or drag to aim'],['Ability','The round button'],['Swap','Tap the weapon boxes'],['Open, buy, grab','The yellow button when it appears'],['Revive','Stand close to a fallen friend']]:[['Move','WASD or arrow keys'],['Aim','Mouse'],['Attack','Hold left click or Space'],['Ability','Shift or K'],['Swap','Q or right click'],['Open, buy, grab','E'],['Revive','Stand close to a fallen friend'],['Menu','P']];
const pairs=l=>el('dl',{},l.flatMap(([a,b])=>[el('dt',{},a),el('dd',{},b)]));
const row=(...k)=>el('div',{class:'bt'},...k),para=(...s)=>el('p',{},...s);
let back='title',notice=null;
function panel(title,kids,cls='',note=''){
  letGo();const m=$('menu');m.hidden=false;m.className='ov '+cls;$('pn').className='pn '+cls;notice=el('p',{class:"warn",role:'alert',hidden:!note},note);
  $('pn').replaceChildren(typeof title==='string'?el('h1',{},title):title,...kids.flat().filter(Boolean),notice);$('pn').scrollTop=0;
  $('pn').querySelector(G.touch?'button.go':'input,button.go')?.focus({preventScroll:true})} /* no surprise keyboard on phones */
export const complain=s=>{if(notice&&!$('menu').hidden){notice.textContent=s;notice.hidden=!s}else FX.say(s,3)};
export const hide=()=>{$('menu').hidden=true;cv.focus({preventScroll:true})};
export function resume(){G.phase='play';if(G.party?.solo)net.send({t:'pause',on:false});hide()}
export function pause(){G.phase='pause';if(G.party?.solo)net.send({t:'pause',on:true});menu('pause')}
function choice(name,opts,get,set){const b=opts.map((o,i)=>{const e=btn(o,()=>{set(i);b.forEach((q,j)=>q.setAttribute('aria-pressed',get()===j));saveSet()},'opt');e.setAttribute('aria-pressed',get()===i);return e});return el('div',{class:'set'},el('span',{},name),el('div',{class:'seg'},b))}
const onoff=(name,k)=>choice(name,['On','Off'],()=>SET[k]?0:1,i=>{SET[k]=!i});
const clockText=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
export function menu(kind,note=''){
  if(kind==='loading'){G.phase='menu';panel(logo(),[el('p',{class:'c'},'Loading')],'title')}
  if(kind==='lost'){G.phase='menu';panel('Reconnecting',[para('The connection dropped. Your place is held for a minute.')])}
  if(kind==='moved'){G.phase='menu';panel('Open somewhere else',[para('This account started playing in another tab or device.'),row(btn('Play here',()=>net.open(),'go'))])}
  if(kind==='signin'){
    G.phase='menu';let busy=false;
    const name=el('input',{name:'username',autocomplete:'username',maxLength:16,required:true,autocapitalize:'none',spellcheck:false}),pw=el('input',{type:'password',name:'password',autocomplete:'current-password',maxLength:128,required:true});
    const go=async path=>{if(busy)return;if(!name.value.trim()||!pw.value)return complain('Enter a name and a password.');busy=true;complain('');
      try{G.user=(await api(path,{name:name.value,password:pw.value})).user;pw.value='';net.open()}catch(e){complain(e.message)}finally{busy=false}};
    panel(logo(),[el('form',{class:'auth',onsubmit:e=>{e.preventDefault();go('login')}},el('label',{},'Name',name),el('label',{},'Password (8+ characters)',pw),row(el('button',{type:'submit',class:'go'},'Log in'),btn('Create account',()=>go('register'))))],'title',note)}
  if(kind==='title'){
    G.phase='menu';const s=G.stats||{},code=el('input',{maxLength:5,autocomplete:'off',autocapitalize:'characters',spellcheck:false,placeholder:'ABCDE','aria-label':'Party code'});
    const extra=[btn('Settings',()=>{back='title';menu('settings')}),btn('How to play',()=>{back='title';menu('help')})];
    if(Net.preview)panel(logo(),[el('p',{class:'c'},'Test version. It runs on this device, solo only.'),el('div',{class:'col'},btn('Play',()=>net.send({t:'solo'}),'go'),extra)],'title',note);
    else panel(logo(),[el('p',{class:'c'},`Welcome, ${G.user.name}. Gold ${s.gold||0}${s.level!=null?', best level '+stageName(s.level):''}${s.wins?', finished '+s.wins+(s.wins===1?' time':' times'):''}`),
      el('div',{class:'col'},btn('Play alone',()=>net.send({t:'solo'}),'go'),btn('Start a party',()=>net.send({t:'create'}))),
      el('form',{class:'join',onsubmit:e=>{e.preventDefault();net.send({t:'join',code:code.value})}},code,el('button',{type:'submit'},'Join party')),
      el('div',{class:'col'},extra,btn('Log out',async()=>{try{await api('logout',{})}catch{}net.close();G.user=null;menu('signin')}))],'title',note)}
  if(kind==='help')panel('How to play',[para('Clear rooms, find weapons and get from floor 1-1 to 3-5. Every fifth level is a boss. You carry two weapons.'),para('Alone, you get one Last stand per floor. With friends or a helper you revive each other instead.'),pairs(HELP()),row(btn('Back',()=>menu(back),'go'))]);
  if(kind==='settings'){
    const vol=el('input',{type:'range',min:0,max:100,id:'vol',value:Math.round(SET.vol*100),oninput(){SET.vol=this.value/100;saveSet()},onchange(){wakeSound();FX.sfx('coin')}});
    panel('Settings',[el('div',{class:'set'},el('label',{htmlFor:'vol'},'Sound volume'),vol),choice('View',['Close','Normal','Far'],()=>SET.zoom,i=>{SET.zoom=i;size()}),choice('Touch button size',['Small','Medium','Large'],()=>SET.btn,i=>{SET.btn=i}),onoff('Aim for me (touch)','autoaim'),onoff('Screen shake','shake'),onoff('Damage numbers','nums'),row(btn('Back',()=>menu(back),'go'))])}
  if(kind==='pause'&&G.me){
    const d=L.kind==='dungeon',solo=G.party?.solo,{fps,ping}=facts(),keep=[];
    if(!solo&&G.party)keep.push(para('Party code ',el('b',{class:'code'},G.party.code),'. Here: '+G.party.members.map(m=>m.name+(m.on?'':' (away)')).join(', ')+'. The game keeps going while this is open.'));
    keep.push(row(btn('Keep playing',resume,'go'),btn('Settings',()=>{back='pause';menu('settings')}),btn('Controls',()=>{back='pause';menu('help')}),solo&&d&&btn('Back to camp',()=>net.send({t:'camp'})),btn(solo?'Main menu':'Leave the party',()=>net.send({t:'leave'}))));
    keep.push(el('p',{class:'sm'},el('b',{},G.me.C.n+': '+G.me.C.ab.n+'. '),G.me.C.ab.desc));
    if(fps)keep.push(el('p',{class:'sm'},fps+' frames a second'+(Net.preview||ping===null?'':', '+ping+' ms to the server and back')));
    if(Net.preview){const t=(s,k)=>btn(s,()=>{resume();net.cheat(k)});keep.push(el('h2',{},'Test tools'),row(d&&[t('Refill everything','refill'),t('One heart','low'),t('Beat this room','beat'),t('Next level','next'),t('Skip to boss','boss')],t('Can or can\'t be hurt','god'),t('50 gold','gold'),btn('Any weapon',()=>menu('rack'))))}
    panel(solo?'Paused':'Menu',keep)}
  if(kind==='start'&&G.me){
    G.phase='pause';let helper=null;const alone=G.party.members.length<2,carry=G.mine.carry,pickRow=el('div',{class:'heroes'}),draw=()=>pickRow.replaceChildren(...[null,...CIDS].map(id=>{const e=btn('',()=>{helper=id;draw()},'hero');e.setAttribute('aria-pressed',helper===id);e.append(id?big(FR[id].idle[0][0][0],2):el('span',{class:'none'},'Solo'),el('span',{},id?CHARS[id].n:'No helper'));return e}));draw();
    panel('Start your adventure',[para('You are the ',el('b',{},G.me.C.n),'. '+(carry?'You are bringing the '+WEAPONS[carry].n+'.':'Buy a weapon in the trading grounds to bring it along.')),
      alone?[para('Bring a computer helper? With a helper there is no Last stand: you revive each other instead.'),pickRow]:para('Everyone in the party goes together. If a friend falls, stand close to revive them.'),
      row(btn('Teleport',()=>{G.phase='play';hide();net.send({t:'go',helper:alone?helper:null})},'go'),btn('Not yet',resume))])}
  if(kind==='rack'&&G.me){
    G.phase='pause';const info=el('p',{class:'info'},'Tap a weapon to hold it.'),grid=el('div',{class:'grid'}),cats=['All',...new Set(WIDS.map(i=>WEAPONS[i].k))];let cat='All';
    const fill=()=>grid.replaceChildren(...WIDS.filter(i=>cat==='All'||WEAPONS[i].k===cat).map(id=>{const w=WEAPONS[id],e=btn('',()=>{if(L.kind==='lobby')net.send({t:'try',w:id});else net.cheat('give',id);const n=el('b',{},w.n);n.style.color=RAR[w.rar].c;info.replaceChildren(n,' '+RAR[w.rar].n+' '+w.k.toLowerCase()+'. Damage '+w.d+(w.num>1?' x '+w.num:'')+', '+(Math.round(10/w.cd)/10)+' per second, '+(w.e?w.e+(w.per?' energy every '+w.per+' shots.':' energy.'):'no energy.')+(w.from?' From '+w.from+'.':''))},'wp');e.title=w.n;e.setAttribute('aria-label',w.n);e.style.borderColor=RAR[w.rar].c;e.append(big(icon(id),2));return e}));
    const tabs=el('div',{class:'seg wrap'},cats.map(k=>{const e=btn(k,()=>{cat=k;[...tabs.children].forEach(q=>q.setAttribute('aria-pressed',q===e));fill()},'opt');e.setAttribute('aria-pressed',k===cat);return e}));fill();
    panel('Weapon rack',[row(btn('Try it out',resume,'go')),info,tabs,grid],'wide')}
  if(kind==='over'&&G.over){
    G.phase='over';const o=G.over,win=o.result==='win',name=CHARS[o.who]?.n||'';
    panel(win?'You made it out!':'Knocked out',[para(win?'All three floors cleared'+(name?' as the '+name:'')+'.':o.level!=null?'You reached '+stageName(o.level)+(name?' as the '+name:'')+'.':'The run is over.'),
      pairs([['Enemies beaten',o.kills||0],['Gold brought home',o.coins||0],['Time',clockText(o.seconds||0)],...(G.stats?.level!=null?[['Best level',stageName(G.stats.level)]]:[])]),
      !G.party?.solo&&para('Going back to camp takes the whole party.'),row(btn('Back to camp',()=>net.send({t:'camp'}),'go'),btn(G.party?.solo?'Main menu':'Leave the party',()=>net.send({t:'leave'})))])}
}
