/* Клёвые — alt girls: shaded bodies, layered outfits, hair with sheen.
   All local coordinates face right with the feet at (0,0); light comes from the front. */

/* ---------- drawing helpers ---------- */
const seg = (p, len, ang) => ({x: p.x + Math.sin(ang)*len, y: p.y + Math.cos(ang)*len});
const mid = (a, b, k=.5) => ({x: lerp(a.x,b.x,k), y: lerp(a.y,b.y,k)});

function bounds(P){
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
  for(const p of P){ x0=Math.min(x0,p.x); x1=Math.max(x1,p.x); y0=Math.min(y0,p.y); y1=Math.max(y1,p.y); }
  return {x0,x1,y0,y1};
}
function rainbowGrad(x0,y0,x1,y1){
  const g = ctx.createLinearGradient(x0,y0,x1,y1);
  RAINBOW_STOPS.forEach((c,i,a) => g.addColorStop(i/(a.length-1), c));
  return g;
}
// horizontal light: darker on the back edge, brighter on the front edge
function sideGrad(col, x0, x1, k=1, dark=.62, light=1.14){
  if(col === 'RAINBOW') return rainbowGrad(x0,-170,x1,-60);
  const g = ctx.createLinearGradient(x0,0,x1,0);
  g.addColorStop(0, shade(col, dark*k)); g.addColorStop(.55, shade(col, k)); g.addColorStop(1, shade(col, light*k));
  return g;
}
function fillPath(path, fill, line, lw=.9){
  ctx.fillStyle = fill; ctx.fill(path);
  if(line){ ctx.strokeStyle = line; ctx.lineWidth = lw; ctx.stroke(path); }
}
function smoothTo(path, P, move){
  if(move) path.moveTo(P[0].x, P[0].y); else path.lineTo(P[0].x, P[0].y);
  for(let i=1;i<P.length-1;i++) path.quadraticCurveTo(P[i].x, P[i].y, (P[i].x+P[i+1].x)/2, (P[i].y+P[i+1].y)/2);
  path.lineTo(P[P.length-1].x, P[P.length-1].y);
}
// a tapered, rounded limb through pts with widths ws
function tubePath(pts, ws){
  const n = pts.length, L = [], R = [];
  for(let i=0;i<n;i++){
    const a = pts[Math.max(0,i-1)], b = pts[Math.min(n-1,i+1)];
    let dx = b.x-a.x, dy = b.y-a.y; const m = Math.hypot(dx,dy)||1; dx/=m; dy/=m;
    const w = ws[i]/2;
    L.push({x:pts[i].x - dy*w, y:pts[i].y + dx*w});
    R.push({x:pts[i].x + dy*w, y:pts[i].y - dx*w});
  }
  const path = new Path2D();
  smoothTo(path, L, true);
  const cap = (e, p, w, to) => {
    let ex = e.x-p.x, ey = e.y-p.y; const m = Math.hypot(ex,ey)||1;
    path.quadraticCurveTo(e.x+ex/m*w*1.25, e.y+ey/m*w*1.25, to.x, to.y);
  };
  cap(pts[n-1], pts[n-2], ws[n-1]/2, R[n-1]);
  smoothTo(path, R.slice().reverse(), false);
  cap(pts[0], pts[1], ws[0]/2, L[0]);
  path.closePath();
  return {path, bb: bounds(L.concat(R))};
}
function tube(pts, ws, col, k=1, opts={}){
  const {path, bb} = tubePath(pts, ws);
  fillPath(path, sideGrad(col, bb.x0, bb.x1, k, opts.dark, opts.light), opts.line === false ? null : (col==='RAINBOW' ? 'rgba(20,10,30,.5)' : shade(col, .42*k)), opts.lw || .9);
  return path;
}
// stripes across a limb: thick dashed stroke along its centreline, clipped to it
function stripes(path, pts, col, gap=3.2){
  ctx.save(); ctx.clip(path);
  ctx.setLineDash([gap, gap]); ctx.lineCap = 'butt'; ctx.strokeStyle = col; ctx.lineWidth = 22;
  ctx.beginPath(); pts.forEach((p,i) => i ? ctx.lineTo(p.x,p.y) : ctx.moveTo(p.x,p.y)); ctx.stroke();
  ctx.restore(); ctx.setLineDash([]);
}
function sheen(path, pts, a=.22){
  ctx.save(); ctx.clip(path);
  ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 1.6;
  ctx.beginPath(); pts.forEach((p,i) => i ? ctx.lineTo(p.x+2.2,p.y) : ctx.moveTo(p.x+2.2,p.y)); ctx.stroke();
  ctx.restore();
}
function hairFill(col, y0, y1, k=1){
  if(col === 'RAINBOW') return rainbowGrad(0,y0,0,y1);
  const g = ctx.createLinearGradient(0,y0,0,y1);
  const dyed = col !== DARK && col !== '#2a1d1a';
  g.addColorStop(0, shade(dyed ? mixHex(col, '#1a1220', .35) : col, .9*k));
  g.addColorStop(.35, shade(col, k));
  g.addColorStop(1, shade(col, (dyed ? 1.12 : 1.35)*k));
  return g;
}

