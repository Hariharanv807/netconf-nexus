/* =========================
   Toast Notification System
========================= */
const MAX_TOASTS = 3;

export function initToasts() {
  let wrap = document.querySelector(".toast-wrap");
  if (!wrap) {
    wrap = document.createElement("div");
    wrap.className = "toast-wrap";
    document.body.appendChild(wrap);
  }
}

export function showToast({ type = "info", title = "NOTICE", message = "" }) {
  const wrap = document.querySelector(".toast-wrap");
  if (!wrap) return;
  while (wrap.children.length >= MAX_TOASTS) wrap.firstChild.remove();

  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <div class="title">${iconFor(type)} ${title}</div>
    <div class="msg">${message}</div>
    <div class="bar"><span></span></div>
  `;
  wrap.appendChild(toast);
  setTimeout(() => {
    toast.style.transform = "translateX(120%)";
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

function iconFor(type) {
  switch (type) {
    case "success": return "✓";
    case "error": return "⨯";
    case "warning": return "⚠";
    default: return "i";
  }
}
