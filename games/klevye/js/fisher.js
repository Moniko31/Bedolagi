/* Клёвые — the fisher: an alt guy in a cable-car basket. His look, rod and basket
   upgrade with level (see LOOKS in core.js). */

function drawFisher(x, yc, L, o = {}){
  // x: carriage x on the cable, yc: cable y there. o: {tension, reeling, sway, tip}
  const tension = o.tension || 0, reeling = !!o.reeling, K = o.k || 1;
  const yr = yc + 66;                       // basket top rail
  const tip = {x: x+88, y: yc+80};          // local; the world tip is this scaled by K
  const lean = -tension*.0018;
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.translate(x, yc); ctx.scale(K, K); ctx.translate(-x, -yc);

  // carriage on the cable
  ctx.fillStyle = '#2a2533'; ctx.beginPath(); ctx.roundRect(x-20, yc-4, 32, 9, 3); ctx.fill();
  for(const wx of [x-14, x+6]){
    const g = ctx.createRadialGradient(wx-1, yc-1, .5, wx, yc, 5);
    g.addColorStop(0,'#d0d4de'); g.addColorStop(1,'#4c5060');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(wx, yc, 4.6, 0, 7); ctx.fill();
  }
  // whole gondola sways from the carriage
  ctx.translate(x-4, yc+4); ctx.rotate(o.sway || 0); ctx.translate(-(x-4), -(yc+4));

  if(L.ex.includes('aura')){
    ctx.save(); ctx.globalCompositeOperation='lighter';
    const g = ctx.createRadialGradient(x+4, yr-20, 4, x+4, yr-20, 70);
    g.addColorStop(0,`rgba(255,200,80,${.35+.1*Math.sin(t*3)})`); g.addColorStop(1,'rgba(255,200,80,0)');
    ctx.fillStyle = g; ctx.fillRect(x-70, yr-90, 150, 150);
    ctx.strokeStyle = 'rgba(255,220,140,.25)'; ctx.lineWidth = 2;
    for(let i=0;i<10;i++){ const a = t*.4 + i*Math.PI/5; ctx.beginPath(); ctx.moveTo(x+4+Math.cos(a)*24, yr-20+Math.sin(a)*24); ctx.lineTo(x+4+Math.cos(a)*48, yr-20+Math.sin(a)*48); ctx.stroke(); }
    ctx.restore();
  }

  // hanger bar
  const metal = basketMetal(L.basket);
  ctx.strokeStyle = metal.dark; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(x-4, yc+3); ctx.lineTo(x-4, yc+12); ctx.quadraticCurveTo(x-4, yc+20, x-14, yc+22); ctx.lineTo(x-30, yc+24); ctx.lineTo(x-34, yr+2); ctx.stroke();
  ctx.strokeStyle = metal.light; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(x-3, yc+3); ctx.lineTo(x-3, yc+12); ctx.stroke();

  // basket back wall (inside, in shadow)
  ctx.fillStyle = shade(metal.base, .45); ctx.beginPath(); ctx.roundRect(x-34, yr-2, 80, 12, 3); ctx.fill();

  // --- the guy ---
  ctx.save();
  ctx.translate(x+16, yr+8); ctx.rotate(lean); ctx.translate(-(x+16), -(yr+8));
  drawGuy(x+16, yr, L, tension, reeling);
  ctx.restore();

  // rod: butt at the hip, through the hands, bending under load
  drawRod(x, yr, tip, L, tension, reeling);

  // basket front panel
  drawBasketFront(x, yr, L);
  ctx.restore();
}

function basketMetal(kind){
  return ({
    rust:     {base:'#7a4a2e', light:'#b07a52', dark:'#3c2416'},
    paint:    {base:'#b3202f', light:'#e8606a', dark:'#5a0e16'},
    stickers: {base:'#b3202f', light:'#e8606a', dark:'#5a0e16'},
    neon:     {base:'#221a2c', light:'#5a4a6a', dark:'#0c0812'},
    chrome:   {base:'#9aa0b0', light:'#f2f4fa', dark:'#3e4250'},
    gold:     {base:'#c9962a', light:'#ffe9a0', dark:'#6a4a10'},
  })[kind];
}

