/* =========================
   Three.js Topology Scene
========================= */
import { initCursor } from "/js/cursor.js";
import { initToasts, showToast } from "/js/toasts.js";
import { getConnection, saveConnection, mountConnectionBadge, buildQuery } from "/js/connection.js";

mountConnectionBadge();
mountTargetBanner();

window.addEventListener("error", (e) => {
  const banner = document.createElement("div");
  banner.className = "hud-box";
  banner.style.position = "fixed";
  banner.style.left = "80px";
  banner.style.bottom = "16px";
  banner.style.zIndex = "99";
  banner.textContent = `Topology JS error: ${e.message}`;
  document.body.appendChild(banner);
});

initCursor();
initToasts();
initNav();

const root = document.getElementById("topology-canvas");
const panel = document.getElementById("nodePanel");
document.body.style.background = "#00000a";

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x00000a, 0.02);
scene.background = new THREE.Color(0x00000a);
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 2, 15);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setClearColor(0x00000a, 1);
root.appendChild(renderer.domElement);

let labelRenderer = null;
const hasCSS2D = typeof THREE.CSS2DRenderer === "function" && typeof THREE.CSS2DObject === "function";
if (hasCSS2D) {
  labelRenderer = new THREE.CSS2DRenderer();
  labelRenderer.setSize(window.innerWidth, window.innerHeight);
  labelRenderer.domElement.style.position = "fixed";
  labelRenderer.domElement.style.top = "0";
  labelRenderer.domElement.style.pointerEvents = "none";
  root.appendChild(labelRenderer.domElement);
}

const controls = typeof THREE.OrbitControls === "function"
  ? new THREE.OrbitControls(camera, renderer.domElement)
  : { update: () => {}, enableDamping: false };
controls.enableDamping = true;

const canComposer = typeof THREE.EffectComposer === "function" &&
  typeof THREE.RenderPass === "function" &&
  typeof THREE.UnrealBloomPass === "function";
let composer = null;
if (canComposer) {
  composer = new THREE.EffectComposer(renderer);
  composer.addPass(new THREE.RenderPass(scene, camera));
  const bloom = new THREE.UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 1.5, 0.4, 0.1);
  composer.addPass(bloom);
}

scene.add(new THREE.AmbientLight(0x0a0a2a, 0.3));
const coreGlow = new THREE.PointLight(0x38bdf8, 2, 35);
coreGlow.position.set(0, 0, 0);
scene.add(coreGlow);

const fill1 = new THREE.PointLight(0x38bdf8, 0.8, 40); fill1.position.set(-9, 5, 5); scene.add(fill1);
const fill2 = new THREE.PointLight(0x818cf8, 0.8, 40); fill2.position.set(9, 4, -2); scene.add(fill2);
const fill3 = new THREE.PointLight(0x1dd4d4, 0.6, 40); fill3.position.set(0, -6, 5); scene.add(fill3);

const routerGroup = new THREE.Group();
const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 1), new THREE.MeshPhongMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.35 }));
const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(1.2, 1), new THREE.MeshBasicMaterial({ color: 0x7dd3fc, wireframe: true, transparent: true, opacity: 0.65 }));
routerGroup.add(core, shell);
scene.add(routerGroup);

if (hasCSS2D) {
  const labelDiv = document.createElement("div");
  labelDiv.className = "hud-box";
  labelDiv.textContent = "core-router-01";
  const label = new THREE.CSS2DObject(labelDiv);
  label.position.set(0, 2, 0);
  routerGroup.add(label);
}

const interfaces = [];
const outerNodes = [];
const links = [];
const packets = [];
let deviceData = null;

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let hovered = null;
const defaultCam = new THREE.Vector3(0, 2, 15);

renderer.domElement.addEventListener("mousemove", onMove);
renderer.domElement.addEventListener("click", onClick);
window.addEventListener("keydown", (e) => { if (e.key === "Escape") resetView(); });

loadAndBuild();
setInterval(loadAndRefresh, 10000);

