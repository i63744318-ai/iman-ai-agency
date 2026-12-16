'use strict';
/* Quality 3D solar system — raw WebGL, no libraries.
   Lit sphere meshes (sun + 6 planets, Saturn ring), orbit paths, starfield,
   depth-tested, tilted camera, slow rotation, pointer parallax.
   Mobile-safe: capped DPR, pauses offscreen/hidden, reduced-motion = still frame. */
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
    void main(){ vec3 N=normalize(vN); vec3 L=normalize(-vW);
      float d=max(dot(N,L),0.); vec3 V=normalize(cam-vW);
      float fres=pow(1.-max(dot(N,V),0.),2.5);
      vec3 c=col*(0.16+0.95*d)+col*fres*0.35+col*glow;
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

  // Sphere mesh (positions + normals + indices)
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
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    return { vb, ib, count: idx.length };
  }
  const sph = sphere(innerWidth < 768 ? 24 : 36);

  // Ring mesh (flat annulus in XZ)
  function ring(r0, r1, seg) {
    const pos = [], idx = [];
    for (let j = 0; j <= seg; j++) {
      const a = j / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      pos.push(c * r0, 0, s * r0, c * r1, 0, s * r1);
    }
    for (let j = 0; j < seg; j++) { const a = j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    return { vb, ib, count: idx.length };
  }
  const satRing = ring(1.45, 2.25, 64);

  // Orbit line + stars buffers
  function lineBuf(pts) {
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
    return { vb, count: pts.length / 3 };
  }
  const orbitPts = [];
  for (let j = 0; j <= 128; j++) { const a = j / 128 * Math.PI * 2; orbitPts.push(Math.cos(a), 0, Math.sin(a)); }
  const orbit = lineBuf(orbitPts);
  const starPts = [];
  for (let i = 0; i < 420; i++) {
    const a = Math.random() * Math.PI * 2, b = Math.acos(2 * Math.random() - 1), r = 26 + Math.random() * 18;
    starPts.push(r * Math.sin(b) * Math.cos(a), r * Math.cos(b) * .55, r * Math.sin(b) * Math.sin(a));
  }
  const stars = lineBuf(starPts);

  // Minimal mat4 helpers (column-major)
  const I = () => [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
  const mul = (a, b) => { const o = new Array(16).fill(0);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      for (let k = 0; k < 4; k++) o[c*4+r] += a[k*4+r] * b[c*4+k]; return o; };
  const persp = (fov, asp, n, f) => { const t = 1 / Math.tan(fov/2), o = new Array(16).fill(0);
    o[0]=t/asp; o[5]=t; o[10]=(f+n)/(n-f); o[11]=-1; o[14]=2*f*n/(n-f); return o; };
  const trans = (x,y,z) => { const o=I(); o[12]=x; o[13]=y; o[14]=z; return o; };
  const scal = s => { const o=I(); o[0]=o[5]=o[10]=s; return o; };
  const rotX = a => { const o=I(),c=Math.cos(a),s=Math.sin(a); o[5]=c;o[6]=s;o[9]=-s;o[10]=c; return o; };
  const rotY = a => { const o=I(),c=Math.cos(a),s=Math.sin(a); o[0]=c;o[2]=-s;o[8]=s;o[10]=c; return o; };
  const rotZ = a => { const o=I(),c=Math.cos(a),s=Math.sin(a); o[0]=c;o[1]=s;o[4]=-s;o[5]=c; return o; };

  // Planets: orbit radius, size, speed, phase, color (muted premium), ring?
  const PLANETS = [
    { r: 2.1, s: .16, v: .90, ph: .6, c: [.72,.62,.48] },
    { r: 3.0, s: .26, v: .66, ph: 2.4, c: [.85,.68,.42] },
    { r: 4.0, s: .28, v: .50, ph: 4.4, c: [.42,.58,.72] },
    { r: 5.0, s: .21, v: .40, ph: 1.2, c: [.78,.48,.34] },
    { r: 6.6, s: .62, v: .22, ph: 5.5, c: [.82,.68,.50] },
    { r: 8.4, s: .52, v: .16, ph: 3.1, c: [.80,.70,.52], ring: true },
  ];

  let mx = 0, my = 0, raf = null, visible = true, t0 = performance.now();
  addEventListener('pointermove', e => {
    mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5;
  }, { passive: true });

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, innerWidth < 768 ? 1.5 : 2);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== w * dpr) { canvas.width = w * dpr; canvas.height = h * dpr; }
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  function draw(now) {
    resize();
    const t = reduced ? 14 : (now - t0) / 1000;
    const asp = canvas.width / canvas.height;
    const cam = [mx * 2.4, 6.4 - my * 1.6, 13.5];
    const view = mul(trans(-cam[0], -cam[1], -cam[2]), rotX(-.42 + my * .08));
    const vp = mul(persp(.78, asp, .1, 80), view);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    // stars + orbits (line program)
    gl.useProgram(P2);
    const p2 = gl.getAttribLocation(P2, 'p');
    gl.enableVertexAttribArray(p2);
    gl.bindBuffer(gl.ARRAY_BUFFER, stars.vb);
    gl.vertexAttribPointer(p2, 3, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(loc(P2,'mvp'), false, vp);
    gl.uniform4f(loc(P2,'col'), .92, .86, .68, .75);
    gl.drawArrays(gl.POINTS, 0, stars.count);
    gl.bindBuffer(gl.ARRAY_BUFFER, orbit.vb);
    gl.vertexAttribPointer(p2, 3, gl.FLOAT, false, 0, 0);
    gl.uniform4f(loc(P2,'col'), .85, .71, .36, .28);
    for (const pl of PLANETS) {
      gl.uniformMatrix4fv(loc(P2,'mvp'), false, mul(vp, scal(pl.r)));
      gl.drawArrays(gl.LINE_STRIP, 0, orbit.count);
    }
    gl.disableVertexAttribArray(p2);

    // lit spheres
    gl.useProgram(P);
    const pp = gl.getAttribLocation(P, 'p'), nn = gl.getAttribLocation(P, 'n');
    gl.enableVertexAttribArray(pp); gl.enableVertexAttribArray(nn);
    gl.uniform3f(loc(P,'cam'), cam[0], cam[1], cam[2]);
    const drawSphere = (model, col, glow) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, sph.vb);
      gl.vertexAttribPointer(pp, 3, gl.FLOAT, false, 0, 0);
      gl.vertexAttribPointer(nn, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sph.ib);
      gl.uniformMatrix4fv(loc(P,'model'), false, model);
      gl.uniformMatrix4fv(loc(P,'mvp'), false, mul(vp, model));
      gl.uniform3f(loc(P,'col'), col[0], col[1], col[2]);
      gl.uniform1f(loc(P,'glow'), glow);
      gl.drawElements(gl.TRIANGLES, sph.count, gl.UNSIGNED_SHORT, 0);
    };
    // sun with soft corona layers
    drawSphere(scal(1.28), [.98,.72,.28], .55);
    gl.depthMask(false);
    drawSphere(scal(1.55), [.85,.58,.18], .18);
    drawSphere(scal(1.95), [.70,.45,.12], .06);
    gl.depthMask(true);

    for (const pl of PLANETS) {
      const a = pl.ph + t * pl.v * .32;
      const x = Math.cos(a) * pl.r, z = Math.sin(a) * pl.r;
      const model = mul(trans(x, 0, z), mul(rotY(t * .6 + pl.ph), scal(pl.s)));
      drawSphere(model, pl.c, 0);
      if (pl.ring) {
        const rm = mul(trans(x, 0, z), mul(rotZ(.42), mul(rotX(.18), scal(pl.s))));
        gl.bindBuffer(gl.ARRAY_BUFFER, satRing.vb);
        gl.vertexAttribPointer(pp, 3, gl.FLOAT, false, 0, 0);
        gl.vertexAttribPointer(nn, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, satRing.ib);
        gl.uniformMatrix4fv(loc(P,'model'), false, rm);
        gl.uniformMatrix4fv(loc(P,'mvp'), false, mul(vp, rm));
        gl.uniform3f(loc(P,'col'), .82, .72, .52);
        gl.uniform1f(loc(P,'glow'), .12);
        gl.disable(gl.CULL_FACE);
        gl.drawElements(gl.TRIANGLES, satRing.count, gl.UNSIGNED_SHORT, 0);
      }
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
