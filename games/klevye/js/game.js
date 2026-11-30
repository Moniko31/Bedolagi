/* Клёвые — rules, input, UI and the main loop. */

/* ---------- audio ---------- */
let ac = null;
function beep(f1,f2,dur,type='sine',vol=.12){
  try{
    ac = ac || new (window.AudioContext||window.webkitAudioContext)();
    const o=ac.createOscillator(), g=ac.createGain();
    o.type=type; o.frequency.setValueAtTime(f1,ac.currentTime);
    o.frequency.exponentialRampToValueAtTime(f2,ac.currentTime+dur);
    g.gain.setValueAtTime(vol,ac.currentTime); g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+dur);
    o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime+dur);
  }catch(e){}
}

/* ---------- level ---------- */
function addXP(n){
  prof.xp += n; xpRound += n;
  while(prof.xp >= xpNeed(prof.lvl)){
    const before = lookIndex();
    prof.xp -= xpNeed(prof.lvl); prof.lvl++;
    stock.energy++; stock.snus++; updateBait();
    const tip = rodTip();
    floaters.push({x:tip.x, y:tip.y+40, txt:`УРОВЕНЬ ${prof.lvl}!`, col:'#ffd23f', life:2});
    burst(cab.x, cableAt(cab.x)+30, '#ffd23f', 40);
    const L = look();
    const msg = lookIndex() > before
      ? `<span class="tag" style="background:#ff4fa3">Новый образ</span>${L.name}: ${L.desc}`
      : `<span class="tag" style="background:#19c3b3">Уровень ${prof.lvl}</span>леска крепче, катушка быстрее, +1 к каждой наживке`;
    setTimeout(() => toast(msg), 900);
    [523,659,784,1046].forEach((f,i) => setTimeout(() => beep(f, f*1.01, .18, 'triangle'), i*90));
  }
  saveProf(); renderLevel();
}
function nextLook(){ return LOOKS.find(k => k.lvl > prof.lvl); }
function lvlHTML(extra=''){
  const need = xpNeed(prof.lvl), p = perks(), nl = nextLook();
  return `Уровень ${prof.lvl} — ${title(prof.lvl)}${extra}
    <div class="bar"><i style="width:${Math.round(prof.xp/need*100)}%"></i></div>
    <small>${prof.xp} / ${need} опыта · леска ${p.lineMax} · катушка +${Math.round((p.reel-1)*100)}% · наживка ${p.energy}+${p.snus}</small>
    ${nl ? `<small>Следующий образ на ур. ${nl.lvl}: ${nl.desc}</small>` : '<small>Максимальный образ открыт</small>'}`;
}
function renderLevel(){
  $('lvl').textContent = prof.lvl;
  $('xpfill').style.width = Math.round(prof.xp / xpNeed(prof.lvl) * 100) + '%';
}
function drawPreview(id){
  const pc = $(id); if(!pc) return;
  const r = Math.min(2, window.devicePixelRatio||1), w = pc.clientWidth || 300, h = 170;
  pc.width = w*r; pc.height = h*r;
  const c = pc.getContext('2d'); c.setTransform(r,0,0,r,0,0);
  const g = c.createLinearGradient(0,0,0,h); g.addColorStop(0,'#271a45'); g.addColorStop(1,'#9c3f62');
  c.fillStyle = g; c.fillRect(0,0,w,h);
  ctx = c;
  const k = 1.5, x = w/2/k - 24, yc = 8;
  c.save(); c.scale(k,k);
  c.strokeStyle = '#0c0912'; c.lineWidth = 2; c.beginPath(); c.moveTo(0,yc); c.lineTo(w/k,yc); c.stroke();
  drawFisher(x, yc, look(), {});
  c.restore();
  ctx = mainCtx;
}

