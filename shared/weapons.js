/* 50 weapons plus one unique per boss.
   The pictures (a) are also used here to know how long a weapon is. They point right with no outline. g:[x,y] is where the weapon is held.
   t: melee | shot | lob | rail | chain | beam | mine     d: damage   cd: seconds between attacks   e: energy   rar: rarity */
import { TAU, W, angDiff, clamp, dist, feel, later, pick, puff, rnd, roll, sfx, show, spawn, withSeed } from './state.js';
import { blocked, hitProp, propsNear } from './world.js';
import { freeEnergy } from './heroes.js';
import { hitMob } from './mobs.js';
import { area, boom, pop } from './step.js';
export const RAR={common:{n:'Common',c:'#d6d0c2',price:14},rare:{n:'Rare',c:'#6cb4ff',price:28},mythic:{n:'Mythic',c:'#cf8aff',price:52},legendary:{n:'Legendary',c:'#ffb52e',price:90},unique:{n:'Unique',c:'#ff6d7a',price:140}};
const SW=["...yy..............","...yywwwwwwwwwwwww.","bbbyywwwwwwwwwwwwww","bbbyyggggggggggggg.","...yy.............."];
export const WEAPONS={
/* fast melee */
sword:{n:'Sword',rar:'common',k:'Fast melee',t:'melee',d:3,cd:.36,range:31,arc:1.3,kb:190,a:SW,g:[1,2]},
dagger:{n:'Rusty Dagger',rar:'common',k:'Fast melee',t:'melee',d:1.9,cd:.19,range:24,arc:1.2,kb:80,a:["..y.......","bbyngggggg","bbyNNgggg.","..y......."],g:[1,1]},
rapier:{n:'Rapier',rar:'rare',k:'Fast melee',t:'melee',thrust:1,d:3.6,cd:.25,range:38,arc:.38,kb:90,a:["..yy..............",".yyyw.............","bbbywwwwwwwwwwwwww","bbbyggggggggggggg.",".yyyg............."],g:[1,2]},
twinfangs:{n:'Twin Fangs',rar:'rare',k:'Fast melee',t:'melee',alt:1,d:2.3,cd:.14,range:26,arc:1.3,kb:60,a:["...ccc........","bbcwwwwww.....","bbcggggwwwww..","...ccc..ggwww."],g:[1,1]},
katana:{n:'Wind Katana',rar:'mythic',k:'Fast melee',t:'melee',d:6,cd:.32,range:35,arc:1.35,kb:150,wave:{v:210,d:3.5,l:.45,look:'wave',col:['#8fe0f8','#ffffff'],pierce:9},a:["....yy.............","rrrryywwwwwwwwww...","RrRryyuuuuuwwwwwwww","....yy.......uuuuww"],g:[2,2]},
/* heavy melee */
mace:{n:'Old Mace',rar:'common',k:'Heavy melee',t:'melee',d:5.6,cd:.66,range:29,arc:1.35,kb:300,a:["..........g.g.","bbbBBBBBBggggg","bbbBBBBBGggggg",".........GGGG.","..........g.g."],g:[1,2]},
axe:{n:'Woodcutter Axe',rar:'common',k:'Heavy melee',t:'melee',d:6.4,cd:.7,range:31,arc:1.45,kb:220,a:["..........wgg..",".........wggggg","bbbbbbbbbbbgggg","BBBBBBBBBBBGGG.","..........GG..."],g:[2,2]},
spear:{n:'Long Spear',rar:'rare',k:'Heavy melee',t:'melee',thrust:1,d:7.5,cd:.55,range:48,arc:.32,kb:200,a:["...............ggg...","bbbbbbbbbbbbbbbwwwww.","BBBBBBBBBBBBBBBggggww","...............ggg..."],g:[5,1]},
greatsword:{n:'Greatsword',rar:'rare',k:'Heavy melee',t:'melee',d:11,cd:.82,range:40,arc:1.6,kb:260,a:["....yy................","....yywwwwwwwwwwwwww..","bbbbyywwwwwwwwwwwwwwww","bbbbyyGGGGGGGGGGGGGGgg","....yygggggggggggggg..","....yy................"],g:[2,2]},
quake:{n:'Quake Hammer',rar:'mythic',k:'Heavy melee',t:'melee',d:13,cd:1,range:34,arc:1.4,kb:320,slam:{r:30,d:9},a:["...........ggggg","...........GgggG","bbbbbbbbbbbGoogG","BBBBBBBBBBBGoogG","...........GgggG","...........GGGGG"],g:[2,2]},
scythe:{n:'Moon Scythe',rar:'mythic',k:'Heavy melee',t:'melee',spin:1,d:13,cd:.72,range:40,arc:3.2,kb:180,a:["..............www..","...............www.","dddddddddddddddvvww","DDDDDDDDDDDDDDDd.ww","................ww.","..............ww..."],g:[4,2]},
ember:{n:'Ember Blade',rar:'legendary',k:'Fast melee',t:'melee',d:9,cd:.34,range:37,arc:1.45,kb:190,fx:{burn:3},wave:{v:180,d:7,l:.55,look:'wave',col:['#f28a3a','#fff0a0'],pierce:9,fx:{burn:3}},a:["....yy..o...o......","....yyoOOoOOOooo...","RrrryyHHHHHHHHHHOo.","RrrryyOOOOOOOOOOoo.","....yy.oo..ooo....."],g:[2,2]},
/* rapid fire */
pistol:{n:'Pocket Pistol',rar:'common',k:'Rapid fire',per:2,t:'shot',d:2.2,cd:.27,e:1,v:230,l:.8,sp:.06,kick:1,col:['#f0c750','#fff6c8'],a:["gggggggg","GGGGGGGG","bbmG....","bb......","bb......"],g:[1,2]},
rattler:{n:'Rattler',rar:'common',k:'Rapid fire',per:3,t:'shot',d:1.15,cd:.09,e:1,v:240,l:.7,sp:.26,kick:1,col:['#f0c750','#fff6c8'],a:["..mmmmmmm...","GGgggggggggg","GGGGGGGGGG..","bbbb.mm.....",".bb..mm.....",".bb..mm....."],g:[2,2]},
blaster:{n:'Crystal Blaster',rar:'rare',k:'Rapid fire',per:2,t:'shot',d:1.9,cd:.13,e:1,v:250,l:1,sp:.08,kick:1,col:['#3fa8e0','#d5f6ff'],a:["....uuuuuu........","GGggggggggggggggu.","bbbGGuuGGGGGGGGGuu","bbbmmmmmmmmm.....",".b..bb...........","....bb..........."],g:[4,2]},
nailgun:{n:'Nail Driver',rar:'rare',k:'Rapid fire',per:2,t:'shot',d:1.9,cd:.12,e:1,v:270,l:.7,sp:.1,kick:1,pierce:1,look:'line',len:5,col:['#a3abbc','#f4f4f0'],a:["..yyyyyyyy...","..yyyyyyyyyGG","bbbYYYYYYYYGG","bbb..gg......",".bb..gg......","....ggg......"],g:[1,2]},
hailstorm:{n:'Hailstorm',rar:'mythic',k:'Rapid fire',per:4,t:'shot',d:1.7,cd:.06,e:1,v:260,l:.8,sp:.2,kick:1,fx:{slow:1},col:['#6cc0ee','#e6f6fd'],a:["....UUUUU..........","GGGGGuuuuGggggggggg","GGGGGuuuuGmmmmmmmmm","bbGGGuuuuGggggggggg","bb..mmmm.GGGGGGGGGG","bb................."],g:[2,3]},
starspray:{n:'Star Sprayer',rar:'legendary',k:'Rapid fire',per:2,t:'shot',d:3,cd:.09,e:1,v:210,l:1.2,sp:.3,kick:1,home:3.5,look:'star',col:['#f0c750','#fff6c8'],a:["...HH.......y..","..HyyH.....yyy.","ppppppppppppyyy","QQQQpppppppQyyy","pp..QQ.....yyy.","pp..........y.."],g:[1,3]},
/* heavy shots */
musket:{n:'Long Musket',rar:'common',k:'Heavy shot',t:'shot',d:9,cd:.95,e:3,v:330,l:1,sp:.02,kick:3,kb:180,col:['#e6dfc8','#ffffff'],a:["....yy...............","bbbbbgggggggggggggggg","bbbbbbbbbbbbbbbGGGGG.","bbbb.yy.............."],g:[4,2]},
blunder:{n:'Blunderbuss',rar:'common',k:'Heavy shot',t:'shot',d:1.6,cd:.78,e:3,num:5,sp:.5,v:200,l:.42,kick:4,kb:75,col:['#f28a3a','#f0c750'],a:["..............yy","..bbyggggygggGyy","bbbbbyggggygggyy","bbb.bbbBBBBBGGyy","bb..bb........yy"],g:[4,2]},
twinbarrel:{n:'Twin Barrel',rar:'rare',k:'Heavy shot',t:'shot',d:1.9,cd:.9,e:4,num:8,sp:.6,v:230,l:.42,kick:4,kb:90,col:['#d8404a','#ffd0a0'],a:["....ggggggggggg","bbbbGGGGGGGGGGG","bbbbggggggggggg","bbb.BBBBBGGGGGG","bb..b.........."],g:[3,2]},
handcannon:{n:'Hand Cannon',rar:'rare',k:'Heavy shot',t:'shot',d:15,cd:.95,e:5,v:230,l:.9,sp:.03,kick:5,kb:340,look:'big',col:['#666e80','#a3abbc'],a:["...yy......yy","..mmmmmmmmmyy","bbmGGGGGGGmyy","bbmmmmmmmmmyy","bb.yy......yy"],g:[1,2]},
needle:{n:'Silent Needle',rar:'mythic',k:'Heavy shot',t:'shot',d:27,cd:1.2,e:6,v:520,l:1,sp:0,kick:4,pierce:4,kb:160,look:'line',len:14,col:['#d8404a','#ffffff'],a:["......mmmm............","......mrmm............","dddddddddddddddddddddd","dddDDDDDDDDddddd......","dd..mm................"],g:[4,3]},
raillance:{n:'Rail Lance',rar:'legendary',k:'Heavy shot',t:'rail',d:40,cd:1.35,e:9,kick:5,w:5,col:['#39d0c0','#ffffff'],a:["...cccccccccccccccc.","GGGggggggggggggggggg","GGGcwcwcwcwcwcwcwcww","bbGggggggggggggggggg","bb.cccccccccccccccc."],g:[3,2]},
/* explosive */
firework:{n:'Firework Tube',rar:'common',k:'Explosive',t:'shot',d:7,cd:.75,e:3,v:150,l:.9,sp:.25,kick:2,ex:20,wob:1,look:'rocket',col:['#ff8ac0','#fff6c8'],a:["..rrwwrrwwrrw","..rrwwrrwwrrw","bbrrwwrrwwrrw","bb..........."],g:[1,2]},
thumper:{n:'Thumper',rar:'rare',k:'Explosive',t:'lob',d:9.5,cd:.85,e:4,ex:28,kick:3,look:'ball',col:['#3da650','#d8ffd0'],a:["...EEEEEE.....","GGgEeeeeEggggg","bbbEeeeeEggggg","bbbEEEEEEGGGGG","bb.....b......"],g:[1,2]},
minelayer:{n:'Mine Layer',rar:'rare',k:'Explosive',t:'mine',d:13,cd:.7,e:4,ex:30,col:['#d8404a','#ffffff'],a:["...ggggg....","..gGGGGGgggg","bbgGrrrGgggg","bbgGGGGGgggg","bb.ggggg...."],g:[1,2]},
rocket:{n:'Rocket Tube',rar:'mythic',k:'Explosive',t:'shot',d:21,cd:1.05,e:7,v:190,l:1.4,sp:.03,kick:5,ex:34,look:'rocket',col:['#d8404a','#f0c750'],a:["GG..............rr","EEEEEEEEEEEEEEEErrr","eeeeeeeeeeeeeeeerrr","EEEbbEEEEEEEEEEErrr","GG.bb...bb......rr"],g:[8,3]},
cluster:{n:'Cluster Cannon',rar:'legendary',k:'Explosive',t:'lob',d:24,cd:1.2,e:11,ex:32,split:6,kick:5,look:'ball',col:['#f28a3a','#fff0a0'],a:["....yyyyy......oo","mmmmyoooymmmmmmoo","GGGGyoooyGGGGGGoo","mmmmyoooymmmmmmoo","bbb.yyyyy......oo","bb..............."],g:[2,3]},
/* bows */
shortbow:{n:'Short Bow',rar:'common',k:'Bow',t:'shot',bow:1,d:3.6,cd:.42,e:0,v:250,l:.9,sp:.03,look:'line',len:8,col:['#8a5a3a','#f4f4f0'],a:["..bb....","...bbb..",".....bb.","......bb","......bb",".....bb.","...bbb..","..bb...."],g:[3,4]},
longbow:{n:'Longbow',rar:'rare',k:'Bow',t:'shot',bow:1,d:8.5,cd:.72,e:1,v:330,l:1.1,sp:.01,pierce:2,kb:110,look:'line',len:11,col:['#5f3f2b','#f4f4f0'],a:["y.......",".bbb....","...bbb..",".....bb.","......bb","......yy","......yy","......bb",".....bb.","...bbb..",".bbb....","y......."],g:[4,6]},
trident:{n:'Trident Bow',rar:'rare',k:'Bow',t:'shot',bow:1,d:3.4,cd:.52,e:2,num:3,sp:.42,v:260,l:.9,look:'line',len:8,col:['#3da650','#d8ffd0'],a:["ee......",".eEE....","...EEe..",".....EE.","....eeEE","....eeEE",".....EE.","...EEe..",".eEE....","ee......"],g:[4,5]},
frostbow:{n:'Frost Bow',rar:'mythic',k:'Bow',t:'shot',bow:1,d:8.5,cd:.5,e:2,v:290,l:1,sp:.02,fx:{freeze:.9},look:'line',len:10,col:['#6cc0ee','#e6f6fd'],a:["w.......",".uUU....","...UUu..",".u...UU.","....wwUU","....wwUU",".u...UU.","...UUu..",".uUU....","w......."],g:[4,5]},
repeater:{n:'Repeater Crossbow',rar:'mythic',k:'Bow',per:2,t:'shot',d:4.6,cd:.19,e:1,v:300,l:.9,sp:.05,pierce:1,kick:1,look:'line',len:7,col:['#8a5a3a','#f4f4f0'],a:["........gg....",".........ggg..","..BBBB.....gg.","bbbbbbbbbbbbgg","bbbyyyybbbbbgg","bb..BB.....gg.",".........ggg..","........gg...."],g:[2,4]},
phoenixbow:{n:'Phoenix Bow',rar:'legendary',k:'Bow',t:'shot',bow:1,d:14,cd:.55,e:3,v:270,l:1.2,sp:.02,ex:22,home:2.2,fx:{burn:4},look:'bird',col:['#f28a3a','#fff0a0'],a:["y........","oOO......","..rOO....","....rOo..","..H...rOo","..HH..yyO","..HH..yyO","..H...rOo","....rOo..","..rOO....","oOO......","y........"],g:[5,6]},
/* thrown */
knives:{n:'Throwing Knives',rar:'common',k:'Thrown',t:'shot',hide:1,d:2.8,cd:.23,e:0,v:260,l:.6,sp:.08,look:'spin',a:["..y.....","bbywwwww","bbyggggg","..y....."],g:[2,1]},
shuriken:{n:'Bouncing Star',rar:'rare',k:'Thrown',t:'shot',hide:1,d:3,cd:.2,e:1,v:230,l:1.4,sp:.05,bounce:3,look:'spin',a:["...gg...","...gw...",".g.gg.g.","ggwGGwgg","ggwGGwgg",".g.gg.g.","...wg...","...gg..."],g:[3,4]},
boomerang:{n:'Boomerang',rar:'rare',k:'Thrown',t:'shot',hide:1,ret:1,d:6,cd:.7,e:0,v:230,l:1.1,sp:0,pierce:99,kb:130,look:'spin',a:["bbb.....","ybbb....",".ybbb...","...bbb..","...ybbb.","..ybbb..",".ybbb...","bbbb....","bb......"],g:[4,4]},
bomb:{n:'Round Bomb',rar:'common',k:'Thrown',t:'lob',hide:1,d:8,cd:.8,e:2,ex:27,look:'self',col:['#33303f','#f0c750'],a:["......oy.",".....b...","..mmm....",".mwmmm...",".mmmmm...",".mmmmm...","..mmm...."],g:[3,4]},
toxicflask:{n:'Toxic Flask',rar:'rare',k:'Thrown',t:'lob',hide:1,d:3,cd:.9,e:3,ex:20,cloud:{r:30,t:4.5,d:1.6,c:'#7ddc4a'},look:'self',col:['#5fd068','#d8ffd0'],a:["...bb...","...gg...","..gwwg..",".gweeeg.",".geeeeg.",".geeeEg.","..gEEg.."],g:[3,4]},
javelin:{n:'Storm Javelin',rar:'mythic',k:'Thrown',t:'shot',hide:1,d:12,cd:.68,e:3,v:340,l:.9,sp:.01,kb:200,zap:3,look:'fly',a:["............yy...","yyUUUUUUUUUUHyyyy","yyuuuuuuuuuuyHHy.","............yy..."],g:[7,2]},
chakram:{n:'Sun Chakram',rar:'legendary',k:'Thrown',t:'shot',hide:1,ret:1,home:1.5,d:11,cd:.58,e:2,v:260,l:1.3,sp:0,pierce:99,kb:120,look:'spin',a:["....HH....","..yyyyyy..",".yyOOOOyy.",".yO....Oy.","HyO....OyH","HyO....OyH",".yO....Oy.",".yyOOOOyy.","..yyyyyy..","....HH...."],g:[4,5]},
/* special */
sparkwand:{n:'Spark Wand',rar:'common',k:'Special',t:'shot',d:2.6,cd:.33,e:1,v:190,l:1.1,sp:.05,home:3,look:'star',col:['#8fe0f8','#ffffff'],a:["..........uu","bbbbbbbbbuwu","BBBBBBBBBuuu","..........u."],g:[2,1]},
bubbler:{n:'Bubble Blower',rar:'common',k:'Special',t:'shot',d:2.7,cd:.3,e:1,v:75,l:2.2,sp:.4,block:1,look:'bubble',col:['#8fe0f8','#ffffff'],a:["........iii","iiiiiiiii.i","ppppppppi.i","bb......iii"],g:[2,1]},
emberstaff:{n:'Ember Staff',rar:'rare',k:'Special',t:'shot',d:6,cd:.48,e:2,v:200,l:1.1,sp:.03,ex:18,fx:{burn:2.5},look:'orb',col:['#f28a3a','#fff0a0'],a:["...............yy.","..............yoO.","bbbbbbbbbbbbbbyoHo","BBBBBBBBBBBBBByoOo","..............yoo.","...............yy."],g:[5,2]},
midas:{n:'Midas Gun',rar:'rare',k:'Special',per:2,t:'shot',d:3.4,cd:.25,e:1,v:240,l:.9,sp:.06,kick:1,gold:.16,look:'coin',col:['#f0c750','#fff6c8'],a:["...HHHHHHHHH","yyyyyyyyyyyy","YYyyrryyyyyy","YYY.YY......",".YY........."],g:[1,2]},
stormrod:{n:'Storm Rod',rar:'mythic',k:'Special',t:'chain',d:7,cd:.42,e:3,num:4,range:120,col:['#f0e070','#ffffff'],a:["............H.H.","............HyH.","UUUUUUUUUUUUyyyy","DDDDDDDDDDDDyyyy","............HyH.","............H.H."],g:[4,2]},
dragon:{n:'Dragon Breath',rar:'mythic',k:'Special',per:3,t:'shot',d:1.5,cd:.07,e:1,v:170,l:.42,sp:.42,pierce:3,fx:{burn:2},look:'flame',col:['#f28a3a','#fff0a0'],a:["....ee....e.....","..eeeeeeeeeeee..","rreEEEEEEEEEeeee","rrEEyEEEEEEw.w..","rrEEEEEEEEEEEEe.",".r..bb.........."],g:[3,3]},
sunbeam:{n:'Sunbeam Prism',rar:'mythic',k:'Special',per:3,t:'beam',d:1.7,cd:.07,e:1,w:3,range:170,col:['#f0c750','#ffffff'],a:["....yyyy....yy..","yyyyHHHHyyyyHHw.","YYYYuuuuYYYYuuww","yyyyHHHHyyyyHHw.","bb..yyyy....yy.."],g:[1,3]},
voidorb:{n:'Void Orb',rar:'legendary',k:'Special',t:'shot',d:6.5,cd:1.7,e:9,v:62,l:2.6,sp:0,pierce:999,pull:74,look:'void',kick:2,col:['#6a3a96','#1a1622'],a:["...........QQQ...","..........QmmmQ..","ddddddddddQmpmmQ.","DDDDDDDDDDQmmpmQ.","..........QmmmQ..","...........QQQ..."],g:[3,2]},
/* uniques: one from each boss */
rootcleaver:{n:'Rustroot Cleaver',rar:'unique',from:'Old Rustroot',k:'Unique',t:'melee',d:17,cd:.7,range:42,arc:1.6,kb:240,roots:{d:9,n:6},a:["....bb......oooo.....","....bbbBBBBBBBBBBoo..","BBbbbbbbBbbbbbBbbbboo","BBbbbbbbbbBbbbbbbBboo","....bbbNNNNNNNNNNN...","....bb..NNNNNN......."],g:[2,2]},
gloopgun:{n:'Royal Gloop Launcher',rar:'unique',from:'King Gloop',k:'Unique',t:'shot',d:7,cd:.42,e:3,v:170,l:2.2,sp:.12,bounce:4,ex:20,kids:3,kick:3,look:'goo',col:['#5fd068','#d8ffd0'],a:["..y.y.y..........","..yyyyy....EEEE..","GGeeeeeeeeeeeeeE.","GGewweeeeeeeeeeeE","bbEEEEEEEEEEEEEE.","bb..........EEE.."],g:[1,3]},
icicle:{n:"Warden's Icicle",rar:'unique',from:'Frostbite Warden',k:'Unique',t:'melee',thrust:1,d:13,cd:.42,range:46,arc:.4,kb:160,fx:{freeze:1},fan:{num:5,sp:.7,d:3.5,v:260,l:.6,look:'line',len:8,col:['#6cc0ee','#e6f6fd'],fx:{slow:2}},a:["....UU..............","....UUwwwwwwwu......","ddddUUwwwwwwwwwwwwuu","ddddUUuuuuuuuuuuuUU.","....UUUUUUUUUU......","....UU.............."],g:[2,2]},
prismray:{n:'Prism Ray',rar:'unique',from:'Prism Queen',k:'Unique',per:2,t:'beam',tri:1,d:2.1,cd:.07,e:1,w:3,range:190,col:['#cf8aff','#ffffff'],a:["......pp......vv..","ppppppvvppppppwwv.","QQQQppwwQQQQQQvvww","ppppppvvppppppwwv.","QQ....pp......vv.."],g:[2,2]},
forgehammer:{n:"Guardian's Hammer",rar:'unique',from:'Forge Guardian',k:'Unique',t:'melee',d:26,cd:.95,range:38,arc:1.5,kb:340,fx:{burn:4},slam:{r:42,d:20,fire:1},a:["............GgggggG","............GoooogG","bbbbbbbbbbbbGoHHogG","BBBBBBBBBBBBGoHHogG","............GoooogG","............GgggggG"],g:[3,2]},
baronscythe:{n:"Baron's Scythe",rar:'unique',from:'Bone Baron',k:'Unique',t:'melee',spin:1,d:18,cd:.62,range:44,arc:3.2,kb:170,skulls:{d:9,n:3},a:["..............nnnn...","................nnnn.","QQQQQQQQQQQQQQQeennnn","ddddddddddddddde..nnn","..................nnn","................nnn.."],g:[5,2]}
};
export const WIDS=Object.keys(WEAPONS);
for(const id of WIDS){const w=WEAPONS[id];w.id=id;w.e=w.e||0;w.kb=w.kb??50;w.num=w.num||1;w.len0=Math.max(...w.a.map(q=>q.length));w.R=Math.ceil(Math.max(w.len0-w.g[0],w.g[0],w.g[1],w.a.length-w.g[1])*1.12)+3}