/* ---------- spawning ---------- */
function spawnGirl(anyX){
  const dye = Math.random() < .07 ? HAIR[7] : pick(HAIR.slice(0,7));
  const style = pick(STYLES);
  let base = dye.c;
  if(style.id==='bangs' || style.id==='streaks') base = pick([DARK,'#2a1d1a']);
  if(style.id==='split') base = Math.random()<.5 ? DARK : pick(HAIR.slice(0,7).filter(h => h!==dye)).c;
  const acc = dye.rare ? '#ff4fa3' : dye.c;
  const lane = Math.floor(Math.random()*3);
  const dir = Math.random()<.5 ? 1 : -1;
  return {
    kind:'girl', dye, style, base, acc, name:pick(NAMES), lane,
    skin:pick(SKIN), iris:pick(['#4a3020','#2d4a6e','#3f6a35','#6a4520','#5a5a66']),
    lips:pick(['#4a1230','#24161e','#7a2050','#93303e','#5a2a4a']),
    top:pick(['tee','tee','hoodie']), topCol:pick([DARK,DARK,'#2b2a30','#3d1d40',WHITE,'#1d2a3a']),
    print:pick(['skull','heart','star','web','moth']),
    sleeve:pick([[DARK,WHITE],[DARK,acc==='RAINBOW'?'#ff4fa3':acc],[WHITE,DARK],[DARK,'#6a6476']]),
    bottom:pick(['skirt','skirt','cargo','jeans']), plaid:pick(PLAID),
    tights:pick(['black','striped','ripped']), pants:pick([DARK,'#3d3d2c','#2e2e36','#23283a']),
    shoes:pick(['boots','boots','sneakers','converse']),
    beanie: style.id!=='buns' && Math.random()<.14, clips:Math.random()<.4, phones:Math.random()<.22,
    heart:Math.random()<.5, glasses:Math.random()<.12, phone:Math.random()<.3, tote:Math.random()<.35,
    toteCol:pick(['#e3dccb','#17131d','#5a3a6a']),
    pierce:{septum:Math.random()<.4, nose:Math.random()<.35, snake:Math.random()<.3, brow:Math.random()<.3},
    x: anyX ? rnd(30,W-30) : (dir>0 ? -60 : W+60), y: lanes[lane].y, dir, s: gs*rnd(.93,1.05),
    speed: rnd(32,54), walk: rnd(0,6.28), phase: rnd(0,6.28),
    rarity:null, cool:0, lured:false, burstOn:0,
  };
}

/* ---------- body parts ---------- */
function drawLeg(g, th, ka, far){
  const k = far ? .7 : 1;
  const hip = {x: far ? -3 : 3, y:-82};
  const knee = seg(hip, 37, th), ankle = seg(knee, 36, th - ka);
  const pts = [hip, mid(hip,knee,.45), knee, mid(knee,ankle,.3), ankle];
  let path;
  if(g.bottom === 'skirt'){
    path = tube(pts, [12.5,10.5,7.2,7.8,5], '#211b29', k);
    if(g.tights === 'striped') stripes(path, pts, shade(g.sleeve[1]===DARK ? WHITE : g.sleeve[1], .85*k));
    if(g.tights === 'ripped'){
      ctx.save(); ctx.clip(path); ctx.fillStyle = shade(g.skin, k);
      for(const [p,rx,ry] of [[knee,2.4,3.2],[mid(hip,knee,.55),1.8,2.6],[mid(knee,ankle,.45),1.4,2]]){ ctx.beginPath(); ctx.ellipse(p.x+1,p.y+2,rx,ry,.3,0,7); ctx.fill(); }
      ctx.restore();
    }
    sheen(path, pts, .18*k);
  } else {
    const wide = g.bottom === 'cargo';
    path = tube(pts, wide ? [16,15,14,14,14] : [14,13,11.5,11.5,12], g.pants, k);
    ctx.save(); ctx.clip(path);
    ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 1;
    for(let i=0;i<3;i++){ const p = mid(knee, ankle, .15+i*.18); ctx.beginPath(); ctx.moveTo(p.x-6,p.y); ctx.quadraticCurveTo(p.x,p.y+2,p.x+6,p.y-1); ctx.stroke(); }
    if(wide){ ctx.fillStyle = shade(g.pants,.75*k); ctx.fillRect(knee.x-5, knee.y-16, 10, 10); }
    else { ctx.fillStyle = shade(g.skin,k); ctx.fillRect(knee.x-4, knee.y-1, 8, 2); ctx.fillRect(knee.x-3, knee.y+3, 6, 1.4); }
    ctx.restore();
  }
  drawShoe(g, ankle, th-ka, k);
}

