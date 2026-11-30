/* Клёвые — the city: parallax layers, neon, bridges, wet street, rain, light. */

const farCv = document.createElement('canvas');
const midCv = document.createElement('canvas');
const reflCv = document.createElement('canvas');
const PAD = 90;                 // extra width on each side for parallax
let neonSigns = [];             // for flicker, in mid-layer coordinates
let rain = [], splashes = [];

function seeded(seed){ return () => (seed = (seed*16807) % 2147483647) / 2147483647; }

function buildWorld(){
  buildFar(); buildMid(); buildReflection();
  rain = [];
  const n = Math.round(W*H/9000);
  for(let i=0;i<n;i++) rain.push({x:rnd(-50,W+50), y:rnd(-H,H), l:rnd(8,18), v:rnd(520,760), a:rnd(.08,.22)});
}

function layerCanvas(c){
  c.width = (W+PAD*2)*DPR; c.height = H*DPR;
  const x = c.getContext('2d'); x.setTransform(DPR,0,0,DPR,0,0); return x;
}

function buildFar(){
  const c = layerCanvas(farCv), LW = W+PAD*2, r = seeded(11);
  let g = c.createLinearGradient(0,0,0,H);
  g.addColorStop(0,'#0d0a1f'); g.addColorStop(.3,'#271a45'); g.addColorStop(.55,'#5b2a5e'); g.addColorStop(.8,'#9c3f62'); g.addColorStop(1,'#c9616a');
  c.fillStyle = g; c.fillRect(0,0,LW,H);
  // stars, faint through the smog
  for(let i=0;i<120;i++){ c.fillStyle = `rgba(255,255,255,${r()*.5})`; c.fillRect(r()*LW, r()*H*.35, 1.2, 1.2); }
  // moon with halo
  const mx = LW*.8, my = cableY + 90;
  g = c.createRadialGradient(mx,my,10,mx,my,140);
  g.addColorStop(0,'rgba(255,236,200,.35)'); g.addColorStop(1,'rgba(255,236,200,0)');
  c.fillStyle = g; c.fillRect(mx-150,my-150,300,300);
  g = c.createRadialGradient(mx-6,my-6,2,mx,my,24);
  g.addColorStop(0,'#fffaf0'); g.addColorStop(1,'#f3dcb8');
  c.fillStyle = g; c.beginPath(); c.arc(mx,my,24,0,7); c.fill();
  c.fillStyle='rgba(180,150,130,.25)'; c.beginPath(); c.arc(mx+7,my-4,5,0,7); c.arc(mx-6,my+8,3.5,0,7); c.fill();
  // two depths of distant towers, hazier further back
  for(const [col, hMin, hMax, wMin, wMax, base] of [['#3a2551',.25,.55,26,60,0],['#2a1b40',.18,.45,34,80,30]]){
    for(let x=-10; x<LW;){
      const w = wMin + r()*(wMax-wMin), h = H*(hMin + r()*(hMax-hMin));
      c.fillStyle = col; c.fillRect(x, H-h-base, w, h+base);
      // a few lit windows
      for(let k=0;k<h/14;k++) if(r()<.35){ c.fillStyle = `rgba(255,200,140,${.15+r()*.25})`; c.fillRect(x+3+r()*(w-8), H-h-base+6+k*14, 3, 4); }
      if(r()<.25){ c.fillRect(x+w/2-1, H-h-base-30, 2, 30); c.fillStyle='rgba(255,60,60,.9)'; c.beginPath(); c.arc(x+w/2, H-h-base-30, 2, 0, 7); c.fill(); }
      x += w + 2 + r()*8;
    }
  }
  // pagoda silhouette
  const px = LW*.24, pb = H*.66;
  c.fillStyle = '#24173a';
  for(let i=0;i<7;i++){
    const w = 78 - i*9, y = pb - i*32;
    c.fillRect(px-w/2+9, y-26, w-18, 26);
    c.beginPath(); c.moveTo(px-w/2-12, y-22); c.quadraticCurveTo(px, y-38, px+w/2+12, y-22);
    c.lineTo(px+w/2-6, y-29); c.lineTo(px-w/2+6, y-29); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,190,110,.5)'; for(let k=-1;k<=1;k++) c.fillRect(px+k*10-2, y-18, 4, 7);
    c.fillStyle = '#24173a';
  }
  c.fillRect(px-1.5, pb-7*32-30, 3, 32);
  // smog haze
  g = c.createLinearGradient(0,H*.35,0,H);
  g.addColorStop(0,'rgba(200,90,120,0)'); g.addColorStop(1,'rgba(200,90,120,.35)');
  c.fillStyle = g; c.fillRect(0,0,LW,H);
}

