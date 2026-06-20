/* =========================
   Custom Cursor System
========================= */
export function initCursor() {
  const ring = document.createElement("div");
  ring.className = "cursor-ring";
  const dot = document.createElement("div");
  dot.className = "cursor-dot";
  document.body.append(ring, dot);

  const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  const lag = { x: pointer.x, y: pointer.y };

  window.addEventListener("mousemove", (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    ring.style.left = `${pointer.x}px`;
    ring.style.top = `${pointer.y}px`;
  });

  function tick() {
    lag.x += (pointer.x - lag.x) * 0.15;
    lag.y += (pointer.y - lag.y) * 0.15;
    dot.style.left = `${lag.x}px`;
    dot.style.top = `${lag.y}px`;
    requestAnimationFrame(tick);
  }
  tick();

  document.addEventListener("mouseover", (e) => {
    if (e.target.closest("button,a,input,select,textarea,.tpl-card,.interface-card")) {
      ring.classList.add("active");
    }
  });
  document.addEventListener("mouseout", () => ring.classList.remove("active"));
}
