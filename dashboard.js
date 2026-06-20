/* =========================
   Dashboard Mission Script
========================= */
import { initDeepSpaceBackground } from "/js/background.js";
import { initCursor } from "/js/cursor.js";
import { initToasts, showToast } from "/js/toasts.js";
import { getConnection, saveConnection, mountConnectionBadge, paintConnectionBadge } from "/js/connection.js";

const state = { events: [], anomalies: [], uptimeSeconds: 0, uptimeTimer: null };

initDeepSpaceBackground();
initCursor();
initToasts();
initNav();
mountConnectionBadge();
hydrateConnectionInputs();
initClock();
initObservers();
initSockets();
bindActions();
loadDevice();

function initNav() {
  const nav = document.getElementById("sideNav");
  document.getElementById("navToggle").addEventListener("click", () => nav.classList.toggle("expanded"));
}

function initClock() {
  const el = document.getElementById("utcClock");
  setInterval(() => {
    const dt = new Date().toISOString().replace("T", " ").slice(0, 19);
    el.innerHTML = dt.replaceAll(":", '<span class="blink">:</span>') + " UTC";
  }, 500);
}

function initObservers() {
  const obs = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) e.target.classList.add("visible");
    });
  }, { threshold: 0.14 });
  document.querySelectorAll(".section-observe").forEach((x) => obs.observe(x));
}

function bindActions() {
  document.getElementById("connectBtn").addEventListener("click", connectSequence);
  document.getElementById("copyXmlBtn").addEventListener("click", async () => {
    const txt = document.getElementById("xmlOutput").textContent || "";
    await navigator.clipboard.writeText(txt);
    showToast({ type: "success", title: "XML COPIED", message: "Raw XML copied to clipboard." });
  });
}

async function connectSequence() {
  const btn = document.getElementById("connectBtn");
  btn.classList.add("progress");
  btn.textContent = "ESTABLISHING LINK";
  await new Promise((r) => setTimeout(r, 1200));
  await loadDevice();
  btn.classList.remove("progress");
  btn.textContent = "CONNECTION ESTABLISHED";
  btn.style.background = "linear-gradient(135deg, #0ea5e9, #10b981)";
  confetti({
    particleCount: 90,
    spread: 75,
    startVelocity: 36,
    colors: ["#38BDF8", "#818CF8"],
    origin: { y: 0.35 }
  });
  setTimeout(() => {
    btn.textContent = "ESTABLISH CONNECTION";
    btn.style.background = "linear-gradient(135deg, #0ea5e9, #6366f1)";
  }, 1800);
}

async function loadDevice() {
  const host = value("host");
  const port = value("port");
  const username = value("username");
  const password = value("password");
  try {
    const res = await fetch(`/api/netconf/get?host=${encodeURIComponent(host)}&port=${port}&username=${encodeURIComponent(username)}&password=${encodeURIComponent(password)}`);
    const d = await res.json();
    saveConnection({ host, port, username, password, connected: true, lastConnectedAt: new Date().toISOString() });
    renderDevice(d);
    await loadAnomalies();
    showToast({ type: "success", title: "LINK ONLINE", message: `${d.hostname} synced in ${d.responseTimeMs}ms` });
  } catch (e) {
    saveConnection({ connected: false });
    showToast({ type: "error", title: "LINK FAILURE", message: "Unable to establish NETCONF session." });
  }
}

function renderDevice(d) {
  animateNumber("kpiInterfaces", d.interfaces.length, "");
  animateNumber("kpiCaps", d.capabilities.length, "");
  animateNumber("kpiLatency", d.responseTimeMs, " ms", true);

  renderDeviceRows(d);
  renderSessionRows(d);
  renderInterfaces(d.interfaces);
  renderCapabilities(d.capabilities);
  renderXml(d.rawXml);
}

function renderDeviceRows(d) {
  const rows = [
    ["HOSTNAME", `<span class="host-glow">${d.hostname}</span>`],
    ["OS VERSION", d.operatingSystem],
    ["SYSTEM VERSION", d.version],
    ["UPTIME", `<span id="uptimeValue">${formatUptime(d.uptimeSeconds)}</span>`],
    ["MGMT IP", d.managementIp]
  ];
  const el = document.getElementById("deviceRows");
  el.innerHTML = rows.map((r, i) => `
    <div class="data-row" style="animation-delay:${i * 0.08}s">
      <span class="k">${r[0]}</span>
      <span class="v">${r[1]}</span>
      ${i === 0 ? '<span class="connected-badge">CONNECTED</span>' : "<span></span>"}
    </div>
  `).join("");
  startUptimeTicker(d.uptimeSeconds);
}

function renderSessionRows(d) {
  const sid = d.session?.sessionId ?? "-";
  const rows = [
    ["SESSION ID", `<span id="sessionTypewriter"></span>`],
    ["NETCONF PORT", d.session?.port ?? "-"],
    ["TRANSPORT", d.session?.transport ?? "-"],
    ["OPERATION", d.session?.operation ?? "-"],
    ["STATUS", '<span class="connected-badge">CONNECTED</span>']
  ];
  const el = document.getElementById("sessionRows");
  el.innerHTML = rows.map((r) => `
    <div class="data-row">
      <span class="k">${r[0]}</span>
      <span class="v">${r[1]}</span>
      <span></span>
    </div>
  `).join("");
  typewriter("sessionTypewriter", sid);
}