/* ---------- spawning ---------- */
function spawnJunk(){
  const r = Math.random();
  const dir = Math.random()<.5 ? 1 : -1;
  if(r < .45){
    const lane = Math.floor(Math.random()*3);
    return {kind:'pigeon', lane, x: dir>0?-30:W+30, y:lanes[lane].y, dir, speed:rnd(30,50), walk:rnd(0,6), phase:0, s:gs*1.5, cool:0};
  }
  const kind = r < .7 ? 'clock' : 'bag';
  const by = rnd(cableY+130, lanes[2].y-60);
  return {kind, x: dir>0?-30:W+30, y:by, baseY:by, dir, speed:rnd(30,55), phase:rnd(0,6), s:1, cool:0};
}
const wantGirls = () => clamp(Math.round(W/140), 5, 10);
function populate(){ walkers=[]; for(let i=0;i<wantGirls();i++) walkers.push(spawnGirl(true)); }

/* ---------- input ---------- */
cv.addEventListener('pointerdown', e => {
  cab.tx = e.clientX; holding = true; cv.setPointerCapture(e.pointerId); strike();
});
cv.addEventListener('pointermove', e => { if(e.pointerType==='mouse' || holding) cab.tx = e.clientX; });
const up = () => holding = false;
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
window.addEventListener('keydown', e => {
  if(e.code==='ArrowLeft'||e.code==='KeyA') keyDir=-1;
  if(e.code==='ArrowRight'||e.code==='KeyD') keyDir=1;
  if(e.code==='Space'||e.code==='ArrowDown'||e.code==='KeyS'){
    e.preventDefault();
    if(!e.repeat) strike();
    holding = true;
  }
  if(e.code==='Digit1') setBait('energy');
  if(e.code==='Digit2') setBait('snus');
});
window.addEventListener('keyup', e => {
  if((e.code==='ArrowLeft'||e.code==='KeyA') && keyDir<0) keyDir=0;
  if((e.code==='ArrowRight'||e.code==='KeyD') && keyDir>0) keyDir=0;
  if(e.code==='Space'||e.code==='ArrowDown'||e.code==='KeyS') holding=false;
});
function setBait(b){
  if(hook.phase !== 'free' && hook.phase !== 'reel') return;   // no swapping mid-bite
  bait = b; updateBait();
}
function updateBait(){
  document.querySelectorAll('#bait button').forEach(btn => {
    const on = btn.dataset.b === bait;
    btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', on);
    btn.classList.toggle('empty', stock[btn.dataset.b] <= 0);
  });
  $('cnt-energy').textContent = stock.energy; $('cnt-snus').textContent = stock.snus;
}
document.querySelectorAll('#bait button').forEach(btn => btn.addEventListener('click', () => { setBait(btn.dataset.b); btn.blur(); }));

/* ---------- UI ---------- */
let toastTimer = 0;
function toast(html,bad){
  const el=$('toast'); el.innerHTML=html; el.classList.toggle('bad',!!bad); el.classList.add('show');
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('show'), 2600);
}
function hud(){
  $('score').textContent = score;
  $('time').textContent = Math.ceil(timeLeft); $('timePill').classList.toggle('warn', timeLeft<10);
}
function startGame(){
  score=0; timeLeft=ROUND; caughtCount=0; album={}; rarCount={}; xpRound=0;
  const p = perks(); stock.energy = p.energy; stock.snus = p.snus; bait='energy'; updateBait();
  resetHook(); cab.x=cab.tx=W/2;
  populate(); state='play';
  $('start').hidden=true; $('end').hidden=true; hud(); renderLevel();
  beep(300,600,.15,'triangle');
}
function endGame(reason){
  state='end'; holding=false; resetHook();
  if(score>best){ best=score; try{ localStorage.setItem('klevye-best',best); }catch(e){} }
  $('endTitle').textContent = reason || 'Время вышло';
  $('final').textContent = score;
  $('best').textContent = score>=best && score>0 ? 'Новый рекорд!' : 'Рекорд: '+best;
  $('lvlEnd').innerHTML = lvlHTML(` · +${xpRound} опыта`);
  $('rars').innerHTML = RAR.map(r => `<div style="background:${r.col}">${rarCount[r.id]||0}<small>${r.many}</small></div>`).join('');
  $('album').innerHTML = HAIR.map(h => {
    const bgc = h.rare ? 'conic-gradient(#ff3b30,#ffd23f,#7be22b,#14d2c4,#3b6cff,#9b4dff,#ff4fa3,#ff3b30)' : h.c;
    const n = album[h.id]||0;
    return `<div class="sw ${n?'':'no'}"><i style="background:${bgc}"></i>${h.n}<br>${n?'×'+n:'—'}</div>`;
  }).join('');
  $('end').hidden=false;
  drawPreview('pvEnd');
  beep(500,200,.4,'triangle');
}
$('play').onclick=startGame; $('again').onclick=startGame;

