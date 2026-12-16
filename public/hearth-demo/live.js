// Live tab: replays what the agent is doing like a screen recording. Files get typed out,
// edits show the old lines going red and the new ones typing in, commands run in a terminal.
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const short = (p) => String(p || "").replace(/\\/g, "/").split("/").slice(-3).join("/");
const lang = (f) => (/\.(\w+)$/.exec(f || "") || [])[1] || "";

let L = null; // { id, el, es, items:[], idx, playing, timer, speed, follow }

// Files written from the shell (cat > f <<'EOF' … EOF) play as file writes too.
function heredocs(b) {
  const cmd = String(b.input?.command || ""), out = [];
  const re = /(?:cat|tee)\s+>?\s*["']?([^\s"'<>|;&]+)["']?\s*<<-?\s*["']?(\w+)["']?[^\n]*\n([\s\S]*?)\n\2(?=\s|$)/g;
  let m, k = 0;
  while ((m = re.exec(cmd))) out.push({ id: b.id + ":" + k++, kind: "write", file: m[1], text: m[3] });
  return out;
}

function itemsOf(b) {
  if (!b.input) return [];
  if (b.name === "Bash") { const h = heredocs(b); if (h.length) return h; }
  const it = itemOf(b); return it ? [it] : [];
}

function itemOf(b) {
  if (/^(Write|Edit|MultiEdit|Read)$/.test(b.name) && !b.input?.file_path) return null;
  const i = b.input || {};
  if (b.name === "Write") return { id: b.id, kind: "write", file: i.file_path, text: String(i.content || "") };
  if (b.name === "Edit") return { id: b.id, kind: "edit", file: i.file_path, old: String(i.old_string || ""), neu: String(i.new_string || "") };
  if (b.name === "MultiEdit") return { id: b.id, kind: "edit", file: i.file_path, old: (i.edits || []).map((e) => e.old_string).join("\n…\n"), neu: (i.edits || []).map((e) => e.new_string).join("\n…\n") };
  if (b.name === "Bash" || b.name === "PowerShell") return { id: b.id, kind: "bash", cmd: String(i.command || ""), desc: i.description || "", out: b.result };
  if (b.name === "Read") return { id: b.id, kind: "read", file: i.file_path, out: b.result };
  if (b.name === "Grep" || b.name === "Glob") return { id: b.id, kind: "search", q: i.pattern || "", out: b.result };
  return null;
}

export function mountLive(el, convo) {
  unmountLive();
  L = { id: convo.id, el, items: [], idx: -1, playing: false, timer: 0, speed: +(localStorage.liveSpeed || 1), follow: true, running: !!convo.running };
  el.innerHTML = `<div class="live">
    <div class="lv-bar"><span class="lv-dot"></span><b class="lv-st"></b><span class="lv-sp"></span>
      <div class="seg mini lv-speed">${[1, 2, 4].map((x) => `<button data-sp="${x}" class="${L.speed === x ? "on" : ""}">${x}×</button>`).join("")}</div></div>
    <div class="lv-screen"></div>
    <div class="lv-strip"></div></div>`;
  el.querySelector(".lv-speed").onclick = (e) => { const b = e.target.closest("[data-sp]"); if (!b) return; L.speed = +b.dataset.sp; localStorage.liveSpeed = L.speed; el.querySelectorAll("[data-sp]").forEach((x) => x.classList.toggle("on", x === b)); };
  el.querySelector(".lv-strip").onclick = (e) => { const b = e.target.closest("[data-i]"); if (!b) return; L.follow = +b.dataset.i === L.items.length - 1; play(+b.dataset.i, true); };
  // Seed with what already happened in the last turn, show the latest one finished.
  for (const m of convo.messages || []) for (const b of m.blocks || []) if (b.type === "tool") L.items.push(...itemsOf(b));
  L.items = L.items.slice(-40);
  if (L.items.length) play(L.items.length - 1, false); else screen(`<div class="lv-empty"><p>Nothing yet.</p><small>When the agent writes a file, edits code or runs a command, it plays here.</small></div>`);
  strip(); status();
  if (convo.running) connect();
}

export function unmountLive() {
  if (!L) return;
  clearTimeout(L.timer); L.es?.close(); L = null;
}

// Called from the global bus: a new turn started for the session we're showing.
export function liveRunEvent(id, e) {
  if (!L || L.id !== id) return;
  if (e.t === "start") { L.running = true; status(); connect(); }
  if (e.t === "done") { L.running = false; status(); }
}

function connect() {
  L.es?.close();
  const me = L, es = new EventSource(`/api/convos/${L.id}/stream`);
  L.es = es;
  es.onmessage = (m) => {
    if (L !== me) return es.close();
    const ev = JSON.parse(m.data);
    if (ev.t === "idle" || ev.t === "done") { es.close(); L.running = false; status(); return; }
    if (ev.t === "toolInput") {
      if (L.items.some((x) => x.id === ev.id || x.id.startsWith(ev.id + ":"))) return;
      const add = itemsOf({ id: ev.id, name: ev.name, input: ev.input });
      if (!add.length) return;
      const wasEnd = L.idx >= L.items.length - 1;
      L.items.push(...add); strip();
      if (L.follow && !L.playing && wasEnd) play(L.items.length - add.length, true);
      return;
    } else if (ev.t === "toolResult") {
      const it = L.items.find((x) => x.id === ev.id);
      if (it) { it.out = ev.content; it.err = ev.isError; if (L.items[L.idx] === it && !L.playing) render(it, 1); }
    }
  };
  es.onerror = () => { es.close(); };
}

function status() {
  if (!L) return;
  const el = L.el.querySelector(".lv-st"), dot = L.el.querySelector(".lv-dot");
  el.textContent = L.running ? "Live" : L.items.length ? "Agent idle · last moves" : "Agent idle";
  dot.classList.toggle("on", L.running);
}

function strip() {
  const s = L.el.querySelector(".lv-strip");
  s.innerHTML = L.items.map((it, i) => `<button data-i="${i}" class="${i === L.idx ? "on" : ""} k-${it.kind}" title="${esc(it.file || it.cmd || it.q)}">${it.kind === "bash" ? "$ " + esc(it.desc || it.cmd).slice(0, 28) : it.kind === "search" ? "🔍 " + esc(it.q).slice(0, 24) : esc(short(it.file).split("/").pop())}</button>`).join("");
  s.scrollLeft = s.scrollWidth;
}

function screen(html) { const s = L.el.querySelector(".lv-screen"); s.innerHTML = html; return s; }

// Animate one item from 0 to 1. Long files finish in a few seconds; a backlog plays faster.
function play(i, animate) {
  clearTimeout(L.timer);
  L.idx = i; strip();
  const it = L.items[i];
  if (!animate) { L.playing = false; render(it, 1); return; }
  L.playing = true;
  const size = it.kind === "write" ? it.text.length : it.kind === "edit" ? it.neu.length + 200 : it.kind === "bash" ? it.cmd.length * 6 : 300;
  const backlog = L.items.length - 1 - i;
  const ms = Math.min(4500, 500 + size * 2.2) / L.speed / (backlog > 2 ? 3 : 1);
  const t0 = performance.now();
  const tick = () => {
    if (!L || L.items[L.idx] !== it) return;
    const p = Math.min(1, (performance.now() - t0) / ms);
    render(it, p);
    if (p < 1) { L.timer = setTimeout(tick, 33); return; }
    L.playing = false;
    if (L.follow && L.idx < L.items.length - 1) L.timer = setTimeout(() => play(L.idx + 1, true), 450 / L.speed);
  };
  tick();
}

function code(text, start = 1, cls = "") {
  return text.split("\n").map((ln, j) => `<div class="ln ${cls}"><i>${start + j}</i><span>${esc(ln) || " "}</span></div>`).join("");
}

function render(it, p) {
  const caret = p < 1 ? `<span class="lv-caret"></span>` : "";
  if (it.kind === "write") {
    const shown = it.text.slice(0, Math.ceil(it.text.length * p));
    const s = screen(`<div class="lv-file"><div class="lv-tab"><span class="lv-badge new">NEW</span>${esc(short(it.file))}<small>${it.text.split("\n").length} lines${lang(it.file) ? " · " + lang(it.file) : ""}</small></div>
      <div class="lv-code">${code(shown)}${caret}</div></div>`);
    const c = s.querySelector(".lv-code"); c.scrollTop = c.scrollHeight;
  } else if (it.kind === "edit") {
    const oldP = Math.min(1, p * 3), neuP = Math.max(0, (p - 0.33) / 0.67);
    const shown = it.neu.slice(0, Math.ceil(it.neu.length * neuP));
    const s = screen(`<div class="lv-file"><div class="lv-tab"><span class="lv-badge edit">EDIT</span>${esc(short(it.file))}<small>−${it.old.split("\n").length} +${it.neu.split("\n").length}</small></div>
      <div class="lv-code">${oldP > 0 ? code(it.old, 1, "del" + (oldP < 1 ? " fading" : "")) : ""}${neuP > 0 ? code(shown, 1, "add") : ""}${caret}</div></div>`);
    const c = s.querySelector(".lv-code"); c.scrollTop = c.scrollHeight;
  } else if (it.kind === "bash") {
    const typed = it.cmd.slice(0, Math.ceil(it.cmd.length * Math.min(1, p * 1.4)));
    const out = p >= 1 ? (it.out == null ? `<span class="dim">running…</span>` : esc(String(it.out).slice(-4000))) : "";
    const s = screen(`<div class="lv-term"><div class="lv-tab"><span class="lv-badge run">RUN</span>${esc(it.desc || "Terminal")}</div>
      <pre><span class="pr">$</span> ${esc(typed)}${p < 1 ? `<span class="lv-caret"></span>` : ""}\n${out}</pre></div>`);
    const pre = s.querySelector("pre"); pre.scrollTop = pre.scrollHeight;
  } else if (it.kind === "read") {
    const body = it.out == null ? "" : String(it.out).split("\n").slice(0, Math.max(1, Math.ceil(40 * p))).join("\n");
    screen(`<div class="lv-file"><div class="lv-tab"><span class="lv-badge read">READ</span>${esc(short(it.file))}</div>
      <div class="lv-code raw"><pre>${esc(body) || '<span class="dim">reading…</span>'}</pre></div></div>`);
  } else {
    screen(`<div class="lv-term"><div class="lv-tab"><span class="lv-badge read">SEARCH</span>${esc(it.q)}</div><pre>${it.out == null ? '<span class="dim">searching…</span>' : esc(String(it.out).slice(0, 3000))}</pre></div>`);
  }
}
