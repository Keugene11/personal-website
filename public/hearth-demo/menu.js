// claude.ai-style dropdowns. Every <select> stays in the DOM (hidden) as the source of truth, so existing code
// that reads .value or listens for "change" keeps working; a button + popover menu replaces what you see.
// Menu values from frontend-god's claude.ai measurements: radius 14, padding 6, rows 28px, 4/10 padding, radius 8.
const CHEV = '<svg viewBox="0 0 20 20" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8l4 4 4-4"/></svg>';
const CHECK = '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 10.5l3.2 3.2L15 7"/></svg>';
const all = new Set();
let open = null;

function label(sel) { return sel.selectedOptions[0]?.textContent.trim() || sel.options[0]?.textContent.trim() || ""; }

function enhance(sel) {
  if (sel.dataset.mx) return;
  sel.dataset.mx = "1";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "mx-trigger " + [...sel.classList].map((c) => "mx-" + c).join(" ");
  if (sel.closest(".field")) btn.classList.add("mx-field");
  btn.setAttribute("aria-haspopup", "listbox");
  btn.setAttribute("aria-label", sel.getAttribute("aria-label") || "");
  btn.innerHTML = `<span class="mx-l"></span>${CHEV}`;
  sel.after(btn);
  sel.classList.add("mx-native");
  const rec = { sel, btn, last: null };
  all.add(rec);
  sync(rec);
  btn.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); open?.rec === rec ? close() : show(rec); });
  btn.addEventListener("keydown", (e) => { if (["ArrowDown", "ArrowUp"].includes(e.key)) { e.preventDefault(); show(rec); } });
}
function sync(rec) {
  const { sel, btn } = rec;
  const l = label(sel);
  if (l !== rec.last) { btn.querySelector(".mx-l").textContent = l; rec.last = l; }
  if (btn.hidden !== sel.hidden) btn.hidden = sel.hidden;
  if (btn.disabled !== sel.disabled) btn.disabled = sel.disabled;
  btn.title = sel.title || sel.getAttribute("aria-label") || "";
}

function show(rec) {
  close();
  const { sel, btn } = rec;
  const pop = document.createElement("div");
  pop.className = "mx-pop";
  pop.setAttribute("popover", "manual");
  pop.setAttribute("role", "listbox");
  const head = sel.getAttribute("aria-label");
  pop.innerHTML = (head && !sel.closest(".field") ? `<div class="mx-head">${esc(head)}</div>` : "") + [...sel.options].map((o, i) =>
    `<button type="button" role="option" class="mx-item ${o.selected ? "on" : ""}" data-i="${i}" ${o.disabled ? "disabled" : ""}><span class="mx-t">${esc(o.textContent.trim())}</span>${o.selected ? `<span class="mx-ck">${CHECK}</span>` : ""}</button>`).join("");
  document.body.appendChild(pop);
  pop.showPopover?.();
  place(pop, btn);
  btn.classList.add("open");
  let act = Math.max(0, sel.selectedIndex);
  const items = [...pop.querySelectorAll(".mx-item")];
  const mark = () => items.forEach((x, i) => x.classList.toggle("act", i === act));
  mark();
  pop.addEventListener("pointermove", (e) => { const it = e.target.closest(".mx-item"); if (it) { act = +it.dataset.i; mark(); } });
  pop.addEventListener("click", (e) => { const it = e.target.closest(".mx-item"); if (it) pick(rec, +it.dataset.i); });
  open = { rec, pop, key: (e) => {
    if (e.key === "Escape") { e.preventDefault(); close(); btn.focus(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); act = Math.min(items.length - 1, act + 1); mark(); items[act].scrollIntoView({ block: "nearest" }); }
    else if (e.key === "ArrowUp") { e.preventDefault(); act = Math.max(0, act - 1); mark(); items[act].scrollIntoView({ block: "nearest" }); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(rec, act); }
  } };
  document.addEventListener("keydown", open.key, true);
}
function place(pop, btn) {
  const r = btn.getBoundingClientRect(), vw = innerWidth, vh = innerHeight, gap = 4;
  pop.style.minWidth = Math.max(180, r.width) + "px";
  const pw = pop.offsetWidth, ph = pop.offsetHeight;
  const below = vh - r.bottom - gap - 8, above = r.top - gap - 8;
  const up = ph > below && above > below;
  const maxH = Math.max(120, up ? above : below);
  pop.style.maxHeight = maxH + "px";
  const h = Math.min(ph, maxH);
  pop.style.top = (up ? r.top - gap - h : r.bottom + gap) + "px";
  let left = r.right - pw > 8 && r.left + pw > vw - 8 ? r.right - pw : r.left;
  pop.style.left = Math.max(8, Math.min(left, vw - pw - 8)) + "px";
  pop.style.transformOrigin = up ? "bottom left" : "top left";
}
function pick(rec, i) {
  const { sel, btn } = rec;
  if (sel.selectedIndex !== i) { sel.selectedIndex = i; sel.dispatchEvent(new Event("input", { bubbles: true })); sel.dispatchEvent(new Event("change", { bubbles: true })); }
  sync(rec); close(); btn.focus();
}
function close() {
  if (!open) return;
  document.removeEventListener("keydown", open.key, true);
  open.rec.btn.classList.remove("open");
  open.pop.hidePopover?.(); open.pop.remove();
  open = null;
}
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]); }

document.addEventListener("pointerdown", (e) => { if (open && !open.pop.contains(e.target) && !open.rec.btn.contains(e.target)) close(); }, true);
addEventListener("resize", close);
document.addEventListener("scroll", (e) => { if (open && !open.pop.contains(e.target)) close(); }, true);

const scan = (root) => root.querySelectorAll?.("select").forEach(enhance);
new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.tagName === "SELECT") enhance(n); else scan(n); } })
  .observe(document.documentElement, { childList: true, subtree: true });
scan(document);
// code sets .value / rebuilds options without events: keep labels honest
setInterval(() => { for (const rec of all) { if (!rec.sel.isConnected) { all.delete(rec); continue; } sync(rec); } }, 200);