function renderInterfaces(interfaces) {
  const grid = document.getElementById("interfaceGrid");
  grid.innerHTML = interfaces.map((i, idx) => `
    <article class="glass interface-card ${i.status === "UP" ? "up-card" : "down-card"}" style="animation-delay:${2.5 + idx * 0.08}s">
      <div class="if-name">${i.name}</div>
      <div class="if-ip">${i.ipAddress}${i.subnet}</div>
      <div class="if-meta">
        <span class="pill ${i.status === "UP" ? "up" : "down"}">${i.status}</span>
        <span class="pill">${i.type}</span>
        ${i.status === "DOWN" ? '<span class="fault">FAULT DETECTED</span>' : ""}
      </div>
      <div class="if-desc">${i.description}</div>
    </article>
  `).join("");
  VanillaTilt.init(document.querySelectorAll(".interface-card"), { max: 8, glare: true, "max-glare": 0.15, speed: 350 });
}

function renderCapabilities(caps) {
  document.getElementById("capTree").innerHTML = caps.map((cap, i) =>
    `<div class="cap-node" style="animation-delay:${i * 0.1}s">${cap}</div>`).join("");
}

function renderXml(xml) {
  const xmlNode = document.getElementById("xmlOutput");
  xmlNode.textContent = xml;
  hljs.highlightElement(xmlNode);
}

async function loadAnomalies() {
  const res = await fetch("/api/netconf/anomalies");
  const anomalies = await res.json();
  state.anomalies = anomalies || [];
  const banner = document.getElementById("alertBanner");
  if (state.anomalies.length) {
    banner.style.display = "flex";
    document.getElementById("alertMessage").textContent = state.anomalies[0].details;
  } else {
    banner.style.display = "none";
  }
}

function initSockets() {
  const sock = new SockJS("/ws-nexus");
  const client = Stomp.over(sock);
  client.debug = () => {};
  client.connect({}, () => {
    client.subscribe("/topic/events", (event) => {
      const e = JSON.parse(event.body);
      state.events.push(e);
      if (state.events.length > 50) state.events.shift();
      renderMissionLog();
    });
  });
}

function renderMissionLog() {
  const log = document.getElementById("missionLog");
  log.innerHTML = state.events.map((e) => {
    const lvl = (e.severity || "INFO").toLowerCase();
    return `<div class="log-line">[${new Date(e.timestamp).toLocaleTimeString()}] <span class="lvl ${lvl}">[${e.severity}]</span> ${e.operation} :: ${e.details}</div>`;
  }).join("");
  log.scrollTo({ top: log.scrollHeight, behavior: "smooth" });
}

function animateNumber(id, target, suffix = "", withThreshold = false) {
  const el = document.getElementById(id);
  el.classList.remove("skeleton");
  const dur = 2000;
  const start = performance.now();
  function frame(now) {
    const t = Math.min(1, (now - start) / dur);
    const eased = 1 - Math.pow(1 - t, 3);
    const value = Math.round(target * eased);
    el.textContent = `${value}${suffix}`;
    if (withThreshold) {
      if (target > 500) el.style.color = "var(--glow-danger)";
      else if (target > 200) el.style.color = "var(--glow-warn)";
      else el.style.color = "var(--glow-primary)";
    }
    if (t < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function typewriter(id, text) {
  const el = document.getElementById(id);
  let n = 0;
  const timer = setInterval(() => {
    el.textContent = text.slice(0, ++n);
    if (n >= text.length) clearInterval(timer);
  }, 55);
}

function startUptimeTicker(initial) {
  clearInterval(state.uptimeTimer);
  state.uptimeSeconds = Number(initial) || 0;
  paintUptime();
  state.uptimeTimer = setInterval(() => {
    state.uptimeSeconds += 1;
    paintUptime();
  }, 1000);
}

function paintUptime() {
  const el = document.getElementById("uptimeValue");
  if (!el) return;
  const days = Math.floor(state.uptimeSeconds / 86400);
  const hours = Math.floor((state.uptimeSeconds % 86400) / 3600);
  const mins = Math.floor((state.uptimeSeconds % 3600) / 60);
  const secs = state.uptimeSeconds % 60;
  el.textContent = `${days} days ${hours} hours ${mins} minutes ${secs} seconds`;
  el.style.color = days < 7 ? "var(--glow-success)" : days <= 30 ? "var(--glow-warn)" : "var(--glow-success)";
}

function formatUptime(seconds) {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const s = seconds % 60;
  return `${d}d ${h}h ${s}s`;
}

function value(id) {
  return document.getElementById(id).value;
}

function hydrateConnectionInputs() {
  const saved = getConnection();
  if (saved.host) document.getElementById("host").value = saved.host;
  if (saved.port) document.getElementById("port").value = saved.port;
  if (saved.username) document.getElementById("username").value = saved.username;
  if (saved.password) document.getElementById("password").value = saved.password;
  paintConnectionBadge();
}