/* ---------- hook ---------- */
function resetHook(){
  if(hook.f && hook.f.kind==='girl') hook.f.rarity = null;
  hook.phase='free'; hook.f=null; hook.tension=0; hook.slack=0; hook.d=20;
}
function spook(f, msg){
  f.cool = 3.5; f.lured = false; f.rarity = null; f.burstOn = 0;
  const hp = hookPos(); f.dir = Math.sign(f.x - hp.x) || 1;
  if(f.kind==='girl') f.y = lanes[f.lane].y;
  hook.phase='free'; hook.f=null; hook.tension=0; hook.slack=0;
  if(msg) toast(msg, true);
}
function useBait(){
  stock[bait] = Math.max(0, stock[bait]-1);
  if(stock[bait]===0){
    const other = bait==='energy' ? 'snus' : 'energy';
    if(stock[other]>0){ bait = other; toast(`Кончился ${other==='snus'?'энергетик':'снюс'} — переключаю на ${other==='snus'?'снюс':'энергетик'}`); }
  }
  updateBait();
}
function strike(){
  if(state!=='play') return;
  const f = hook.f;
  if(hook.phase==='nibble'){
    spook(f, 'Рано подсёк — спугнул <b>?</b>');
    beep(300,200,.15,'square',.05);
  } else if(hook.phase==='strike'){
    useBait();
    f.rarity = rollRarity(f);
    hook.phase='fight'; hook.tension=25; hook.slack=0; hook.d = groundD(f);
    f.burstOn = 0;
    const ri = RAR.indexOf(f.rarity);
    beep(600+ri*200, 1000+ri*300, .14, 'square', .06);
    const hp = hookPos();
    if(ri>=2) burst(hp.x, hp.y, f.rarity.col, 10+ri*6);
    floaters.push({x:hp.x, y:hp.y-20, txt:f.rarity.n+'!', col:f.rarity.col, life:1.2});
  }
}
function rollRarity(g){
  const o = ODDS[bait], sum = o.reduce((a,b)=>a+b,0);
  let r = Math.random()*sum, i = 0;
  while(r >= o[i]) { r -= o[i]; i++; }
  if(g.dye.rare) i = Math.max(i, 2);
  return RAR[i];
}

