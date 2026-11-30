/* Клёвые — shared utilities, data, state, layout.
   Classic scripts (no modules) so the game also runs from file://. */

const cv = document.getElementById('c');
const mainCtx = cv.getContext('2d');
let ctx = mainCtx;                         // swapped temporarily to draw previews
const $ = id => document.getElementById(id);
const rnd = (a,b) => a + Math.random()*(b-a);
const pick = a => a[Math.floor(Math.random()*a.length)];
const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
const lerp = (a,b,k) => a + (b-a)*k;
const ROUND = 120;

/* ---------- colour helpers ---------- */
function rgb(hex){ const n = parseInt(hex.slice(1),16); return [n>>16, (n>>8)&255, n&255]; }
function shade(col, k){
  if(!col || col[0] !== '#') return col;
  const [r,g,b] = rgb(col), f = v => clamp(Math.round(v*k),0,255);
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
function mix(a, b, k){
  const A = rgb(a), B = rgb(b);
  return `rgb(${A.map((v,i)=>Math.round(lerp(v,B[i],k))).join(',')})`;
}
function mixHex(a, b, k){
  const A = rgb(a), B = rgb(b);
  return '#' + A.map((v,i)=>Math.round(lerp(v,B[i],k)).toString(16).padStart(2,'0')).join('');
}
function alpha(col, a){ const [r,g,b] = rgb(col); return `rgba(${r},${g},${b},${a})`; }
const RAINBOW_STOPS = ['#ff3b30','#ff9f1c','#ffd23f','#7be22b','#14d2c4','#3b6cff','#9b4dff','#ff4fa3'];

/* ---------- game data ---------- */
const HAIR = [
  {id:'pink',   n:'розовые',    c:'#ff4fa3'},
  {id:'blue',   n:'синие',      c:'#3d6bff'},
  {id:'green',  n:'кислотные',  c:'#7fe02b'},
  {id:'purple', n:'фиолетовые', c:'#9b4dff'},
  {id:'red',    n:'алые',       c:'#ff3b30'},
  {id:'teal',   n:'бирюзовые',  c:'#14d2c4'},
  {id:'white',  n:'платиновые', c:'#ece6f4'},
  {id:'rainbow',n:'радужные',   c:'RAINBOW', rare:true},
];
const STYLES = [
  {id:'split',   n:'сплит-дай'},
  {id:'wolf',    n:'вулфкат'},
  {id:'bangs',   n:'цветная чёлка'},
  {id:'streaks', n:'цветные пряди'},
  {id:'pigtails',n:'низкие хвостики'},
  {id:'buns',    n:'пучки-рожки'},
  {id:'short',   n:'рваное каре'},
];
const RAR = [
  {id:'common', n:'Обычная',     many:'Обычные',     mult:1, col:'#8f98ad', str:.8},
  {id:'rare',   n:'Редкая',      many:'Редкие',      mult:2, col:'#2f80ff', str:1.05},
  {id:'epic',   n:'Эпическая',   many:'Эпические',   mult:4, col:'#a24dff', str:1.35},
  {id:'legend', n:'Легендарная', many:'Легендарные', mult:8, col:'#ffae00', str:1.7},
];
const ODDS = { energy:[62,26,9,3], snus:[34,36,20,10] };
const BAIT = { energy:{down:330, up:420, reel:175}, snus:{down:240, up:310, reel:140} };
const NAMES = ['Ника','Лиса','Ася','Мира','Ева','Вика','Зоя','Яра','Кира','Тая','Рина','Соня','Алиса','Майя','Дана','Ксю','Лера','Влада'];
const QUOTES = ['«Ладно, давай свой энергетик»','«Ты что, с канатки рыбачишь? база»','«Я вообще-то в магаз шла»','«Только не фоткай»','«Окей, это было мило»','«Подпишись на мой тикток»','«А снюс мятный?»','«Кринж, но мне нравится»','«Ты из какого чата?»','«Скинь плейлист»','«Прикольная люлька»'];
const SKIN = ['#f6dccb','#efc8ac','#dcab89','#b98260','#8a5a3e'];
const DARK = '#17131d', WHITE = '#e9e5dc';
const PLAID = ['#8e1d2a','#3f2a6a','#1d4c3a','#2a2a2e'];
const OUT = '#1d1630';

/* ---------- fisher level (persists between rounds) ---------- */
const LV_KEY = 'klevye-fisher';
let prof = {lvl:1, xp:0};
try{ Object.assign(prof, JSON.parse(localStorage.getItem(LV_KEY) || '{}')); }catch(e){}
const xpNeed = l => 120 + (l-1)*90;

// how the fisher looks and what he fishes with, by level
const LOOKS = [
  {lvl:1,  name:'Салага',          desc:'серое худи, бамбуковая удочка, ржавая люлька',
   hair:'#2b231f', tips:null, cut:'messy', top:'hoodie', topCol:'#6c707a', rod:'bamboo', basket:'rust', ex:[]},
  {lvl:3,  name:'Любитель',        desc:'синие кончики, наушники, стеклопластиковая удочка',
   hair:'#211b19', tips:'#3d6bff', cut:'messy', top:'hoodie', topCol:'#22222a', rod:'glass', basket:'paint', ex:['phones']},
  {lvl:5,  name:'Бывалый',         desc:'косуха, цепь, пирсинг, спиннинг с катушкой',
   hair:'#16121c', tips:'#ff3b30', cut:'swoop', top:'leather', topCol:'#18151c', rod:'spin', basket:'stickers', ex:['chain','lip']},
  {lvl:8,  name:'Мастер подсечки', desc:'кислотный ирокез, косуха с шипами, карбоновый спиннинг',
   hair:'#7fe02b', tips:null, cut:'mohawk', top:'studded', topCol:'#18151c', rod:'carbon', basket:'neon', ex:['chain','lip','phones']},
  {lvl:12, name:'Гроза района',    desc:'розовый ирокез, плащ, очки, светящийся спиннинг, хромовая люлька',
   hair:'#ff4fa3', tips:null, cut:'mohawk', top:'coat', topCol:'#1c1622', rod:'led', basket:'chrome', ex:['chain','lip','rings','shades']},
  {lvl:16, name:'Легенда канатки', desc:'радужный ирокез, золотая цепь, золотая удочка и люлька',
   hair:'RAINBOW', tips:null, cut:'mohawk', top:'coat', topCol:'#2a1030', rod:'gold', basket:'gold', ex:['gold','lip','rings','shades','aura']},
];
const lookIndex = (l = prof.lvl) => LOOKS.filter(k => l >= k.lvl).length - 1;
const look = (l = prof.lvl) => LOOKS[lookIndex(l)];
const title = l => look(l).name;
function perks(l = prof.lvl){
  return {
    lineMax: 100 + (l-1)*7,
    reel: 1 + (l-1)*.05,
    pullK: Math.max(.6, 1 - (l-1)*.025),
    window: Math.min(1.3, .7 + (l-1)*.04),
    energy: 9 + l, snus: 4 + Math.ceil(l/2),
  };
}
function saveProf(){ try{ localStorage.setItem(LV_KEY, JSON.stringify(prof)); }catch(e){} }

/* ---------- state ---------- */
let W=0, H=0, DPR=1, cableY=80, lanes=[], gs=1, FK=1;
let state='menu', score=0, timeLeft=ROUND, caughtCount=0, album={}, rarCount={}, t=0, xpRound=0;
let walkers=[], floaters=[], sparks=[];
let bait='energy';
const stock = {energy:0, snus:0};
const cab = {x:0, tx:0, vx:0};
// hook phases: free → nibble → strike → fight → land ; junk uses 'reel'
const hook = {d:20, phase:'free', f:null, timer:0, tension:0, slack:0};
let holding=false, keyDir=0;
let best=0; try{ best = +localStorage.getItem('klevye-best') || 0; }catch(e){}

/* ---------- layout ---------- */
function layout(){
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = W*DPR; cv.height = H*DPR; mainCtx.setTransform(DPR,0,0,DPR,0,0);
  FK = clamp(Math.min(W, H*1.3)/720, 1, 1.45);
  cableY = $('hud').getBoundingClientRect().bottom + 30;
  const top = cableY + 100*FK, street = H - 44, span = street - top;
  lanes = [
    {y: top + span*0.37, pts:10, n:'верхний мост'},
    {y: top + span*0.70, pts:20, n:'нижний мост'},
    {y: street,          pts:35, n:'улица'},
  ];
  gs = clamp((span*0.33)*0.82/160, .42, 1.1);
}
const cableAt = x => { const k = clamp(x/W,0,1); return cableY - 6 + 80*k*(1-k)*.5; };
function rodTip(){ return {x: cab.x + 88*FK, y: cableAt(cab.x) + 80*FK}; }
function hookPos(){ const tp = rodTip(); return {x: tp.x, y: tp.y + hook.d}; }
const HAND_UP = {x:19, y:-168};    // girl's raised hand, relative to her feet, facing right
const groundD = f => lanes[f.lane].y + HAND_UP.y*f.s - rodTip().y;

if(!CanvasRenderingContext2D.prototype.roundRect){
  CanvasRenderingContext2D.prototype.roundRect = function(x,y,w,h){ this.rect(x,y,w,h); };
}