function buildMid(){
  const c = layerCanvas(midCv), LW = W+PAD*2, r = seeded(7);
  neonSigns = [];
  const signs = ['面馆','夜市','饺子','奶茶','好运','火锅','茶','网吧','书店','包子','酒吧','按摩'];
  const neonCols = ['#ff4fa3','#14d2c4','#ffd23f','#ff3b30','#7fe02b','#5aa0ff'];
  let si = 0;
  for(let x=-10; x<LW+20;){
    const w = 80 + r()*80, h = H*.3 + r()*H*.32, y0 = H-h;
    // facade with vertical light falloff
    const base = ['#2e2142','#2a1f3d','#33244a','#261c38'][Math.floor(r()*4)];
    let g = c.createLinearGradient(x,0,x+w,0);
    g.addColorStop(0, shade(base,.75)); g.addColorStop(.15, base); g.addColorStop(.9, base); g.addColorStop(1, shade(base,.7));
    c.fillStyle = g; c.fillRect(x, y0, w, h);
    // roof clutter
    c.fillStyle = shade(base,.6); c.fillRect(x+w*.2, y0-8, w*.25, 8); c.fillRect(x+w*.65, y0-14, 6, 14);
    // windows: warm/cool, some with curtains and silhouettes
    for(let wy=y0+14; wy<H-90; wy+=22) for(let wx=x+9; wx<x+w-14; wx+=17){
      const lit = r();
      if(lit < .5){
        const warm = r() < .7;
        const wc = warm ? (r()<.5 ? '#ffcf86' : '#ffb466') : '#9fd4ff';
        g = c.createLinearGradient(0,wy,0,wy+13);
        g.addColorStop(0, wc); g.addColorStop(1, shade(wc,.7));
        c.fillStyle = g; c.fillRect(wx, wy, 10, 13);
        if(r()<.3){ c.fillStyle = alpha('#3a1c2a', .55); c.fillRect(wx, wy, 4, 13); }
        c.fillStyle = alpha(wc, .12); c.fillRect(wx-3, wy-3, 16, 19);
      } else { c.fillStyle = shade(base,.6); c.fillRect(wx, wy, 10, 13); }
      c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(wx, wy+13, 10, 2);
    }
    // balconies with drying laundry
    if(r()<.5){
      const by = y0 + 40 + r()*Math.max(20, h*.4);
      c.fillStyle = shade(base,.55); c.fillRect(x+6, by, w-12, 4);
      c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(x+8, by-18); c.lineTo(x+w-8, by-18); c.stroke();
      for(let lx=x+14; lx<x+w-16; lx+=12+r()*10){
        c.fillStyle = pick(['#c94b5a','#5a7ac9','#e0d6c0','#3a3a44','#7ab38a']);
        c.globalAlpha = .7; c.fillRect(lx, by-18, 7+r()*5, 10+r()*6); c.globalAlpha = 1;
      }
    }
    // air conditioners
    for(let k=0;k<2;k++) if(r()<.6){
      const ax = x + 4 + r()*(w-24), ay = y0 + 30 + r()*(h*.5);
      g = c.createLinearGradient(0,ay,0,ay+12); g.addColorStop(0,'#9aa0b2'); g.addColorStop(1,'#5c6070');
      c.fillStyle = g; c.fillRect(ax, ay, 18, 12);
      c.strokeStyle='rgba(0,0,0,.35)'; c.beginPath(); c.arc(ax+11, ay+6, 4, 0, 7); c.stroke();
    }
    // neon: vertical sign, sometimes a horizontal one
    if(r() < .8){
      const s = signs[si++ % signs.length], sh = s.length*26 + 16;
      const sx = x + 8 + r()*(w-44), sy = y0 + 24 + r()*Math.max(10, h*.3);
      const neon = neonCols[Math.floor(r()*neonCols.length)];
      neonSign(c, sx, sy, 30, sh, s, neon, true);
      neonSigns.push({x:sx, y:sy, w:30, h:sh, col:neon, ph:r()*10, flick:r()<.25});
    }
    if(r() < .35){
      const s = signs[si++ % signs.length], sw = s.length*24 + 20;
      const sx = x + 6, sy = H - 150 - r()*60;
      const neon = neonCols[Math.floor(r()*neonCols.length)];
      neonSign(c, sx, sy, sw, 28, s, neon, false);
      neonSigns.push({x:sx, y:sy, w:sw, h:28, col:neon, ph:r()*10, flick:r()<.25});
    }
    x += w + 3 + r()*8;
  }
  // street-level shops with warm interiors
  for(let x=0; x<LW+120; x+=190){
    const y = H-44, h = 78;
    let g = c.createLinearGradient(0,y-h,0,y);
    g.addColorStop(0,'#5c1620'); g.addColorStop(1,'#3a0e16');
    c.fillStyle = g; c.fillRect(x+10, y-h, 160, h);
    g = c.createLinearGradient(0,y-h+24,0,y);
    g.addColorStop(0,'#ffd99a'); g.addColorStop(1,'#e68a4a');
    c.fillStyle = g; c.fillRect(x+30, y-h+24, 120, h-24);
    c.fillStyle = 'rgba(60,20,20,.35)';
    for(let k=0;k<3;k++) c.fillRect(x+40+k*38, y-h+40, 22, h-40);      // shelves / people inside
    c.fillStyle = '#a3202f'; for(const px2 of [x+18, x+152]) c.fillRect(px2, y-h, 9, h);
    g = c.createLinearGradient(0,y-h-28,0,y-h+4);
    g.addColorStop(0,'#2a6b52'); g.addColorStop(1,'#123528');
    c.fillStyle = g;
    c.beginPath(); c.moveTo(x-6, y-h+4); c.quadraticCurveTo(x+90, y-h-8, x+186, y-h+4);
    c.lineTo(x+180, y-h-14); c.quadraticCurveTo(x+90, y-h-30, x, y-h-14); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,200,120,.12)'; c.fillRect(x+10, y-h-10, 160, h+10);
  }
}