/* ---------- which rarity drops: deeper levels give better weapons ---------- */
function rollRarity(n,luck=0){
  const w=[['common',Math.max(6,68-5.5*n-luck*20)],['rare',26+1.4*n+luck*4],['mythic',4+2.4*n+luck*8],['legendary',.6+Math.max(0,(n-1)*1.25)+luck*4]];
  let t=roll()*w.reduce((s,q)=>s+q[1],0);for(const[q,v]of w)if((t-=v)<=0)return q;return'common'}
export const rollWeapon=(n,luck,not=[])=>{const q=rollRarity(n,luck),l=WIDS.filter(i=>WEAPONS[i].rar===q&&!not.includes(i));return pick(l)};

/* ---------- attacking ---------- */
export function pivot(h,ang,gun){const side=(gun?8:9)*Math.max(0,-Math.sin(ang));return{x:Math.round(h.x)+(h.flip?(gun?-1:1)-side:(gun?0:-2)+side),y:Math.round(h.y)-7}}
function muzzle(h){const w=WEAPONS[h.slots[h.cur]],p=pivot(h,h.aim,true),u=w.len0-w.g[0]-1;return{x:p.x+Math.cos(h.aim)*u,y:p.y+Math.sin(h.aim)*u}}
/* a safe place for a shot to start: never on the far side of a wall */
function origin(h){const m=muzzle(h);return blocked(m.x,m.y+5,1,1,1)?{x:h.x+Math.cos(h.aim)*4,y:h.y-7+Math.sin(h.aim)*4}:m}
export const shotFrom=(h,w,x,y,a,o={})=>spawn('shots',{own:h,x,y,vx:Math.cos(a)*w.v,vy:Math.sin(a)*w.v,l:w.l*(w.num>3?rnd(.8,1.1):1),l0:w.l,d:w.d*h.dmul,kb:w.kb??50,pierce:w.pierce||0,bounce:w.bounce||0,home:w.home||0,ex:w.ex||0,fx:w.fx,look:w.look||'dot',col:w.col||['#a3abbc','#f4f4f0'],len:w.len,wid:w.id,ret:w.ret,pull:w.pull,block:w.block,gold:w.gold,zap:w.zap,kids:w.kids,wob:w.wob?rnd(.1,TAU):0,t:0,lag:h.lag||0,...o});
const flash=(h,x,y,t,big,col)=>show('flash',h.id,x,y,t,big,col);
/* where a mob was on this player's screen when they attacked. In the browser that is simply where it is drawn */
export const view=(m,lag)=>W.client?m.v:lag&&m.past?m.past[Math.max(0,m.past.length-1-(m.at-(W.tick-lag)))]||m:m;
export function attack(h){
  const w=WEAPONS[h.slots[h.cur]];if(h.cd>0||h.state!=='ok')return;
  if(w.e&&!freeEnergy(h)&&!(w.per&&(h.shotN=(h.shotN||0)+1)%w.per&&h.en>=w.e)){if(h.en<w.e){h.cd=.35;feel('num',h.x,h.y-32,'No energy','#8fe0f8');return}h.en-=w.e}
  h.cd=w.cd;
  if(w.t==='melee'){h.sw=0;h.swT=Math.min(.3,w.cd*.88);if(!W.mute)h.struck=new Set();h.fired=false;h.side=w.alt?-(h.side||1):1;sfx('swing',w.cd>.5?1.3:.8);return}
  h.kick=w.kick||0;
  if(!W.mute)withSeed(h.seq*7919+h.id*31,()=>fire(h,w)); /* same spread on both sides */
  if(w.kick>2){h.kx-=Math.cos(h.aim)*18*w.kick;h.ky-=Math.sin(h.aim)*18*w.kick;feel('shake',w.kick*.5)}
}
function fire(h,w){
  const a=h.aim,m=origin(h);
  if(w.t==='shot'){
    for(let i=0;i<w.num;i++)shotFrom(h,w,m.x,m.y,a+(w.num>1?(i/(w.num-1)-.5)*w.sp:rnd(-w.sp/2,w.sp/2)));
    if(w.kick)flash(h,m.x,m.y,.05,w.kick>2,w.col[0]);
    sfx(w.cd>.6?'heavy':w.look==='star'||w.look==='orb'?'zap':'shoot',w.cd<.12?.6:1);
  }else if(w.t==='lob'){
    const tg=aimSpot(h,130),T=clamp(Math.hypot(tg.x-m.x,tg.y-h.y)/190,.3,.75);
    spawn('lobs',{own:h,x:m.x,y:h.y,z:8,vx:(tg.x-m.x)/T,vy:(tg.y-h.y)/T,t:0,T,vz0:130*T-8/T,d:w.d*h.dmul,ex:w.ex,split:w.split,cloud:w.cloud,look:w.look,wid:w.id,col:w.col});
    sfx('swing');if(w.kick)flash(h,m.x,m.y,.05,true,w.col[0]);
  }else if(w.t==='mine'){
    const x=h.x+Math.cos(a)*14,y=h.y+Math.sin(a)*12,no=blocked(x,y,4,3);
    if(W.server){W.mines.push({id:W.nid++,own:h,x:no?h.x:x,y:no?h.y:y,t:0,d:w.d*h.dmul,ex:w.ex});if(W.mines.length>30)W.mines.shift()}sfx('click');
  }else if(w.t==='rail'||w.t==='beam'){
    for(const o of w.tri?[-.26,0,.26]:[0])ray(h,m.x,m.y,a+o,w);
    if(w.t==='rail'){feel('shake',4);sfx('heavy',1.2);flash(h,m.x,m.y,.07,true,w.col[0])}else sfx('zap',.35);
  }else if(w.t==='chain'){
    const f=W.mobs.filter(q=>{const v=view(q,h.lag);return!q.dead&&Math.hypot(v.x-h.x,v.y-h.y)<w.range&&Math.abs(angDiff(Math.atan2(v.y-6-m.y,v.x-m.x),a))<.7}).sort((p,q)=>dist(p,h)-dist(q,h))[0];
    if(f)chainBolt(m.x,m.y,f,w.num,w.d*h.dmul,h,80,w.col[0]);else spawn('bolts',{p:[[m.x,m.y],[m.x+Math.cos(a)*45,m.y+Math.sin(a)*45]],t:.12,col:w.col[0]});
    sfx('zap');
  }
}
/* straight-line weapons that hit at once */
function ray(h,x,y,a,w){
  const cs=Math.cos(a),sn=Math.sin(a),max=w.range||360;let L=0;while(L<max&&!blocked(x+cs*L,y+5+sn*L,1,1,1))L+=3;
  const p=blocked(x+cs*(L+2),y+5+sn*(L+2),2,2,1);if(p&&p.kind)hitProp(p,w.d*h.dmul);
  for(const m of [...W.mobs]){const o=view(m,h.lag),u=(o.x-x)*cs+(o.y-m.mid-y)*sn,v=Math.abs(-(o.x-x)*sn+(o.y-m.mid-y)*cs);if(!m.dead&&u>-4&&u<L+6&&v<m.rad+w.w)hitMob(m,w.d*h.dmul,a,w.t==='rail'?220:12,h,w.fx)}
  for(const s of W.shots)if(s.foe&&w.t==='rail'){const u=(s.x-x)*cs+(s.y-y)*sn,v=Math.abs(-(s.x-x)*sn+(s.y-y)*cs);if(u>0&&u<L&&v<6)pop(s)}
  const t=w.t==='rail'?.22:.08;spawn('rays',{x,y,x1:x+cs*L,y1:y+sn*L,t,t0:t,w:w.w,col:w.col});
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
  const w=WEAPONS[h.slots[h.cur]];h.sw+=dt*h.rate;const q=h.sw/h.swT;
  if(q>.16&&q<.62){
    if(!W.mute)reach(h,w);
    if(!h.fired&&q>.3){h.fired=true;if(!W.mute)follow(h,w)}
  }
  if(q>=1)h.sw=-1;
}
function reach(h,w){
  const hit=h.struck||(h.struck=new Set()),inArc=(x,y,pad)=>{const dx=x-h.x,dy=y-(h.y-7),d=Math.hypot(dx,dy);return d<w.range+pad&&(Math.abs(angDiff(Math.atan2(dy,dx),h.aim))<w.arc||d<11)};
  for(const m of [...W.mobs]){const v=view(m,h.lag);if(!m.dead&&!hit.has(m.id)&&inArc(v.x,v.y-m.mid,m.rad-3)){hit.add(m.id);hitMob(m,w.d*h.dmul,Math.atan2(v.y-h.y,v.x-h.x),w.kb,h,w.fx);feel('shake',w.d>8?2.5:1)}}
  for(const p of propsNear(h.x,h.y,w.range+12))if(p.hp&&!hit.has('p'+p.id)&&inArc(clamp(h.x,p.x,p.x+p.w),clamp(h.y-7,p.y-6,p.y+p.h),3)){hit.add('p'+p.id);hitProp(p,w.d*h.dmul)}
  for(const s of W.shots)if(s.foe&&!s.big&&inArc(s.x,s.y,3))pop(s)}
