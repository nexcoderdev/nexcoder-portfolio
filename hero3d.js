import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

// NEXCODER hero: a calm, professional "data globe".
// A dotted sphere with soft depth shading, a few glowing data arcs travelling
// between points, one fine orbit ring, and a subtle dotted wave floor.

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

  const C_MAIN = new THREE.Color(0x7dd3fc);   // soft sky blue
  const C_ALT = new THREE.Color(0xa5b4fc);    // soft indigo
  const R = 2.4;

  const globe = new THREE.Group();
  scene.add(globe);

  // ---------- Dotted sphere (Fibonacci distribution) ----------
  const N = lowPower ? 1400 : 2600;
  const gPos = new Float32Array(N * 3);
  const gRand = new Float32Array(N);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const th = golden * i;
    gPos[i * 3] = Math.cos(th) * r * R;
    gPos[i * 3 + 1] = y * R;
    gPos[i * 3 + 2] = Math.sin(th) * r * R;
    gRand[i] = Math.random();
  }
  const dotGeo = new THREE.BufferGeometry();
  dotGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3));
  dotGeo.setAttribute('aRand', new THREE.BufferAttribute(gRand, 1));
  const dotMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 }, uPR: { value: renderer.getPixelRatio() },
      uC1: { value: C_MAIN }, uC2: { value: C_ALT }
    },
    vertexShader: `
      attribute float aRand; uniform float uTime; uniform float uPR;
      varying float vFace; varying float vTw; varying float vY;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normalize(position));
        vFace = clamp(dot(n, vec3(0.0, 0.0, 1.0)) * 0.5 + 0.5, 0.0, 1.0);
        vTw = 0.75 + 0.25 * sin(uTime * 1.2 + aRand * 40.0);
        vY = position.y;
        gl_PointSize = (2.2 + aRand * 1.2) * uPR * (8.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uC1; uniform vec3 uC2;
      varying float vFace; varying float vTw; varying float vY;
      void main(){
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float a = 1.0 - smoothstep(0.0, 0.5, d);
        vec3 col = mix(uC2, uC1, clamp(vY * 0.25 + 0.5, 0.0, 1.0));
        float alpha = a * mix(0.06, 0.85, pow(vFace, 1.6)) * vTw;
        gl_FragColor = vec4(col, alpha);
      }`
  });
  globe.add(new THREE.Points(dotGeo, dotMat));

  // Soft inner glow (back-faced sphere with fresnel rim)
  const rimMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
    uniforms: { uC: { value: C_MAIN } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uC; varying vec3 vN; varying vec3 vV;
      void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 3.0); gl_FragColor = vec4(uC, f * 0.35); }`
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.12, 64, 64), rimMat));
  const rimMesh = scene.children[scene.children.length - 1];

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
          float base = 0.07;
          gl_FragColor = vec4(uC, max(a * 0.9, base));
        }`
    });
    const line = new THREE.Line(geo, mat);
    globe.add(line);
    // endpoint markers
    [a, b].forEach(p => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.035, 16),
        new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.9 }));
      m.position.copy(p.clone().multiplyScalar(1.005)); m.lookAt(p.clone().multiplyScalar(2));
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
    else place(0, 2.4, 0.68);
    wave.visible = w > 720;
  }
  window.addEventListener('resize', resize);
  resize();

  // ---------- Gentle pointer parallax ----------
  const pointer = new THREE.Vector2(0, 0), target = new THREE.Vector2(0, 0);
  window.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    target.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }, { passive: true });
  hero.addEventListener('pointerleave', () => target.set(0, 0));

  // ---------- Loop ----------
  let visible = true, running = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }, { threshold: 0 }).observe(hero);
  document.addEventListener('visibilitychange', () => { running = !document.hidden; });

  const clock = new THREE.Clock();
  globe.rotation.set(0.35, 0, 0.12);

  function update(t, dt) {
    pointer.lerp(target, 0.05);
    dotMat.uniforms.uTime.value = t;
    waveMat.uniforms.uTime.value = t;
    globe.rotation.y += dt * 0.08;
    globe.rotation.x += ((0.35 + pointer.y * 0.12) - globe.rotation.x) * 0.03;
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
  } else {
    frame();
  }
  canvas.dataset.ready = '1';
}