function initNav() {
  const nav = document.getElementById("sideNav");
  document.getElementById("navToggle").addEventListener("click", () => nav.classList.toggle("expanded"));
}

async function loadAndBuild() {
  deviceData = await fetchDevice();
  buildTopology(deviceData);
  animate();
}

async function loadAndRefresh() {
  const updated = await fetchDevice();
  if (!updated) return;
  updated.interfaces.forEach((ifc, i) => {
    const node = interfaces[i];
    if (!node) return;
    const isDown = ifc.status === "DOWN";
    node.userData.status = ifc.status;
    node.material.color.set(isDown ? 0xf43f5e : 0x10b981);
    node.material.emissive.set(isDown ? 0xf43f5e : 0x10b981);
    node.material.emissiveIntensity = isDown ? 0.5 : 0.3;
    if (node.userData.prev !== ifc.status) {
      node.scale.set(1.35, 1.35, 1.35);
      setTimeout(() => node.scale.set(1, 1, 1), 500);
    }
    node.userData.prev = ifc.status;
  });
}

async function fetchDevice() {
  try {
    const res = await fetch(`/api/netconf/get?${buildQuery()}`);
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    saveConnection({ connected: true, lastConnectedAt: new Date().toISOString() });
    paintTargetBanner(true);
    return data;
  } catch {
    saveConnection({ connected: false });
    paintTargetBanner(false);
    showToast({ type: "error", title: "TOPOLOGY OFFLINE", message: "Cannot fetch NETCONF state." });
    return null;
  }
}

function mountTargetBanner() {
  if (document.getElementById("targetBanner")) return;
  const c = getConnection();
  const banner = document.createElement("div");
  banner.id = "targetBanner";
  banner.className = "target-banner";
  banner.innerHTML = `<span class="dot"></span><span>TARGET</span><span id="targetText">${c.host}:${c.port}</span><span id="targetState">${c.connected ? "ONLINE" : "STANDBY"}</span>`;
  document.body.appendChild(banner);
  paintTargetBanner(c.connected);
}

function paintTargetBanner(online) {
  const banner = document.getElementById("targetBanner");
  if (!banner) return;
  const c = getConnection();
  banner.classList.toggle("offline", !online);
  document.getElementById("targetText").textContent = `${c.host}:${c.port}`;
  document.getElementById("targetState").textContent = online ? "ONLINE" : "STANDBY";
}

function buildTopology(d) {
  if (!d) return;
  d.interfaces.forEach((itf, i) => {
    const isDown = itf.status === "DOWN";
    const mat = new THREE.MeshPhongMaterial({
      color: isDown ? 0xf43f5e : 0x10b981,
      emissive: isDown ? 0xf43f5e : 0x10b981,
      emissiveIntensity: isDown ? 0.5 : 0.3
    });
    const node = new THREE.Mesh(new THREE.OctahedronGeometry(0.5), mat);
    node.userData = { type: "interface", data: itf, angle: (Math.PI * 2 * i) / d.interfaces.length, speed: 0.001 + Math.random() * 0.002, status: itf.status };
    interfaces.push(node);
    scene.add(node);

    const subnet = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 12), new THREE.MeshPhongMaterial({ color: 0x818cf8, emissive: 0x818cf8, emissiveIntensity: 0.2 }));
    subnet.userData = { type: "subnet", data: { name: `${itf.ipAddress}${itf.subnet}` } };
    outerNodes.push(subnet);
    scene.add(subnet);

    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1.7, -1.5), new THREE.Vector3(0, 0, 0));
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 30, 0.03, 8, false),
      new THREE.MeshBasicMaterial({ color: isDown ? 0xf43f5e : 0x10b981, transparent: true, opacity: 0.3 })
    );
    tube.userData = { interfaceIndex: i, curve };
    links.push(tube);
    scene.add(tube);

    for (let p = 0; p < 4; p++) {
      const pkt = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshBasicMaterial({ color: isDown ? 0xf43f5e : 0x10b981 }));
      pkt.userData = { edge: i, t: p / 4 };
      packets.push(pkt);
      scene.add(pkt);
    }

    const pl = new THREE.PointLight(isDown ? 0xf43f5e : 0x10b981, 0.5, 3);
    node.add(pl);
  });
}

