'use strict';
/* Animated armillary sphere — raw WebGL, no libraries.
   Reference feel: central glowing sun, tilted bronze/teal orbit rings,
   colored planets riding the rings, stepped stone-like base.
   Motion: whole sphere slowly rotates, rings precess, planets orbit
   visibly along their rings. Mobile-safe: capped DPR, pauses
   offscreen/hidden, reduced-motion = still frame. No logo/text. */
(function () {
  const canvas = document.getElementById('heroCanvas');
  if (!canvas) return;
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!gl) { canvas.style.display = 'none'; return; }

  const VS = `attribute vec3 p; attribute vec3 n; uniform mat4 mvp; uniform mat4 model;
    varying vec3 vN; varying vec3 vW;
    void main(){ vec4 w=model*vec4(p,1.); vW=w.xyz; vN=mat3(model)*n; gl_Position=mvp*vec4(p,1.); }`;
  const FS = `precision mediump float; varying vec3 vN; varying vec3 vW;
    uniform vec3 col; uniform float glow; uniform vec3 cam;
    void main(){ vec3 N=normalize(vN); vec3 L=normalize(vec3(0.,.9,0.)-vW);
      float d=max(dot(N,L),0.); vec3 V=normalize(cam-vW);
      float fres=pow(1.-max(dot(N,V),0.),2.5);
      vec3 c=col*(0.22+0.9*d)+col*fres*0.30+col*glow;
      gl_FragColor=vec4(c,1.); }`;
  const VS2 = `attribute vec3 p; uniform mat4 mvp; void main(){ gl_Position=mvp*vec4(p,1.); gl_PointSize=1.6; }`;
  const FS2 = `precision mediump float; uniform vec4 col; void main(){ gl_FragColor=col; }`;

  function prog(vs, fs) {
    const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(pr); return pr;
  }
  const P = prog(VS, FS), P2 = prog(VS2, FS2);
  const loc = (pr, n) => gl.getUniformLocation(pr, n);

  function mesh(pos, nor, idx) {
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW);
    const nb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, nb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(nor), gl.STATIC_DRAW);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    return { vb, nb, ib, count: idx.length };
  }
  function sphere(seg) {
    const pos = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const th = i / seg * Math.PI;
      for (let j = 0; j <= seg; j++) {
        const ph = j / seg * Math.PI * 2;
        pos.push(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph));
      }
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < seg; j++) {
      const a = i * (seg + 1) + j, b = a + seg + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    return mesh(pos, pos.slice(), idx);
  }
  // Torus in XZ plane, major radius 1 (scaled per ring), tube radius tr
  function torus(tr, seg, tube) {
    const pos = [], nor = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      for (let j = 0; j <= tube; j++) {
        const b = j / tube * Math.PI * 2, cb = Math.cos(b), sb = Math.sin(b);
        const r = 1 + tr * cb;
        pos.push(r * ca, tr * sb, r * sa);
        nor.push(cb * ca, sb, cb * sa);
      }
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < tube; j++) {
      const a = i * (tube + 1) + j, b = a + tube + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    return mesh(pos, nor, idx);
  }
  // Cylinder radius 1, height 1 centered, with top cap (scaled per step)
  function cylinder(seg) {
    const pos = [], nor = [], idx = [];
    for (let j = 0; j <= seg; j++) {
      const a = j / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      pos.push(c, .5, s, c, -.5, s); nor.push(c, 0, s, c, 0, s);
    }
    for (let j = 0; j < seg; j++) { const a = j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const center = pos.length / 3;
    pos.push(0, .5, 0); nor.push(0, 1, 0);
    for (let j = 0; j <= seg; j++) {
      const a = j / seg * Math.PI * 2;
      pos.push(Math.cos(a), .5, Math.sin(a)); nor.push(0, 1, 0);
    }
    for (let j = 0; j < seg; j++) idx.push(center, center + 2 + j, center + 1 + j);
    return mesh(pos, nor, idx);
  }
  const mobile = innerWidth < 768;
  const sph = sphere(mobile ? 24 : 36);
  const ringMesh = torus(.016, mobile ? 72 : 110, 10);
  const cyl = cylinder(mobile ? 36 : 56);

  function lineBuf(pts) {
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
    return { vb, count: pts.length / 3 };
  }
  const starPts = [];
  for (let i = 0; i < 260; i++) {
    const a = Math.random() * Math.PI * 2, b = Math.acos(2 * Math.random() - 1), r = 24 + Math.random() * 16;
    starPts.push(r * Math.sin(b) * Math.cos(a), r * Math.cos(b) * .55, r * Math.sin(b) * Math.sin(a));
  }
  const stars = lineBuf(starPts);

  const I = () => [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
  const mul = (a, b) => { const o = new Array(16).fill(0);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      for (let k = 0; k < 4; k++) o[c*4+r] += a[k*4+r] * b[c*4+k]; return o; };
  const persp = (fov, asp, n, f) => { const t = 1 / Math.tan(fov/2), o = new Array(16).fill(0);
    o[0]=t/asp; o[5]=t; o[10]=(f+n)/(n-f); o[11]=-1; o[14]=2*f*n/(n-f); return o; };
  const trans = (x,y,z) => { const o=I(); o[12]=x; o[13]=y; o[14]=z; return o; };
  const scal = (x,y,z) => { const o=I(); o[0]=x; o[5]=(y===undefined?x:y); o[10]=(z===undefined?x:z); return o; };
  const rotX = a => { const o=I(),c=Math.cos(a),s=Math.sin(a); o[5]=c;o[6]=s;o[9]=-s;o[10]=c; return o; };
  const rotY = a => { const o=I(),c=Math.cos(a),s=Math.sin(a); o[0]=c;o[2]=-s;o[8]=s;o[10]=c; return o; };
  const rotZ = a => { const o=I(),c=Math.cos(a),s=Math.sin(a); o[0]=c;o[1]=s;o[4]=-s;o[5]=c; return o; };
  const apply = (m, v) => [
    m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12],
    m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13],
    m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14]];

  const CY = 0.85; // sphere center height
  // Rings: radius, tiltX, tiltZ, color (bronze/teal muted), precession speed
  const RINGS = [
    { r: 3.25, tx: 1.35, tz: .18,  c: [.62,.45,.30], pre: .10 },
    { r: 2.95, tx: .55,  tz: -.65, c: [.30,.62,.58], pre: -.14 },
    { r: 2.60, tx: 1.05, tz: .85,  c: [.72,.55,.32], pre: .18 },
    { r: 2.25, tx: .25,  tz: 1.15, c: [.36,.66,.62], pre: -.22 },
    { r: 1.85, tx: 1.55, tz: -.35, c: [.58,.42,.28], pre: .26 },
  ];
  // Planets ride a ring: ring index, size, orbit speed, phase, color
  const PLANETS = [
    { ring: 0, s: .30, v: .55, ph: .4,  c: [.30,.50,.78] },
    { ring: 0, s: .20, v: .55, ph: 3.6, c: [.45,.68,.62] },
    { ring: 1, s: .34, v: -.70, ph: 2.2, c: [.62,.34,.38] },
    { ring: 2, s: .26, v: .85, ph: 5.1, c: [.55,.72,.42] },
    { ring: 2, s: .18, v: .85, ph: 1.4, c: [.78,.66,.38] },
    { ring: 3, s: .24, v: -1.0, ph: 4.0, c: [.40,.62,.66] },
    { ring: 4, s: .17, v: 1.2, ph: 2.8, c: [.70,.50,.34] },
  ];
  // Stepped stone base: radius, y center, color (slate teal-grey)
  const STEPS = [
    { r: 3.55, y: -2.95, c: [.24,.34,.40] },
    { r: 3.05, y: -2.68, c: [.28,.39,.45] },
    { r: 2.55, y: -2.41, c: [.32,.44,.50] },
    { r: 2.05, y: -2.14, c: [.36,.48,.54] },
  ];

  let mx = 0, my = 0, raf = null, visible = true, t0 = performance.now();
  addEventListener('pointermove', e => {
    mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5;
  }, { passive: true });

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr)) { canvas.width = w * dpr; canvas.height = h * dpr; }
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  function draw(now) {
    resize();
    const t = reduced ? 6 : (now - t0) / 1000;
    const asp = canvas.width / canvas.height;
    const cam = [mx * 1.8, 1.5 - my * 1.2, 11.2];
    const view = mul(trans(-cam[0], -cam[1], -cam[2]), rotX(-.10 + my * .06));
    const vp = mul(persp(.72, asp, .1, 80), view);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    gl.useProgram(P2);
    const p2 = gl.getAttribLocation(P2, 'p');
    gl.enableVertexAttribArray(p2);
    gl.bindBuffer(gl.ARRAY_BUFFER, stars.vb);
    gl.vertexAttribPointer(p2, 3, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(loc(P2,'mvp'), false, vp);
    gl.uniform4f(loc(P2,'col'), .90, .85, .70, .55);
    gl.drawArrays(gl.POINTS, 0, stars.count);
    gl.disableVertexAttribArray(p2);

    gl.useProgram(P);
    const pp = gl.getAttribLocation(P, 'p'), nn = gl.getAttribLocation(P, 'n');
    gl.enableVertexAttribArray(pp); gl.enableVertexAttribArray(nn);
    gl.uniform3f(loc(P,'cam'), cam[0], cam[1], cam[2]);
    const drawMesh = (m, model, col, glow) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, m.vb);
      gl.vertexAttribPointer(pp, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.nb);
      gl.vertexAttribPointer(nn, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
      gl.uniformMatrix4fv(loc(P,'model'), false, model);
      gl.uniformMatrix4fv(loc(P,'mvp'), false, mul(vp, model));
      gl.uniform3f(loc(P,'col'), col[0], col[1], col[2]);
      gl.uniform1f(loc(P,'glow'), glow);
      gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
    };

    // stepped stone base + central rod
    for (const st of STEPS)
      drawMesh(cyl, mul(trans(0, st.y, 0), scal(st.r, .27, st.r)), st.c, 0);
    drawMesh(cyl, mul(trans(0, -1.05, 0), scal(.07, 1.9, .07)), [.45,.36,.26], 0);
    drawMesh(sph, mul(trans(0, -1.98, 0), scal(.20)), [.55,.44,.30], .05);

    // rotating armillary group
    const group = mul(trans(0, CY, 0), rotY(t * .16));
    const ringMats = RINGS.map(rg => mul(group,
      mul(rotY(t * rg.pre), mul(rotZ(rg.tz), mul(rotX(rg.tx), scal(rg.r))))));
    RINGS.forEach((rg, i) => drawMesh(ringMesh, ringMats[i], rg.c, .04));

    // sun with soft corona
    drawMesh(sph, mul(trans(0, CY, 0), scal(.78)), [.92,.78,.34], .55);
    gl.depthMask(false);
    drawMesh(sph, mul(trans(0, CY, 0), scal(.98)), [.80,.62,.24], .16);
    drawMesh(sph, mul(trans(0, CY, 0), scal(1.25)), [.66,.50,.18], .05);
    gl.depthMask(true);

    // planets orbiting along their rings (visible motion)
    for (const pl of PLANETS) {
      const a = pl.ph + t * pl.v;
      const pos = apply(ringMats[pl.ring], [Math.cos(a), 0, Math.sin(a)]);
      const model = mul(trans(pos[0], pos[1], pos[2]),
        mul(rotY(t * .8 + pl.ph), scal(pl.s)));
      drawMesh(sph, model, pl.c, 0);
    }
    gl.disableVertexAttribArray(pp); gl.disableVertexAttribArray(nn);
  }

  function frame(now) { draw(now); raf = requestAnimationFrame(frame); }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = null; }
    else if (!raf && !reduced && visible) raf = requestAnimationFrame(frame);
  });
  if ('IntersectionObserver' in window) new IntersectionObserver(es => {
    visible = es[0].isIntersecting;
    if (!visible && raf) { cancelAnimationFrame(raf); raf = null; }
    else if (visible && !raf && !reduced && !document.hidden) raf = requestAnimationFrame(frame);
  }).observe(canvas);
  addEventListener('resize', () => { if (reduced) draw(0); }, { passive: true });
  if (reduced) draw(0); else raf = requestAnimationFrame(frame);
})();