function drawBasketFront(x, yr, L){
  const m = basketMetal(L.basket);
  const p = new Path2D();
  p.moveTo(x-36, yr); p.lineTo(x+52, yr); p.lineTo(x+49, yr+24); p.quadraticCurveTo(x+8, yr+31, x-33, yr+24); p.closePath();
  let g = ctx.createLinearGradient(0, yr, 0, yr+30);
  g.addColorStop(0, m.light); g.addColorStop(.25, m.base); g.addColorStop(1, m.dark);
  if(L.basket==='chrome'){ g = ctx.createLinearGradient(x-36,0,x+48,0); ['#5a5e6c','#f4f6fb','#8a8e9c','#e6e9f2','#4a4e5c'].forEach((c,i)=>g.addColorStop(i/4,c)); }
  if(L.basket==='gold'){ g = ctx.createLinearGradient(x-36,0,x+48,0); ['#7a5410','#ffe9a0','#c9962a','#fff3c4','#7a5410'].forEach((c,i)=>g.addColorStop(i/4,c)); }
  ctx.fillStyle = g; ctx.fill(p);
  ctx.strokeStyle = m.dark; ctx.lineWidth = 1; ctx.stroke(p);
  ctx.save(); ctx.clip(p);
  if(L.basket==='rust'){
    for(const [rx,ry,rr] of [[x-24,yr+14,5],[x+8,yr+20,7],[x+32,yr+10,4],[x-6,yr+8,3]]){
      const rg = ctx.createRadialGradient(rx,ry,0,rx,ry,rr); rg.addColorStop(0,'rgba(150,60,20,.8)'); rg.addColorStop(1,'rgba(150,60,20,0)');
      ctx.fillStyle = rg; ctx.fillRect(rx-rr,ry-rr,rr*2,rr*2);
    }
    ctx.strokeStyle='rgba(0,0,0,.35)'; ctx.beginPath(); ctx.moveTo(x-10,yr+6); ctx.lineTo(x-4,yr+14); ctx.stroke();
  }
  if(L.basket==='paint' || L.basket==='stickers'){ ctx.fillStyle='rgba(255,255,255,.85)'; ctx.fillRect(x-36, yr+9, 84, 3); }
  if(L.basket==='stickers'){
    const st = [['#ffd23f','PUNK',x-28,yr+14],['#14d2c4','☠',x-2,yr+15],['#ff4fa3','666',x+16,yr+13],['#7fe02b','★',x+34,yr+16]];
    ctx.font='900 6px Nunito, sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
    for(const [c,txt,sx,sy] of st){ ctx.save(); ctx.translate(sx,sy); ctx.rotate((sx%7)/20); ctx.fillStyle=c; ctx.fillRect(-8,-4,16,8); ctx.fillStyle='#141018'; ctx.fillText(txt,0,.5); ctx.restore(); }
  }
  // rivets
  ctx.fillStyle = m.light; for(let rx=x-30; rx<x+46; rx+=12){ ctx.beginPath(); ctx.arc(rx, yr+4, 1.1, 0, 7); ctx.fill(); }
  ctx.restore();
  // top rail
  g = ctx.createLinearGradient(0, yr-3, 0, yr+3); g.addColorStop(0, m.light); g.addColorStop(1, m.dark);
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x-38, yr-3, 88, 5, 2.5); ctx.fill();
  if(L.basket==='neon' || L.basket==='chrome' || L.basket==='gold'){
    const nc = L.basket==='neon' ? '#ff4fa3' : L.basket==='chrome' ? '#5aa0ff' : '#ffd23f';
    ctx.save(); ctx.shadowColor = nc; ctx.shadowBlur = 12; ctx.strokeStyle = nc; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x-33, yr+24); ctx.quadraticCurveTo(x+6, yr+31, x+45, yr+24); ctx.stroke();
    if(L.basket==='neon'){ ctx.strokeStyle='#14d2c4'; ctx.shadowColor='#14d2c4'; ctx.beginPath(); ctx.moveTo(x-36,yr+1); ctx.lineTo(x+48,yr+1); ctx.stroke(); }
    ctx.restore();
  }
  if(L.basket==='gold'){
    for(const lx of [x-36, x+48]) drawLantern(lx, yr+20, .5);
    ctx.fillStyle = '#fff6d0';
    for(let i=0;i<4;i++){ const a = t*2+i*1.7; const sx = x+6+Math.cos(a)*40, sy = yr+12+Math.sin(a*1.3)*12; ctx.globalAlpha=.5+.5*Math.sin(a*3); ctx.fillRect(sx-1,sy-1,2,2); }
    ctx.globalAlpha=1;
  }
}