function drawShoe(g, a, ang, k){
  const sole = shade('#3b3644', k);
  if(g.shoes === 'boots' || g.shoes === 'converse'){
    const top = seg(a, g.shoes==='boots' ? -14 : -8, ang);
    const p = tube([top, a], [10.5, 10], g.shoes==='boots' ? '#141018' : '#191520', k, {light:1.6});
    if(g.shoes==='boots'){
      ctx.strokeStyle = 'rgba(200,200,210,.5)'; ctx.lineWidth = .8;
      for(let i=0;i<4;i++){ const q = mid(a, top, .15+i*.22); ctx.beginPath(); ctx.moveTo(q.x+1,q.y-1); ctx.lineTo(q.x+5,q.y+1); ctx.stroke(); }
    }
  }
  const body = new Path2D();
  body.moveTo(a.x-6, a.y+4); body.lineTo(a.x-6, a.y-4);
  body.quadraticCurveTo(a.x+2, a.y-6, a.x+8, a.y-2);
  body.quadraticCurveTo(a.x+15, a.y-1, a.x+15, a.y+4); body.closePath();
  const upper = g.shoes==='sneakers' ? WHITE : '#141018';
  fillPath(body, sideGrad(upper, a.x-6, a.x+15, k, .7, g.shoes==='sneakers'?1.05:1.9), shade(upper,.4*k));
  if(g.shoes === 'sneakers'){
    ctx.fillStyle = shade(g.acc==='RAINBOW'?'#ff4fa3':g.acc, k); ctx.beginPath(); ctx.moveTo(a.x-2,a.y+1); ctx.quadraticCurveTo(a.x+5,a.y-3,a.x+11,a.y+1); ctx.lineTo(a.x+10,a.y+2.5); ctx.quadraticCurveTo(a.x+5,a.y-1,a.x-1,a.y+2.5); ctx.fill();
  }
  if(g.shoes === 'converse'){ ctx.fillStyle = shade(WHITE,k); ctx.beginPath(); ctx.ellipse(a.x+11.5, a.y+1.5, 3.5, 2.6, 0, 0, 7); ctx.fill(); }
  // chunky platform sole
  const sh = g.shoes==='converse' ? 3 : 5.5;
  const grd = ctx.createLinearGradient(0,a.y+4,0,a.y+4+sh);
  grd.addColorStop(0, g.shoes==='converse' ? shade(WHITE,k) : shade('#4a4554',k)); grd.addColorStop(1, g.shoes==='converse' ? shade('#bfb9ae',k) : sole);
  ctx.fillStyle = grd; ctx.beginPath(); ctx.roundRect(a.x-7, a.y+4, 23, sh, 2); ctx.fill();
  if(g.shoes==='boots'){ ctx.fillStyle='rgba(255,255,255,.25)'; ctx.fillRect(a.x+3, a.y-3, 5, 1); }
}

function drawArm(g, phi, bend, far){
  const k = far ? .7 : 1;
  const sh = {x: far ? -5 : 5, y:-120};
  const elbow = seg(sh, 25, phi), wrist = seg(elbow, 22, phi + bend), hand = seg(elbow, 25.5, phi + bend);
  const pts = [sh, mid(sh,elbow,.5), elbow, mid(elbow,wrist,.5), wrist];
  if(g.top === 'hoodie'){
    tube(pts, [12,11,10,9.5,9], g.topCol, k);
    tube([mid(elbow,wrist,.85), wrist], [8.5,8.5], g.topCol, k*.85);
  } else {
    const p = tube(pts, [9,8,7,6.4,5.8], g.sleeve[0], k);
    stripes(p, pts, shade(g.sleeve[1], .9*k));
    // oversized tee sleeve over the long-sleeve
    tube([sh, seg(sh, 13, phi)], [15, 14], g.topCol, k);
  }
  // hand with dark nails and a ring
  ctx.fillStyle = sideGrad(g.skin, hand.x-4, hand.x+4, k);
  ctx.beginPath(); ctx.ellipse(hand.x, hand.y, 3.2, 4.2, -(phi+bend)*.6, 0, 7); ctx.fill();
  ctx.strokeStyle = shade(g.skin,.6*k); ctx.lineWidth = .7; ctx.stroke();
  const tip = seg(hand, 3.4, phi+bend);
  ctx.fillStyle = '#1a1220'; ctx.beginPath(); ctx.arc(tip.x, tip.y, 1, 0, 7); ctx.fill();
  if(!far){ ctx.fillStyle = '#e3e6ef'; ctx.beginPath(); ctx.arc(hand.x+1, hand.y+.5, .9, 0, 7); ctx.fill(); }
  return {hand, elbow};
}

function drawPrint(kind, x, y, col, a=1){
  ctx.save(); ctx.globalAlpha = a*.9; ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 1.1;
  if(kind==='skull'){
    ctx.beginPath(); ctx.arc(x,y-2,4.6,0,7); ctx.fill(); ctx.fillRect(x-2.6,y+1,5.2,3.6);
    ctx.fillStyle = DARK; ctx.beginPath(); ctx.arc(x-1.8,y-2,1.3,0,7); ctx.arc(x+1.8,y-2,1.3,0,7); ctx.fill();
    ctx.fillRect(x-.4,y+.2,.8,1.4);
  } else if(kind==='heart'){
    ctx.beginPath(); ctx.moveTo(x,y+5); ctx.bezierCurveTo(x-8,y-1,x-4,y-7,x,y-3); ctx.bezierCurveTo(x+4,y-7,x+8,y-1,x,y+5); ctx.fill();
    ctx.strokeStyle = DARK; ctx.beginPath(); ctx.moveTo(x,y-3); ctx.lineTo(x-1,y); ctx.lineTo(x+1,y+2); ctx.stroke();
  } else if(kind==='star'){
    ctx.beginPath();
    for(let i=0;i<10;i++){ const r=i%2?2.2:5.6, a2=-Math.PI/2+i*Math.PI/5; ctx.lineTo(x+Math.cos(a2)*r, y+Math.sin(a2)*r); }
    ctx.closePath(); ctx.fill();
  } else if(kind==='moth'){
    ctx.beginPath(); ctx.ellipse(x-3,y-1,3.4,4.4,-.5,0,7); ctx.ellipse(x+3,y-1,3.4,4.4,.5,0,7); ctx.fill();
    ctx.fillStyle = DARK; ctx.fillRect(x-.6,y-4,1.2,8);
  } else {
    for(let i=0;i<6;i++){ const a2=i*Math.PI/3; ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+Math.cos(a2)*6,y+Math.sin(a2)*6); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(x,y,3,0,7); ctx.stroke(); ctx.beginPath(); ctx.arc(x,y,5,0,7); ctx.stroke();
  }
  ctx.restore();
}

