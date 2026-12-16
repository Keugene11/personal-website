// Drag handles between sidebar | main | workbench. Widths persist in localStorage.
const app = document.querySelector(".app");
const side = document.getElementById("side");
const bench = document.getElementById("bench");
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const set = (k, px) => { app.style.setProperty(k, px + "px"); localStorage[k] = px; };
for (const k of ["--sideW", "--benchW"]) if (localStorage[k]) app.style.setProperty(k, localStorage[k] + "px");

function handle(name, place, drag) {
  const h = document.createElement("div");
  h.className = "resizer"; h.dataset.name = name; h.title = "Drag to resize · double-click to reset";
  document.body.appendChild(h);
  const pos = () => { const x = place(); h.hidden = x == null; if (x != null) h.style.left = x + "px"; };
  h.addEventListener("pointerdown", (e) => {
    e.preventDefault(); h.setPointerCapture(e.pointerId); h.classList.add("drag"); document.body.classList.add("resizing");
    const move = (ev) => { drag(ev.clientX); pos(); };
    const up = () => { h.classList.remove("drag"); document.body.classList.remove("resizing"); h.removeEventListener("pointermove", move); h.removeEventListener("pointerup", up); };
    h.addEventListener("pointermove", move); h.addEventListener("pointerup", up);
  });
  h.addEventListener("dblclick", () => { const k = name === "side" ? "--sideW" : "--benchW"; app.style.removeProperty(k); delete localStorage[k]; requestAnimationFrame(pos); });
  return pos;
}
const wide = () => innerWidth > 820;
const posSide = handle("side", () => (wide() && side.offsetWidth ? side.getBoundingClientRect().right : null),
  (x) => set("--sideW", clamp(Math.round(x), 200, 520)));
const posBench = handle("bench", () => (wide() && !bench.hidden && bench.offsetWidth ? bench.getBoundingClientRect().left : null),
  (x) => set("--benchW", clamp(Math.round(innerWidth - x), 320, innerWidth - side.offsetWidth - 320)));
const all = () => { posSide(); posBench(); };
new ResizeObserver(all).observe(app);
new ResizeObserver(all).observe(bench);
new MutationObserver(all).observe(bench, { attributes: true, attributeFilter: ["hidden"] });
new MutationObserver(all).observe(app, { attributes: true, attributeFilter: ["class"] });
addEventListener("resize", all); all();