/* ---------- update ---------- */
function update(dt){
  t += dt;
  const prevX = cab.x;
  cab.tx = clamp(cab.tx + keyDir*420*dt, 50, W-110);
  cab.x += (cab.tx - cab.x) * Math.min(1, dt*3.5);
  cab.vx = (cab.x - prevX) / Math.max(dt, 1e-3);
  updateRain(dt);

  if(state==='play'){
    timeLeft -= dt;
    if(timeLeft<=0){ timeLeft=0; hud(); endGame(); }
    else if(stock.energy<=0 && stock.snus<=0 && hook.phase==='free'){ hud(); endGame('Наживка кончилась'); }
  }

  const P = perks(), B = BAIT[bait], tip = rodTip();
  const maxFree = lanes[2].y - 80*gs - tip.y;
  const hasBait = stock[bait] > 0;

  if(hook.phase==='free'){
    if(holding && state==='play' && hasBait) hook.d += B.down*dt;
    else hook.d -= B.up*dt;
    hook.d = clamp(hook.d, 20, maxFree);
  } else if(hook.phase==='nibble' || hook.phase==='strike'){
    const f = hook.f, hp = hookPos();
    if(Math.abs(hp.x - f.x) > 40*f.s) spook(f, 'Крючок дёрнулся — ушла');
    else {
      hook.timer -= dt;
      if(hook.timer <= 0){
        if(hook.phase==='nibble'){ hook.phase='strike'; hook.timer=P.window; beep(880,880,.08,'square',.05); }
        else { useBait(); spook(f, 'Не успел подсечь — наживку утащили'); }
      }
    }
  } else if(hook.phase==='fight'){
    fight(dt, P, B);
  } else if(hook.phase==='reel'){
    hook.d -= 280*dt;
    if(hook.d <= 20){ land(hook.f); resetHook(); }
  }
  const hp = hookPos();

  for(const f of walkers){
    if(f === hook.f) continue;
    if(f.cool > 0) f.cool -= dt;
    if(f.kind==='girl' || f.kind==='pigeon'){
      let spd = f.speed * (f.cool>0 ? 1.8 : 1);
      f.lured = false;
      if(f.kind==='girl' && bait==='energy' && hasBait && state==='play' && hook.phase==='free' && f.cool<=0){
        const dx = hp.x - f.x;
        if(hp.y > f.y - 220*f.s && hp.y < f.y && Math.abs(dx) < 280 && Math.abs(dx) > 6){
          f.dir = Math.sign(dx); spd *= 1.6; f.lured = true;
        }
      }
      f.x += f.dir*spd*dt; f.walk += dt*spd*.08/Math.max(.5,f.s);
      f.y = lanes[f.lane].y;
    } else {
      f.x += f.dir*f.speed*dt;
      f.y = f.baseY + Math.sin(t*1.5+f.phase)*14;
    }
    if(state==='play' && hook.phase==='free' && hasBait && hook.d > 40 && f.cool<=0){
      let hit = false;
      if(f.kind==='girl') hit = Math.abs(hp.x - f.x) < 16*f.s && hp.y > f.y - 170*f.s && hp.y < f.y - 72*f.s;
      else if(f.kind==='pigeon') hit = Math.hypot(hp.x-f.x, hp.y-(f.y-10*f.s)) < 14*f.s;
      else hit = Math.hypot(hp.x-f.x, hp.y-f.y) < 22;
      if(hit){
        hook.f = f;
        if(f.kind==='girl'){
          hook.phase='nibble';
          hook.timer = rnd(.5, 1.4) * (bait==='snus' ? 1.2 : .85);
          f.dir = Math.sign(hp.x - f.x) || f.dir;
          beep(500,520,.05,'sine',.05);
        } else {
          if(f.kind==='pigeon') useBait();
          hook.phase='reel'; beep(500,700,.1,'square',.05);
        }
      }
    }
  }
  walkers = walkers.filter(f => f===hook.f || (f.x>-140 && f.x<W+140));
  const girls = walkers.filter(f=>f.kind==='girl').length;
  if(girls < wantGirls() && Math.random() < dt*1.4) walkers.push(spawnGirl(false));
  if(walkers.length - girls < 2 && Math.random() < dt*.3) walkers.push(spawnJunk());

  floaters = floaters.filter(p => (p.life -= dt) > 0);
  for(const p of floaters) p.y -= 40*dt;
  sparks = sparks.filter(p => (p.life -= dt) > 0);
  for(const p of sparks){ p.x += p.vx*dt; p.y += p.vy*dt; p.vy += 120*dt; }
}

function fight(dt, P, B){
  const f = hook.f, str = f.rarity.str * P.pullK;
  if(f.burstOn > 0) f.burstOn -= dt;
  else if(Math.random() < dt*(.35 + RAR.indexOf(f.rarity)*.15)){ f.burstOn = rnd(.45,.9); beep(160,120,.12,'sawtooth',.04); }
  const wave = Math.sin(t*2.1+f.phase)*.5+.5;
  const pull = str * (.55 + .45*wave) * (f.burstOn>0 ? 1.9 : 1);
  const gD = groundD(f);
  let target;
  if(holding){
    hook.d -= B.reel * P.reel * clamp(1.15 - .3*pull, .3, 1.2) * dt;
    target = pull*62;
  } else {
    hook.d += pull*55*dt;
    target = 6 + pull*6;
  }
  hook.d = Math.min(gD, hook.d);
  hook.tension += (target - hook.tension) * Math.min(1, dt*4);
  if(!holding && hook.d >= gD-1) hook.slack += dt; else hook.slack = Math.max(0, hook.slack - dt*2);

  if(hook.tension >= P.lineMax){
    burst(hookPos().x, hookPos().y, '#ffffff', 12);
    beep(900,80,.35,'sawtooth',.08);
    spook(f, `Леска лопнула! ${f.name} ушла <b>×</b>`);
    hook.d = 20;
  } else if(hook.slack > 2.2){
    beep(300,150,.25,'triangle',.06);
    spook(f, `${f.name} сошла с крючка — слабо тянул`);
  } else if(hook.d <= 20){
    land(f); resetHook();
  }
}