function drawRod(x, yr, tip, L, tension, reeling){
  const butt = {x: x+14, y: yr-3};
  const bend = tension*.24;
  const ctrl = {x: lerp(butt.x, tip.x, .55), y: lerp(butt.y, tip.y, .55) - 6 + bend*.55};
  const tipY = tip.y + bend*.12;
  const rods = {
    bamboo:{a:'#d8b47a', b:'#8a6a3a', w:3.6},
    glass: {a:'#f0f4f8', b:'#8aa0b8', w:3},
    spin:  {a:'#3a3a44', b:'#121218', w:3.2},
    carbon:{a:'#4a4a56', b:'#141418', w:3.2},
    led:   {a:'#2a2a36', b:'#0c0c12', w:3.2},
    gold:  {a:'#ffe9a0', b:'#8a6a1a', w:3.4},
  }[L.rod];
  ctx.save();
  if(L.rod==='led'){ ctx.shadowColor='#14d2c4'; ctx.shadowBlur=10; }
  const g = ctx.createLinearGradient(butt.x, butt.y-3, butt.x, butt.y+3);
  g.addColorStop(0, rods.a); g.addColorStop(1, rods.b);
  ctx.strokeStyle = g; ctx.lineWidth = rods.w;
  ctx.beginPath(); ctx.moveTo(butt.x, butt.y); ctx.quadraticCurveTo(ctrl.x, ctrl.y, tip.x, tipY); ctx.stroke();
  ctx.lineWidth = rods.w*.45; ctx.strokeStyle = rods.a;
  ctx.beginPath(); ctx.moveTo(lerp(butt.x,ctrl.x,.5), lerp(butt.y,ctrl.y,.5)); ctx.quadraticCurveTo(ctrl.x, ctrl.y, tip.x, tipY); ctx.stroke();
  if(L.rod==='led'){ ctx.strokeStyle='#7ff8ee'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(butt.x, butt.y-1); ctx.quadraticCurveTo(ctrl.x, ctrl.y-1, tip.x, tipY-1); ctx.stroke(); }
  ctx.restore();
  // bamboo nodes / line guides
  const at = k => ({x: (1-k)*(1-k)*butt.x + 2*k*(1-k)*ctrl.x + k*k*tip.x, y: (1-k)*(1-k)*butt.y + 2*k*(1-k)*ctrl.y + k*k*tipY});
  for(const k of [.35,.55,.75,.9]){
    const p = at(k);
    if(L.rod==='bamboo'){ ctx.fillStyle='#6a4a22'; ctx.fillRect(p.x-.8, p.y-2.2, 1.6, 4.4); }
    else { ctx.strokeStyle = L.rod==='gold' ? '#fff3c4' : '#c9ccd6'; ctx.lineWidth=.9; ctx.beginPath(); ctx.arc(p.x, p.y+2.2, 1.6, 0, 7); ctx.stroke(); }
  }
  if(L.rod==='gold'){ ctx.fillStyle='#fffbe0'; const p = at((t*.5)%1); ctx.globalAlpha=.8; ctx.fillRect(p.x-1.5,p.y-1.5,3,3); ctx.globalAlpha=1; }
  // reel
  const rp = at(.16);
  if(L.rod !== 'bamboo'){
    const rc = {glass:'#9aa0b0', spin:'#c9ccd6', carbon:'#7fe02b', led:'#14d2c4', gold:'#ffd23f'}[L.rod];
    const rg = ctx.createRadialGradient(rp.x-1, rp.y+5, .5, rp.x, rp.y+6, 5.5);
    rg.addColorStop(0, '#ffffff'); rg.addColorStop(.4, rc); rg.addColorStop(1, shade(rc==='#c9ccd6'?'#6a6e7a':rc,.5));
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(rp.x, rp.y+6, 5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#141018'; ctx.lineWidth = .8; ctx.stroke();
    const a = reeling ? t*18 : 0.6;
    ctx.strokeStyle = '#141018'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(rp.x, rp.y+6); ctx.lineTo(rp.x+Math.cos(a)*6, rp.y+6+Math.sin(a)*6); ctx.stroke();
    ctx.fillStyle = '#141018'; ctx.beginPath(); ctx.arc(rp.x+Math.cos(a)*6, rp.y+6+Math.sin(a)*6, 1.4, 0, 7); ctx.fill();
  }
  return {at};
}

function drawGuy(x, yr, L, tension, reeling){
  const skin = '#e9c2a2';
  const breathe = Math.sin(t*2)*.6;
  const sy = yr - 31 + breathe;            // shoulder line
  const hx = x + 1, hy = sy - 14;          // head centre

  // back arm (reel hand)
  const reelHand = {x: x+12 + (reeling ? Math.cos(t*18)*2 : 0), y: yr-1 + (reeling ? Math.sin(t*18)*2 : 0)};
  tube([{x:x-5, y:sy+3}, {x:x+2, y:yr-6}, reelHand], [8,7,6], L.topCol, .7);
  ctx.fillStyle = shade(skin,.75); ctx.beginPath(); ctx.arc(reelHand.x, reelHand.y, 2.8, 0, 7); ctx.fill();

  // hood or collar behind the neck
  if(L.top==='hoodie'){ const q = new Path2D(); q.ellipse(x-7, sy-1, 9, 6, -.3, 0, 7); fillPath(q, sideGrad(L.topCol, x-16, x+2, .8)); }
  if(L.top==='coat'){ const q = new Path2D(); q.moveTo(x-12, sy+2); q.lineTo(x-9, sy-12); q.lineTo(x+2, sy-4); q.closePath(); fillPath(q, sideGrad(L.topCol, x-12, x+2, .85), '#0a080e'); }

  // torso
  const p = new Path2D();
  p.moveTo(x-12, sy+1); p.quadraticCurveTo(x+1, sy-4, x+13, sy+1);
  p.quadraticCurveTo(x+16, yr-10, x+14, yr+12); p.lineTo(x-13, yr+12);
  p.quadraticCurveTo(x-15, yr-12, x-12, sy+1); p.closePath();
  fillPath(p, sideGrad(L.topCol, x-14, x+15, 1, .55, L.top==='leather'||L.top==='studded' ? 1.9 : 1.25), '#0a080e', .8);
  ctx.save(); ctx.clip(p);
  if(L.top==='hoodie'){
    ctx.strokeStyle='rgba(0,0,0,.3)'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(x-8,yr-2); ctx.quadraticCurveTo(x+2,yr-6,x+12,yr-2); ctx.stroke();
    ctx.strokeStyle='#d8d6e0'; ctx.lineWidth=.9; ctx.beginPath(); ctx.moveTo(x+4,sy+1); ctx.lineTo(x+4.5,sy+10); ctx.moveTo(x+7,sy+1); ctx.lineTo(x+7.6,sy+9); ctx.stroke();
  } else {
    // open jacket over a band tee
    ctx.fillStyle = L.top==='coat' ? '#7a1020' : '#d8d2c6';
    ctx.beginPath(); ctx.moveTo(x+1, sy-1); ctx.lineTo(x+9, sy-1); ctx.lineTo(x+8, yr+12); ctx.lineTo(x+3, yr+12); ctx.closePath(); ctx.fill();
    if(L.top!=='coat'){ ctx.fillStyle='#b3202f'; ctx.font='900 5px Nunito, sans-serif'; ctx.save(); ctx.translate(x+5.5, sy+12); ctx.rotate(Math.PI/2); ctx.fillText('NOISE',-7,1.5); ctx.restore(); }
    ctx.strokeStyle='rgba(255,255,255,.35)'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(x+10,sy); ctx.lineTo(x+11,yr+10); ctx.stroke();
    ctx.strokeStyle='#0a080e'; ctx.lineWidth=1.2; ctx.beginPath(); ctx.moveTo(x+1,sy-1); ctx.lineTo(x-2,sy+12); ctx.lineTo(x+2,yr+12); ctx.stroke();
  }
  if(L.top==='studded'){
    ctx.fillStyle='#dfe2ea'; for(let i=0;i<5;i++){ ctx.beginPath(); ctx.moveTo(x-9+i*3, sy+1); ctx.lineTo(x-8+i*3, sy-2.4); ctx.lineTo(x-7+i*3, sy+1); ctx.fill(); }
    ctx.fillStyle='#7fe02b'; ctx.fillRect(x-10, sy+12, 7, 6); ctx.fillStyle='#ff4fa3'; ctx.fillRect(x-9, sy+22, 6, 5);
  }
  ctx.restore();
  if(L.ex.includes('chain')){ ctx.strokeStyle='#c9ccd6'; ctx.lineWidth=1.1; ctx.setLineDash([1.6,1]); ctx.beginPath(); ctx.moveTo(x-6,sy+2); ctx.quadraticCurveTo(x+1,sy+10,x+8,sy+2); ctx.stroke(); ctx.setLineDash([]); }
  if(L.ex.includes('gold')){ ctx.strokeStyle='#ffd23f'; ctx.lineWidth=2.2; ctx.setLineDash([2.2,1]); ctx.beginPath(); ctx.moveTo(x-7,sy+1); ctx.quadraticCurveTo(x+1,sy+13,x+9,sy+1); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle='#ffd23f'; ctx.beginPath(); ctx.arc(x+1,sy+9,2.4,0,7); ctx.fill(); }

  // neck
  const nk = new Path2D(); nk.rect(hx-2, sy-6, 7, 7); fillPath(nk, sideGrad(skin, hx-2, hx+5, .85));
  if(L.ex.includes('phones')){
    ctx.strokeStyle='#141018'; ctx.lineWidth=2.4; ctx.beginPath(); ctx.arc(hx+1, sy-2, 8, .2, Math.PI-.2); ctx.stroke();
    const q = new Path2D(); q.ellipse(hx+8.5, sy+1, 3, 3.8, 0, 0, 7); fillPath(q, sideGrad(L.tips || '#3d6bff', hx+5, hx+12), '#141018');
  }

  // front arm holding the rod
  const grip = {x: x+22, y: yr-5};
  tube([{x:x+7, y:sy+3}, {x:x+11, y:yr-8}, grip], [9,8,6.5], L.topCol, 1, {light: L.top==='leather'||L.top==='studded' ? 1.8 : 1.15});
  ctx.fillStyle = sideGrad(skin, grip.x-3, grip.x+3); ctx.beginPath(); ctx.ellipse(grip.x, grip.y, 3.2, 3.6, 0, 0, 7); ctx.fill();
  if(L.ex.includes('rings')){ ctx.fillStyle='#e3e6ef'; ctx.fillRect(grip.x-1, grip.y-1, 3, 1.2); }

  // head
  const f = new Path2D();
  f.moveTo(hx-8.5, hy-1);
  f.bezierCurveTo(hx-9.5, hy-14, hx+10.5, hy-15, hx+10.5, hy-2);
  f.quadraticCurveTo(hx+12, hy+1.5, hx+11.4, hy+3.2);
  f.lineTo(hx+10.4, hy+4.6);
  f.quadraticCurveTo(hx+10.6, hy+9.4, hx+6, hy+10.6);
  f.quadraticCurveTo(hx-3, hy+11, hx-7.5, hy+4.5);
  f.closePath();
  fillPath(f, sideGrad(skin, hx-9, hx+11, 1, .78, 1.05), shade(skin,.6), .7);
  ctx.fillStyle = shade(skin,.9); ctx.beginPath(); ctx.ellipse(hx-3.4, hy+1, 2.2, 3.4, 0, 0, 7); ctx.fill();
  // eye, brow, mouth
  const ex = hx+5.4, ey = hy-1.4;
  if(L.ex.includes('shades')){
    ctx.fillStyle = '#0c0a10'; ctx.beginPath(); ctx.roundRect(hx+1.5, hy-3.8, 10, 4.2, 1.6); ctx.fill();
    ctx.fillStyle = 'rgba(255,79,163,.6)'; ctx.fillRect(hx+3, hy-3.2, 3, 1);
    ctx.strokeStyle='#0c0a10'; ctx.lineWidth=.9; ctx.beginPath(); ctx.moveTo(hx+1.5,hy-2.4); ctx.lineTo(hx-3,hy-1.4); ctx.stroke();
  } else {
    ctx.fillStyle = '#f6f1ec'; ctx.beginPath(); ctx.ellipse(ex, ey, 2.2, 1.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#3a2a22'; ctx.beginPath(); ctx.arc(ex+.6, ey+.1, 1.1, 0, 7); ctx.fill();
    ctx.strokeStyle = '#120e14'; ctx.lineWidth = LOOKS.indexOf(L)>=3 ? 1.4 : .9;
    ctx.beginPath(); ctx.ellipse(ex, ey, 2.2, 1.5, 0, Math.PI*1.05, Math.PI*1.95); if(LOOKS.indexOf(L)>=3) ctx.lineTo(ex+4.6, ey-2.4); ctx.stroke();
    ctx.fillStyle = '#f6f1ec'; ctx.beginPath(); ctx.ellipse(hx+10, ey, 1.1, 1.3, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#3a2a22'; ctx.beginPath(); ctx.arc(hx+10.3, ey+.1, .7, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = '#1a1214'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(hx+2.6, hy-5.4); ctx.lineTo(hx+8, hy-5.8); ctx.moveTo(hx+9.4, hy-5.6); ctx.lineTo(hx+11, hy-5.4); ctx.stroke();
  ctx.strokeStyle = shade(skin,.5); ctx.lineWidth = .9;
  ctx.beginPath(); ctx.moveTo(hx+10.2,hy-1.5); ctx.quadraticCurveTo(hx+11.6,hy+1.4,hx+10.4,hy+3.2); ctx.stroke();
  ctx.strokeStyle = '#5a2a2a'; ctx.lineWidth = 1.1;
  ctx.beginPath(); tension > 50 ? ctx.moveTo(hx+6.5, hy+6.8) : ctx.moveTo(hx+6.5, hy+6.2);
  tension > 50 ? ctx.lineTo(hx+10, hy+6.4) : ctx.quadraticCurveTo(hx+8.5, hy+7.4, hx+10, hy+6);
  ctx.stroke();
  if(L.ex.includes('lip')){ ctx.strokeStyle='#e3e6ef'; ctx.lineWidth=.9; ctx.beginPath(); ctx.arc(hx+8, hy+7.6, 1.3, 0, Math.PI); ctx.stroke(); }
  ctx.fillStyle='#e3e6ef'; ctx.beginPath(); ctx.arc(hx-3.6, hy+4.2, .8, 0, 7); ctx.fill();

  drawGuyHair(hx, hy, L);
}

function drawGuyHair(hx, hy, L){
  const fill = (y0, y1) => L.hair==='RAINBOW' ? rainbowGrad(0,y0,0,y1) : (() => {
    const g = ctx.createLinearGradient(0,y0,0,y1); g.addColorStop(0, shade(L.hair,1.25)); g.addColorStop(1, shade(L.hair,.75)); return g; })();
  const edge = 'rgba(10,6,14,.6)';
  if(L.cut === 'mohawk'){
    // shaved sides with stubble
    const s = new Path2D(); s.moveTo(hx-9,hy+1); s.bezierCurveTo(hx-10,hy-14,hx+10,hy-15,hx+10.4,hy-3); s.quadraticCurveTo(hx+4,hy-7,hx-2,hy-5); s.quadraticCurveTo(hx-6,hy-3,hx-6,hy+2); s.closePath();
    ctx.fillStyle = 'rgba(40,30,40,.45)'; ctx.fill(s);
    // tall liberty spikes
    const p = new Path2D(); p.moveTo(hx-8, hy-6);
    const n = 6;
    for(let i=0;i<n;i++){
      const a0 = Math.PI*1.12 + i*(Math.PI*.78/n), a1 = a0 + Math.PI*.78/n, am = (a0+a1)/2;
      const r = 11, h = 13 + (i===2||i===3 ? 4 : 0) + Math.sin(t*2+i)*.6;
      p.lineTo(hx + Math.cos(am)*(r+h) - 2, hy - 2 + Math.sin(am)*(r+h));
      p.lineTo(hx + Math.cos(a1)*r, hy - 2 + Math.sin(a1)*r);
    }
    p.quadraticCurveTo(hx+2, hy-9, hx-8, hy-6); p.closePath();
    fillPath(p, fill(hy-30, hy-8), edge, .8);
    ctx.save(); ctx.clip(p); ctx.strokeStyle='rgba(255,255,255,.3)'; ctx.lineWidth=1;
    for(let i=0;i<6;i++){ const a = Math.PI*1.2 + i*.4; ctx.beginPath(); ctx.moveTo(hx+Math.cos(a)*10, hy-2+Math.sin(a)*10); ctx.lineTo(hx+Math.cos(a)*22-2, hy-2+Math.sin(a)*22); ctx.stroke(); }
    ctx.restore();
    return;
  }
  // crown
  const c = new Path2D();
  c.moveTo(hx-9.5, hy+3); c.bezierCurveTo(hx-12, hy-19, hx+13, hy-20, hx+11, hy-3);
  c.lineTo(hx-6, hy-2); c.lineTo(hx-6.5, hy+3); c.closePath();
  fillPath(c, fill(hy-18, hy+2), edge, .8);
  // fringe: messy mop or emo side-swoop over the eye
  const b = new Path2D();
  if(L.cut === 'swoop'){
    b.moveTo(hx-4, hy-12); b.quadraticCurveTo(hx+10, hy-17, hx+13.5, hy-6);
    b.quadraticCurveTo(hx+12.5, hy+1, hx+10, hy+3); b.quadraticCurveTo(hx+9, hy-3, hx+4, hy-4.5); b.quadraticCurveTo(hx, hy-5, hx-3, hy-4);
  } else {
    b.moveTo(hx-6, hy-13); b.lineTo(hx+12.5, hy-10); b.lineTo(hx+11.6, hy-3.8); b.lineTo(hx+9.6, hy-6.4);
    b.lineTo(hx+7.4, hy-3.2); b.lineTo(hx+5, hy-6.8); b.lineTo(hx+2.4, hy-3.6); b.lineTo(hx, hy-6.6); b.lineTo(hx-3, hy-4);
  }
  b.closePath();
  fillPath(b, fill(hy-16, hy+2), edge, .8);
  if(L.tips){
    ctx.save(); ctx.clip(b);
    const g = ctx.createLinearGradient(0, hy-9, 0, hy+3); g.addColorStop(0, alpha(L.tips,0)); g.addColorStop(.45, L.tips); g.addColorStop(1, shade(L.tips,1.2));
    ctx.fillStyle = g; ctx.fillRect(hx-8, hy-10, 24, 14); ctx.restore();
  }
  ctx.save(); ctx.clip(c); ctx.strokeStyle='rgba(255,255,255,.22)'; ctx.lineWidth=1.8;
  ctx.beginPath(); ctx.ellipse(hx+1, hy-6, 10, 8, 0, Math.PI*1.15, Math.PI*1.6); ctx.stroke(); ctx.restore();
}
