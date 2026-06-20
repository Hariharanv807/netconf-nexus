/* =========================
   RPC Builder Console
========================= */
import { initDeepSpaceBackground } from "/js/background.js";
import { initCursor } from "/js/cursor.js";
import { initToasts, showToast } from "/js/toasts.js";
import { getConnection, saveConnection, mountConnectionBadge } from "/js/connection.js";

initDeepSpaceBackground();
initCursor();
initToasts();
initNav();
mountConnectionBadge();
mountTargetBanner();

const templates = [
  { name: "GET INTERFACES", desc: "Query full interface state", build: () => `<rpc><get><filter><interfaces/></filter></get></rpc>` },
  { name: "GET SYSTEM INFO", desc: "Read system identity details", build: () => `<rpc><get><filter><system-info/></filter></get></rpc>` },
  { name: "EDIT HOSTNAME", desc: "Set device hostname", build: (a) => `<rpc><edit-config><target><running/></target><config><hostname>${a || "nexus-core"}</hostname></config></edit-config></rpc>` },
  { name: "EDIT INTERFACE IP", desc: "Change interface IP", build: (a, b) => `<rpc><edit-config><target><running/></target><config><interface><name>${a || "GigabitEthernet0/0/1"}</name><ip>${b || "10.10.10.1/24"}</ip></interface></config></edit-config></rpc>` },
  { name: "RESTART INTERFACE", desc: "Bounce selected interface", build: (a) => `<rpc><action><interface-reset><name>${a || "GigabitEthernet0/0/3"}</name></interface-reset></action></rpc>` },
  { name: "GET ROUTING TABLE", desc: "Fetch routing neighbors", build: () => `<rpc><get><filter><routing-table/></filter></get></rpc>` }
];

let selectedTemplate = null;
const editor = CodeMirror(document.getElementById("editor"), {
  mode: "xml",
  theme: "dracula",
  lineNumbers: true,
  autoCloseTags: true,
  matchBrackets: true,
  value: templates[0].build()
});

renderTemplates();
wireEvents();
updateMeta();

function initNav() {
  const nav = document.getElementById("sideNav");
  document.getElementById("navToggle").addEventListener("click", () => nav.classList.toggle("expanded"));
}

function renderTemplates() {
  document.getElementById("templateList").innerHTML = templates.map((t, i) => `
    <article class="tpl-card" data-i="${i}">
      <div class="tpl-name">◈ ${t.name}</div>
      <div class="tpl-desc">${t.desc}</div>
      <div class="ready">READY</div>
    </article>
  `).join("");
}

function wireEvents() {
  document.querySelectorAll(".tpl-card").forEach((card) => {
    card.addEventListener("click", () => {
      selectedTemplate = templates[Number(card.dataset.i)];
      document.getElementById("templateModal").classList.add("open");
    });
  });
  document.getElementById("closeTemplateBtn").addEventListener("click", () => document.getElementById("templateModal").classList.remove("open"));
  document.getElementById("applyTemplateBtn").addEventListener("click", applyTemplate);
  document.getElementById("beautifyBtn").addEventListener("click", beautify);
  document.getElementById("transmitBtn").addEventListener("click", transmit);
  document.getElementById("copyRespBtn").addEventListener("click", copyResponse);
  document.getElementById("downloadRespBtn").addEventListener("click", downloadResponse);
  editor.on("change", updateMeta);
}

function applyTemplate() {
  if (!selectedTemplate) return;
  const a = document.getElementById("modalA").value;
  const b = document.getElementById("modalB").value;
  editor.setValue(selectedTemplate.build(a, b));
  document.getElementById("templateModal").classList.remove("open");
  showToast({ type: "success", title: "TEMPLATE ARMED", message: `${selectedTemplate.name} loaded.` });
}

function beautify() {
  editor.setValue(html_beautify(editor.getValue(), { indent_size: 2, wrap_line_length: 80 }));
}

function updateMeta() {
  const xml = editor.getValue();
  document.getElementById("charCount").textContent = `${xml.length} chars`;
  const ok = validateXml(xml);
  const valid = document.getElementById("xmlValid");
  valid.textContent = ok ? "✔ VALID XML" : "✖ INVALID XML";
  valid.className = ok ? "valid-ok" : "valid-bad";
}

function validateXml(xml) {
  try {
    const parsed = new DOMParser().parseFromString(xml, "application/xml");
    return !parsed.querySelector("parsererror");
  } catch {
    return false;
  }
}

async function transmit() {
  const btn = document.getElementById("transmitBtn");
  const start = performance.now();
  btn.textContent = "TRANSMITTING...";
  document.getElementById("responseState").innerHTML = `<div><div class="skeleton" style="width:280px;height:20px;"></div><div style="margin-top:.4rem;">SIGNAL IN TRANSIT</div></div>`;

  const conn = getConnection();
  const payload = {
    host: conn.host,
    port: String(conn.port),
    username: conn.username,
    password: conn.password,
    rpcXml: editor.getValue()
  };
  saveConnection({ connected: true, lastConnectedAt: new Date().toISOString() });
  paintTargetBanner(true);
  try {
    const res = await fetch("/api/netconf/rpc", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const data = await res.json();
    const latency = Math.round(performance.now() - start);
    showResponse(data.response, latency);
    showToast({ type: "success", title: "TRANSMISSION COMPLETE", message: `Response intercepted in ${latency}ms.` });
  } catch {
    showToast({ type: "error", title: "TRANSMISSION FAILED", message: "RPC transmission could not complete." });
  } finally {
    btn.textContent = "▶ TRANSMIT";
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
  paintTargetBanner(!!c.connected);
}

function paintTargetBanner(online) {
  const banner = document.getElementById("targetBanner");
  if (!banner) return;
  const c = getConnection();
  banner.classList.toggle("offline", !online);
  document.getElementById("targetText").textContent = `${c.host}:${c.port}`;
  document.getElementById("targetState").textContent = online ? "ONLINE" : "STANDBY";
}

function showResponse(xml, latency) {
  document.getElementById("responseState").style.display = "none";
  document.getElementById("responseXml").style.display = "block";
  const meta = document.getElementById("responseMeta");
  meta.style.display = "flex";
  meta.innerHTML = `<span>STATUS: 200</span><span>LATENCY: ${latency}ms</span><span>TIMESTAMP: ${new Date().toLocaleTimeString()}</span><span>SIZE: ${xml.length}B</span>`;
  const code = document.getElementById("responseCode");
  code.textContent = xml;
  hljs.highlightElement(code);
}

async function copyResponse() {
  const txt = document.getElementById("responseCode").textContent || "";
  await navigator.clipboard.writeText(txt);
  showToast({ type: "info", title: "COPIED", message: "Response copied to clipboard." });
}

function downloadResponse() {
  const txt = document.getElementById("responseCode").textContent || "";
  const blob = new Blob([txt], { type: "application/xml" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "rpc-response.xml";
  a.click();
}