function drawTorso(g){
  const tee = g.top === 'tee';
  const p = new Path2D();
  if(tee){
    p.moveTo(-5,-128); p.quadraticCurveTo(2,-125,9,-128);
    p.quadraticCurveTo(15,-126,17,-121);
    p.quadraticCurveTo(18.5,-104,17,-88);
    p.quadraticCurveTo(2,-85.5,-14,-88.5);
    p.quadraticCurveTo(-16,-106,-12,-122);
    p.quadraticCurveTo(-9,-127,-5,-128);
  } else {
    p.moveTo(-6,-128); p.quadraticCurveTo(2,-124,10,-128);
    p.quadraticCurveTo(17,-126,18,-118);
    p.quadraticCurveTo(19.5,-100,18,-83);
    p.quadraticCurveTo(2,-80.5,-15,-83.5);
    p.quadraticCurveTo(-17,-104,-13,-122);
    p.quadraticCurveTo(-10,-127,-6,-128);
  }
  fillPath(p, sideGrad(g.topCol, -16, 19, 1, .55, 1.25), shade(g.topCol==='RAINBOW'?DARK:g.topCol, .45));
  ctx.save(); ctx.clip(p);
  // fabric folds and the shadow under the chest
  ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(-10,-96); ctx.quadraticCurveTo(-2,-92,6,-97); ctx.moveTo(10,-118); ctx.quadraticCurveTo(13,-108,11,-100); ctx.moveTo(-6,-116); ctx.quadraticCurveTo(-9,-105,-7,-95); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.12)';
  ctx.beginPath(); ctx.moveTo(12,-120); ctx.quadraticCurveTo(15,-106,14,-92); ctx.stroke();
  if(!tee){
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(-15,-88,34,5);             // ribbed hem
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.moveTo(-6,-92); ctx.quadraticCurveTo(4,-96,14,-92); ctx.stroke();
  }
  ctx.restore();
  const ink = g.topCol===WHITE ? DARK : (g.acc==='RAINBOW' ? '#ffd23f' : g.acc);
  drawPrint(g.print, 3, -107, ink, tee ? 1 : .75);
  if(tee){ ctx.fillStyle = shade(g.sleeve[0], .9); ctx.beginPath(); ctx.ellipse(2,-127.5,6,1.6,0,0,7); ctx.fill(); }
  else {
    ctx.strokeStyle = '#d8d6e0'; ctx.lineWidth = .9;
    ctx.beginPath(); ctx.moveTo(6,-125); ctx.lineTo(6.5,-114); ctx.moveTo(9,-125); ctx.lineTo(9.6,-115); ctx.stroke();
    ctx.fillStyle = '#d8d6e0'; ctx.fillRect(6,-114.5,1.2,2); ctx.fillRect(9,-115.5,1.2,2);
  }
}

function drawBottoms(g, mode){
  if(g.bottom === 'skirt'){
    const sw = mode==='walk' ? Math.sin(g.walk)*1.6 : mode==='hang' ? Math.sin(t*5)*2 : 0;
    const p = new Path2D();
    p.moveTo(-11,-97); p.lineTo(13,-97);
    p.lineTo(18+sw,-70); p.quadraticCurveTo(2+sw,-67.5,-16+sw,-70); p.closePath();
    fillPath(p, sideGrad(g.plaid, -16, 18, 1, .6, 1.2), shade(g.plaid,.45));
    ctx.save(); ctx.clip(p);
    // tartan
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2.2;
    for(let y=-94;y<-68;y+=7){ ctx.beginPath(); ctx.moveTo(-20,y); ctx.lineTo(22,y); ctx.stroke(); }
    for(let x=-14;x<20;x+=7){ ctx.beginPath(); ctx.moveTo(x,-97); ctx.lineTo(x*1.3+sw,-68); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,230,180,.25)'; ctx.lineWidth = .7;
    for(let y=-91;y<-68;y+=7){ ctx.beginPath(); ctx.moveTo(-20,y); ctx.lineTo(22,y); ctx.stroke(); }
    for(let x=-11;x<20;x+=7){ ctx.beginPath(); ctx.moveTo(x,-97); ctx.lineTo(x*1.3+sw,-68); ctx.stroke(); }
    // pleat shadows
    ctx.fillStyle = 'rgba(0,0,0,.2)';
    for(const x of [-8,-1,6,13]){ ctx.beginPath(); ctx.moveTo(x,-97); ctx.lineTo(x*1.32+sw+2.5,-68); ctx.lineTo(x*1.32+sw,-68); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  } else {
    const p = new Path2D(); p.roundRect(-12,-99,26,24,6);
    fillPath(p, sideGrad(g.pants, -12, 14, 1), shade(g.pants,.45));
    ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(1,-97); ctx.lineTo(1,-82); ctx.stroke();
  }
  // studded belt + wallet chain
  ctx.fillStyle = '#17131b'; ctx.fillRect(-12,-99,26,4.2);
  ctx.fillStyle = '#c9ccd6'; for(let x=-9;x<13;x+=4){ ctx.beginPath(); ctx.arc(x,-96.9,1,0,7); ctx.fill(); }
  ctx.strokeStyle = '#c9ccd6'; ctx.lineWidth = 1.1; ctx.setLineDash([1.6,1.2]);
  ctx.beginPath(); ctx.moveTo(-9,-95); ctx.quadraticCurveTo(-1,-80,11,-93); ctx.stroke(); ctx.setLineDash([]);
}

/* ---------- head and hair ---------- */
function hairCols(g){
  const s = g.style.id, d = g.dye.c, b = g.base;
  if(s==='split')   return {back:b, cap:b, bang:d, strand:d};
  if(s==='bangs')   return {back:b, cap:b, bang:d, strand:b};
  if(s==='streaks') return {back:b, cap:b, bang:b, strand:d};
  return {back:d, cap:d, bang:d, strand:d};
}
function strandLines(path, x0, y0, x1, y1, col, n, curve){
  ctx.save(); ctx.clip(path);
  ctx.lineWidth = .8;
  for(let i=0;i<n;i++){
    const x = lerp(x0, x1, (i+.5)/n);
    ctx.strokeStyle = i%2 ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.25)';
    ctx.beginPath(); ctx.moveTo(x, y0); ctx.quadraticCurveTo(x+curve, (y0+y1)/2, x+curve*.4, y1); ctx.stroke();
  }
  ctx.restore();
}
function drawHairBack(g, hx, hy, mode){
  const c = hairCols(g), s = g.style.id;
  const sway = Math.sin(t*2.6+g.phase)*(mode==='hang'?4:2) + (mode==='walk' ? Math.sin(g.walk*2)*1 : 0);
  const len = {split:42, wolf:24, bangs:40, streaks:42, pigtails:12, buns:16, short:13}[s];
  const p = new Path2D();
  p.moveTo(hx+6, hy-14);
  p.quadraticCurveTo(hx-15, hy-17, hx-14, hy+2);
  if(s==='wolf'){
    p.lineTo(hx-16+sway*.5, hy+len-7); p.lineTo(hx-12, hy+len-11); p.lineTo(hx-13+sway, hy+len);
    p.lineTo(hx-7, hy+len-7); p.lineTo(hx-5, hy+len+1); p.lineTo(hx-1, hy+8);
  } else {
    p.quadraticCurveTo(hx-16+sway, hy+len*.6, hx-12+sway, hy+len);
    p.quadraticCurveTo(hx-7+sway*.6, hy+len+1.5, hx-3+sway*.5, hy+len-2);
    p.quadraticCurveTo(hx-2, hy+len*.5, hx, hy+8);
  }
  p.closePath();
  fillPath(p, hairFill(c.back, hy-16, hy+len, .85), 'rgba(15,8,20,.55)', .8);
  strandLines(p, hx-14, hy-10, hx-1, hy+len, null, 6, sway*.6+1);
  if(s==='pigtails'){
    for(const ox of [-11,-3]){
      const q = new Path2D();
      q.moveTo(hx+ox-3, hy+8);
      q.quadraticCurveTo(hx+ox-10+sway, hy+22, hx+ox-6+sway, hy+40);
      q.quadraticCurveTo(hx+ox+3, hy+26, hx+ox+3, hy+8); q.closePath();
      fillPath(q, hairFill(c.back, hy+6, hy+40, ox<-5 ? .75 : .95), 'rgba(15,8,20,.5)', .8);
      strandLines(q, hx+ox-6, hy+8, hx+ox+2, hy+40, null, 3, sway);
      ctx.fillStyle = g.acc==='RAINBOW' ? '#ffd23f' : '#141018'; ctx.fillRect(hx+ox-3, hy+7.5, 6, 3);
    }
  }
}