function burst(x,y,col,n){
  for(let i=0;i<n;i++){ const a=rnd(0,6.28), v=rnd(60,200); sparks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-60,col,life:rnd(.5,1)}); }
}

function land(f){
  walkers = walkers.filter(s=>s!==f);
  const tip = rodTip();
  if(f.kind==='girl'){
    const r = f.rarity, pts = lanes[f.lane].pts * r.mult;
    score += pts; caughtCount++;
    album[f.dye.id] = (album[f.dye.id]||0)+1;
    rarCount[r.id] = (rarCount[r.id]||0)+1;
    const first = album[f.dye.id]===1 ? ' · новый цвет!' : '';
    toast(`<span class="tag" style="background:${r.col}">${r.n}</span>${f.name} · ${f.dye.n} волосы, ${f.style.n} <b>+${pts}</b>${first}<q>${pick(QUOTES)}</q>`);
    floaters.push({x:tip.x, y:tip.y+10, txt:'+'+pts, col:r.col, life:1.3});
    burst(tip.x, tip.y, r.col, 8 + RAR.indexOf(r)*8);
    beep(520,1040,.25,'triangle');
    if(r.id==='legend'){ setTimeout(()=>beep(780,1560,.3,'triangle'),120); setTimeout(()=>beep(1040,2080,.3,'triangle'),260); }
    addXP(pts + 5);
  } else if(f.kind==='clock'){
    timeLeft += 10; toast('Часы! <b>+10 секунд</b>');
    floaters.push({x:tip.x, y:tip.y+10, txt:'+10с', col:'#19c3b3', life:1.2});
    beep(600,900,.2);
  } else {
    score = Math.max(0, score-10);
    toast(f.kind==='pigeon' ? 'Голубь сожрал наживку <b>−10</b>' : 'Пакет из-под лапши <b>−10</b>', true);
    floaters.push({x:tip.x, y:tip.y+10, txt:'−10', col:'#ff5a4f', life:1.2});
    beep(220,110,.3,'sawtooth',.07);
  }
  hud();
}