function neonSign(c, x, y, w, h, text, col, vertical){
  c.fillStyle = '#120d1a'; c.beginPath(); c.roundRect(x, y, w, h, 4); c.fill();
  c.save();
  c.shadowColor = col; c.shadowBlur = 18;
  c.strokeStyle = col; c.lineWidth = 2.5; c.beginPath(); c.roundRect(x+3, y+3, w-6, h-6, 3); c.stroke();
  c.fillStyle = col; c.font = '900 19px "Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  if(vertical) [...text].forEach((ch,i) => c.fillText(ch, x+w/2, y+20+i*26));
  else c.fillText(text, x+w/2, y+h/2+1);
  c.shadowBlur = 30; c.globalAlpha = .5; c.stroke();
  c.restore();
}

function buildReflection(){
  // wet asphalt reflects the lower part of the mid layer, flipped and blurred
  reflCv.width = (W+PAD*2)*DPR; reflCv.height = 60*DPR;
  const c = reflCv.getContext('2d'); c.setTransform(DPR,0,0,DPR,0,0);
  c.save();
  c.filter = 'blur(4px)';
  c.translate(0, 60); c.scale(1, -1);
  c.drawImage(midCv, 0, (H-44-60)*DPR, (W+PAD*2)*DPR, 60*DPR, 0, 0, W+PAD*2, 60);
  c.restore();
  c.globalCompositeOperation = 'destination-in';
  const g = c.createLinearGradient(0,0,0,60); g.addColorStop(0,'rgba(0,0,0,.55)'); g.addColorStop(1,'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(0,0,W+PAD*2,60);
  c.globalCompositeOperation = 'source-over';
}

/* ---------- per-frame drawing ---------- */
const parallax = k => -PAD + clamp(-(cab.x - W/2)*k, -PAD, PAD);

function drawBackdrop(){
  ctx.drawImage(farCv, parallax(.03), 0, W+PAD*2, H);
  const mx = parallax(.08);
  ctx.drawImage(midCv, mx, 0, W+PAD*2, H);
  // neon breathing and the odd flickering tube
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for(const s of neonSigns){
    let a = .08 + .05*Math.sin(t*2 + s.ph);
    if(s.flick && Math.sin(t*13 + s.ph*3) > .93) a = 0;
    const cx = s.x + mx + s.w/2, cy = s.y + s.h/2, R = Math.max(s.w, s.h)*.9;
    const g = ctx.createRadialGradient(cx,cy,2,cx,cy,R);
    g.addColorStop(0, alpha(s.col, a)); g.addColorStop(1, alpha(s.col, 0));
    ctx.fillStyle = g; ctx.fillRect(cx-R, cy-R, R*2, R*2);
  }
  ctx.restore();
  // low smog band between the bridges
  const g = ctx.createLinearGradient(0, lanes[0].y-80, 0, lanes[2].y);
  g.addColorStop(0,'rgba(120,60,110,0)'); g.addColorStop(.5,'rgba(120,60,110,.12)'); g.addColorStop(1,'rgba(40,20,50,.25)');
  ctx.fillStyle = g; ctx.fillRect(0, lanes[0].y-80, W, lanes[2].y-lanes[0].y+80);
}

function lampXs(i){ const xs=[]; for(let x=150 + i*170; x<W; x+=360) xs.push(x); return xs; }

function drawBridges(){
  lanes.forEach((L,i) => {
    if(i === 2) return drawStreet(L);
    const rh = 56*gs;
    // shadow the bridge throws onto the facades behind
    let g = ctx.createLinearGradient(0, L.y+16, 0, L.y+70);
    g.addColorStop(0,'rgba(10,5,20,.45)'); g.addColorStop(1,'rgba(10,5,20,0)');
    ctx.fillStyle = g; ctx.fillRect(0, L.y+16, W, 54);
    // pillars
    for(let x=120 - i*60; x<W; x+=380){
      g = ctx.createLinearGradient(x,0,x+22,0);
      g.addColorStop(0,'#3b3048'); g.addColorStop(.4,'#5a4c6a'); g.addColorStop(1,'#2c2338');
      ctx.fillStyle = g; ctx.fillRect(x, L.y+14, 22, lanes[i+1].y - L.y - 14);
    }
    // glass railing behind the walkers
    ctx.fillStyle = 'rgba(150,210,255,.08)'; ctx.fillRect(0, L.y-rh, W, rh);
    ctx.strokeStyle = 'rgba(200,230,255,.12)'; ctx.lineWidth = 6;
    for(let x=-40 + (i*37)%60; x<W; x+=150){ ctx.beginPath(); ctx.moveTo(x, L.y-4); ctx.lineTo(x+30, L.y-rh+4); ctx.stroke(); }
    ctx.fillStyle = '#6f6880'; for(let x=20; x<W; x+=110) ctx.fillRect(x, L.y-rh, 3, rh);
    g = ctx.createLinearGradient(0, L.y-rh-3, 0, L.y-rh+4);
    g.addColorStop(0,'#d9d6e6'); g.addColorStop(1,'#625a75');
    ctx.fillStyle = g; ctx.fillRect(0, L.y-rh-3, W, 6);
    // slab: wet top, front face, underside
    g = ctx.createLinearGradient(0, L.y, 0, L.y+16);
    g.addColorStop(0,'#b8aebf'); g.addColorStop(.25,'#7d7090'); g.addColorStop(1,'#3d3450');
    ctx.fillStyle = g; ctx.fillRect(0, L.y, W, 16);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(0, L.y, W, 1.2);
    ctx.fillStyle = 'rgba(0,0,0,.2)'; for(let x=0; x<W; x+=96) ctx.fillRect(x, L.y+4, 1, 12);
    // street lamps on the bridge
    for(const x of lampXs(i)) drawLampPost(x, L.y, 150*gs);
    // hanging lanterns under the slab
    for(let x=70 + i*45; x<W; x+=175) drawLantern(x + Math.sin(t*1.4 + x*.02)*2.5, L.y+16, 1);
  });
}

function drawStreet(L){
  // curb + sidewalk
  let g = ctx.createLinearGradient(0, L.y, 0, L.y+10);
  g.addColorStop(0,'#9d93a6'); g.addColorStop(1,'#4c4558');
  ctx.fillStyle = g; ctx.fillRect(0, L.y, W, 10);
  ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(0, L.y, W, 1);
  // wet asphalt with the city reflected in it
  g = ctx.createLinearGradient(0, L.y+10, 0, H);
  g.addColorStop(0,'#1c1824'); g.addColorStop(1,'#0e0c14');
  ctx.fillStyle = g; ctx.fillRect(0, L.y+10, W, H-L.y-10);
  ctx.drawImage(reflCv, parallax(.08), L.y+10, W+PAD*2, 60);
  // lamp reflections as long streaks
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for(const x of lampXs(0)){
    g = ctx.createLinearGradient(0, L.y+10, 0, H);
    g.addColorStop(0,'rgba(255,190,110,.22)'); g.addColorStop(1,'rgba(255,190,110,0)');
    ctx.fillStyle = g; ctx.fillRect(x-4, L.y+10, 8, H-L.y-10);
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(255,220,120,.55)';
  for(let x=-((t*0)%70); x<W; x+=70) ctx.fillRect(x, L.y+26, 32, 2.5);
}

function drawLampPost(x, y, h){
  const top = y - h;
  let g = ctx.createLinearGradient(x-3,0,x+3,0);
  g.addColorStop(0,'#2a2433'); g.addColorStop(.5,'#6a6278'); g.addColorStop(1,'#2a2433');
  ctx.fillStyle = g; ctx.fillRect(x-2.5, top, 5, h);
  ctx.fillStyle = '#2a2433'; ctx.fillRect(x-2.5, top, 18, 3);
  ctx.fillStyle = '#fff2d6'; ctx.beginPath(); ctx.ellipse(x+14, top+5, 6, 3, 0, 0, 7); ctx.fill();
}
function drawLampLight(){
  // light falls on everything: drawn on top of the walkers, additively
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  lanes.forEach((L,i) => {
    if(i===2) return;
    for(const x of lampXs(i)){
      const lx = x+14, top = L.y - 150*gs + 6;
      let g = ctx.createRadialGradient(lx, top, 2, lx, top, 26);
      g.addColorStop(0,'rgba(255,240,210,.9)'); g.addColorStop(1,'rgba(255,200,140,0)');
      ctx.fillStyle = g; ctx.fillRect(lx-26, top-26, 52, 52);
      g = ctx.createLinearGradient(0, top, 0, L.y);
      g.addColorStop(0,'rgba(255,200,130,.16)'); g.addColorStop(1,'rgba(255,200,130,.04)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(lx-5, top); ctx.lineTo(lx+5, top); ctx.lineTo(lx+60, L.y); ctx.lineTo(lx-60, L.y); ctx.closePath(); ctx.fill();
      g = ctx.createRadialGradient(lx, L.y, 2, lx, L.y, 70);
      g.addColorStop(0,'rgba(255,210,150,.35)'); g.addColorStop(1,'rgba(255,210,150,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(lx, L.y+1, 70, 8, 0, 0, 7); ctx.fill();
    }
  });
  ctx.restore();
}

function drawLantern(x, y, k){
  ctx.strokeStyle = '#1a1420'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y+8*k); ctx.stroke();
  const cy = y + 18*k;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  let g = ctx.createRadialGradient(x, cy, 2, x, cy, 30*k);
  g.addColorStop(0,'rgba(255,80,50,.35)'); g.addColorStop(1,'rgba(255,80,50,0)');
  ctx.fillStyle = g; ctx.fillRect(x-30*k, cy-30*k, 60*k, 60*k);
  ctx.restore();
  g = ctx.createRadialGradient(x-2*k, cy-2*k, 1, x, cy, 11*k);
  g.addColorStop(0,'#ffcf8a'); g.addColorStop(.35,'#ff4a2e'); g.addColorStop(1,'#a3141c');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, cy, 9*k, 10.5*k, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(80,10,10,.5)'; ctx.lineWidth = .8;
  ctx.beginPath(); ctx.ellipse(x, cy, 4.5*k, 10.5*k, 0, 0, 7); ctx.stroke();
  ctx.fillStyle = '#e0b040'; ctx.fillRect(x-5*k, cy-12*k, 10*k, 3*k); ctx.fillRect(x-5*k, cy+9.5*k, 10*k, 3*k);
  ctx.strokeStyle = '#e0b040'; ctx.beginPath(); ctx.moveTo(x, cy+12*k); ctx.lineTo(x, cy+18*k); ctx.stroke();
}

function drawCable(){
  ctx.strokeStyle = '#0c0912'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, cableAt(0)); for(let x=0;x<=W;x+=20) ctx.lineTo(x, cableAt(x)); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, cableAt(0)-1); for(let x=0;x<=W;x+=20) ctx.lineTo(x, cableAt(x)-1); ctx.stroke();
  // string of lanterns strung across the street below the cable
  const y0 = cableY + 112;
  ctx.strokeStyle = 'rgba(15,10,25,.7)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(0, y0); ctx.quadraticCurveTo(W/2, y0+36, W, y0); ctx.stroke();
  for(let x=45; x<W; x+=95){
    const k = x/W, yy = y0 + 72*k*(1-k);
    drawLantern(x + Math.sin(t*1.3+x)*1.5, yy, .6);
  }
}

function updateRain(dt){
  for(const d of rain){
    d.y += d.v*dt; d.x -= d.v*.18*dt;
    if(d.y > H){
      // splash on whatever surface it hits
      if(Math.random()<.25) splashes.push({x:d.x, y:H-44 + rnd(0,40), life:.25});
      d.y = rnd(-80,-10); d.x = rnd(-20, W+80);
    }
  }
  if(Math.random() < dt*30){
    const L = pick(lanes);
    splashes.push({x:rnd(0,W), y:L.y+1, life:.25});
  }
  splashes = splashes.filter(s => (s.life -= dt) > 0);
}
function drawRain(){
  ctx.save(); ctx.lineCap='round';
  for(const d of rain){
    ctx.strokeStyle = `rgba(200,215,255,${d.a})`; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + d.l*.18, d.y - d.l); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(210,220,255,.35)';
  for(const s of splashes){
    const r = (1 - s.life/.25)*5;
    ctx.beginPath(); ctx.ellipse(s.x, s.y, r, r*.35, 0, Math.PI, 0); ctx.stroke();
  }
  ctx.restore();
}

function drawGrade(){
  // cinematic vignette and a cool shadow tint
  const g = ctx.createRadialGradient(W/2, H*.55, Math.min(W,H)*.35, W/2, H*.55, Math.max(W,H)*.8);
  g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,'rgba(5,0,15,.55)');
  ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
}

