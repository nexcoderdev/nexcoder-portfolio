// NEXCODER deep-space background: realistic starfield + Milky Way, a distant
// orbital ring habitat, drifting satellites and the odd starship with an ion trail.
// One fixed 2D canvas behind the whole page, tuned to stay light on phones.
(function () {
  'use strict';
  var cv = document.getElementById('space-bg');
  if (!cv || !cv.getContext) return;
  var ctx = cv.getContext('2d', { alpha: false });
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var phone = window.matchMedia('(max-width: 720px)').matches;
  var DPR = Math.min(window.devicePixelRatio || 1, phone ? 1.5 : 2);
  var W = 0, H = 0, stars = [], sats = [], ships = [], neb = null, ring = null;
  var scrollY0 = window.scrollY || 0, sy = scrollY0, nextShip = 0;

  function rnd(a, b) { return a + Math.random() * (b - a); }
  var TINTS = ['255,255,255', '210,228,255', '190,214,255', '255,244,226', '255,226,200', '200,255,252'];

  function buildNebula() {
    // Pre-rendered once: deep gradient, Milky Way band, soft coloured nebulae.
    var c = document.createElement('canvas');
    var w = Math.ceil(W * 0.5), h = Math.ceil(H * 1.3 * 0.5); // half-res is plenty for soft light
    c.width = w; c.height = h;
    var g = c.getContext('2d');
    var bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#04050d'); bg.addColorStop(0.5, '#05061a'); bg.addColorStop(1, '#030409');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    function blob(x, y, r, col, a) {
      var rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, 'rgba(' + col + ',' + a + ')'); rg.addColorStop(1, 'rgba(' + col + ',0)');
      g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Milky Way: a diagonal band of haze + dense faint dust
    g.save();
    g.translate(w * 0.5, h * 0.45); g.rotate(-0.55);
    var band = g.createLinearGradient(0, -h * 0.16, 0, h * 0.16);
    band.addColorStop(0, 'rgba(120,140,200,0)'); band.addColorStop(0.5, 'rgba(150,165,220,0.075)'); band.addColorStop(1, 'rgba(120,140,200,0)');
    g.fillStyle = band; g.fillRect(-w * 1.2, -h * 0.16, w * 2.4, h * 0.32);
    var dust = Math.round(w * h / (phone ? 260 : 180));
    for (var i = 0; i < dust; i++) {
      var x = rnd(-w * 1.1, w * 1.1), yy = (Math.random() + Math.random() + Math.random() - 1.5) * h * 0.11;
      g.fillStyle = 'rgba(220,228,255,' + rnd(0.04, 0.22).toFixed(2) + ')';
      g.fillRect(x, yy, rnd(0.4, 1.1), rnd(0.4, 1.1));
    }
    // dark dust lane through the band
    var lane = g.createLinearGradient(0, -h * 0.03, 0, h * 0.03);
    lane.addColorStop(0, 'rgba(3,4,12,0)'); lane.addColorStop(0.5, 'rgba(3,4,12,0.55)'); lane.addColorStop(1, 'rgba(3,4,12,0)');
    g.fillStyle = lane; g.fillRect(-w * 1.2, -h * 0.03 + h * 0.01, w * 2.4, h * 0.06);
    g.restore();
    // Nebulae: restrained cyan / violet / magenta, matching the brand
    blob(w * 0.82, h * 0.12, w * 0.45, '0,170,255', 0.07);
    blob(w * 0.15, h * 0.38, w * 0.5, '120,80,255', 0.07);
    blob(w * 0.7, h * 0.7, w * 0.42, '255,43,214', 0.035);
    blob(w * 0.3, h * 0.92, w * 0.45, '0,240,255', 0.04);
    neb = c;
  }

  function buildStars() {
    stars = [];
    var n = Math.round(W * H / (phone ? 2600 : 2100));
    n = Math.min(n, phone ? 320 : 700);
    for (var i = 0; i < n; i++) {
      var layer = Math.random() < 0.7 ? 0 : (Math.random() < 0.75 ? 1 : 2);
      stars.push({
        x: Math.random() * W, y: Math.random() * H * 1.3,
        r: layer === 0 ? rnd(0.35, 0.8) : layer === 1 ? rnd(0.7, 1.2) : rnd(1.1, 1.7),
        a: layer === 0 ? rnd(0.25, 0.6) : rnd(0.55, 1),
        p: [0.02, 0.05, 0.09][layer], tw: rnd(0.6, 2.2), ph: rnd(0, 6.28),
        c: TINTS[(Math.random() * TINTS.length) | 0], glow: layer === 2 && Math.random() < 0.5
      });
    }
  }

  function buildRing() {
    // A distant ring habitat around a dark planetoid, lit along one limb.
    var big = W > 900;
    ring = {
      x: big ? W * 0.12 : W * 0.9, y: big ? H * 0.86 : H * 0.92,
      rx: big ? Math.min(W, H) * 0.2 : W * 0.3, tilt: 0.22, rot: -0.38,
      lights: []
    };
    for (var i = 0; i < 46; i++) ring.lights.push({ t: i / 46 * Math.PI * 2 + rnd(-0.03, 0.03), b: rnd(0.4, 1) });
  }

  function spawnSat(initial) {
    var dir = Math.random() < 0.5 ? 1 : -1;
    sats.push({
      x: initial ? Math.random() * W : (dir > 0 ? -20 : W + 20), y: rnd(H * 0.05, H * 0.9),
      vx: dir * rnd(6, 14), vy: rnd(-3, 3), ph: rnd(0, 6.28), s: rnd(0.8, 1.3), spin: rnd(0, 6.28)
    });
  }
  function spawnShip(t) {
    var fromLeft = Math.random() < 0.5, y = rnd(H * 0.08, H * 0.7);
    var sp = rnd(140, 240) * (phone ? 0.8 : 1);
    var ang = rnd(-0.22, 0.22);
    ships.push({ x: fromLeft ? -60 : W + 60, y: y, vx: Math.cos(ang) * sp * (fromLeft ? 1 : -1), vy: Math.sin(ang) * sp, len: rnd(90, 170), c: Math.random() < 0.7 ? '120,230,255' : '255,140,235' });
    nextShip = t + rnd(7, 14);
  }

  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    buildNebula(); buildStars(); buildRing();
    sats = []; var ns = phone ? 2 : 4; for (var i = 0; i < ns; i++) spawnSat(true);
  }

  function drawRing(t, par) {
    var r = ring, cy = r.y - par * 0.03;
    ctx.save(); ctx.translate(r.x, cy); ctx.rotate(r.rot);
    var ry = r.rx * r.tilt;
    // planetoid: dark body with a thin lit crescent
    var pr = r.rx * 0.34;
    var body = ctx.createRadialGradient(-pr * 0.35, -pr * 0.45, pr * 0.1, 0, 0, pr);
    body.addColorStop(0, 'rgba(40,58,96,0.9)'); body.addColorStop(0.55, 'rgba(12,16,34,0.95)'); body.addColorStop(1, 'rgba(6,8,18,1)');
    // back half of ring (behind body)
    ctx.lineWidth = 1.1; ctx.strokeStyle = 'rgba(140,200,255,0.16)';
    ctx.beginPath(); ctx.ellipse(0, 0, r.rx, ry, 0, Math.PI, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = body; ctx.beginPath(); ctx.arc(0, 0, pr, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(120,220,255,0.35)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, pr, Math.PI * 1.05, Math.PI * 1.7); ctx.stroke();
    // atmosphere halo
    var halo = ctx.createRadialGradient(0, 0, pr * 0.95, 0, 0, pr * 1.5);
    halo.addColorStop(0, 'rgba(60,170,255,0.12)'); halo.addColorStop(1, 'rgba(60,170,255,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(0, 0, pr * 1.5, 0, Math.PI * 2); ctx.fill();
    // front half of ring with lit habitat segments
    var grad = ctx.createLinearGradient(-r.rx, 0, r.rx, 0);
    grad.addColorStop(0, 'rgba(0,240,255,0.05)'); grad.addColorStop(0.5, 'rgba(160,220,255,0.38)'); grad.addColorStop(1, 'rgba(138,92,255,0.08)');
    ctx.strokeStyle = grad; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(0, 0, r.rx, ry, 0, 0, Math.PI); ctx.stroke();
    ctx.strokeStyle = 'rgba(200,235,255,0.12)'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.ellipse(0, 0, r.rx, ry, 0, 0.15, Math.PI - 0.15); ctx.stroke();
    var spin = t * 0.025;
    for (var i = 0; i < r.lights.length; i++) {
      var L = r.lights[i], a = L.t + spin, s = Math.sin(a);
      var x = Math.cos(a) * r.rx, y = s * ry;
      var front = s > 0;
      if (!front && Math.abs(x) < pr) continue; // hidden behind planetoid
      var al = (front ? 0.75 : 0.25) * L.b * (0.75 + 0.25 * Math.sin(t * 1.3 + i));
      ctx.fillStyle = 'rgba(' + (i % 7 === 0 ? '255,190,120' : '190,240,255') + ',' + al.toFixed(3) + ')';
      ctx.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
    }
    ctx.restore();
  }

  function drawSat(s, t) {
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.spin + t * 0.15); ctx.scale(s.s, s.s);
    ctx.fillStyle = 'rgba(150,175,210,0.55)'; ctx.fillRect(-1.2, -1.2, 2.4, 2.4);          // bus
    ctx.fillStyle = 'rgba(70,120,200,0.55)'; ctx.fillRect(-7, -0.8, 5, 1.6); ctx.fillRect(2, -0.8, 5, 1.6); // panels
    ctx.restore();
    var blink = (Math.sin(t * 3 + s.ph) > 0.92);
    if (blink) {
      ctx.fillStyle = 'rgba(255,70,90,0.95)'; ctx.beginPath(); ctx.arc(s.x, s.y, 1.4, 0, 6.283); ctx.fill();
      ctx.fillStyle = 'rgba(255,70,90,0.18)'; ctx.beginPath(); ctx.arc(s.x, s.y, 5, 0, 6.283); ctx.fill();
    }
  }

  function drawShip(sh) {
    var sp = Math.hypot(sh.vx, sh.vy), ux = sh.vx / sp, uy = sh.vy / sp;
    var tx = sh.x - ux * sh.len, ty = sh.y - uy * sh.len;
    var g = ctx.createLinearGradient(sh.x, sh.y, tx, ty);
    g.addColorStop(0, 'rgba(' + sh.c + ',0.85)'); g.addColorStop(0.25, 'rgba(' + sh.c + ',0.28)'); g.addColorStop(1, 'rgba(' + sh.c + ',0)');
    ctx.strokeStyle = g; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.beginPath(); ctx.arc(sh.x, sh.y, 1.3, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(' + sh.c + ',0.22)'; ctx.beginPath(); ctx.arc(sh.x, sh.y, 6, 0, 6.283); ctx.fill();
  }

  function render(t, dt) {
    var par = sy;
    // nebula/Milky Way with slow scroll parallax (scaled from half-res)
    var maxOff = neb.height * 2 - H;
    var off = Math.min(maxOff, par * 0.04);
    ctx.drawImage(neb, 0, -off, W, neb.height * 2);
    drawRing(t, par);
    // stars
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var y = ((s.y - par * s.p) % (H * 1.3) + H * 1.3) % (H * 1.3);
      if (y > H + 4) continue;
      var a = s.a * (0.72 + 0.28 * Math.sin(t * s.tw + s.ph));
      if (s.glow) {
        ctx.fillStyle = 'rgba(' + s.c + ',' + (a * 0.12).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(s.x, y, s.r * 4, 0, 6.283); ctx.fill();
      }
      ctx.fillStyle = 'rgba(' + s.c + ',' + a.toFixed(3) + ')';
      ctx.fillRect(s.x - s.r / 2, y - s.r / 2, s.r, s.r);
    }
    // satellites
    for (var k = sats.length - 1; k >= 0; k--) {
      var st = sats[k]; st.x += st.vx * dt; st.y += st.vy * dt;
      if (st.x < -30 || st.x > W + 30) { sats.splice(k, 1); spawnSat(false); continue; }
      drawSat(st, t);
    }
    // starships
    if (!reduce && t > nextShip) spawnShip(t);
    for (var j = ships.length - 1; j >= 0; j--) {
      var sh = ships[j]; sh.x += sh.vx * dt; sh.y += sh.vy * dt;
      if (sh.x < -260 || sh.x > W + 260) { ships.splice(j, 1); continue; }
      drawShip(sh);
    }
  }

  resize();
  var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(resize, 150); });
  window.addEventListener('scroll', function () { sy = window.scrollY || 0; if (reduce) render(3, 0); }, { passive: true });

  if (reduce) { render(3, 0); return; }
  nextShip = rnd(2, 5);
  var running = !document.hidden, last = performance.now(), acc = 0, step = phone ? 1 / 30 : 1 / 60, t0 = last;
  document.addEventListener('visibilitychange', function () { running = !document.hidden; last = performance.now(); });
  (function frame(now) {
    requestAnimationFrame(frame);
    if (!running) return;
    var dt = Math.min((now - last) / 1000, 0.1); last = now; acc += dt;
    if (acc < step) return;
    render((now - t0) / 1000, acc); acc = 0;
  })(last);
})();
