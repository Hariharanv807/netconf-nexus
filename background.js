/* =========================
   Deep Space Background
========================= */
export function initDeepSpaceBackground() {
  const existing = document.getElementById("deep-space-bg");
  if (existing) return;

  const canvas = document.createElement("canvas");
  canvas.id = "deep-space-bg";
  document.body.prepend(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x00000a, 0.008);
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1600);
  camera.position.set(0, 0, 28);

  const mouse = { x: 0, y: 0 };
  window.addEventListener("mousemove", (e) => {
    mouse.x = ((e.clientX / window.innerWidth) * 2 - 1) * 2.4;
    mouse.y = ((e.clientY / window.innerHeight) * 2 - 1) * 1.8;
  });

  /* A) Star Field */
  const starLayers = [];
  const starGeo = new THREE.BufferGeometry();
  const starCount = 8000;
  const pos = new Float32Array(starCount * 3);
  const size = new Float32Array(starCount);
  const phase = new Float32Array(starCount);
  for (let i = 0; i < starCount; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 420;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 300;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 500;
    size[i] = 0.5 + Math.random() * 2.0;
    phase[i] = Math.random() * Math.PI * 2;
  }
  starGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  starGeo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
  starGeo.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));

  const starMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      attribute float aSize;
      attribute float aPhase;
      uniform float uTime;
      varying float vAlpha;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float twinkle = 0.55 + 0.45 * sin(uTime * (0.4 + fract(aPhase) * 1.2) + aPhase);
        vAlpha = twinkle;
        gl_PointSize = aSize * (180.0 / -mvPosition.z);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        float d = distance(gl_PointCoord, vec2(0.5));
        if (d > 0.5) discard;
        float soft = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(0.75, 0.88, 1.0, soft * vAlpha);
      }
    `
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);
  starLayers.push({ obj: stars, speed: 0.002 });

  /* B) Nebula Fog Planes */
  const nebulaGroup = new THREE.Group();
  const nebulaColors = [
    new THREE.Color("#31285f"),
    new THREE.Color("#1e2b61"),
    new THREE.Color("#1a4657"),
    new THREE.Color("#2b2456")
  ];
  for (let i = 0; i < 4; i++) {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uColor: { value: nebulaColors[i] },
        uTime: { value: 0 },
        uSeed: { value: Math.random() * 10 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform vec3 uColor;
        uniform float uTime;
        uniform float uSeed;
        void main() {
          vec2 p = vUv - 0.5;
          float dist = length(p);
          float cloud = smoothstep(0.62, 0.08, dist + 0.08*sin((p.x+p.y+uSeed)*7.0 + uTime*0.1));
          gl_FragColor = vec4(uColor, cloud * 0.10);
        }
      `
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), mat);
    plane.position.set((Math.random() - 0.5) * 20, (Math.random() - 0.5) * 10, -140 - i * 18);
    plane.rotation.z = Math.random() * Math.PI;
    nebulaGroup.add(plane);
  }
  scene.add(nebulaGroup);

  /* C) Data Stream Lines */
  const dataGroup = new THREE.Group();
  const dataMats = [];
  for (let i = 0; i < 30; i++) {
    const points = [];
    const x = (Math.random() - 0.5) * 36;
    const y0 = -18 - Math.random() * 8;
    const y1 = 22 + Math.random() * 12;
    points.push(new THREE.Vector3(x * 0.2, y0, -28));
    points.push(new THREE.Vector3(x, y1, -20));
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.20 });
    const line = new THREE.Line(geo, mat);
    line.userData.speed = 0.003 + Math.random() * 0.004;
    line.userData.phase = Math.random() * Math.PI * 2;
    dataGroup.add(line);
    dataMats.push(mat);
  }
  scene.add(dataGroup);

  /* D) Floating Hex Grid */
  const hexGroup = new THREE.Group();
  const hexPoints = [];
  const radius = 1.2;
  const gridExtent = 26;
  for (let q = -gridExtent; q <= gridExtent; q++) {
    for (let r = -gridExtent; r <= gridExtent; r++) {
      const x = radius * Math.sqrt(3) * (q + r / 2);
      const z = radius * 1.5 * r;
      const corners = [];
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI / 3) * k;
        corners.push(new THREE.Vector3(x + radius * Math.cos(a), -12, z + radius * Math.sin(a)));
      }
      for (let c = 0; c < 6; c++) {
        hexPoints.push(corners[c], corners[(c + 1) % 6]);
      }
    }
  }
  const hexGeo = new THREE.BufferGeometry().setFromPoints(hexPoints);
  const hexMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.04 });
  const hexLines = new THREE.LineSegments(hexGeo, hexMat);
  hexGroup.add(hexLines);
  hexGroup.rotation.x = -0.95;
  hexGroup.position.y = -6;
  scene.add(hexGroup);

  scene.add(new THREE.AmbientLight(0x203050, 0.5));

  const t0 = performance.now();
  function animate() {
    const t = (performance.now() - t0) * 0.001;
    starMat.uniforms.uTime.value = t;

    camera.position.x += (mouse.x - camera.position.x) * 0.02;
    camera.position.y += (-mouse.y - camera.position.y) * 0.02;
    camera.lookAt(0, 0, -20);
    camera.rotation.z += (Math.PI * 2 / 120) / 60;

    starLayers.forEach((l) => { l.obj.rotation.y += l.speed * 0.15; l.obj.position.y = Math.sin(t * 0.1) * 0.4; });
    nebulaGroup.children.forEach((n, i) => {
      n.material.uniforms.uTime.value = t;
      n.position.x += Math.sin(t * (0.03 + i * 0.01)) * 0.002;
      n.position.y += Math.cos(t * (0.028 + i * 0.006)) * 0.002;
    });
    dataGroup.children.forEach((line, i) => {
      line.position.y = Math.sin(t * 1.2 + line.userData.phase + i) * 0.25;
      line.material.opacity = 0.11 + ((Math.sin(t * 2 + i) + 1) / 2) * 0.12;
    });
    hexGroup.position.y = -6 + Math.sin((Math.PI * 2 * t) / 8) * 2;

    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }
  animate();

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}