function drawLaneLabels(){
  ctx.save(); ctx.font='800 11px Nunito, sans-serif';
  lanes.forEach((L,i) => {
    const txt = `${L.n} · ${L.pts} очк.`, w = ctx.measureText(txt).width + 12, y = i===2 ? L.y + 12 : L.y + 20;
    ctx.fillStyle='rgba(15,10,25,.8)'; ctx.beginPath(); ctx.roundRect(W-w-8, y-1, w, 15, 6); ctx.fill();
    ctx.fillStyle='#f2ecff'; ctx.fillText(txt, W-w-2, y+10);
  });
  ctx.restore();
}

/* ---------- junk ---------- */
function drawJunk(j, hooked){
  ctx.save(); ctx.translate(j.x, j.y);
  if(j.kind==='pigeon'){
    const k = j.s*.6;
    ctx.scale(j.dir*k, k);
    if(hooked) ctx.rotate(-.6);
    const peck = hooked ? 0 : Math.max(0, Math.sin(j.walk*1.3))*4;
    ctx.fillStyle='rgba(0,0,0,.3)'; if(!hooked){ ctx.beginPath(); ctx.ellipse(0,1,12,2.5,0,0,7); ctx.fill(); }
    let g = ctx.createLinearGradient(0,-18,0,-2); g.addColorStop(0,'#a8adbd'); g.addColorStop(1,'#5e6273');
    ctx.fillStyle=g; ctx.beginPath(); ctx.ellipse(0,-10,12,7.5,-.1,0,7); ctx.fill();
    ctx.fillStyle='#4e5262'; ctx.beginPath(); ctx.moveTo(-9,-12); ctx.quadraticCurveTo(-20,-10,-21,-6); ctx.lineTo(-9,-6); ctx.fill();
    ctx.fillStyle='#6d7284'; ctx.beginPath(); ctx.ellipse(-2,-12,7,4,-.2,0,7); ctx.fill();
    ctx.strokeStyle='#3a3d4a'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(-6,-11); ctx.lineTo(2,-9); ctx.moveTo(-6,-13); ctx.lineTo(2,-12); ctx.stroke();
    g = ctx.createLinearGradient(6,-22,14,-12); g.addColorStop(0,'#7a8aa0'); g.addColorStop(.5,'#5fbf9f'); g.addColorStop(1,'#9a6fbf');
    ctx.fillStyle=g; ctx.beginPath(); ctx.ellipse(9,-15+peck*.5,4.5,5,0,0,7); ctx.fill();
    ctx.fillStyle='#8b90a2'; ctx.beginPath(); ctx.arc(11,-20+peck,4.2,0,7); ctx.fill();
    ctx.fillStyle='#e8a060'; ctx.beginPath(); ctx.moveTo(14.5,-20.5+peck); ctx.lineTo(19,-19+peck); ctx.lineTo(14.5,-18.5+peck); ctx.fill();
    ctx.fillStyle='#ff8a3d'; ctx.beginPath(); ctx.arc(12.4,-21+peck,1.2,0,7); ctx.fill();
    ctx.fillStyle='#000'; ctx.beginPath(); ctx.arc(12.6,-21+peck,.55,0,7); ctx.fill();
    ctx.strokeStyle='#d4705a'; ctx.lineWidth=1.6;
    const l = hooked ? 2 : Math.sin(j.walk*2)*3;
    ctx.beginPath(); ctx.moveTo(-2,-3); ctx.lineTo(-2+l,0); ctx.moveTo(3,-3); ctx.lineTo(3-l,0); ctx.stroke();
  } else if(j.kind==='bag'){
    ctx.rotate(Math.sin(t*2+j.phase)*.3);
    const g = ctx.createLinearGradient(-12,0,12,0); g.addColorStop(0,'rgba(255,255,255,.45)'); g.addColorStop(.5,'rgba(255,255,255,.85)'); g.addColorStop(1,'rgba(220,220,235,.5)');
    ctx.fillStyle=g; ctx.strokeStyle='rgba(255,255,255,.6)'; ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(-12,-6); ctx.lineTo(12,-6); ctx.lineTo(10,16); ctx.quadraticCurveTo(0,20,-10,16); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-10,-6); ctx.quadraticCurveTo(-8,-18,-4,-6); ctx.moveTo(4,-6); ctx.quadraticCurveTo(8,-18,10,-6); ctx.stroke();
    ctx.fillStyle='rgba(220,40,40,.8)'; ctx.font='900 9px sans-serif'; ctx.textAlign='center'; ctx.fillText('面', 0, 8);
  } else {
    ctx.save(); ctx.globalCompositeOperation='lighter';
    const g0 = ctx.createRadialGradient(0,0,4,0,0,34); g0.addColorStop(0,'rgba(20,210,196,.45)'); g0.addColorStop(1,'rgba(20,210,196,0)');
    ctx.fillStyle=g0; ctx.fillRect(-34,-34,68,68); ctx.restore();
    const g = ctx.createRadialGradient(-4,-4,2,0,0,15); g.addColorStop(0,'#ffffff'); g.addColorStop(1,'#d8d2c4');
    ctx.fillStyle=g; ctx.beginPath(); ctx.arc(0,0,14,0,7); ctx.fill();
    ctx.strokeStyle='#19c3b3'; ctx.lineWidth=3; ctx.beginPath(); ctx.arc(0,0,15.5,0,7); ctx.stroke();
    ctx.strokeStyle=OUT; ctx.lineWidth=2.2; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(0,-9); ctx.moveTo(0,0); ctx.lineTo(Math.cos(t*3)*7, Math.sin(t*3)*7); ctx.stroke();
  }
  ctx.restore();
}

function drawFx(){
  for(const p of sparks){ ctx.globalAlpha=Math.min(1,p.life*2); ctx.fillStyle=p.col; ctx.fillRect(p.x-2,p.y-2,4,4); }
  ctx.globalAlpha=1;
  ctx.save(); ctx.textAlign='center'; ctx.font='900 22px Nunito, sans-serif';
  for(const p of floaters){
    ctx.globalAlpha=Math.min(1,p.life*1.5);
    ctx.lineWidth=4; ctx.strokeStyle=OUT; ctx.strokeText(p.txt,p.x,p.y);
    ctx.fillStyle=p.col; ctx.fillText(p.txt,p.x,p.y);
  }
  ctx.restore();
}