/* ---------- line, bait, gauge ---------- */
function drawLine(){
  const tip = rodTip(), hp = hookPos(), P = perks();
  const ratio = hook.phase==='fight' ? hook.tension / P.lineMax : 0;
  const sag = hook.phase==='fight' ? Math.max(0, 1 - hook.tension/45)*16 : 4;
  const startY = tip.y + (hook.phase==='fight' ? hook.tension*.24*.12*FK : 0);
  ctx.save();
  ctx.strokeStyle = ratio > .75 ? `rgba(255,${Math.round(90+80*Math.sin(t*30))},90,.95)` : 'rgba(235,240,255,.75)';
  ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(tip.x, startY);
  ctx.quadraticCurveTo(tip.x + sag, (startY+hp.y)/2, hp.x, hp.y); ctx.stroke();
  // hook with a metallic glint
  const g = ctx.createLinearGradient(hp.x-6, hp.y, hp.x+2, hp.y+12); g.addColorStop(0,'#f4f6fb'); g.addColorStop(1,'#6a6e7c');
  ctx.strokeStyle = g; ctx.lineWidth = 2.2; ctx.lineCap='round';
  ctx.beginPath(); ctx.moveTo(hp.x, hp.y-3); ctx.lineTo(hp.x, hp.y+6); ctx.arc(hp.x-4.5, hp.y+6, 4.5, 0, Math.PI*.9); ctx.stroke();
  ctx.restore();
  if((hook.phase==='free' || hook.phase==='nibble' || hook.phase==='strike') && stock[bait]>0) drawBaitIcon(hp.x+1, hp.y+17);
}
function drawBaitIcon(x,y){
  ctx.save(); ctx.translate(x,y); ctx.rotate(Math.sin(t*3)*.15);
  if(bait==='energy'){
    const g = ctx.createLinearGradient(-6,0,6,0); g.addColorStop(0,'#0e0c12'); g.addColorStop(.45,'#3a3846'); g.addColorStop(1,'#0e0c12');
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-6,-9,12,18,2); ctx.fill();
    const m = ctx.createLinearGradient(-6,0,6,0); m.addColorStop(0,'#7a7e8c'); m.addColorStop(.5,'#eef0f6'); m.addColorStop(1,'#7a7e8c');
    ctx.fillStyle = m; ctx.fillRect(-6,-9,12,2.6); ctx.fillRect(-6,7,12,2);
    ctx.fillStyle = '#7fe02b'; ctx.shadowColor = '#7fe02b'; ctx.shadowBlur = 6;
    ctx.beginPath(); ctx.moveTo(1.4,-5.5); ctx.lineTo(-3,1); ctx.lineTo(0,1); ctx.lineTo(-1.2,6); ctx.lineTo(4,-1); ctx.lineTo(1,-1); ctx.closePath(); ctx.fill();
  } else {
    const g = ctx.createLinearGradient(-9,0,9,0); g.addColorStop(0,'#1c3a9c'); g.addColorStop(.5,'#5a8cff'); g.addColorStop(1,'#1c3a9c');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0,3,9,4,0,0,7); ctx.fill(); ctx.fillRect(-9,-2,18,5);
    const lid = ctx.createRadialGradient(-2,-3,1,0,-2,9); lid.addColorStop(0,'#ffffff'); lid.addColorStop(1,'#c9d4f0');
    ctx.fillStyle = lid; ctx.beginPath(); ctx.ellipse(0,-2,9,4,0,0,7); ctx.fill();
    ctx.fillStyle = '#3b6cff'; ctx.beginPath(); ctx.arc(0,-2,2,0,7); ctx.fill();
  }
  ctx.restore();
}
function drawBubble(f){
  const x = f.x, y = f.y - 182*f.s;
  const strikeNow = hook.phase==='strike';
  const r = strikeNow ? 15 + Math.sin(t*20)*2 : 12;
  ctx.save();
  if(strikeNow){ ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 18; }
  ctx.fillStyle = strikeNow ? '#ffd23f' : '#fff8ec'; ctx.strokeStyle=OUT; ctx.lineWidth=3;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.shadowBlur = 0; ctx.stroke();
  ctx.fillStyle=OUT; ctx.font=`900 ${strikeNow?22:18}px Nunito, sans-serif`; ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText(strikeNow ? '!' : '?', x, y+1);
  if(strikeNow){
    ctx.font='900 16px Nunito, sans-serif'; ctx.lineWidth=4; ctx.strokeStyle=OUT;
    const tx = clamp(x + 70, 60, W-60);
    ctx.strokeText('ПОДСЕКАЙ!', tx, y); ctx.fillStyle='#ffd23f'; ctx.fillText('ПОДСЕКАЙ!', tx, y);
  }
  ctx.restore();
}
function drawGauge(){
  if(hook.phase!=='fight') return;
  const P = perks(), f = hook.f;
  const w = Math.min(320, W-32), x = (W-w)/2, y = H - 128;
  ctx.save();
  ctx.fillStyle='rgba(255,248,236,.96)'; ctx.strokeStyle=OUT; ctx.lineWidth=3;
  ctx.beginPath(); ctx.roundRect(x, y, w, 64, 14); ctx.fill(); ctx.stroke();
  ctx.fillStyle=OUT; ctx.font='900 13px Nunito, sans-serif'; ctx.textBaseline='alphabetic';
  ctx.fillText(`${f.name} · ${f.rarity.n.toLowerCase()}`, x+12, y+18);
  ctx.textAlign='right';
  const warn = f.burstOn>0 ? 'Дёргается — отпусти!' : hook.slack>.6 ? 'Слабина — тяни!' : holding ? 'Тянешь…' : 'Держи, чтобы тянуть';
  ctx.fillStyle = f.burstOn>0 || hook.slack>.6 ? '#c0392b' : OUT;
  ctx.fillText(warn, x+w-12, y+18);
  const bx=x+12, by=y+26, bw=w-24, bh=14, ratio = clamp(hook.tension/P.lineMax, 0, 1);
  ctx.fillStyle='#e8e2d6'; ctx.beginPath(); ctx.roundRect(bx,by,bw,bh,6); ctx.fill();
  ctx.fillStyle='rgba(192,57,43,.25)'; ctx.fillRect(bx+bw*.8, by, bw*.2, bh);
  ctx.fillStyle = ratio<.6 ? '#19c3b3' : ratio<.8 ? '#ffb000' : '#e0303a';
  ctx.beginPath(); ctx.roundRect(bx,by,Math.max(6,bw*ratio),bh,6); ctx.fill();
  ctx.strokeStyle=OUT; ctx.lineWidth=2; ctx.beginPath(); ctx.roundRect(bx,by,bw,bh,6); ctx.stroke();
  ctx.fillStyle='#e8e2d6'; ctx.fillRect(bx, by+20, bw, 6);
  ctx.fillStyle='#ff4fa3'; ctx.fillRect(bx, by+20, bw*clamp(hook.slack/2.2,0,1), 6);
  ctx.textAlign='left'; ctx.font='800 9px Nunito, sans-serif'; ctx.fillStyle='rgba(29,22,48,.6)';
  ctx.fillText('натяжение', bx+4, by+11); ctx.fillText('слабина', bx, by+35);
  ctx.restore();
}