function drawHead(g, hx, hy, mode){
  const c = hairCols(g), s = g.style.id;
  if(s==='buns'){
    for(const [bx,by] of [[hx-6,hy-15],[hx+5,hy-17]]){
      const q = new Path2D(); q.arc(bx,by,5.8,0,7);
      fillPath(q, hairFill(c.cap, by-6, by+6), 'rgba(15,8,20,.5)', .8);
      ctx.strokeStyle='rgba(255,255,255,.3)'; ctx.lineWidth=.8; ctx.beginPath(); ctx.arc(bx,by,3.6,-2.4,-.8); ctx.stroke();
    }
  }
  // face
  const f = new Path2D();
  f.moveTo(hx-10, hy-2);
  f.bezierCurveTo(hx-11, hy-17, hx+12, hy-18, hx+12, hy-3);
  f.quadraticCurveTo(hx+13.6, hy+1, hx+13.2, hy+3);
  f.lineTo(hx+12, hy+5);
  f.quadraticCurveTo(hx+12, hy+11, hx+7, hy+13);
  f.quadraticCurveTo(hx-4, hy+13.5, hx-9, hy+5);
  f.closePath();
  fillPath(f, sideGrad(g.skin, hx-10, hx+13, 1, .78, 1.05), shade(g.skin,.6), .8);
  ctx.save(); ctx.clip(f);
  let gr = ctx.createRadialGradient(hx+6, hy+12, 1, hx+6, hy+12, 9);
  gr.addColorStop(0,'rgba(90,40,50,.25)'); gr.addColorStop(1,'rgba(90,40,50,0)');
  ctx.fillStyle = gr; ctx.fillRect(hx-4, hy+3, 20, 12);
  ctx.restore();
  // ear
  ctx.fillStyle = shade(g.skin,.92); ctx.beginPath(); ctx.ellipse(hx-4, hy+1, 2.6, 4, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = shade(g.skin,.6); ctx.lineWidth = .7; ctx.stroke();
  ctx.strokeStyle = '#d8dbe5'; ctx.lineWidth = .9;
  ctx.beginPath(); ctx.arc(hx-4, hy+5.6, 1.6, 0, 7); ctx.stroke();
  ctx.fillStyle = '#d8dbe5'; ctx.beginPath(); ctx.arc(hx-5.8, hy-1.6, .8, 0, 7); ctx.arc(hx-5.6, hy+1.6, .8, 0, 7); ctx.fill();
  // blush across nose and cheeks
  gr = ctx.createRadialGradient(hx+8, hy+2.5, 1, hx+8, hy+2.5, 7);
  gr.addColorStop(0,'rgba(255,90,130,.42)'); gr.addColorStop(1,'rgba(255,90,130,0)');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(hx+8, hy+2.6, 7, 2.8, 0, 0, 7); ctx.fill();
  // eyes
  const down = mode==='phone';
  const surprised = mode==='hang';
  for(const [ex,rx,ry] of [[hx+4.6,2.8,surprised?2.4:down?1.2:2],[hx+10.7,1.5,surprised?2.1:down?1:1.75]]){
    const ey = hy - 2;
    ctx.fillStyle = '#f7f2ee'; ctx.beginPath(); ctx.ellipse(ex,ey,rx,ry,0,0,7); ctx.fill();
    const ig = ctx.createRadialGradient(ex+.7, ey, .2, ex+.7, ey, 1.6);
    ig.addColorStop(0, shade(g.iris,1.5)); ig.addColorStop(1, g.iris);
    ctx.fillStyle = ig; ctx.beginPath(); ctx.arc(ex+.7, ey+(down?.5:.2), Math.min(1.55,ry*.85), 0, 7); ctx.fill();
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(ex+.75, ey+.2, .55, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex+1.3, ey-.5, .38, 0, 7); ctx.fill();
    // heavy liner, wing and lashes
    ctx.strokeStyle = '#0e0a12'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(ex,ey,rx,ry,0,Math.PI*1.02,Math.PI*1.98); ctx.lineTo(ex+rx+3.4, ey-3.6); ctx.stroke();
    ctx.lineWidth = .6;
    for(let i=0;i<3;i++){ const ax = ex - rx*.4 + i*rx*.6; ctx.beginPath(); ctx.moveTo(ax, ey-ry+.1); ctx.lineTo(ax+.6, ey-ry-1.2); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(20,10,25,.55)'; ctx.lineWidth = .8;
    ctx.beginPath(); ctx.ellipse(ex,ey+.3,rx,ry,0,Math.PI*.1,Math.PI*.9); ctx.stroke();
  }
  // brows
  ctx.strokeStyle = c.cap==='RAINBOW' ? '#2a1d22' : shade(c.cap===WHITE||c.cap==='#ece6f4' ? '#8a7a80' : c.cap, .5); ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(hx+1.8,hy-6.2); ctx.quadraticCurveTo(hx+5,hy-7.9,hx+7.6,hy-6.6); ctx.moveTo(hx+9.6,hy-6.6); ctx.lineTo(hx+11.8,hy-6.9); ctx.stroke();
  if(g.heart){
    const x=hx+4.2, y=hy+2.8; ctx.fillStyle='#c2285e';
    ctx.beginPath(); ctx.moveTo(x,y+1.5); ctx.bezierCurveTo(x-2.3,y,x-1.1,y-1.5,x,y-.5); ctx.bezierCurveTo(x+1.1,y-1.5,x+2.3,y,x,y+1.5); ctx.fill();
  }
  // nose shadow and lips with a highlight
  ctx.strokeStyle = shade(g.skin,.55); ctx.lineWidth = .9;
  ctx.beginPath(); ctx.moveTo(hx+11.2,hy-1); ctx.quadraticCurveTo(hx+12.5,hy+2,hx+11.3,hy+4.2); ctx.stroke();
  ctx.fillStyle = g.lips;
  if(surprised){ ctx.beginPath(); ctx.ellipse(hx+9.6, hy+8, 1.4, 1.9, 0, 0, 7); ctx.fill(); }
  else {
    ctx.beginPath(); ctx.moveTo(hx+7.4,hy+7.6); ctx.quadraticCurveTo(hx+9,hy+6.3,hx+10,hy+6.9); ctx.quadraticCurveTo(hx+11,hy+6.4,hx+11.8,hy+7.3);
    ctx.quadraticCurveTo(hx+10,hy+10,hx+7.4,hy+7.6); ctx.fill();
    ctx.fillStyle='rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(hx+10,hy+8.4,1,.4,0,0,7); ctx.fill();
  }
  ctx.strokeStyle='#e3e6ef'; ctx.fillStyle='#e3e6ef'; ctx.lineWidth=.9;
  if(g.pierce.septum){ ctx.beginPath(); ctx.arc(hx+11.9, hy+5.2, 1.3, 0, Math.PI); ctx.stroke(); }
  if(g.pierce.nose){ ctx.beginPath(); ctx.arc(hx+11.5, hy+3.1, .75, 0, 7); ctx.fill(); }
  if(g.pierce.snake){ ctx.beginPath(); ctx.arc(hx+8.1, hy+9.8, .7, 0, 7); ctx.arc(hx+11.1, hy+9.8, .7, 0, 7); ctx.fill(); }
  if(g.pierce.brow){ ctx.beginPath(); ctx.arc(hx+7.2, hy-8.5, .65, 0, 7); ctx.arc(hx+8.3, hy-5.9, .65, 0, 7); ctx.fill(); }
  if(g.glasses){
    ctx.strokeStyle = '#141018'; ctx.lineWidth = .9;
    ctx.beginPath(); ctx.arc(hx+4.6, hy-2, 3.6, 0, 7); ctx.moveTo(hx+13.4,hy-2); ctx.arc(hx+11, hy-2, 2.4, 0, 7);
    ctx.moveTo(hx+8.2,hy-2.4); ctx.lineTo(hx+8.7,hy-2.4); ctx.moveTo(hx+1,hy-2.4); ctx.lineTo(hx-3.5,hy-1); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.arc(hx+4.6, hy-2, 3.4, 0, 7); ctx.fill();
  }

  // hair crown
  const cap = new Path2D();
  cap.moveTo(hx-11.5, hy+3);
  cap.bezierCurveTo(hx-13.5, hy-21, hx+14.5, hy-22, hx+12.8, hy-5);
  cap.quadraticCurveTo(hx+6, hy-9.5, hx-1, hy-6.5);
  cap.quadraticCurveTo(hx-6, hy-4.5, hx-6.8, hy+3);
  cap.closePath();
  fillPath(cap, hairFill(c.cap, hy-20, hy+3), 'rgba(15,8,20,.5)', .8);
  strandLines(cap, hx-10, hy-19, hx+12, hy-4, null, 7, 3);
  ctx.save(); ctx.clip(cap);
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.ellipse(hx+1, hy-8, 11, 9, 0, Math.PI*1.15, Math.PI*1.6); ctx.stroke();      // sheen
  ctx.restore();
  // fringe
  const b = new Path2D();
  if(s==='short' || s==='wolf'){
    b.moveTo(hx-2, hy-12.5);
    b.lineTo(hx+13.3, hy-9.5); b.lineTo(hx+12.2, hy-4); b.lineTo(hx+10.2, hy-7.2); b.lineTo(hx+8, hy-3.4);
    b.lineTo(hx+5.6, hy-7.2); b.lineTo(hx+3, hy-3.6); b.lineTo(hx+1, hy-7.2);
  } else if(s==='bangs' || s==='split'){
    b.moveTo(hx-2, hy-12.5); b.quadraticCurveTo(hx+10, hy-17.5, hx+13.8, hy-7);
    b.lineTo(hx+13.2, hy-4.4); b.lineTo(hx+9, hy-4.9); b.lineTo(hx+5, hy-4.6); b.lineTo(hx+1, hy-5.3);
  } else {
    b.moveTo(hx, hy-12.5); b.quadraticCurveTo(hx+10, hy-16.5, hx+13.3, hy-7);
    b.quadraticCurveTo(hx+9, hy-9.2, hx+6, hy-6); b.quadraticCurveTo(hx+3, hy-8.2, hx+1, hy-6);
  }
  b.closePath();
  fillPath(b, hairFill(c.bang, hy-16, hy-4), 'rgba(15,8,20,.5)', .8);
  strandLines(b, hx, hy-14, hx+13, hy-4, null, 5, 1.5);
  // money-piece strand down the cheek
  if(s!=='pigtails' && s!=='buns'){
    const L = {short:10, wolf:15}[s] || 21, sw = Math.sin(t*2.6+g.phase)*1.2;
    const q = new Path2D();
    q.moveTo(hx-2, hy-8.5);
    q.quadraticCurveTo(hx+1.4+sw, hy+L*.5, hx+.4+sw, hy+L);
    q.lineTo(hx-3+sw, hy+L-2.4);
    q.quadraticCurveTo(hx-3.2, hy+L*.4, hx-6.2, hy-4);
    q.closePath();
    fillPath(q, hairFill(c.strand, hy-8, hy+L), 'rgba(15,8,20,.5)', .8);
    strandLines(q, hx-4, hy-6, hx, hy+L, null, 2, sw);
  }
  if(g.beanie){
    const q = new Path2D(); q.ellipse(hx+1, hy-11.5, 14, 9.5, -.08, Math.PI, 0); q.closePath();
    fillPath(q, sideGrad('#211c28', hx-13, hx+15), '#0d0a12');
    ctx.save(); ctx.clip(q); ctx.strokeStyle='rgba(255,255,255,.08)'; ctx.lineWidth=1;
    for(let x=hx-12;x<hx+15;x+=2.5){ ctx.beginPath(); ctx.moveTo(x,hy-22); ctx.lineTo(x,hy-11); ctx.stroke(); } ctx.restore();
    const r = new Path2D(); r.roundRect(hx-13.5, hy-14, 29, 5.5, 2);
    fillPath(r, sideGrad('#2c2635', hx-13, hx+15), '#0d0a12');
  }
  if(g.clips){
    ctx.strokeStyle = g.acc==='RAINBOW' ? '#ffd23f' : (c.bang===g.dye.c ? '#e3e6ef' : g.acc); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(hx+3,hy-13.5); ctx.lineTo(hx+7,hy-9.5); ctx.moveTo(hx+7,hy-13.5); ctx.lineTo(hx+3,hy-9.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx+8.4,hy-13.4); ctx.lineTo(hx+12.4,hy-11.8); ctx.stroke();
  }
}

/* ---------- full figure ---------- */
function drawGirl(g, mode){
  // mode: walk | stand | hang | pull
  const S = g.s;
  const laneY = lanes[g.lane].y;
  const lift = laneY - g.y;
  // contact shadow on the walkway
  const sg = ctx.createRadialGradient(g.x, laneY+1, 1, g.x, laneY+1, 22*S);
  sg.addColorStop(0, `rgba(5,2,10,${clamp(.5 - lift/500, .1, .5)})`); sg.addColorStop(1,'rgba(5,2,10,0)');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(g.x, laneY+1, 22*S*clamp(1-lift/400,.4,1), 4.5*S, 0, 0, 7); ctx.fill();

  ctx.save();
  let bob = 0;
  const phoneWalk = g.phone && mode==='walk';
  if(mode==='walk') bob = (1-Math.abs(Math.sin(g.walk)))*2;
  ctx.translate(g.x, g.y - bob*S);
  if(mode==='hang') ctx.rotate(Math.sin(t*3+g.phase)*.06 + (g.burstOn>0 ? Math.sin(t*18)*.08 : 0));
  ctx.scale(g.dir*S, S);
  if(mode==='pull') ctx.rotate(-.1);
  ctx.lineJoin='round'; ctx.lineCap='round';
  const hx = 3, hy = -142;

  if((mode==='hang'||mode==='pull') && g.rarity && g.rarity.id!=='common'){
    const ri = RAR.indexOf(g.rarity);
    ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.globalAlpha = .45 + .2*Math.sin(t*8);
    const R = 90+ri*14, gr = ctx.createRadialGradient(0,-88,8,0,-88,R);
    gr.addColorStop(0, alpha(g.rarity.col,.8)); gr.addColorStop(1, alpha(g.rarity.col,0));
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0,-88,R,0,7); ctx.fill();
    ctx.restore();
  }

  let lf, lb, af, ab;
  if(mode==='walk'){
    const w = g.walk;
    lf = [Math.sin(w)*.42, Math.max(0,-Math.cos(w))*.8];
    lb = [Math.sin(w+Math.PI)*.42, Math.max(0,-Math.cos(w+Math.PI))*.8];
    af = phoneWalk ? [.15, 2.05] : [-Math.sin(w)*.36, .3];
    ab = [Math.sin(w)*.36, .3];
  } else if(mode==='stand'){
    lf = [.1,0]; lb = [-.08,.06]; af = [.25,.9]; ab = [-.1,.3];
  } else if(mode==='pull'){
    lf = [.35,.15]; lb = [-.05,.1]; af = [Math.PI-.4,0]; ab = [.9,.6];
  } else {
    const k = g.burstOn>0 ? 16 : 7;
    lf = [Math.sin(t*k+g.phase)*.45, .45+Math.sin(t*k)*.2];
    lb = [Math.sin(t*k+g.phase+2)*.45, .5];
    af = [Math.PI-.35,0]; ab = [.7+Math.sin(t*k*.8)*.5, .5];
  }

  drawHairBack(g, hx, hy, mode);
  if(g.top==='hoodie'){
    const q = new Path2D(); q.ellipse(-8,-124,10,6.5,-.3,0,7);
    fillPath(q, sideGrad(g.topCol,-18,2,.8), shade(g.topCol==='RAINBOW'?DARK:g.topCol,.4));
  }
  if(g.tote){
    const q = new Path2D(); q.moveTo(-22,-104); q.lineTo(-7,-104); q.lineTo(-6,-80); q.quadraticCurveTo(-14,-78,-23,-80); q.closePath();
    fillPath(q, sideGrad(g.toteCol,-23,-6,.8), shade(g.toteCol,.4));
    for(const [px,py,pc] of [[-18,-98,'#ff4fa3'],[-12,-94,'#14d2c4'],[-17,-88,'#ffd23f']]){ ctx.fillStyle = pc; ctx.beginPath(); ctx.arc(px,py,1.6,0,7); ctx.fill(); }
  }
  drawArm(g, ab[0], ab[1], true);
  drawLeg(g, lb[0], lb[1], true);
  drawLeg(g, lf[0], lf[1], false);
  drawBottoms(g, mode);
  drawTorso(g);
  if(g.tote){ ctx.strokeStyle = shade(g.toteCol,.7); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(8,-126); ctx.quadraticCurveTo(-2,-112,-9,-103); ctx.stroke(); }

  // neck, choker, headphones
  const nk = new Path2D(); nk.rect(-.5,-133,8,10);
  fillPath(nk, sideGrad(g.skin,-.5,7.5,.85));
  ctx.fillStyle = 'rgba(60,20,30,.25)'; ctx.fillRect(-.5,-131,8,3);
  ctx.fillStyle = '#121016'; ctx.fillRect(-1,-129.5,9,2.8);
  ctx.strokeStyle = '#d8dbe5'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(5,-126,1.8,0,7); ctx.stroke();
  if(g.phones){
    ctx.strokeStyle = '#141018'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(3,-124,9.5,.2,Math.PI-.2); ctx.stroke();
    const q = new Path2D(); q.ellipse(11.5,-121,3.2,4.2,0,0,7);
    fillPath(q, sideGrad(g.acc==='RAINBOW'?'#ff4fa3':g.acc, 8, 15), '#141018');
  }

  const {hand} = drawArm(g, af[0], af[1], false);
  if(phoneWalk){
    ctx.save(); ctx.translate(hand.x+1, hand.y-2); ctx.rotate(-.5);
    ctx.fillStyle = '#121018'; ctx.beginPath(); ctx.roundRect(-2.5,-5.5,5,10,1.2); ctx.fill();
    ctx.fillStyle = '#9fd8ff'; ctx.fillRect(-1.6,-4.6,3.2,8.2);
    ctx.restore();
  }

  ctx.save();
  if(mode==='stand' || mode==='pull' || mode==='hang'){ ctx.translate(3,-130); ctx.rotate(mode==='stand'?-.18:-.1); ctx.translate(-3,130); }
  if(phoneWalk){ ctx.translate(3,-130); ctx.rotate(.14); ctx.translate(-3,130); }
  drawHead(g, hx, hy, phoneWalk ? 'phone' : mode);
  if(phoneWalk){
    // phone screen lights her face
    ctx.save(); ctx.globalCompositeOperation='lighter';
    const gl = ctx.createRadialGradient(hx+12, hy+6, 1, hx+12, hy+6, 14);
    gl.addColorStop(0,'rgba(140,200,255,.28)'); gl.addColorStop(1,'rgba(140,200,255,0)');
    ctx.fillStyle = gl; ctx.fillRect(hx-4, hy-10, 32, 32); ctx.restore();
  }
  ctx.restore();
  ctx.restore();
}
