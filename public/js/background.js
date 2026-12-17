'use strict';
/* IMAN armillary: Canvas2D with real 3D projection + depth sorting.
   Central sun, tilted bronze/teal rings, colored planets, stepped base.
   No deps. DPR capped, pauses offscreen/hidden, reduced-motion = static frame. */
(function () {
  var canvas = document.getElementById('heroCanvas');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var W = 0, H = 0, raf = 0, running = false, t0 = performance.now(), pausedAt = 0, elapsed = 0;
  var pointer = { x: 0, y: 0, tx: 0, ty: 0 };

  var RINGS = [
    { r: 1.00, tiltX: 1.18, tiltZ: 0.22, speed: 0.10, color: '#c9a45c', width: 2.2 },
    { r: 0.86, tiltX: 0.62, tiltZ: -0.55, speed: -0.14, color: '#7fa8a0', width: 1.8 },
    { r: 0.72, tiltX: 1.42, tiltZ: 0.85, speed: 0.18, color: '#a8843f', width: 1.6 },
    { r: 0.58, tiltX: 0.35, tiltZ: 0.35, speed: -0.22, color: '#5f8f88', width: 1.4 },
    { r: 0.44, tiltX: 1.05, tiltZ: -1.05, speed: 0.28, color: '#d9b45b', width: 1.3 }
  ];
  var PLANETS = [
    { ring: 0, phase: 0.4, speed: 0.32, size: 0.045, c1: '#f2d492', c2: '#9a7433' },
    { ring: 0, phase: 3.6, speed: 0.32, size: 0.032, c1: '#bfe0d8', c2: '#4d7a72' },
    { ring: 1, phase: 1.8, speed: -0.42, size: 0.052, c1: '#e8b48a', c2: '#9c5f36' },
    { ring: 2, phase: 5.2, speed: 0.55, size: 0.038, c1: '#cfd8e8', c2: '#6d7d99' },
    { ring: 3, phase: 2.7, speed: -0.68, size: 0.030, c1: '#f0e2b6', c2: '#a8894a' },
    { ring: 4, phase: 0.9, speed: 0.85, size: 0.026, c1: '#a8d8cf', c2: '#47756c' },
    { ring: 1, phase: 4.9, speed: -0.42, size: 0.024, c1: '#e8cf8f', c2: '#8a6d2f' }
  ];
  var stars = [];
  for (var i = 0; i < 90; i++) stars.push({ x: Math.random(), y: Math.random(), r: Math.random() * 1.3 + 0.3, a: 0.25 + Math.random() * 0.6, tw: Math.random() * 6.28 });

  function resize() {
    var rect = canvas.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(280, rect.width); H = Math.max(240, rect.height);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (reduced || !running) draw(elapsed);
  }
  function rot(p, ax, az) {
    var cx = Math.cos(ax), sx = Math.sin(ax), cz = Math.cos(az), sz = Math.sin(az);
    var y1 = p.y * cx - p.z * sx, z1 = p.y * sx + p.z * cx;
    return { x: p.x * cz - y1 * sz, y: p.x * sz + y1 * cz, z: z1 };
  }
  function project(p, cx, cy, scale) {
    var f = 3.2, k = f / (f - p.z);
    return { x: cx + p.x * scale * k, y: cy + p.y * scale * k, z: p.z, k: k };
  }
  function draw(time) {
    var cx = W / 2, cy = H * 0.46, scale = Math.min(W, H) * 0.40;
    ctx.clearRect(0, 0, W, H);
    /* stars */
    for (var s = 0; s < stars.length; s++) {
      var st = stars[s];
      ctx.globalAlpha = st.a * (0.7 + 0.3 * Math.sin(time * 1.4 + st.tw));
      ctx.fillStyle = '#e8dcc0';
      ctx.beginPath(); ctx.arc(st.x * W, st.y * H, st.r, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
    /* ambient glow */
    var glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, scale * 1.5);
    glow.addColorStop(0, 'rgba(217,180,91,0.20)');
    glow.addColorStop(0.5, 'rgba(217,180,91,0.06)');
    glow.addColorStop(1, 'rgba(217,180,91,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);

    var spin = time * 0.16 + pointer.x * 0.55;
    var sway = Math.sin(time * 0.35) * 0.05 + pointer.y * 0.3;
    var items = []; /* depth-sorted draw list */

    RINGS.forEach(function (ring, ri) {
      var segs = 72, pts = [];
      for (var j = 0; j <= segs; j++) {
        var a = (j / segs) * Math.PI * 2;
        var p = { x: Math.cos(a) * ring.r, y: Math.sin(a) * ring.r, z: 0 };
        p = rot(p, ring.tiltX + sway, ring.tiltZ + spin * (0.35 + ri * 0.08));
        pts.push(project(p, cx, cy, scale));
      }
      for (var k2 = 0; k2 < segs; k2++) {
        (function (a1, b1, ringRef) {
          items.push({ z: (a1.z + b1.z) / 2, draw: function () {
            var depth = (a1.z + 1) / 2;
            ctx.globalAlpha = 0.30 + depth * 0.70;
            ctx.strokeStyle = ringRef.color;
            ctx.lineWidth = ringRef.width * (0.7 + depth * 0.6);
            ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(b1.x, b1.y); ctx.stroke();
            ctx.globalAlpha = 1;
          }});
        })(pts[k2], pts[k2 + 1], ring);
      }
    });

    PLANETS.forEach(function (pl) {
      var ring = RINGS[pl.ring];
      var a = pl.phase + time * pl.speed;
      var p = { x: Math.cos(a) * ring.r, y: Math.sin(a) * ring.r, z: 0 };
      p = rot(p, ring.tiltX + sway, ring.tiltZ + spin * (0.35 + pl.ring * 0.08));
      var q = project(p, cx, cy, scale);
      items.push({ z: q.z + 0.01, draw: function () {
        var r = Math.max(3, pl.size * scale * q.k);
        var g = ctx.createRadialGradient(q.x - r * 0.4, q.y - r * 0.4, r * 0.1, q.x, q.y, r);
        g.addColorStop(0, pl.c1); g.addColorStop(1, pl.c2);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, 6.283); ctx.fill();
        ctx.strokeStyle = 'rgba(242,239,230,0.35)'; ctx.lineWidth = 1; ctx.stroke();
      }});
    });

    /* sun at center, depth 0 */
    items.push({ z: 0, draw: function () {
      var r = scale * 0.135;
      var halo = ctx.createRadialGradient(cx, cy, r * 0.4, cx, cy, r * 2.6);
      halo.addColorStop(0, 'rgba(242,212,146,0.55)');
      halo.addColorStop(1, 'rgba(242,212,146,0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(cx, cy, r * 2.6, 0, 6.283); ctx.fill();
      var g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
      g.addColorStop(0, '#fff3cf'); g.addColorStop(0.55, '#eccd7e'); g.addColorStop(1, '#b98c34');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.283); ctx.fill();
    }});

    items.sort(function (a, b) { return a.z - b.z; });
    items.forEach(function (it) { it.draw(); });

    /* axis rod */
    ctx.strokeStyle = 'rgba(201,164,92,0.75)'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - scale * 0.10, cy - scale * 1.12);
    ctx.lineTo(cx + scale * 0.10, cy + scale * 1.05);
    ctx.stroke();
    ctx.fillStyle = '#d9b45b';
    ctx.beginPath(); ctx.arc(cx - scale * 0.10, cy - scale * 1.12, 4, 0, 6.283); ctx.fill();

    /* stepped base */
    var baseY = cy + scale * 1.08;
    var steps = [0.62, 0.48, 0.34];
    steps.forEach(function (w, idx) {
      var bw = scale * w * 2, bh = Math.max(7, scale * 0.055);
      var y = baseY + idx * bh;
      ctx.fillStyle = idx % 2 ? '#241f16' : '#2e281b';
      ctx.strokeStyle = '#4a3f28'; ctx.lineWidth = 1;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(cx - bw / 2, y, bw, bh, 3); else ctx.rect(cx - bw / 2, y, bw, bh);
      ctx.fill(); ctx.stroke();
    });
    /* stem */
    ctx.fillStyle = '#3a3222';
    ctx.fillRect(cx - 3, cy + scale * 0.98, 6, scale * 0.12);
  }

  function frame(now) {
    if (!running) return;
    elapsed = (now - t0) / 1000;
    pointer.x += (pointer.tx - pointer.x) * 0.05;
    pointer.y += (pointer.ty - pointer.y) * 0.05;
    draw(elapsed);
    raf = requestAnimationFrame(frame);
  }
  function start() {
    if (running || reduced) { if (reduced) draw(2.2); return; }
    running = true;
    t0 = performance.now() - elapsed * 1000;
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  canvas.addEventListener('pointermove', function (e) {
    var r = canvas.getBoundingClientRect();
    pointer.tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
    pointer.ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
  }, { passive: true });
  canvas.addEventListener('pointerleave', function () { pointer.tx = 0; pointer.ty = 0; }, { passive: true });

  var visible = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      if (visible && !document.hidden) start(); else stop();
    }, { threshold: 0.05 }).observe(canvas);
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stop(); else if (visible) start();
  });
  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 120);
  }, { passive: true });

  resize();
  start();
})();