/* ---------- render ---------- */
function render(){
  drawBackdrop();
  drawCable();
  drawBridges();
  const caught = hook.f;
  const active = caught && (hook.phase==='fight' || hook.phase==='reel');
  const order = walkers.filter(f => !(active && f===caught)).sort((a,b)=>a.y-b.y);
  for(const f of order){
    if(f.kind==='girl') drawGirl(f, f===caught ? 'stand' : 'walk');
    else drawJunk(f,false);
  }
  drawLampLight();
  drawLine();
  if(active){
    const hp = hookPos(), f = caught;
    if(f.kind==='girl'){
      f.x = hp.x - f.dir*HAND_UP.x*f.s; f.y = hp.y - HAND_UP.y*f.s;
      drawGirl(f, f.y >= lanes[f.lane].y - 1 ? 'pull' : 'hang');
    } else if(f.kind==='pigeon'){ f.x = hp.x; f.y = hp.y + 14*f.s; drawJunk(f,true); }
    else { f.x = hp.x; f.y = hp.y + 18; drawJunk(f,true); }
  }
  if(caught && (hook.phase==='nibble' || hook.phase==='strike')) drawBubble(caught);
  const sway = clamp(-cab.vx*.0012, -.12, .12) + Math.sin(t*1.3)*.015 + (hook.phase==='fight' ? Math.sin(t*20)*hook.tension*.00025 : 0);
  drawFisher(cab.x, cableAt(cab.x), look(), {
    tension: hook.phase==='fight' ? hook.tension : 0,
    reeling: holding && (hook.phase==='fight' || hook.phase==='free'),
    sway, k: FK,
  });
  drawRain();
  drawGrade();
  drawLaneLabels();
  drawGauge();
  drawFx();
}

/* ---------- boot ---------- */
function onResize(){
  layout(); buildWorld();
  for(const f of walkers){ if(f.lane!==undefined){ f.y=lanes[f.lane].y; f.s = f.kind==='pigeon' ? gs*1.5 : gs; } }
  if(!$('start').hidden) drawPreview('pvStart');
}
window.addEventListener('resize', onResize);
layout(); buildWorld(); renderLevel(); updateBait();
cab.x = cab.tx = W/2; populate();
$('lvlStart').innerHTML = lvlHTML();
drawPreview('pvStart');
if(document.fonts) document.fonts.ready.then(() => { buildWorld(); drawPreview('pvStart'); });
let last = performance.now();
function frame(now){
  const dt = Math.min(.05,(now-last)/1000); last = now;
  update(dt);
  if(state==='play') hud();
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
