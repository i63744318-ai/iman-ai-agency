'use strict';
/* Animated 3D flat Earth hero background (canvas, no libraries).
   A tilted rotating disc: gold continents on a dark ocean, glowing ice-wall
   rim, latitude rings, extruded edge for thickness, stars and an orbit ring
   with satellites. Black & gold brand. Performant on mobile (capped DPR,
   fewer stars), respects prefers-reduced-motion, pauses when tab hidden. */
(function () {
  const canvas = document.getElementById('heroCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let w = 0, h = 0, stars = [], raf = null, visible = true;
  let angle = 0;                 // disc rotation
  let mouseX = 0.5, mouseY = 0.5;

  // Continent blobs in polar coords: [angleDeg, radius01, size01]
  const CONTINENTS = [
    // Americas-ish cluster
    [200, .55, .20], [215, .62, .16], [190, .48, .13], [228, .45, .11], [205, .72, .10],
    // Europe/Africa-ish cluster
    [300, .38, .12], [315, .55, .19], [330, .68, .13], [305, .70, .10], [322, .42, .09],
    // Asia-ish cluster
    [20, .45, .20], [40, .58, .16], [5, .62, .12], [55, .42, .11], [30, .72, .09],
    // Oceania-ish + scattered islands
    [95, .72, .10], [110, .62, .07], [140, .80, .06], [260, .82, .06], [350, .85, .05],
    [160, .35, .07], [75, .30, .06],
  ];

  function resize() {
    const hero = canvas.parentElement;
    const small = hero.clientWidth < 768;
    const dpr = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2);
    w = canvas.clientWidth || hero.clientWidth; h = canvas.clientHeight || Math.round(w * 0.625);
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = small ? 70 : 150;
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      r: Math.random() * 1.4 + 0.3,
      tw: Math.random() * Math.PI * 2,
    }));
  }

  function draw(now) {
    ctx.clearRect(0, 0, w, h);

    // --- stars ---
    for (const s of stars) {
      const a = 0.35 + 0.4 * Math.abs(Math.sin(now / 1400 + s.tw));
      ctx.fillStyle = `rgba(255,240,190,${a.toFixed(3)})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }

    // --- disc geometry (parallax tilt from mouse) ---
    const cx = w / 2 + (mouseX - 0.5) * 26;
    const cy = h * 0.56 + (mouseY - 0.5) * 16;
    const rx = Math.min(w * 0.46, 620);
    const tilt = 0.36 + (mouseY - 0.5) * 0.05;   // vertical squash = 3D tilt
    const ry = rx * tilt;
    const thick = Math.max(10, rx * 0.045);       // disc edge thickness

    const proj = (a, r) => [cx + Math.cos(a) * r * rx, cy + Math.sin(a) * r * ry];

    // outer glow
    const glow = ctx.createRadialGradient(cx, cy, rx * 0.2, cx, cy, rx * 1.45);
    glow.addColorStop(0, 'rgba(255,200,0,0.20)');
    glow.addColorStop(0.6, 'rgba(255,180,0,0.07)');
    glow.addColorStop(1, 'rgba(255,180,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - rx * 1.5, cy - rx * 1.5, rx * 3, rx * 3);

    // --- extruded side edge (thickness) ---
    ctx.beginPath();
    ctx.ellipse(cx, cy + thick, rx, ry, 0, 0, Math.PI);        // bottom arc
    ctx.ellipse(cx, cy, rx, ry, 0, Math.PI, 0, true);          // top arc back
    ctx.closePath();
    const sideGrad = ctx.createLinearGradient(0, cy, 0, cy + thick + ry);
    sideGrad.addColorStop(0, '#3a2f05');
    sideGrad.addColorStop(1, '#0d0a02');
    ctx.fillStyle = sideGrad;
    ctx.fill();

    // --- ocean disc ---
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    const ocean = ctx.createRadialGradient(cx - rx * 0.25, cy - ry * 0.5, rx * 0.1, cx, cy, rx);
    ocean.addColorStop(0, '#1c2436');
    ocean.addColorStop(0.55, '#101623');
    ocean.addColorStop(1, '#070b14');
    ctx.fillStyle = ocean;
    ctx.fill();

    // clip to disc for surface details
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.clip();

    // latitude rings
    ctx.strokeStyle = 'rgba(255,212,0,0.13)';
    ctx.lineWidth = 1;
    for (const r of [0.25, 0.45, 0.65, 0.85]) {
      ctx.beginPath(); ctx.ellipse(cx, cy, rx * r, ry * r, 0, 0, Math.PI * 2); ctx.stroke();
    }
    // rotating longitude spokes
    ctx.strokeStyle = 'rgba(255,212,0,0.08)';
    for (let i = 0; i < 12; i++) {
      const a = angle + (i * Math.PI) / 6;
      const [x, y] = proj(a, 1);
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke();
    }

    // continents (gold landmasses rotating with the disc)
    for (const [deg, r, size] of CONTINENTS) {
      const a = (deg * Math.PI) / 180 + angle;
      const [x, y] = proj(a, r);
      const depth = 0.55 + 0.45 * Math.sin(a);          // nearer = bigger/brighter
      const rad = size * rx * (0.75 + depth * 0.35);
      const g = ctx.createRadialGradient(x - rad * 0.3, y - rad * 0.4, rad * 0.1, x, y, rad);
      g.addColorStop(0, `rgba(255,226,92,${0.95 * depth + 0.2})`);
      g.addColorStop(0.7, `rgba(255,190,0,${0.85 * depth + 0.15})`);
      g.addColorStop(1, 'rgba(184,134,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, y, rad, rad * (0.45 + depth * 0.3), a, 0, Math.PI * 2);
      ctx.fill();
    }

    // center pole glow
    const pole = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx * 0.16);
    pole.addColorStop(0, 'rgba(255,240,180,0.9)');
    pole.addColorStop(1, 'rgba(255,212,0,0)');
    ctx.fillStyle = pole;
    ctx.beginPath(); ctx.ellipse(cx, cy, rx * 0.16, ry * 0.16 + 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // --- ice-wall rim ---
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,240,200,0.95)';
    ctx.lineWidth = Math.max(3, rx * 0.012);
    ctx.shadowColor = 'rgba(255,212,0,0.85)';
    ctx.shadowBlur = 22;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 0.965, ry * 0.965, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,212,0,0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // --- orbit ring + satellites ---
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 1.18, ry * 1.18 + rx * 0.05, -0.06, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,212,0,0.28)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 9]);
    ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < 3; i++) {
      const a = -angle * 1.7 + (i * Math.PI * 2) / 3;
      const x = cx + Math.cos(a) * rx * 1.18;
      const y = cy + Math.sin(a) * (ry * 1.18 + rx * 0.05) - Math.cos(a) * rx * 0.07;
      const front = Math.sin(a) > 0;
      ctx.fillStyle = front ? '#ffd400' : 'rgba(255,212,0,0.35)';
      ctx.shadowColor = 'rgba(255,212,0,0.9)';
      ctx.shadowBlur = front ? 14 : 0;
      ctx.beginPath(); ctx.arc(x, y, front ? 4 : 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  function frame(now) {
    angle += 0.0016; // slow majestic rotation
    draw(now || 0);
    raf = requestAnimationFrame(frame);
  }

  window.addEventListener('resize', () => { resize(); if (reduced) draw(0); });
  window.addEventListener('pointermove', e => {
    mouseX = e.clientX / window.innerWidth;
    mouseY = e.clientY / window.innerHeight;
  }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = null; }
    else if (!raf && !reduced && visible) raf = requestAnimationFrame(frame);
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(es => {
      visible = es[0].isIntersecting;
      if (!visible && raf) { cancelAnimationFrame(raf); raf = null; }
      else if (visible && !raf && !reduced && !document.hidden) raf = requestAnimationFrame(frame);
    }).observe(canvas);
  }

  resize();
  if (reduced) draw(0);
  else raf = requestAnimationFrame(frame);
})();