function animate() {
  requestAnimationFrame(animate);
  if (window.TWEEN && typeof window.TWEEN.update === "function") window.TWEEN.update();
  controls.update();
  routerGroup.rotation.y += 0.004;

  interfaces.forEach((node, i) => {
    node.userData.angle += node.userData.speed;
    const a = node.userData.angle;
    const radius = 5;
    node.position.set(Math.cos(a) * radius, Math.sin(a * 2.1) * 1.6, Math.sin(a) * radius);
    if (node.userData.status === "DOWN") {
      const s = 1 + Math.sin(performance.now() * 0.008 + i) * 0.08;
      node.scale.set(s, s, s);
    }
    outerNodes[i].position.set(node.position.x * 1.8, node.position.y * 1.2, node.position.z * 1.8);

    const c = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(node.position.x * 0.45, 1.8, node.position.z * 0.45),
      node.position.clone()
    );
    const tube = links[i];
    tube.geometry.dispose();
    tube.geometry = new THREE.TubeGeometry(c, 30, 0.03, 8, false);
    tube.material.color.set(node.userData.status === "DOWN" ? 0xf43f5e : 0x10b981);
    tube.userData.curve = c;
  });

  packets.forEach((pkt) => {
    pkt.userData.t += 0.005;
    if (pkt.userData.t > 1) pkt.userData.t = 0;
    const curve = links[pkt.userData.edge].userData.curve;
    const point = curve.getPoint(pkt.userData.t);
    pkt.position.copy(point);
  });

  if (hovered) hovered.scale.lerp(new THREE.Vector3(1.3, 1.3, 1.3), 0.2);
  if (composer) composer.render();
  else renderer.render(scene, camera);
  if (labelRenderer) labelRenderer.render(scene, camera);
}

function onMove(event) {
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const intersects = raycaster.intersectObjects([...interfaces, ...outerNodes, routerGroup], true);
  if (intersects.length) {
    const found = intersects[0].object;
    hovered = found;
    document.body.style.cursor = "pointer";
  } else {
    hovered = null;
    document.body.style.cursor = "none";
  }
}

function onClick(event) {
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const intersects = raycaster.intersectObjects([...interfaces, ...outerNodes, routerGroup], true);
  if (!intersects.length) return resetView();
  const obj = intersects[0].object;
  const pos = obj.getWorldPosition(new THREE.Vector3());
  if (window.TWEEN && window.TWEEN.Tween) {
    new window.TWEEN.Tween(camera.position).to({ x: pos.x * 1.5, y: pos.y + 1.6, z: pos.z * 1.5 + 3 }, 600).easing(window.TWEEN.Easing.Quadratic.Out).start();
  } else {
    camera.position.set(pos.x * 1.5, pos.y + 1.6, pos.z * 1.5 + 3);
  }
  openPanel(obj.userData?.data || { name: "Core Router", detail: "NETCONF Core Node" });
}

function openPanel(data) {
  panel.classList.add("open");
  panel.innerHTML = `
    <div class="panel-title">NODE DETAILS</div>
    <div class="data-rows">
      ${Object.entries(data).map(([k, v]) => `<div class="data-row"><span class="k">${k.toUpperCase()}</span><span class="v">${v}</span><span></span></div>`).join("")}
    </div>
  `;
}

function resetView() {
  panel.classList.remove("open");
  if (window.TWEEN && window.TWEEN.Tween) {
    new window.TWEEN.Tween(camera.position).to({ x: defaultCam.x, y: defaultCam.y, z: defaultCam.z }, 700).easing(window.TWEEN.Easing.Cubic.Out).start();
  } else {
    camera.position.copy(defaultCam);
  }
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (composer) composer.setSize(window.innerWidth, window.innerHeight);
  if (labelRenderer) labelRenderer.setSize(window.innerWidth, window.innerHeight);
});
