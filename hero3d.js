import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const canvas = document.getElementById('hero-canvas');
const hero = document.getElementById('hero');
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = window.matchMedia('(max-width: 720px)').matches;
const lowPower = small || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);

function supportsWebGL() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); }
  catch (e) { return false; }
}

if (!supportsWebGL()) {
  document.documentElement.classList.add('no-webgl');
} else {
  init();
}

function init() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowPower, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1.5 : 2));
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x05060f, 0.045);
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 100);
  camera.position.set(0, 0, 9);

  // ---------- Holographic core ----------
  const core = new THREE.Group();
  scene.add(core);

  const holoMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uC1: { value: new THREE.Color(0x00f0ff) }, uC2: { value: new THREE.Color(0xff2bd6) } },
    vertexShader: `
      varying vec3 vN; varying vec3 vP; uniform float uTime;
      void main(){
        vN = normalize(normalMatrix * normal);
        vec3 p = position;
        p += normal * sin(position.y*3.0 + uTime*1.6) * 0.06;
        vec4 mv = modelViewMatrix * vec4(p,1.0);
        vP = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 vN; varying vec3 vP; uniform float uTime; uniform vec3 uC1; uniform vec3 uC2;
      void main(){
        float fres = pow(1.0 - abs(dot(normalize(-vP), vN)), 2.2);
        float scan = 0.55 + 0.45*sin(vP.y*28.0 - uTime*4.0);
        vec3 col = mix(uC1, uC2, 0.5 + 0.5*sin(vP.y*1.2 + uTime*0.7));
        gl_FragColor = vec4(col, fres * scan * 0.95);
      }`
  });
  const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(1.9, lowPower ? 3 : 5), holoMat);
  core.add(shell);

  const wire = new THREE.LineSegments(
    new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(2.25, 1)),
    new THREE.LineBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending })
  );
  core.add(wire);

  const inner = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.OctahedronGeometry(1.0, 0)),
    new THREE.LineBasicMaterial({ color: 0xff2bd6, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending })
  );
  core.add(inner);

  // Orbit rings
  const rings = [];
  [[2.9, 0x00f0ff, 1.2], [3.4, 0x8a5cff, -0.8], [3.9, 0xff2bd6, 0.5]].forEach(([r, c, s], i) => {
    const g = new THREE.TorusGeometry(r, 0.008, 6, 160);
    const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending });
    const ring = new THREE.Mesh(g, m);
    ring.rotation.x = Math.PI / 2 + i * 0.45; ring.rotation.y = i * 0.6;
    ring.userData.speed = s;
    core.add(ring); rings.push(ring);
  });

  // ---------- Particle field ----------
  const COUNT = reduce ? 600 : (small ? 1400 : (lowPower ? 2600 : 5200));
  const pos = new Float32Array(COUNT * 3);
  const base = new Float32Array(COUNT * 3);
  const vel = new Float32Array(COUNT * 3);
  const colors = new Float32Array(COUNT * 3);
  const palette = [new THREE.Color(0x00f0ff), new THREE.Color(0xff2bd6), new THREE.Color(0x8a5cff), new THREE.Color(0xffffff)];
  for (let i = 0; i < COUNT; i++) {
    // distribute in a wide shell around the core
    const r = 3.6 + Math.pow(Math.random(), 0.7) * 9;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    const x = r * Math.sin(ph) * Math.cos(th), y = r * Math.sin(ph) * Math.sin(th) * 0.7, z = r * Math.cos(ph) - 2;
    pos.set([x, y, z], i * 3); base.set([x, y, z], i * 3);
    const c = palette[Math.random() < 0.08 ? 3 : (Math.random() * 3) | 0];
    colors.set([c.r, c.g, c.b], i * 3);
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const sprite = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const pMat = new THREE.PointsMaterial({ size: small ? 0.11 : 0.085, map: sprite, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9 });
  const points = new THREE.Points(pGeo, pMat);
  scene.add(points);

  // ---------- Layout ----------
  function resize() {
    const w = hero.clientWidth, h = hero.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    // Desktop: core to the right of the text. Mobile: core high, behind text.
    if (w > 900) { core.position.set(3.2, 0.2, 0); core.scale.setScalar(1); }
    else if (w > 720) { core.position.set(2.2, 0.6, 0); core.scale.setScalar(0.85); }
    else { core.position.set(0, 2.3, -1); core.scale.setScalar(0.75); }
  }
  window.addEventListener('resize', resize);
  resize();

  // ---------- Pointer / touch interaction ----------
  const pointer = new THREE.Vector2(0, 0), target = new THREE.Vector2(0, 0);
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const hit = new THREE.Vector3(999, 999, 0);
  let active = false, burst = 0;
  function setPointer(x, y) {
    const r = canvas.getBoundingClientRect();
    target.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    active = true;
  }
  window.addEventListener('pointermove', e => setPointer(e.clientX, e.clientY), { passive: true });
  hero.addEventListener('touchmove', e => { const t = e.touches[0]; if (t) setPointer(t.clientX, t.clientY); }, { passive: true });
  hero.addEventListener('pointerdown', e => { setPointer(e.clientX, e.clientY); burst = 1; });
  hero.addEventListener('pointerleave', () => { active = false; });

  // ---------- Loop ----------
  let visible = true, running = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }, { threshold: 0 }).observe(hero);
  document.addEventListener('visibilitychange', () => { running = !document.hidden; });

  const clock = new THREE.Clock();
  const tmp = new THREE.Vector3();
  const RADIUS = small ? 2.2 : 1.8;

  function frame() {
    requestAnimationFrame(frame);
    if (!visible || !running) { clock.getDelta(); return; }
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    pointer.lerp(target, 0.08);
    holoMat.uniforms.uTime.value = t;

    core.rotation.y += dt * 0.25 + pointer.x * dt * 0.6;
    core.rotation.x += (pointer.y * 0.5 - core.rotation.x) * 0.04;
    wire.rotation.y -= dt * 0.15;
    inner.rotation.x += dt * 0.9; inner.rotation.z += dt * 0.6;
    const pulse = 1 + Math.sin(t * 2.2) * 0.04 + burst * 0.25;
    shell.scale.setScalar(pulse);
    rings.forEach(r => { r.rotation.z += dt * r.userData.speed; });
    burst *= 0.92;

    camera.position.x += (pointer.x * 0.8 - camera.position.x) * 0.04;
    camera.position.y += (pointer.y * 0.5 - camera.position.y) * 0.04;
    camera.lookAt(0, 0, 0);

    // pointer position on z=0 plane
    ray.setFromCamera(pointer, camera);
    if (active) ray.ray.intersectPlane(plane, hit); else hit.set(999, 999, 0);

    points.rotation.y = t * 0.02;
    const cosR = Math.cos(-points.rotation.y), sinR = Math.sin(-points.rotation.y);
    // convert hit into the points' local space (rotation about y only)
    const hx = hit.x * cosR + hit.z * sinR, hz = -hit.x * sinR + hit.z * cosR, hy = hit.y;

    for (let i = 0; i < COUNT; i++) {
      const i3 = i * 3;
      let x = pos[i3], y = pos[i3 + 1], z = pos[i3 + 2];
      // gentle drift
      const bx = base[i3], by = base[i3 + 1] + Math.sin(t * 0.6 + bx) * 0.15, bz = base[i3 + 2];
      // spring back home
      vel[i3] += (bx - x) * 0.012; vel[i3 + 1] += (by - y) * 0.012; vel[i3 + 2] += (bz - z) * 0.012;
      // repulsion from pointer
      const dx = x - hx, dy = y - hy, dz = (z - hz) * 0.5;
      const d2 = dx * dx + dy * dy + dz * dz;
      const R = RADIUS * (1 + burst * 1.5);
      if (d2 < R * R) {
        const d = Math.sqrt(d2) + 0.0001, f = (1 - d / R) * (0.14 + burst * 0.4);
        vel[i3] += (dx / d) * f; vel[i3 + 1] += (dy / d) * f; vel[i3 + 2] += (dz / d) * f;
      }
      vel[i3] *= 0.88; vel[i3 + 1] *= 0.88; vel[i3 + 2] *= 0.88;
      pos[i3] = x + vel[i3]; pos[i3 + 1] = y + vel[i3 + 1]; pos[i3 + 2] = z + vel[i3 + 2];
    }
    pGeo.attributes.position.needsUpdate = true;

    renderer.render(scene, camera);
  }

  if (reduce) {
    // Static, single composed frame for reduced motion
    core.rotation.set(0.3, 0.6, 0);
    renderer.render(scene, camera);
    window.addEventListener('resize', () => renderer.render(scene, camera));
  } else {
    frame();
  }
  canvas.dataset.ready = '1';
}
