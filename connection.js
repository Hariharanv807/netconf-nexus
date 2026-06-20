/* =========================
   Shared NETCONF connection
========================= */
const CONN_KEY = "nexus.connection";
const DEFAULT_CONN = { host: "192.168.1.1", port: "830", username: "admin", password: "admin", connected: false, lastConnectedAt: null };

export function getConnection() {
  try {
    const saved = JSON.parse(localStorage.getItem(CONN_KEY) || "{}");
    return { ...DEFAULT_CONN, ...saved };
  } catch {
    return { ...DEFAULT_CONN };
  }
}

export function saveConnection(patch) {
  const merged = { ...getConnection(), ...patch };
  localStorage.setItem(CONN_KEY, JSON.stringify(merged));
  paintConnectionBadge();
  return merged;
}

export function buildQuery() {
  const c = getConnection();
  return `host=${encodeURIComponent(c.host)}&port=${encodeURIComponent(c.port)}&username=${encodeURIComponent(c.username)}&password=${encodeURIComponent(c.password)}`;
}

export function mountConnectionBadge() {
  const nav = document.querySelector(".side-nav .nav-footer");
  if (!nav || document.getElementById("nexusConnBadge")) return;
  nav.insertAdjacentHTML("beforebegin", `
    <div class="conn-badge" id="nexusConnBadge" title="Active NETCONF target">
      <span class="badge-dot"></span>
      <div class="badge-meta">
        <div class="badge-status" id="connStatus">DISCONNECTED</div>
        <div class="badge-target" id="connTarget">--</div>
      </div>
    </div>
  `);
  paintConnectionBadge();
  window.addEventListener("storage", (e) => {
    if (e.key === CONN_KEY) paintConnectionBadge();
  });
}

export function paintConnectionBadge() {
  const c = getConnection();
  const badge = document.getElementById("nexusConnBadge");
  if (!badge) return;
  badge.classList.toggle("online", !!c.connected);
  document.getElementById("connStatus").textContent = c.connected ? "ONLINE" : "STANDBY";
  document.getElementById("connTarget").textContent = `${c.host}:${c.port}`;
}
