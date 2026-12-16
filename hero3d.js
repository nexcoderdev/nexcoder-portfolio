import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

// NEXCODER hero: a transparent neon hologram Earth (glowing land, coastlines,
// magenta city lights, grid), neon rim glow and a few glowing data arcs.

const canvas = document.getElementById('hero-canvas');
const hero = document.getElementById('hero');
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = window.matchMedia('(max-width: 720px)').matches;
const lowPower = small || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);

function supportsWebGL() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); }
  catch (e) { return false; }
}

if (!supportsWebGL()) document.documentElement.classList.add('no-webgl');
else init();

function init() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1.5 : 2));
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 0, 10);

  const C_MAIN = new THREE.Color(0x00f0ff);   // neon cyan
  const C_ALT = new THREE.Color(0xff3df2);    // neon pink
  const R = 2.4;

  const globe = new THREE.Group();
  scene.add(globe);

  // ---------- Realistic, semi-transparent Earth ----------
  // Textures: NASA Blue Marble / Black Marble via three.js examples (public domain).
  const loader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  function tex(url, srgb) {
    const t = loader.load(url);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, maxAniso);
    return t;
  }
  const nightMap = tex('assets/earth_lights_2048.webp', true);
  const oceanMap = tex('assets/earth_specular_2048.webp', false);

  const SUN = new THREE.Vector3(-0.55, 0.35, 0.75).normalize();
  const earthVS = `
    varying vec2 vUv; varying vec3 vN; varying vec3 vW;
    void main(){
      vUv = uv;
      vN = normalize(mat3(modelMatrix) * normal);
      vec4 w = modelMatrix * vec4(position, 1.0);
      vW = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  // Neon hologram: land glows cyan with bright coastlines, oceans see-through,
  // city lights sparkle magenta, faint lat/long grid, neon rim. No clouds.
  const earthFS = `
    uniform sampler2D uNight; uniform sampler2D uOcean;
    uniform vec3 uSun; uniform float uBack; uniform float uTime;
    uniform vec3 uCyan; uniform vec3 uPink; uniform vec3 uViolet;
    varying vec2 vUv; varying vec3 vN; varying vec3 vW;
    float land(vec2 uv){ return 1.0 - smoothstep(0.35, 0.65, texture2D(uOcean, uv).r); }
    void main(){
      vec3 n = normalize(vN);
      vec3 v = normalize(cameraPosition - vW);
      float L = land(vUv);
      vec2 px = vec2(1.0/2048.0, 1.0/1024.0) * 2.0;
      float edge = abs(land(vUv + vec2(px.x,0.0)) - land(vUv - vec2(px.x,0.0)))
                 + abs(land(vUv + vec2(0.0,px.y)) - land(vUv - vec2(0.0,px.y)));
      edge = clamp(edge, 0.0, 1.0);
      float city = texture2D(uNight, vUv).r;
      float ndl = dot(n, uSun);
      float night = 1.0 - smoothstep(-0.25, 0.25, ndl);
      // scan shimmer
      float scan = 0.85 + 0.15 * sin(vUv.y * 380.0 + uTime * 2.0);
      // lat/long grid
      vec2 g = abs(fract(vec2(vUv.x * 24.0, vUv.y * 12.0)) - 0.5);
      float grid = 1.0 - smoothstep(0.0, 0.035, min(g.x, g.y));
      float fres = pow(1.0 - abs(dot(n, v)), 2.2);
      vec3 col = uCyan * L * 0.55 * scan
               + uCyan * edge * 1.6
               + uPink * city * (0.35 + 0.9 * night) * 1.6
               + uViolet * grid * 0.35
               + mix(uCyan, uViolet, 0.5) * fres * 1.1;
      float alpha = L * 0.32 * scan + edge * 0.9 + city * 0.6 + grid * 0.10 + fres * 0.7 + 0.03;
      alpha = clamp(alpha, 0.0, 1.0);
      if (uBack > 0.5) alpha *= 0.25;
      gl_FragColor = vec4(col, alpha);
    }`;
  const C_CYAN = new THREE.Color(0x00f0ff), C_PINK = new THREE.Color(0xff3df2), C_VIOLET = new THREE.Color(0x8b5cf6);
  const earthUniforms = [];
  function earthMat(back) {
    const u = { uNight: { value: nightMap }, uOcean: { value: oceanMap }, uSun: { value: SUN }, uBack: { value: back ? 1 : 0 },
      uTime: { value: 0 }, uCyan: { value: C_CYAN }, uPink: { value: C_PINK }, uViolet: { value: C_VIOLET } };
    earthUniforms.push(u);
    return new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: back ? THREE.BackSide : THREE.FrontSide,
      uniforms: u, vertexShader: earthVS, fragmentShader: earthFS
    });
  }
  const seg = lowPower ? 64 : 112;
  const earthGeo = new THREE.SphereGeometry(R, seg, seg);
  const earthBack = new THREE.Mesh(earthGeo, earthMat(true)); earthBack.renderOrder = 1;
  const earthFront = new THREE.Mesh(earthGeo, earthMat(false)); earthFront.renderOrder = 3;
  globe.add(earthBack, earthFront);

  // Outer atmosphere glow
  const rimMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
    uniforms: { uC: { value: new THREE.Color(0x22e6ff) } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uC; varying vec3 vN; varying vec3 vV;
      void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 3.2); gl_FragColor = vec4(uC, f * 0.55); }`
  });
  const rimMesh = new THREE.Mesh(new THREE.SphereGeometry(R * 1.13, 64, 64), rimMat);
  scene.add(rimMesh);

  // ---------- Data arcs ----------
  function randOnSphere() {
    const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    return new THREE.Vector3(s * Math.cos(th), u, s * Math.sin(th)).multiplyScalar(R);
  }
  const ARC_SEG = 64;
  const arcs = [];
  const arcCount = lowPower ? 5 : 8;
  for (let k = 0; k < arcCount; k++) {
    const a = randOnSphere();
    let b = randOnSphere();
    while (a.angleTo(b) < 0.7) b = randOnSphere();
    const mid = a.clone().add(b).normalize().multiplyScalar(R * (1.25 + a.angleTo(b) * 0.18));
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const pts = curve.getPoints(ARC_SEG);
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const prog = new Float32Array(ARC_SEG + 1);
    for (let i = 0; i <= ARC_SEG; i++) prog[i] = i / ARC_SEG;
    geo.setAttribute('aT', new THREE.BufferAttribute(prog, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uHead: { value: -1 }, uC: { value: k % 2 ? C_ALT : C_MAIN } },
      vertexShader: `attribute float aT; varying float vT; void main(){ vT = aT; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform float uHead; uniform vec3 uC; varying float vT;
        void main(){
          float tail = 0.35;
          float x = (uHead - vT) / tail;
          float a = (x >= 0.0 && x <= 1.0) ? (1.0 - x) : 0.0;
          float base = 0.05;
          gl_FragColor = vec4(uC, max(a * 0.9, base));
        }`
    });
    const line = new THREE.Line(geo, mat);
    line.renderOrder = 5;
    globe.add(line);
    // endpoint markers
    [a, b].forEach(p => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.035, 16),
        new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.9 }));
      m.position.copy(p.clone().multiplyScalar(1.02)); m.lookAt(p.clone().multiplyScalar(2)); m.renderOrder = 5;
      globe.add(m);
    });
    arcs.push({ mat, speed: 0.22 + Math.random() * 0.18, offset: Math.random() * 3 });
  }

  // ---------- One fine orbit ring with a travelling node ----------
  const orbit = new THREE.Group();
  orbit.rotation.set(1.15, 0.2, 0.35);
  scene.add(orbit);
  const ringR = R * 1.45;
  orbit.add(new THREE.Mesh(new THREE.TorusGeometry(ringR, 0.004, 4, 220),
    new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.28 })));
  const node = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 16), new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
  orbit.add(node);

  // ---------- Subtle dotted wave floor ----------
  const GX = lowPower ? 60 : 90, GZ = lowPower ? 26 : 36;
  const wPos = new Float32Array(GX * GZ * 3);
  for (let i = 0; i < GX; i++) for (let j = 0; j < GZ; j++) {
    const idx = (i * GZ + j) * 3;
    wPos[idx] = (i / (GX - 1) - 0.5) * 30;
    wPos[idx + 1] = 0;
    wPos[idx + 2] = (j / (GZ - 1)) * -14 + 2;
  }
  const waveGeo = new THREE.BufferGeometry();
  waveGeo.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
  const waveMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uPR: { value: renderer.getPixelRatio() }, uC: { value: new THREE.Color(0x64748b) } },
    vertexShader: `uniform float uTime; uniform float uPR; varying float vA;
      void main(){
        vec3 p = position;
        p.y = sin(p.x * 0.35 + uTime * 0.5) * 0.35 + cos(p.z * 0.45 + uTime * 0.4) * 0.3;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vA = smoothstep(-22.0, -6.0, mv.z) * (1.0 - smoothstep(-4.0, 0.0, mv.z)) * (1.0 - smoothstep(9.0, 15.0, abs(p.x)));
        gl_PointSize = 1.6 * uPR * (10.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 uC; varying float vA;
      void main(){ vec2 c = gl_PointCoord - 0.5; if (length(c) > 0.5) discard; gl_FragColor = vec4(uC, vA * 0.55); }`
  });
  const wave = new THREE.Points(waveGeo, waveMat);
  wave.position.y = -3.6;
  scene.add(wave);

  // ---------- Layout ----------
  function place(x, y, s) {
    globe.position.set(x, y, 0); globe.scale.setScalar(s);
    rimMesh.position.copy(globe.position); rimMesh.scale.setScalar(s);
    orbit.position.copy(globe.position); orbit.scale.setScalar(s);
  }
  function resize() {
    const w = hero.clientWidth, h = hero.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    if (w > 900) place(3.4, 0.15, 1);
    else if (w > 720) place(2.4, 0.6, 0.8);
    else {
      // Phone: fit the Earth between the nav bar and the hero text, never under the logo.
      const unitsPerPx = (2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / h;
      const content = hero.querySelector('.hero-content');
      const top = content ? content.getBoundingClientRect().top - hero.getBoundingClientRect().top : h * 0.55;
      const rimPx = Math.max(80, Math.min(w * 0.44, h * 0.23, (top - 78 - 14) / 2)); // outer glow radius in px
      const s = (rimPx * unitsPerPx) / (R * 1.13);
      const centerPx = 78 + rimPx;                           // below the nav
      place(0, (h / 2 - centerPx) * unitsPerPx, s);
    }
    wave.visible = w > 720;
  }
  window.addEventListener('resize', resize);
  resize();

  // ---------- Pointer parallax + drag-to-rotate Earth (mouse & touch) ----------
  const pointer = new THREE.Vector2(0, 0), target = new THREE.Vector2(0, 0);
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const raycaster = new THREE.Raycaster();
  const hitSphere = new THREE.Mesh(new THREE.SphereGeometry(R * 1.08, 24, 24), new THREE.MeshBasicMaterial({ visible: false }));
  globe.add(hitSphere);
  const ndc = new THREE.Vector2();
  function hitsGlobe(x, y) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    return raycaster.intersectObject(hitSphere, false).length > 0;
  }
  const drag = { on: false, id: null, x: 0, y: 0, vx: 0, vy: 0, tiltX: 0.25, last: 0 };
  // Touch: claim the gesture only when it starts on the Earth, so the page still scrolls elsewhere.
  canvas.addEventListener('touchstart', e => {
    const t = e.touches[0];
    if (e.touches.length === 1 && hitsGlobe(t.clientX, t.clientY)) e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('pointerdown', e => {
    if (!hitsGlobe(e.clientX, e.clientY)) return;
    drag.on = true; drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY; drag.vx = drag.vy = 0; drag.last = performance.now();
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    hero.classList.add('globe-dragging');
  });
  canvas.addEventListener('pointermove', e => {
    if (!drag.on) {
      if (e.pointerType === 'mouse') canvas.style.cursor = hitsGlobe(e.clientX, e.clientY) ? 'grab' : '';
      return;
    }
    if (e.pointerId !== drag.id) return;
    const r = canvas.getBoundingClientRect();
    const k = 5.5 / Math.max(320, Math.min(r.width, r.height));
    const dx = (e.clientX - drag.x) * k, dy = (e.clientY - drag.y) * k;
    drag.x = e.clientX; drag.y = e.clientY;
    globe.rotation.y += dx;
    drag.tiltX = Math.max(-0.9, Math.min(0.9, drag.tiltX + dy));
    const now = performance.now(), dtm = Math.max(1, now - drag.last); drag.last = now;
    drag.vx = dx / dtm * 16; drag.vy = dy / dtm * 16;
  });
  function endDrag(e) {
    if (!drag.on || (e && e.pointerId !== drag.id)) return;
    drag.on = false; drag.id = null;
    hero.classList.remove('globe-dragging');
    if (performance.now() - drag.last > 80) { drag.vx = drag.vy = 0; }
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('lostpointercapture', endDrag);
  if (finePointer) {
    window.addEventListener('pointermove', e => {
      const r = canvas.getBoundingClientRect();
      target.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    }, { passive: true });
    hero.addEventListener('pointerleave', () => target.set(0, 0));
  }

  // ---------- Loop ----------
  let visible = true, running = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }, { threshold: 0 }).observe(hero);
  document.addEventListener('visibilitychange', () => { running = !document.hidden; });

  const clock = new THREE.Clock();
  globe.rotation.set(0.25, 0, 0.41);

  function update(t, dt) {
    pointer.lerp(target, 0.05);
    earthUniforms.forEach(u => { u.uTime.value = t; });
    waveMat.uniforms.uTime.value = t;
    if (!drag.on) {
      // inertia after a flick, then ease back to the gentle auto-spin
      globe.rotation.y += drag.vx + dt * 0.05;
      drag.tiltX = Math.max(-0.9, Math.min(0.9, drag.tiltX + drag.vy));
      drag.vx *= 0.94; drag.vy *= 0.94;
      if (Math.abs(drag.vx) < 0.0002 && Math.abs(drag.vy) < 0.0002) drag.tiltX += (0.25 - drag.tiltX) * 0.01;
    }
    globe.rotation.x += ((drag.tiltX + pointer.y * 0.12) - globe.rotation.x) * (drag.on ? 0.35 : 0.06);
    arcs.forEach(a => { a.mat.uniforms.uHead.value = ((t * a.speed + a.offset) % 1.8) - 0.2; });
    const ang = t * 0.35;
    node.position.set(Math.cos(ang) * ringR, Math.sin(ang) * ringR, 0);
    camera.position.x += (pointer.x * 0.35 - camera.position.x) * 0.03;
    camera.position.y += (pointer.y * 0.2 - camera.position.y) * 0.03;
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  }

  function frame() {
    requestAnimationFrame(frame);
    if (!visible || !running) { clock.getDelta(); return; }
    const dt = Math.min(clock.getDelta(), 0.05);
    update(clock.elapsedTime, dt);
  }

  if (reduce) {
    update(2.0, 0);
    window.addEventListener('resize', () => update(2.0, 0));
    canvas.addEventListener('pointermove', () => { if (drag.on) { drag.vx = drag.vy = 0; update(2.0, 0); } });
  } else {
    frame();
  }
  canvas.dataset.ready = '1';
}