/* what some weapons do halfway through a swing */
function follow(h,w){
  const cs=Math.cos(h.aim),sn=Math.sin(h.aim),x=h.x+cs*12,y=h.y-7+sn*12;
  if(w.wave&&!blocked(x,y+5,1,1,1))shotFrom(h,{...w.wave,id:w.id,kb:60},x,y,h.aim);
  if(w.fan)for(let i=0;i<w.fan.num;i++)shotFrom(h,{...w.fan,num:1,id:w.id},h.x,h.y-7,h.aim+(i/(w.fan.num-1)-.5)*w.fan.sp);
  if(w.slam){const X=h.x+cs*22,Y=h.y+sn*20;boom(X,Y,w.slam.r,w.slam.d*h.dmul,h,{burn:w.slam.fire?3:0},'#f0c750');if(w.slam.fire)spawn('zones',{kind:'fire',own:h,x:X,y:Y,R:20,t:2.5,d:2*h.dmul})}
  if(w.roots)for(let i=0;i<w.roots.n;i++){const X=h.x+cs*(24+i*13),Y=h.y+sn*(24+i*13);if(blocked(X,Y,2,2,1))break;later(i*.05,()=>{spawn('spikesFx',{x:X,y:Y,t:.45});area(X,Y,11,w.roots.d*h.dmul,h);puff(X,Y,4,['#8a5a3a','#d8672e'])})}
  if(w.skulls)for(let i=0;i<w.skulls.n;i++)shotFrom(h,{v:120,l:2,d:w.skulls.d,home:4,look:'skull',col:['#e6dfc8','#7cff9a'],id:w.id},h.x,h.y-7,h.aim+(i-1)*.9);
}
