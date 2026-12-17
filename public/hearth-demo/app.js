import { marked } from "./vendor/marked.js";
import DOMPurify from "./vendor/purify.js";
import { newAssistant, apply } from "./reduce.js";
import "./menu.js";
import { mountLive, unmountLive, liveRunEvent } from "./live.js";
import { track } from "./watch.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const icon = (name) => `<i data-lucide="${name}"></i>`;
const paintIcons = () => window.lucide?.createIcons();
const MODEL_NAMES = { opus: "Opus 5.5", sonnet: "Sonnet 5.5", haiku: "Haiku 5.5", fable: "Fable 5.2" };
const SPARK = `<svg class="spark" aria-hidden="true" viewBox="0 0 24 24"><path fill="currentColor" d="M12 2l1.6 6.2L20 6l-4.4 4.8L22 12l-6.4 1.2L20 18l-6.4-2.2L12 22l-1.6-6.2L4 18l4.4-4.8L2 12l6.4-1.2L4 6l6.4 2.2z"/></svg>`;
marked.setOptions({ gfm: true, breaks: false });
const md = (t) => DOMPurify.sanitize(marked.parse(t || ""));
const base = (p) => String(p || "").split(/[\\/]/).pop();
const ago = (t) => { const s = (Date.now() - t) / 1000; return s < 60 ? "just now" : s < 3600 ? `${Math.floor(s / 60)}m ago` : s < 86400 ? `${Math.floor(s / 3600)}h ago` : new Date(t).toLocaleDateString(); };
const dur = (ms) => { const s = Math.floor(ms / 1000); return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`; };

const state = {
  mode: localStorage.mode || "chat", convos: [], crews: [], current: null, crew: null, settings: null, images: [], es: null,
  tab: new URLSearchParams(location.search).get("tab") || localStorage.benchTab || "preview", benchHidden: localStorage.benchHidden === "1" || innerWidth <= 820, // phones: the bench is fullscreen, so start on the chat target: null, // target = convo shown in the workbench
  live: new Map(), // convoId -> { running, startedAt, tools: [{id,name,input,st}] }
  viewport: localStorage.viewport || "desktop", previewUrl: {}, closedFiles: new Set(),
};
const api = async (url, opts = {}) => {
  const r = await fetch(url, { ...opts, headers: { "content-type": "application/json" }, body: opts.body && JSON.stringify(opts.body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || r.statusText), { data: j });
  return j;
};

// ---------------- live state from the global event stream ----------------
function liveOf(id) {
  if (!state.live.has(id)) state.live.set(id, { running: false, startedAt: 0, tools: [] });
  return state.live.get(id);
}
function seedLive(c) {
  const L = liveOf(c.id);
  const last = [...(c.messages || [])].reverse().find((m) => m.role === "assistant");
  L.running = !!c.running;
  if (c.running) L.startedAt = c.runStartedAt || L.startedAt || Date.now();
  L.tools = (last?.blocks || []).filter((b) => b.type === "tool").map((b) => ({ id: b.id, name: b.name, input: b.input, st: b.result == null ? (c.running ? "run" : "") : b.isError ? "err" : "ok" }));
  L.lastText = (last?.blocks || []).filter((b) => b.type === "text").map((b) => b.text).join(" ").slice(-400);
  return L;
}
let changesTimer = 0;
// Away from the tab while an agent works: ✓ in the tab title and a desktop notification when it's done.
const baseTitle = document.title;
let doneUnseen = 0;
function tabSignal(id, kind) {
  const anyRunning = kind === "start" || [...state.live.values()].some((x) => x.running && x !== state.live.get(id));
  if (kind === "done" && document.hidden && !id.startsWith?.("_")) {
    const conv = (state.convos || []).find((c) => c.id === id);
    if (!conv || conv.hidden || (conv.crewId && conv.role !== "lead")) return; // testers and crew workers would spam
    doneUnseen++;
    if (window.Notification?.permission === "granted") {
      const n = new Notification(`Agent finished${conv ? ": " + conv.title.slice(0, 50) : ""}`, { body: "Click to see what it did.", tag: "hearth-" + id, silent: false });
      n.onclick = () => { window.focus(); go(id); n.close(); };
    }
  }
  document.title = (doneUnseen ? `✓ ${doneUnseen > 1 ? doneUnseen + " " : ""}` : anyRunning ? "● " : "") + baseTitle;
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) { doneUnseen = 0; tabSignal("", "seen"); } });
const askNotify = () => { if (window.Notification?.permission === "default") Notification.requestPermission().catch(() => {}); };
function onBus(ev) {
  if (ev.t === "run") {
    const L = liveOf(ev.id), e = ev.ev;
    liveRunEvent(ev.id, e);
    if (e.t === "done" || e.t === "start") tabSignal(ev.id, e.t);
    if (e.t === "start") { L.running = true; L.startedAt = Date.now(); L.tools = []; L.lastText = ""; }
    else if (e.t === "tool") { if (!L.tools.some((x) => x.id === e.id)) L.tools.push({ id: e.id, name: e.name, input: null, st: "run" }); }
    else if (e.t === "toolInput") { const x = L.tools.find((x) => x.id === e.id); if (x) x.input = e.input; else L.tools.push({ id: e.id, name: e.name, input: e.input, st: "run" }); }
    else if (e.t === "toolResult") { const x = L.tools.find((x) => x.id === e.id); if (x) x.st = e.isError ? "err" : "ok"; }
    else if (e.t === "done") { L.running = false; L.tools.forEach((x) => x.st === "run" && (x.st = "ok")); if (state.target?.id === ev.id) reloadPreviewSoon(); loadList(); }
    if (state.crew && ev.crewId === state.crew.id) {
      if (e.t === "start") { if (panes.has(ev.id)) loadPane(ev.id); else syncPanes(); }
      paintLanes();
    }
    if (state.current?.id === ev.id) paintNow();
  } else if (ev.t === "workdir") {
    if (state.target?.id === ev.id) { toast(`Following the agent to ${base(ev.dir)}`, "ok"); api(`/api/convos/${ev.id}`).then((c) => { state.target = null; setTarget(c); }); }
    if (state.current?.id === ev.id) { state.current.appDir = ev.dir; renderCtl(); }
  } else if (ev.t === "changes") {
    if (state.target?.id === ev.id) { clearTimeout(changesTimer); changesTimer = setTimeout(() => refreshChanges(), 500); }
    if (state.crew && ev.crewId === state.crew.id) { clearTimeout(state._crewT); state._crewT = setTimeout(refreshCrew, 800); }
  } else if (ev.t === "board" && state.crew?.id === ev.crewId) {
    state.crew.board.push(ev.msg); paintBoard(true);
  } else if (ev.t === "crew" && state.crew?.id === ev.crew.id) {
    const board = state.crew.board; state.crew = ev.crew; if (ev.crew.board.length < board.length) state.crew.board = board;
    paintCrew(); syncPanes(); syncBenchTargets();
  } else if (ev.t === "crew") {
    const i = state.crews.findIndex((k) => k.id === ev.crew.id); if (i >= 0) { state.crews[i] = ev.crew; renderList(); }
  } else if (ev.t === "preview" && state.target && ev.key === (state.target.appDir || state.target.cwd)) {
    state.preview = { key: ev.key, ...ev.status }; if (state.tab === "preview") paintPreview();
  } else if (ev.t === "check" && state.target?.id === ev.targetId) {
    if (state.tab === "tests") refreshTests();
  }
}
(function connect() {
  const es = new EventSource("/api/events");
  es.onmessage = (e) => onBus(JSON.parse(e.data));
  es.onerror = () => { es.close(); setTimeout(connect, 2000); };
})();

// ---------------- sidebar ----------------
async function loadList() {
  [state.convos, state.crews] = await Promise.all([api("/api/convos"), api("/api/crews")]);
  renderList();
}
function renderList() {
  const convos = state.convos.filter((c) => c.mode === state.mode && !c.hidden);
  const crews = state.mode === "code" ? state.crews : [];
  const items = [...convos.map((c) => ({ kind: "c", ...c })), ...crews.map((k) => ({ kind: "k", ...k }))].sort((a, b) => b.updatedAt - a.updatedAt);
  const curId = state.crew?.id || state.current?.id;
  const crewRunning = (k) => (k.memberInfo || []).some((m) => m.running);
  $("#list").innerHTML = items.length
    ? items.map((c) => c.kind === "k"
      ? `<a class="item ${curId === c.id ? "on" : ""}" href="/crew/${c.id}" data-crew="${c.id}">${crewRunning(c) ? '<i class="live"></i>' : icon("users")}<span>${esc(c.title)}</span><small title="${esc(c.baseDir)}">${esc(mid(base(c.baseDir)))}</small>
          <button class="del" data-delcrew="${c.id}" aria-label="Delete crew">${icon("x")}</button></a>`
      : `<a class="item ${curId === c.id ? "on" : ""}" href="/c/${c.id}" data-id="${c.id}">
        ${c.running ? '<i class="live"></i>' : c.isolated ? icon("git-branch") : ""}<span>${esc(c.title)}</span>${c.mode === "code" && c.baseDir ? `<small title="${esc(c.workDir || c.baseDir)}">${esc(mid(base(c.workDir || c.baseDir)))}</small>` : ""}
        <button class="del" data-del="${c.id}" aria-label="Delete">${icon("x")}</button></a>`).join("")
    : `<div class="empty-list">${state.mode === "chat" ? "No chats yet." : "No coding sessions yet."}</div>`;
  $$(".seg button").forEach((b) => b.classList.toggle("on", b.dataset.mode === state.mode));
  $("#newLbl").textContent = state.mode === "chat" ? "New chat" : "New session";
  paintIcons();
}
$("#list").addEventListener("click", async (e) => {
  const del = e.target.closest("[data-del],[data-delcrew]");
  if (del) {
    e.preventDefault(); e.stopPropagation();
    if (del.dataset.delcrew) {
      if (!confirmInline(del)) return;
      await api(`/api/crews/${del.dataset.delcrew}`, { method: "DELETE" });
      if (state.crew?.id === del.dataset.delcrew) go(null);
    } else {
      const id = del.dataset.del;
      await api(`/api/convos/${id}`, { method: "DELETE" });
      if (state.current?.id === id) go(null);
    }
    return loadList();
  }
  const a = e.target.closest(".item");
  if (a) { e.preventDefault(); a.dataset.crew ? goCrew(a.dataset.crew) : go(a.dataset.id); closeSide(); }
});
// two-click delete for things that hold worktrees (no browser dialogs)
function confirmInline(btn) {
  if (btn.dataset.armed) return true;
  btn.dataset.armed = "1"; btn.classList.add("armed"); btn.title = "Click again to delete the crew and its worktrees";
  setTimeout(() => { delete btn.dataset.armed; btn.classList.remove("armed"); }, 2500);
  return false;
}
$$(".seg button").forEach((b) => b.addEventListener("click", () => {
  state.mode = localStorage.mode = b.dataset.mode;
  if ((state.current && state.current.mode !== state.mode) || (state.crew && state.mode !== "code")) go(null); else { renderList(); if (!state.current && !state.crew) renderEmpty(); }
}));
$("#newBtn").addEventListener("click", () => { go(null); closeSide(); $("#input").focus(); });
// Sidebar: slides in on phones, fully collapses on desktop (remembered). Ctrl+B or the panel button.
const toggleSide = () => {
  if (innerWidth <= 820) return $("#app").classList.toggle("side-open");
  const on = $("#app").classList.toggle("side-collapsed"); localStorage.sideCollapsed = on ? "1" : "0"; track("sidebar", { collapsed: on });
};
if (localStorage.sideCollapsed === "1") $("#app").classList.add("side-collapsed");
$("#menuBtn").addEventListener("click", toggleSide);
$("#sideClose").addEventListener("click", toggleSide);
addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "b") { e.preventDefault(); toggleSide(); } });
// long folder names keep their ending: personal-website-cms -> perso…site-cms
const mid = (s, n = 15) => (s.length <= n ? s : s.slice(0, Math.ceil((n - 1) * 0.45)) + "…" + s.slice(-Math.floor((n - 1) * 0.55)));
const closeSide = () => $("#app").classList.remove("side-open");

async function loadUsage() {
  const u = await api("/api/usage").catch(() => null);
  if (!u) { $("#usage").innerHTML = ""; return; }
  const row = (label, w) => {
    if (!w) return "";
    const pct = Math.round((w.utilization || 0) * 100);
    const resets = w.resetsAt ? new Date(w.resetsAt * 1000) : null;
    const when = resets ? resets.toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" }) : "";
    return `<div class="u" title="Resets ${esc(when)}"><span>${label}</span><b>${pct}%</b><div class="track"><div class="fill ${pct >= 80 ? "hot" : ""}" style="width:${pct}%"></div></div></div>`;
  };
  $("#usage").innerHTML = row("5-hour limit", u.five_hour) + row("Weekly limit", u.seven_day);
}

// ---------------- routing ----------------
function leaveViews() {
  state.es?.close(); state.es = null;
  state.crew = null; state.current = null; state.choosing = false; state._boardN = undefined; state.focus = null;
  for (const p of panes.values()) p.es?.close(); panes.clear(); $("#targets").hidden = true;
  $("#crewView").hidden = true; $("#scroll").hidden = false; $("#composerWrap").style.display = ""; document.body.classList.remove("crew-mode");
  $("#now").hidden = true;
}
async function go(id, push = true) {
  leaveViews();
  if (push) history.pushState({}, "", id ? `/c/${id}` : "/");
  if (!id) { renderList(); renderEmpty(); setTarget(null); return; }
  try {
    const c = await api(`/api/convos/${id}`);
    state.current = c;
    state.mode = localStorage.mode = c.mode;
    seedLive(c);
    renderList(); renderConvo();
    if (c.running) follow();
    setTarget(c.mode === "code" ? c : null);
  } catch { go(null); }
}
async function goCrew(id, push = true) {
  leaveViews();
  if (push) history.pushState({}, "", `/crew/${id}`);
  try {
    const k = await api(`/api/crews/${id}`);
    state.crew = k; state.mode = localStorage.mode = "code";
    $("#scroll").hidden = true; $("#crewView").hidden = false;
    renderList(); renderCtl();
    await Promise.all(k.members.map((mid) => api(`/api/convos/${mid}`).then(seedLive).catch(() => {})));
    paintCrew(true);
    syncBenchTargets(true);
  } catch (e) { console.error(e); go(null); }
}
function route(push) {
  const p = window.__demoPath();
  if (p.startsWith("/crew/")) return goCrew(p.slice(6), push);
  return go(p.startsWith("/c/") ? p.slice(3) : null, push);
}
window.addEventListener("popstate", () => route(false));

// ---------------- header controls ----------------
function renderCtl() {
  const c = state.current, k = state.crew;
  $("#title").innerHTML = k ? esc(k.title) : c ? (c.crewId ? `<a class="back" href="/crew/${c.crewId}" data-gocrew="${c.crewId}">${icon("arrow-left")}Crew</a> ` : "") + esc(c.agentName ? `@${c.agentName} · ${c.title}` : c.title) : "";
  $("#model").value = c ? c.model : state.mode === "chat" ? state.settings.chatModel : state.settings.codeModel;
  document.body.classList.toggle("code-mode", state.mode === "code");
  $("#input").placeholder = k ? "Ask the crew anything, or tell them what to change · @name talks to one agent" : state.mode === "chat" ? "How can I help you today?" : c ? "Ask Claude to change something…" : "Pick a folder first";
  if (k) { $("#ctl").innerHTML = ""; paintIcons(); return; }
  if (!c) { $("#ctl").innerHTML = ""; paintIcons(); return; }
  let h = "";
  if (c.mode === "code") {
    const dir = c.appDir || c.cwd;
    h += `<select class="chip" id="dirMenu" aria-label="Folder" title="${esc(dir)}"><option value="">${esc(base(c.appDir && c.appDir !== c.cwd ? c.appDir : c.baseDir || c.cwd))}${c.worktree ? " · isolated" : ""}</option><option value="explorer">Open in File Explorer</option><option value="code">Open in VS Code</option><option value="copy">Copy path</option></select>`;
    h += `<select class="chip" id="perm" aria-label="Permissions">
      <option value="bypassPermissions">Auto</option><option value="acceptEdits">Edits only</option><option value="plan">Plan</option></select>`;
  } else {
    h += `<button class="chip ${c.web ? "on" : ""}" id="web" title="Let Claude search the web">${icon("globe")}Web</button>`;
  }
  h += `<select class="chip" id="effort" aria-label="Effort">${["low", "medium", "high", "xhigh", "max"].map((e) => `<option ${e === c.effort ? "selected" : ""}>${e}</option>`).join("")}</select>`;
  $("#ctl").innerHTML = h;
  if ($("#perm")) { $("#perm").value = c.permission; $("#perm").onchange = (e) => patch({ permission: e.target.value }); }
  if ($("#web")) $("#web").onclick = () => patch({ web: !c.web }).then(renderCtl);
  if ($("#dirMenu")) $("#dirMenu").onchange = async (e) => {
    const how = e.target.value; e.target.value = ""; const dir = c.appDir || c.cwd;
    if (how === "copy") { await navigator.clipboard.writeText(dir).catch(() => {}); toast("Path copied"); }
    else if (how) { const r = await fetch("/api/reveal", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ dir, app: how }) }); if (!r.ok) toast("Couldn't open " + base(dir), "err"); }
  };
  $("#effort").onchange = (e) => patch({ effort: e.target.value });
  paintIcons();
}
$("#title").addEventListener("click", (e) => { const a = e.target.closest("[data-gocrew]"); if (a) { e.preventDefault(); goCrew(a.dataset.gocrew); } });
async function patch(p) { Object.assign(state.current, p); await api(`/api/convos/${state.current.id}`, { method: "PATCH", body: p }); }
$("#model").addEventListener("change", (e) => { if (state.current) patch({ model: e.target.value }); });

// ---------------- empty states ----------------
function greeting() {
  const h = new Date().getHours();
  return h < 5 ? "Up late" : h < 12 ? "Morning" : h < 18 ? "Afternoon" : "Evening";
}
async function renderEmpty() {
  renderCtl();
  const t = $("#thread");
  if (state.mode === "chat") {
    t.innerHTML = `<div class="hello"><h1>${SPARK.replace('class="spark"', 'class="spark big"')}${greeting()}</h1><p>A replay of my own Claude. Pick a real session to watch it run.</p></div>`;
    $("#composerWrap").style.display = "";
    return;
  }
  if (!state.choosing) {
    $("#composerWrap").style.display = "";
    const fd = state.forceDir;
    t.innerHTML = `<div class="hello"><h1>${SPARK.replace('class="spark"', 'class="spark big"')}What are we building?</h1><p>A replay of my own Claude Code. Pick a real session to watch it build.</p>
      <div class="startopts"><button class="sopt ${fd ? "on" : ""}" id="pickFolder">${icon(fd ? "folder" : "sparkles")}${fd ? esc(base(fd)) : "Folder: auto"}${fd ? `<span class="x" id="clearFolder" title="Back to auto">${icon("x")}</span>` : ""}</button>
      <div class="seg mini2"><button class="${state.useCrew ? "" : "on"}" data-crew="0">${icon("user")}One agent</button><button class="${state.useCrew ? "on" : ""}" data-crew="1">${icon("users")}Crew</button></div></div></div>`;
    paintIcons();
    $("#pickFolder").onclick = (e) => { if (e.target.closest("#clearFolder")) { state.forceDir = null; return renderEmpty(); } state.choosing = true; renderEmpty(); };
    t.querySelector(".mini2").onclick = (e) => { const b = e.target.closest("[data-crew]"); if (!b) return; state.useCrew = b.dataset.crew === "1"; renderEmpty(); };
    $("#input").placeholder = state.useCrew ? "Describe what the crew should build" : "What do you want to build or change?";
    $("#input").focus();
    return;
  }
  $("#composerWrap").style.display = "none";
  const { recent, dirs } = await api("/api/projects");
  t.innerHTML = `<div class="hello"><h1>Pick a folder</h1><p>Claude Code runs in that folder with your CLAUDE.md, skills and MCP servers.</p>
    <div class="picker"><input id="dirq" placeholder="Filter projects or paste a full path" autocomplete="off" spellcheck="false"><div class="rows" id="dirs"></div><div class="err" id="direrr" hidden></div></div><button class="linkbtn" id="backAuto">${icon("arrow-left")}Back</button></div>`;
  $("#backAuto").onclick = () => { state.choosing = false; renderEmpty(); };
  const draw = (q = "") => {
    const ql = q.toLowerCase();
    const f = (d) => d.toLowerCase().includes(ql);
    const btn = (d) => `<button data-dir="${esc(d)}">${icon("folder")}${esc(base(d))}<small>${esc(d)}</small></button>`;
    const r = recent.filter(f), a = dirs.filter((d) => f(d) && !recent.includes(d));
    $("#dirs").innerHTML = (r.length ? `<div class="sec">Recent</div>${r.map(btn).join("")}` : "") + (a.length ? `<div class="sec">Projects</div>${a.map(btn).join("")}` : "")
      + (/^[a-z]:[\\/]|^\//i.test(q) ? `<div class="sec">Path</div>${btn(q)}` : "");
    $("#dirs button")?.classList.add("hi");
    paintIcons();
  };
  draw();
  $("#dirq").oninput = (e) => draw(e.target.value.trim());
  $("#dirq").onkeydown = (e) => { if (e.key === "Enter") $("#dirs button.hi")?.click(); };
  $("#dirs").onclick = (e) => { const b = e.target.closest("[data-dir]"); if (b) { state.forceDir = b.dataset.dir; state.choosing = false; renderEmpty(); } };
  $("#dirq").focus();
}
function pickHow(dir) {
  const t = $("#thread");
  t.innerHTML = `<div class="hello"><h1>${esc(base(dir))}</h1><p class="mono">${esc(dir)}</p>
    <div class="how">
      <button data-how="folder"><span class="hi-ic">${icon("terminal")}</span><b>One agent, in this folder</b><small>Edits land in your folder right away, like Claude Code. The workbench shows the diff and a live preview.</small></button>
      <button data-how="isolated"><span class="hi-ic">${icon("git-branch")}</span><b>One agent, isolated copy</b><small>Works in its own git worktree with its own dev server. Test it, then apply it to your folder or throw it away.</small></button>
      <button data-how="crew"><span class="hi-ic">${icon("users")}</span><b>A crew</b><small>A lead splits the goal, agents build in parallel worktrees and talk on a team board, and Claude merges them for you to test.</small></button>
    </div>
    <div class="err" id="direrr" hidden></div>
    <button class="linkbtn" id="backPick">${icon("arrow-left")}Pick another folder</button></div>`;
  paintIcons();
  $("#backPick").onclick = () => renderEmpty();
  t.querySelector(".how").onclick = async (e) => {
    const b = e.target.closest("[data-how]"); if (!b) return;
    b.classList.add("busy");
    try {
      if (b.dataset.how === "crew") { const k = await api("/api/crews", { method: "POST", body: { cwd: dir } }); await loadList(); goCrew(k.id); }
      else { const c = await api("/api/convos", { method: "POST", body: { mode: "code", cwd: dir, isolated: b.dataset.how === "isolated" } }); await loadList(); await go(c.id); $("#input").focus(); }
    } catch (err) { b.classList.remove("busy"); $("#direrr").hidden = false; $("#direrr").textContent = err.message; }
  };
}

// ---------------- transcript ----------------
function rel(p, root = state.current?.cwd) {
  if (!p || !root) return p || "";
  const a = String(p).replace(/\\/g, "/"), b = root.replace(/\\/g, "/");
  return a.toLowerCase().startsWith(b.toLowerCase() + "/") ? a.slice(b.length + 1) : p;
}
function toolSummary(b, root) {
  const i = b.input || {};
  switch (b.name) {
    case "Bash": case "PowerShell": return (i.description || i.command || "").split("\n")[0];
    case "Read": case "Write": case "Edit": case "MultiEdit": case "NotebookEdit": return rel(i.file_path || i.notebook_path, root);
    case "Glob": case "Grep": return (i.pattern || "") + (i.path ? `  in ${rel(i.path, root)}` : "");
    case "WebSearch": case "web_search": return i.query;
    case "WebFetch": return i.url;
    case "Task": case "Agent": return i.description || "";
    case "TodoWrite": return `${(i.todos || []).length} todos`;
    case "Skill": return i.skill;
    default: { const v = Object.values(i).find((x) => typeof x === "string"); return v ? v.slice(0, 120) : ""; }
  }
}
// Plain-English "what it's doing now"
function nowPhrase(t, root) {
  if (!t) return "Thinking";
  const s = toolSummary(t, root);
  const verb = { Read: "Reading", Edit: "Editing", MultiEdit: "Editing", Write: "Writing", Glob: "Looking for files", Grep: "Searching for", Bash: "Running", PowerShell: "Running", WebSearch: "Searching the web for", WebFetch: "Reading", TodoWrite: "Updating its plan", Task: "Delegating", Agent: "Delegating", Skill: "Loading skill" }[t.name] || t.name;
  return s ? `${verb} ${s}` : verb;
}
function toolBody(b) {
  const i = b.input || {};
  let h = "";
  if (b.name === "Edit" && i.old_string != null) {
    const del = String(i.old_string).split("\n").map((l) => `<div class="d">- ${esc(l)}</div>`).join("");
    const add = String(i.new_string).split("\n").map((l) => `<div class="a">+ ${esc(l)}</div>`).join("");
    h += `<div class="diff">${del}${add}</div>`;
  } else if (b.name === "Write" && i.content != null) {
    const lines = String(i.content).split("\n");
    h += `<div class="diff">${lines.slice(0, 80).map((l) => `<div class="a">+ ${esc(l)}</div>`).join("")}${lines.length > 80 ? `<div>… ${lines.length - 80} more lines</div>` : ""}</div>`;
  } else if (b.name === "Bash" || b.name === "PowerShell") {
    h += `<pre class="cmd">$ ${esc(i.command)}</pre>`;
  } else if (b.name === "TodoWrite") {
    h += `<pre>${(i.todos || []).map((t) => `${t.status === "completed" ? "[x]" : t.status === "in_progress" ? "[~]" : "[ ]"} ${esc(t.content)}`).join("\n")}</pre>`;
  } else if (b.input && Object.keys(i).length) {
    h += `<pre class="cmd">${esc(JSON.stringify(i, null, 2))}</pre>`;
  }
  if (b.result != null && b.name !== "Edit" && b.name !== "Write" && b.name !== "TodoWrite") {
    const r = String(b.result);
    h += `<pre class="${b.isError ? "err" : ""}">${esc(r.length > 6000 ? r.slice(0, 6000) + `\n… ${r.length - 6000} more chars` : r) || "(no output)"}</pre>`;
  } else if (b.isError) h += `<pre class="err">${esc(b.result)}</pre>`;
  return h ? `<div class="out">${h}</div>` : "";
}
const openTools = new Set();
function renderAssistant(m, live, pane) {
  let h = "";
  const blocks = m.blocks.filter((b) => !(b.type === "text" && !b.text) && !(b.type === "thinking" && !b.text));
  blocks.forEach((b, idx) => {
    if (b.type === "text") {
      const isLast = idx === blocks.length - 1;
      h += `<div class="prose">${md(b.text + (live && isLast ? " ▍" : ""))}</div>`;
    } else if (b.type === "thinking") {
      const k = `${m._k}-t${idx}`;
      h += `<details class="think-block" data-k="${k}" ${openTools.has(k) || (pane && live && idx === blocks.length - 1) ? "open" : ""}><summary><span class="chev">${icon("chevron-right")}</span>Thinking</summary><div class="body">${esc(b.text)}</div></details>`;
    } else if (b.type === "tool") {
      const st = b.result == null ? (live ? "run" : "err") : b.isError ? "err" : "";
      const team = /\/api\/crews\/[\w-]+\/board/.test(b.input?.command || "");
      const tname = team ? (/-X\s*POST|--data|-d\s|-d'|-d"|--data-binary/.test(b.input.command) ? "Posted to team chat" : "Read team chat") : b.name;
      h += `<details class="tool ${team ? "teamtool" : ""}" data-k="${b.id}" ${openTools.has(b.id) ? "open" : ""}><summary><span class="dot ${st}"></span><span class="nm">${esc(tname)}</span><span class="arg">${team ? "" : esc(toolSummary(b, pane))}</span><span class="chev">${icon("chevron-right")}</span></summary>${toolBody(b)}</details>`;
    } else if (b.type === "inject") {
      h += `<div class="inject"><small>You, mid-turn</small><div>${esc(b.text)}</div></div>`;
    } else if (b.type === "error") {
      h += `<div class="errline">${icon("circle-alert")}<span>${esc(b.text)}</span></div>`;
    }
  });
  if (live) {
    const last = blocks[blocks.length - 1];
    if (!last || last.type !== "text") h += `<div class="status"><span class="spr" style="animation-delay:-${Date.now() % 3667}ms"></span><span class="mt shimmer" data-t="${last?.type === "tool" ? "Working" : "Thinking"}">${last?.type === "tool" ? "Working" : "Thinking"}</span></div>`;
  } else if (m.meta) {
    const secs = m.meta.ms ? `${(m.meta.ms / 1000).toFixed(1)}s` : "";
    h += `<div class="meta"><button data-copy title="Copy">${icon("copy")}</button><span>${esc(MODEL_NAMES[m.meta.model] || m.meta.model || "")}${secs ? " · " + secs : ""}${m.meta.turns > 1 ? ` · ${m.meta.turns} steps` : ""}</span></div>`;
  }
  return h.replace(/ ▍<\/p>/, '</p>');
}
function userHtml(m) {
  return `<div class="user">${(m.images || []).map((s) => `<img src="${s}" alt="">`).join("")}${esc(m.text)}</div>`;
}
function renderConvo() {
  const c = state.current;
  renderCtl();
  $("#composerWrap").style.display = "";
  $("#thread").innerHTML = c.messages.length ? c.messages.map((m, i) => {
    m._k = i;
    return m.role === "user" ? userHtml(m) : `<div class="bot" data-i="${i}">${renderAssistant(m, c.running && i === c.messages.length - 1)}</div>`;
  }).join("") : c.mode === "code" ? `<div class="hello small"><h1>${esc(base(c.baseDir || c.cwd))}</h1><p>${c.worktree ? `Isolated copy on <span class="mono">${esc(c.worktree.branch)}</span>. Your folder stays untouched until you apply.` : "Edits land in your folder. Watch them in Changes, try them in Preview, and hit Test it before you ship."}</p></div>` : "";
  decorate($("#thread"));
  setBusy(!!c.running);
  scrollDown(true);
  paintNow();
}
function decorate(root) {
  root.querySelectorAll(".prose pre").forEach((pre) => {
    if (pre.querySelector(".cp")) return;
    const b = document.createElement("button"); b.className = "cp"; b.textContent = "Copy";
    b.onclick = () => { navigator.clipboard.writeText(pre.querySelector("code")?.innerText || pre.innerText); b.textContent = "Copied"; setTimeout(() => (b.textContent = "Copy"), 1200); };
    pre.appendChild(b);
  });
  root.querySelectorAll("details[data-k]").forEach((d) => d.addEventListener("toggle", () => d.open ? openTools.add(d.dataset.k) : openTools.delete(d.dataset.k)));
  paintIcons();
}
$("#thread").addEventListener("click", (e) => {
  const b = e.target.closest("[data-copy]"); if (!b) return;
  const i = +b.closest(".bot").dataset.i;
  const text = state.current.messages[i].blocks.filter((x) => x.type === "text").map((x) => x.text).join("\n\n");
  navigator.clipboard.writeText(text);
  b.innerHTML = icon("check"); paintIcons(); setTimeout(() => { b.innerHTML = icon("copy"); paintIcons(); }, 1200);
});
function nearBottom() { const s = $("#scroll"); return s.scrollHeight - s.scrollTop - s.clientHeight < 120; }
function scrollDown(force) { const s = $("#scroll"); if (force || nearBottom()) s.scrollTop = s.scrollHeight; }

// "Now" strip: what the agent is doing, how long, how much it has changed
let nowTimer = 0;
function paintNow() {
  const c = state.current, el = $("#now");
  if (!c || c.mode !== "code") { el.hidden = true; clearInterval(nowTimer); nowTimer = 0; return; }
  const L = liveOf(c.id);
  if (!L.running) { el.hidden = true; clearInterval(nowTimer); nowTimer = 0; return; }
  const cur = [...L.tools].reverse().find((t) => t.st === "run") || null;
  const files = new Set();
  for (const t of L.tools) {
    if (["Edit", "Write", "MultiEdit"].includes(t.name) && t.input?.file_path) files.add(t.input.file_path);
    // files written from the shell: cat > f <<EOF, tee f, echo … > f
    if (t.name === "Bash" && t.input?.command) for (const m of t.input.command.matchAll(/(?:cat|tee)\s+>?\s*["']?([^\s"'<>|;&]+)["']?\s*<</g)) files.add(m[1]);
  }
  const edits = files.size;
  el.hidden = false;
  el.innerHTML = `<span class="pulse"></span><span class="what">${esc(nowPhrase(cur, c.cwd))}</span><span class="stat">${L.tools.length} steps · ${edits} file${edits === 1 ? "" : "s"} edited · ${dur(Date.now() - (L.startedAt || Date.now()))}</span>`;
  if (!nowTimer) nowTimer = setInterval(paintNow, 1000);
}

// ---------------- streaming ----------------
function follow() {
  const c = state.current;
  const es = new EventSource(`/api/convos/${c.id}/stream`);
  state.es = es;
  let msg = c.messages[c.messages.length - 1];
  let raf = 0;
  const paint = () => {
    raf = 0;
    const el = $(`.bot[data-i="${c.messages.length - 1}"]`);
    if (!el || state.current !== c) return;
    const stick = nearBottom();
    el.innerHTML = renderAssistant(msg, msg.running);
    decorate(el);
    if (stick) scrollDown(true);
  };
  es.onmessage = (e) => {
    const ev = JSON.parse(e.data);
    if (ev.t === "idle") { es.close(); setBusy(false); return; }
    if (ev.t === "reset") { msg = newAssistant(); msg._k = c.messages.length - 1; c.messages[c.messages.length - 1] = msg; return; }
    apply(msg, ev);
    if (ev.t === "done") {
      es.close(); state.es = null; c.running = false; setBusy(false); paint(); loadList(); loadUsage(); paintNow();
      return;
    }
    if (!raf) raf = requestAnimationFrame(paint);
  };
  es.onerror = () => { es.close(); if (state.current === c) setTimeout(() => go(c.id, false), 800); };
}

function setBusy(b) {
  const s = $("#send"), typed = !!$("#input").value.trim(), stopBtn = b && !typed;
  s.classList.toggle("stop", stopBtn);
  s.innerHTML = icon(stopBtn ? "square" : "arrow-up");
  s.setAttribute("aria-label", stopBtn ? "Stop" : "Send");
  s.title = b && typed ? "Add to this turn: the agent reads it at its next step" : "";
  $("#hint").textContent = b ? (typed ? "Enter adds this to the running turn" : "Esc to stop") : "";
  paintIcons();
}

async function submit() {
  askNotify();
  track("send", { mode: state.crew ? "crew" : state.mode, to: state.crew ? state.sendTo || "lead" : undefined, len: $("#input").value.length, preview: $("#input").value.slice(0, 80), fresh: !state.current && !state.crew });
  if (state.crew) {
    const t = $("#input").value.trim(); if (!t) return;
    $("#input").value = ""; $("#input").style.height = "";
    try { const r = await api(`/api/crews/${state.crew.id}/ask`, { method: "POST", body: { text: t, to: state.sendTo || "lead" } }); if (r.queued) toast("The lead is busy planning. It'll see your message on the board."); }
    catch (e) { toast(e.data?.error || e.message, "err"); }
    return;
  }
  const text = $("#input").value.trim();
  if (state.current?.running) {
    if (!text) return stop();
    // Mid-turn: the agent picks it up at its next step instead of being stopped.
    $("#input").value = ""; autosize(); setBusy(true);
    try { await api(`/api/convos/${state.current.id}/send`, { method: "POST", body: { text } }); }
    catch (e) { toast(e.data?.error || e.message, "err"); $("#input").value = text; }
    return;
  }
  if (!text) return;
  if (!state.current) {
    if (state.mode === "code") return startFromText(text);
    const c = await api("/api/convos", { method: "POST", body: { mode: "chat" } });
    c.model = $("#model").value;
    await api(`/api/convos/${c.id}`, { method: "PATCH", body: { model: c.model } });
    state.current = c;
    history.pushState({}, "", `/c/${c.id}`);
  }
  const c = state.current;
  const images = state.images.splice(0);
  renderThumbs();
  $("#input").value = ""; autosize();
  try {
    await api(`/api/convos/${c.id}/send`, { method: "POST", body: { text, images } });
  } catch (e) { $("#input").value = text; toast(e.message); return; }
  if (c.title === "New chat" || c.title === "New session") c.title = text.replace(/\s+/g, " ").slice(0, 60);
  c.messages.push({ role: "user", text, images }, newAssistant());
  c.running = true;
  const L = liveOf(c.id); L.running = true; L.startedAt = Date.now(); L.tools = [];
  renderConvo();
  follow();
  loadList();
}
async function startFromText(text) {
  if (state.routing) return; state.routing = true;
  $("#input").value = ""; autosize();
  const t = $("#thread");
  t.innerHTML = `<div class="user">${esc(text)}</div><div class="bot"><div class="status"><span class="spr"></span><span class="mt shimmer" data-t="${state.forceDir ? "Starting" : "Finding the right project"}">${state.forceDir ? "Starting" : "Finding the right project"}</span></div></div>`;
  try {
    const where = state.forceDir ? { dir: state.forceDir, created: false } : await api("/api/route", { method: "POST", body: { text } });
    toast(where.created ? `New folder: ${base(where.dir)}` : `Working in ${base(where.dir)}`, "ok");
    state.forceDir = null;
    if (state.useCrew) {
      const k = await api("/api/crews", { method: "POST", body: { cwd: where.dir, goal: text } });
      await loadList(); goCrew(k.id);
    } else {
      const model = $("#model").value;
      const c = await api("/api/convos", { method: "POST", body: { mode: "code", cwd: where.dir, fresh: !!where.created } });
      if (model && model !== c.model) await api(`/api/convos/${c.id}`, { method: "PATCH", body: { model } });
      await loadList(); await go(c.id);
      $("#input").value = text; await submit();
    }
  } catch (e) { $("#input").value = text; toast(e.data?.error || e.message, "err"); renderEmpty(); }
  finally { state.routing = false; }
}
async function stop() { if (state.current) await api(`/api/convos/${state.current.id}/stop`, { method: "POST" }); }

// ---------------- composer ----------------
const input = $("#input");
function autosize() { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 240) + "px"; }
input.addEventListener("input", () => { autosize(); if (state.current?.running) setBusy(true); });
input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $("#lightbox").open) return $("#lightbox").close();
  // Esc stops the agent only from the message box (like Claude Code). Esc elsewhere backs out of things instead.
  if (e.key === "Escape" && e.target === input && state.current?.running && !$("#settings").open) { track("esc-stop"); stop(); }
});
$("#send").addEventListener("click", submit);

function addFiles(files) {
  for (const f of files) {
    if (!f.type.startsWith("image/") || f.size > 5e6) continue;
    const r = new FileReader();
    r.onload = () => { state.images.push(r.result); renderThumbs(); };
    r.readAsDataURL(f);
  }
}
function renderThumbs() {
  $("#thumbs").innerHTML = state.images.map((s, i) => `<div class="thumb"><img src="${s}" alt=""><button data-rm="${i}" aria-label="Remove">${icon("x")}</button></div>`).join("");
  paintIcons();
}
$("#thumbs").addEventListener("click", (e) => { const b = e.target.closest("[data-rm]"); if (b) { state.images.splice(+b.dataset.rm, 1); renderThumbs(); } });
$("#file").addEventListener("change", (e) => { addFiles(e.target.files); e.target.value = ""; });
input.addEventListener("paste", (e) => { const f = [...e.clipboardData.files]; if (f.length) { e.preventDefault(); addFiles(f); } });
const comp = $("#composer");
comp.addEventListener("dragover", (e) => { e.preventDefault(); comp.classList.add("drag"); });
comp.addEventListener("dragleave", () => comp.classList.remove("drag"));
comp.addEventListener("drop", (e) => { e.preventDefault(); comp.classList.remove("drag"); addFiles(e.dataTransfer.files); });

function toast(msg, kind = "") {
  track("toast", { msg: String(msg).slice(0, 200), kind });
  const t = document.createElement("div"); t.className = `toast ${kind}`; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.classList.add("out"), 4200); setTimeout(() => t.remove(), 4600);
}

// =====================================================================
// Crew view
// =====================================================================
const AGENT_COLORS = ["#c6613f", "#4f6f9f", "#5a7d4f", "#8a5a9e", "#b08a2e", "#3d8a8a", "#a04a6a"];
function agentColor(name) {
  if (name === "lead") return "#8a8780"; if (name === "integrator") return "#87867f"; if (name === "tester") return "#5e5d59"; if (name === "you") return "#d97757"; if (name === "hearth") return "#b5b3a8";
  const names = (state.crew?.plan?.tasks || []).map((t) => t.name);
  const i = names.indexOf(name);
  return AGENT_COLORS[(i >= 0 ? i : [...name].reduce((s, ch) => s + ch.charCodeAt(0), 0)) % AGENT_COLORS.length];
}
const STATUS_TEXT = { draft: "Waiting for a goal", planning: "Lead is planning", working: "Agents are building", merging: "Merging branches", integrating: "Resolving conflicts", ready: "Merged · ready to test", applied: "Applied to your folder", paused: "Paused (Claude restarted)", error: "Needs attention" };

function paintCrew(first) {
  const k = state.crew; if (!k) return;
  $("#title").textContent = k.title;
  const v = $("#crewView");
  const drafting = k.status === "draft" || (k.status === "error" && !k.plan);
  $("#composerWrap").style.display = drafting ? "none" : "";
  document.body.classList.toggle("crew-mode", !drafting);
  if (drafting) {
    v.innerHTML = `<div class="crew-draft">
      <div class="hello"><span class="hi-ic big">${icon("users")}</span><h1>What should the crew build?</h1><p>In <span class="mono">${esc(base(k.baseDir))}</span>. The lead reads the repo, splits the work so agents don't touch the same files, and agrees the contracts between them up front.</p></div>
      ${k.error ? `<div class="errline">${icon("circle-alert")}<span>${esc(k.error)}</span></div>` : ""}
      <div class="composer"><textarea id="goal" rows="3" placeholder="e.g. Add a settings page with dark mode, persisted per user, plus an API route to save it">${esc(k.goal || "")}</textarea>
      <div class="crow"><div class="tools"><label class="hint">Agents <select id="size" class="model"><option value="auto">Lead decides</option><option>2</option><option>3</option><option>4</option></select></label></div>
      <div class="right"><button class="btn" id="goGoal">${icon("play")}Start crew</button></div></div></div></div>`;
    paintIcons();
    const go = async () => { const goal = $("#goal").value.trim(); if (!goal) return; $("#goGoal").disabled = true; try { state.crew = await api(`/api/crews/${k.id}/goal`, { method: "POST", body: { goal, size: $("#size").value } }); await Promise.all(state.crew.members.map((mid) => api(`/api/convos/${mid}`).then(seedLive))); paintCrew(true); loadList(); } catch (e) { toast(e.message); $("#goGoal").disabled = false; } };
    $("#goGoal").onclick = go;
    $("#goal").onkeydown = (e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) go(); };
    $("#goal").focus();
    return;
  }
  if (first || !v.querySelector(".crew-head")) {
    v.innerHTML = `<div class="crew-head"><div class="goal"><small>Goal</small><p>${esc(k.goal)}</p></div><div class="crew-actions" id="crewActions"></div></div>
      <div class="roster" id="roster"></div>
      <div class="panes" id="panes"><section class="mcol team" data-pane="team"><header class="ph">${icon("messages-square")}<b>Team chat</b><small>agents message each other here</small></header>
        <div class="pb"><div class="msgs" id="msgs"></div><div class="filemap" id="filemap"></div></div></section></div>`;
    syncPanes(true);
  }
  paintActions(); paintLanes(); paintBoard(first); paintIcons();
}
function paintActions() {
  const k = state.crew, el = $("#crewActions"); if (!el) return;
  const running = (k.memberInfo || []).some((m) => liveOf(m.id).running);
  const st = k.status;
  let h = `<span class="pill ${st}">${["planning", "working", "merging", "integrating"].includes(st) ? '<i class="live"></i>' : ""}${esc(STATUS_TEXT[st] || st)}</span>`;
  if (running) h += `<button class="btn ghost sm" data-act="stop">${icon("square")}Stop all</button>`;
  el.innerHTML = h; paintIcons();
  el.onclick = async (e) => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    b.disabled = true;
    try {
      if (b.dataset.act === "stop") await api(`/api/crews/${k.id}/stop`, { method: "POST" });
      if (b.dataset.act === "merge") await api(`/api/crews/${k.id}/merge`, { method: "POST" });
      if (b.dataset.act === "apply") { await api(`/api/crews/${k.id}/apply`, { method: "POST" }); toast("Applied to your folder. Review and commit as usual.", "ok"); }
    } catch (err) { toast(err.data?.error || err.message, "err"); }
    b.disabled = false;
  };
}
function laneMembers() {
  const k = state.crew;
  const order = { lead: 0, worker: 1, integrator: 2, tester: 3 };
  return (k.memberInfo || []).slice().sort((a, b) => (order[a.role] ?? 9) - (order[b.role] ?? 9));
}
const lastLine = (t) => String(t || "").replace(/```[\s\S]*?(```|$)/g, "").split("\n").map((l) => l.replace(/[*_`#>]/g, "").trim()).filter(Boolean).pop() || "";
// Mission control: one live column per agent (thinking, words, tools), next to the team chat.
const panes = new Map(); // convoId -> { c, es, el }
function statusOf(m) {
  const L = liveOf(m.id), k = state.crew;
  if (L.running) { const cur = [...L.tools].reverse().find((t) => t.st === "run"); return nowPhrase(cur, m.cwd); }
  if (m.role === "lead" && k.plan) return `Planned ${k.plan.tasks.length} task${k.plan.tasks.length === 1 ? "" : "s"}`;
  if (m.role === "integrator" && !L.tools.length) return ["ready", "applied"].includes(k.status) ? "Merged cleanly" : "Waiting for the agents";
  return lastLine(L.lastText) || (L.tools.length ? "Done" : "Waiting");
}
function syncPanes(rebuild) {
  const k = state.crew, box = $("#panes"); if (!k || !box) return;
  const members = laneMembers();
  for (const m of members) {
    let p = panes.get(m.id);
    if (!p || rebuild || !box.contains(p.el)) {
      const el = document.createElement("section");
      el.className = "mcol agent"; el.dataset.pane = m.id;
      el.innerHTML = `<header class="ph"><span class="av"></span><div class="who"><b></b><small></small></div><span class="st"></span><span class="pact"></span></header><div class="pb"><div class="tx"></div></div>`;
      box.appendChild(el);
      p = { c: p?.c || null, es: p?.es || null, el };
      panes.set(m.id, p);
      if (!p.c) loadPane(m.id); else paintPane(m.id, true);
    }
  }
  for (const [id, p] of panes) if (!members.some((m) => m.id === id)) { p.es?.close(); p.el.remove(); panes.delete(id); }
  paintLanes();
}
async function loadPane(id) {
  const c = await api(`/api/convos/${id}`).catch(() => null); if (!c) return;
  const p = panes.get(id); if (!p) return;
  p.c = c; seedLive(c); paintPane(id, true);
  if (c.running) followPane(id);
}
function followPane(id) {
  const p = panes.get(id); if (!p?.c) return;
  p.es?.close();
  const c = p.c, es = new EventSource(`/api/convos/${id}/stream`); p.es = es;
  let msg = c.messages[c.messages.length - 1], raf = 0;
  if (!msg || msg.role !== "assistant") { msg = newAssistant(); c.messages.push(msg); }
  es.onmessage = (e) => {
    const ev = JSON.parse(e.data);
    if (ev.t === "idle") { es.close(); return; }
    if (ev.t === "reset") { msg = newAssistant(); c.messages[c.messages.length - 1] = msg; return; }
    apply(msg, ev);
    if (ev.t === "done") { es.close(); p.es = null; c.running = false; paintPane(id); return; }
    c.running = true;
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; paintPane(id); });
  };
  es.onerror = () => { es.close(); p.es = null; };
}
function userTurnHtml(m, i) {
  const t = String(m.text || "");
  const fromBoard = /^Message on the team board from @([\w-]+):\s*([\s\S]*?)(?:\n\nHandle it if|$)/.exec(t);
  const asked = /^The user is chatting with you while the crew works[\s\S]*?\nUser says: ([\s\S]*?)\n\nReply to the user/.exec(t);
  if (asked) return `<div class="user">${esc(asked[1])}</div>`;
  if (fromBoard) return `<div class="inbound" style="--ac:${agentColor(fromBoard[1])}"><b>@${esc(fromBoard[1])}</b> ${icon("arrow-right")} this agent<div>${esc(fromBoard[2].trim())}</div></div>`;
  if (i === 0 && t.length > 400) return `<details class="brief"><summary>${icon("file-text")}Task brief</summary><div class="body">${esc(t)}</div></details>`;
  return `<div class="user">${esc(t)}</div>`;
}
function paintPane(id, force) {
  const p = panes.get(id); if (!p?.c) return;
  const c = p.c, tx = p.el.querySelector(".tx"), pb = p.el.querySelector(".pb");
  const stick = force || pb.scrollHeight - pb.scrollTop - pb.clientHeight < 80;
  tx.innerHTML = c.messages.map((m, i) => { m._k = id.slice(0, 6) + i; return m.role === "user" ? userTurnHtml(m, i) : `<div class="bot">${renderAssistant(m, c.running && i === c.messages.length - 1, c.cwd)}</div>`; }).join("") || `<div class="ll muted">Not started yet</div>`;
  decorate(tx);
  if (stick) pb.scrollTop = pb.scrollHeight;
}
function paintLanes() {
  const k = state.crew; if (!k || !$("#roster")) return;
  const members = laneMembers();
  // who touched what (for clash warnings)
  const owners = new Map();
  for (const m of members) if (m.role === "worker") for (const f of m.touched || []) { if (!owners.has(f)) owners.set(f, new Set()); owners.get(f).add(m.agentName); }
  for (const m of members) if (m.role === "worker") for (const t of liveOf(m.id).tools) if (["Edit", "Write", "MultiEdit"].includes(t.name) && t.input?.file_path) {
    const f = rel(t.input.file_path, m.cwd); if (!owners.has(f)) owners.set(f, new Set()); owners.get(f).add(m.agentName);
  }
  const focus = state.focus;
  $("#roster").innerHTML = `<button class="rchip ${!focus ? "on" : ""}" data-focus="">${icon("columns-3")}All agents</button>` + members.map((m) => {
    const L = liveOf(m.id), name = m.agentName || m.role;
    return `<button class="rchip ${focus === m.id ? "on" : ""} ${L.running ? "run" : ""}" data-focus="${m.id}" style="--ac:${agentColor(name)}"><span class="av">${esc(name[0].toUpperCase())}</span><b>@${esc(name)}</b><span class="rs">${esc(statusOf(m))}</span>${L.running ? `<i class="live"></i>` : ""}</button>`;
  }).join("");
  for (const m of members) {
    const p = panes.get(m.id); if (!p) continue;
    const L = liveOf(m.id), name = m.agentName || m.role;
    p.el.style.setProperty("--ac", agentColor(name));
    p.el.classList.toggle("run", L.running);
    p.el.hidden = !!focus && focus !== m.id;
    p.el.classList.toggle("wide", focus === m.id);
    const h = p.el.querySelector(".ph");
    h.querySelector(".av").textContent = name[0].toUpperCase();
    h.querySelector("b").textContent = "@" + name;
    h.querySelector("small").textContent = m.task?.title || ({ lead: "Plans the work and answers you", integrator: "Merged result", tester: "Checks it in a browser" })[m.role] || m.title;
    h.querySelector(".st").innerHTML = L.running ? `<i class="live"></i>${esc(dur(Date.now() - (L.startedAt || Date.now())))}` : "";
    h.querySelector(".pact").innerHTML = (L.running ? `<button class="ib" data-stop="${m.id}" title="Stop @${esc(name)}">${icon("square")}</button>` : "")
      + (m.role !== "lead" ? `<button class="ib ${state.target?.id === m.id ? "on" : ""}" data-view="${m.id}" title="Show @${esc(name)}'s copy in the workbench">${icon("monitor-play")}</button>` : "")
      + `<button class="ib" data-msg="${esc(name)}" title="Message @${esc(name)}">${icon("at-sign")}</button>`
      + `<a class="ib" href="/c/${m.id}" data-open="${m.id}" title="Open full transcript">${icon("maximize-2")}</a>`;
  }
  const clashes = [...owners.entries()].filter(([, s]) => s.size > 1);
  $("#filemap").innerHTML = owners.size ? `<div class="board-h">${icon("files")}Files touched<small>${owners.size}${clashes.length ? ` · <b class="warn">${clashes.length} shared</b>` : ""}</small></div>
    <div class="fm">${[...owners.entries()].sort((a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0])).slice(0, 40).map(([f, s]) => `<div class="fr ${s.size > 1 ? "clash" : ""}"><span class="fn" title="${esc(f)}">${esc(f)}</span><span class="who">${[...s].map((n) => `<i style="background:${agentColor(n)}" title="@${esc(n)}"></i>`).join("")}</span></div>`).join("")}</div>` : "";
  paintActions(); paintTargets(); paintIcons();
  clearTimeout(state._laneTick);
  if (members.some((m) => liveOf(m.id).running)) state._laneTick = setTimeout(paintLanes, 1000);
}
// who the composer talks to in a crew
function paintTargets() {
  const el = $("#targets"), k = state.crew;
  if (!k) { el.hidden = true; return; }
  const names = (k.plan?.tasks || []).map((t) => t.name);
  if (!state.sendTo || (state.sendTo !== "lead" && state.sendTo !== "all" && !names.includes(state.sendTo))) state.sendTo = "lead";
  el.hidden = false;
  el.innerHTML = `<span>To</span>` + [["lead", "Lead"], ...names.map((n) => [n, "@" + n]), ...(names.length > 1 ? [["all", "Everyone"]] : [])]
    .map(([v, l]) => `<button class="tgt ${state.sendTo === v ? "on" : ""}" data-to="${esc(v)}" style="--ac:${agentColor(v === "all" ? "you" : v)}">${esc(l)}</button>`).join("");
  $("#input").placeholder = state.sendTo === "lead" ? "Ask the lead anything, or tell it what to change" : state.sendTo === "all" ? "Message every agent" : `Message @${state.sendTo}. If it's busy, it gets this the moment it finishes.`;
}
$("#targets").addEventListener("click", (e) => { const b = e.target.closest("[data-to]"); if (!b) return; state.sendTo = b.dataset.to; paintTargets(); $("#input").focus(); });
$("#crewView").addEventListener("click", (e) => {
  const f = e.target.closest("[data-focus]"); if (f) { state.focus = f.dataset.focus || null; paintLanes(); return; }
  const s = e.target.closest("[data-stop]"); if (s) { api(`/api/crews/${state.crew.id}/stop`, { method: "POST", body: { id: s.dataset.stop } }); return; }
  const mm = e.target.closest("[data-msg]"); if (mm) { state.sendTo = mm.dataset.msg === "lead" ? "lead" : mm.dataset.msg; paintTargets(); $("#input").focus(); return; }
  const o = e.target.closest("[data-open]"); if (o) { e.preventDefault(); go(o.dataset.open); return; }
  const v = e.target.closest("[data-view]"); if (v) { localStorage.benchHiddenCrew = "0"; const m = state.crew.memberInfo.find((x) => x.id === v.dataset.view); if (m) { api(`/api/convos/${m.id}`).then((c) => { setTarget(c); paintLanes(); }); } }
});
function paintBoard(scroll) {
  const k = state.crew, el = $("#msgs"); if (!k || !el) return;
  const stick = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
  el.innerHTML = k.board.map((m) => `<div class="msg ${m.from === "you" ? "me" : m.from === "hearth" ? "sys" : ""}" style="--ac:${agentColor(m.from)}">
    <div class="mh"><b>@${esc(m.from)}</b>${m.to ? `<span>→ @${esc(m.to)}</span>` : ""}<time>${new Date(m.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</time></div>
    <div class="mb">${esc(m.text)}</div></div>`).join("") || `<div class="ll muted">Agents post here when they change a shared contract, get blocked or finish.</div>`;
  if (scroll || stick) el.scrollTop = el.scrollHeight;
  const v = el.closest(".pb"), n = k.board.length;
  if (v && (scroll || (state._boardN !== undefined && n > state._boardN))) v.scrollTo({ top: v.scrollHeight, behavior: "smooth" });
  state._boardN = n;
}
async function refreshCrew() {
  if (!state.crew) return;
  const k = await api(`/api/crews/${state.crew.id}`).catch(() => null);
  if (!k || state.crew?.id !== k.id) return;
  for (const m of k.memberInfo) if (!state.live.has(m.id)) await api(`/api/convos/${m.id}`).then(seedLive).catch(() => {});
  state.crew = k; paintCrew(); syncPanes(); syncBenchTargets();
}

// =====================================================================
// Workbench: Preview / Changes / Tests for one session's folder
// =====================================================================
function syncBenchTargets(first) {
  const k = state.crew, sel = $("#benchTarget");
  if (!k) { sel.hidden = true; return; }
  const opts = laneMembers().filter((m) => m.role === "worker" || m.role === "integrator");
  if (!opts.length) { sel.hidden = true; setTarget(null); return; }
  sel.hidden = false;
  sel.innerHTML = opts.map((m) => `<option value="${m.id}">${m.role === "integrator" ? "Merged result" : "@" + esc(m.agentName)}</option>`).join("");
  const want = state.target && opts.some((o) => o.id === state.target.id) ? state.target.id : (opts.find((o) => o.role === "integrator") || opts[0]).id;
  sel.value = want;
  if (first || state.target?.id !== want) api(`/api/convos/${want}`).then(setTarget);
}
$("#benchTarget").addEventListener("change", (e) => api(`/api/convos/${e.target.value}`).then((c) => { setTarget(c); paintLanes(); }));

function setTarget(c) {
  const prev = state.target?.id;
  state.target = c && c.mode === "code" ? c : null;
  const hidden = state.crew ? localStorage.benchHiddenCrew !== "0" : state.benchHidden;
  const show = !!state.target && !hidden;
  $("#bench").hidden = !show;
  $("#benchOpen").hidden = !state.target || !hidden;
  $("#app").classList.toggle("with-bench", show);
  if (!state.target) return;
  if (prev !== state.target.id) { state.preview = null; state.changes = null; state.checks = null; }
  paintTabs();
}
$("#benchClose").onclick = () => { if (state.crew) localStorage.benchHiddenCrew = "1"; else { state.benchHidden = true; localStorage.benchHidden = "1"; } setTarget(state.target); };
$("#benchOpen").onclick = () => { if (state.crew) localStorage.benchHiddenCrew = "0"; else { state.benchHidden = false; localStorage.benchHidden = "0"; } setTarget(state.target); };
$$(".tabs button").forEach((b) => b.addEventListener("click", () => { state.tab = localStorage.benchTab = b.dataset.tab; paintTabs(); }));

function paintTabs() {
  $$(".tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === state.tab));
  const pane = $("#pane");
  pane.dataset.tab = state.tab;
  unmountLive();
  if (state.tab === "live") { const id = state.target.id; pane.innerHTML = `<div class="loading">Loading…</div>`; api(`/api/convos/${id}`).then((full) => { if (state.tab === "live" && state.target?.id === id) mountLive(pane, { ...full, running: full.running ?? liveOf(id).running }); }); }
  else if (state.tab === "preview") { pane.innerHTML = `<div class="pv"><div class="pv-bar" id="pvBar"></div><div class="pv-stage" id="pvStage"></div></div>`; loadPreview(); }
  else if (state.tab === "changes") { pane.innerHTML = `<div class="chg" id="chg"><div class="loading">Reading the diff…</div></div>`; refreshChanges(); }
  else { pane.innerHTML = `<div class="tests" id="tests"></div>`; refreshTests(true); }
  refreshChanges(true); // keeps the count badge fresh
  paintIcons();
}

// ---------- Preview ----------
async function loadPreview() {
  const c = state.target; if (!c) return;
  let st = await api(`/api/convos/${c.id}/preview`).catch(() => null);
  if (state.target?.id !== c.id) return;
  // Auto-boot: opening the preview starts the app if we know how
  if (st && st.state === "off" && st.info) st = await api(`/api/convos/${c.id}/preview`, { method: "POST", body: { action: "start" } }).catch(() => st);
  state.preview = st; paintPreview(true);
}
function paintPreview(force) {
  const c = state.target, st = state.preview, bar = $("#pvBar"), stage = $("#pvStage");
  if (!bar || !c) return;
  const url = state.previewUrl[c.cwd] || st?.url || "";
  const s = st?.state === "error" && st?.note ? "booting" : st?.state || "off";
  const label = st?.note ? "Fixing" : { off: "Not running", installing: "Installing packages", booting: "Starting dev server", ready: "Running", error: "Crashed", none: "No app found" }[s] || s;
  bar.innerHTML = `<span class="pv-st ${s}" title="${esc(label)}"><i></i>${esc(label)}</span>
    <form id="pvUrlF"><input id="pvUrl" value="${esc(url)}" placeholder="http://localhost:3000" spellcheck="false"></form>
    <div class="seg mini">${["desktop", "tablet", "mobile"].map((v) => `<button data-vp="${v}" class="${state.viewport === v ? "on" : ""}" title="${v}">${icon({ desktop: "monitor", tablet: "tablet", mobile: "smartphone" }[v])}</button>`).join("")}</div>
    <button class="iconbtn" data-pv="reload" title="Reload">${icon("rotate-cw")}</button>
    <button class="iconbtn" data-pv="ext" title="Open in a new tab">${icon("external-link")}</button>
    <button class="iconbtn" data-pv="${s === "off" || s === "error" || s === "none" ? "start" : "restart"}" title="${s === "off" ? "Start" : "Restart dev server"}">${icon(s === "off" || s === "error" ? "play" : "refresh-ccw")}</button>
    <button class="iconbtn" data-pv="logs" title="Dev server log">${icon("square-terminal")}</button>`;
  paintIcons();
  const frame = stage.querySelector("iframe");
  if (s === "ready" && url) {
    if (!frame || force || frame.dataset.src !== url) {
      stage.innerHTML = `<div class="vp ${state.viewport}"><iframe data-src="${esc(url)}" src="${esc(url)}" allow="clipboard-read; clipboard-write"></iframe></div>`;
    } else frame.parentElement.className = `vp ${state.viewport}`;
  } else if (!url || s !== "ready") {
    const info = st?.info;
    stage.innerHTML = `<div class="pv-empty">${s === "none" || (!info && s === "off") ? `${icon("monitor-off")}<p>No app to boot here.</p><small>Claude looks for a <span class="mono">dev</span> or <span class="mono">start</span> script, or an <span class="mono">index.html</span>, in the folder and in <span class="mono">web/</span>, <span class="mono">app/</span>, <span class="mono">frontend/</span>. You can also type a URL above.</small>`
      : s === "error" ? `${icon("triangle-alert")}<p>${esc(st.error || "The dev server stopped.")}</p><pre>${esc((st.log || "").slice(-2500))}</pre>`
      : `<span class="spin"></span><p>${esc(st?.note || label + "…")}</p><small class="mono">${esc(info ? `${info.pm || ""} run ${info.script || ""}${info.sub ? "  (in " + info.sub + "/)" : ""}` : "")}</small><pre>${esc((st?.log || "").slice(-1200))}</pre>`}</div>`;
    if (s === "installing" || s === "booting") { clearTimeout(state._pvPoll); state._pvPoll = setTimeout(async () => { if (state.target?.id !== c.id || state.tab !== "preview") return; state.preview = await api(`/api/convos/${c.id}/preview`).catch(() => state.preview); paintPreview(); }, 1500); }
    paintIcons();
  }
  $("#pvUrlF").onsubmit = (e) => { e.preventDefault(); const v = $("#pvUrl").value.trim(); state.previewUrl[c.cwd] = v; if (v) { state.preview = { ...(state.preview || {}), state: "ready", url: v }; paintPreview(true); } };
}
$("#pane").addEventListener("click", async (e) => {
  const vp = e.target.closest("[data-vp]");
  if (vp) { state.viewport = localStorage.viewport = vp.dataset.vp; return paintPreview(); }
  const b = e.target.closest("[data-pv]");
  if (!b || !state.target) return;
  const c = state.target, a = b.dataset.pv;
  if (a === "reload") { const f = $("#pvStage iframe"); if (f) f.src = f.dataset.src; }
  else if (a === "ext") { const u = state.previewUrl[c.cwd] || state.preview?.url; if (u) window.open(u, "_blank"); }
  else if (a === "logs") { const st = await api(`/api/convos/${c.id}/preview`); $("#pvStage").innerHTML = `<div class="pv-empty left"><p>Dev server log</p><pre class="tall">${esc(st.log || "(empty)")}</pre></div>`; }
  else { state.preview = await api(`/api/convos/${c.id}/preview`, { method: "POST", body: { action: a } }); paintPreview(true); }
});
function reloadPreviewSoon() { setTimeout(() => { const f = $("#pvStage iframe"); if (f && state.tab === "preview") f.src = f.dataset.src; }, 900); }

// ---------- Changes ----------
async function refreshChanges(countOnly) {
  const c = state.target; if (!c) return;
  const d = await api(`/api/convos/${c.id}/changes`).catch((e) => ({ error: e.message, files: [] }));
  if (state.target?.id !== c.id) return;
  state.changes = d;
  $("#chgCount").textContent = d.files?.length ? String(d.files.length) : "";
  if (countOnly || state.tab !== "changes") return;
  const el = $("#chg"); if (!el) return;
  if (d.noGit) { el.innerHTML = `<div class="pv-empty">${icon("git-branch")}<p>Not a git repo.</p><small>Claude diffs against git, so run <span class="mono">git init</span> in this folder to see changes here.</small></div>`; return paintIcons(); }
  if (d.error) { el.innerHTML = `<div class="errline">${icon("circle-alert")}<span>${esc(d.error)}</span></div>`; return paintIcons(); }
  // Lockfiles, build output and minified bundles are noise: they go in a quiet group at the end.
  const NOISE = /(^|\/)(pnpm-lock\.yaml|package-lock\.json|yarn\.lock|bun\.lockb|Cargo\.lock|poetry\.lock|uv\.lock|next-env\.d\.ts|tsconfig\.tsbuildinfo)$|(^|\/)(\.next|dist|build|out|node_modules|\.turbo|coverage)\/|\.min\.(js|css)$|\.map$/;
  const noise = d.files.filter((f) => NOISE.test(f.file));
  const real = d.files.filter((f) => !NOISE.test(f.file));
  const mine = real.filter((f) => f.byAgent), other = real.filter((f) => !f.byAgent);
  // Files as tiles; click one to read its diff, arrows to step through.
  const all = [...mine, ...other, ...noise];
  if (state.openFile && !all.some((f) => f.file === state.openFile)) state.openFile = null;
  const head = `<div class="chg-h"><div><b>${d.files.length} file${d.files.length === 1 ? "" : "s"}</b> <span class="a">+${d.add}</span> <span class="d">−${d.del}</span>
      <small>${d.dir ? `in <span class="mono">${esc(base(d.dir))}</span>, where the agent is working` : d.isolated ? `isolated on <span class="mono">${esc(d.branch)}</span> · your folder is untouched` : "since this session started, in your folder"}</small></div>
      ${d.isolated && d.files.length && !c.crewId ? `<div class="acts"><button class="btn ghost sm" data-chg="discard">${icon("undo-2")}Discard</button><button class="btn sm" data-chg="apply">${icon("check")}Apply to folder</button></div>` : ""}</div>`;
  if (state.openFile) {
    const i = all.findIndex((f) => f.file === state.openFile), f = all[i];
    el.innerHTML = head + `<div class="fview"><div class="fv-bar"><button class="btn ghost sm" data-tile-back>${icon("layout-grid")}All files</button>
      <span class="fs ${f.status}">${f.status}</span><span class="fn mono">${esc(f.file)}</span><span class="n"><b class="a">+${f.add}</b> <b class="d">−${f.del}</b></span>
      <span class="fv-nav"><button class="ib" data-tile-step="-1" ${i === 0 ? "disabled" : ""} title="Previous file">${icon("chevron-left")}</button><small>${i + 1} / ${all.length}</small><button class="ib" data-tile-step="1" ${i === all.length - 1 ? "disabled" : ""} title="Next file">${icon("chevron-right")}</button></span></div>
      ${patchHtml(f.patch)}</div>`;
  } else {
    const tile = (f) => {
      const parts = f.file.split("/"), name = parts.pop(), dir = parts.join("/");
      const tot = Math.max(1, f.add + f.del);
      return `<button class="tile ${f.status}" data-tile="${esc(f.file)}" title="${esc(f.file)}"><span class="fs ${f.status}">${f.status}</span>
        <b>${esc(name)}</b><small>${esc(dir || "/")}</small>
        <span class="tn"><b class="a">+${f.add}</b> <b class="d">−${f.del}</b></span>
        <span class="tbar"><i class="a" style="width:${(f.add / tot) * 100}%"></i><i class="d" style="width:${(f.del / tot) * 100}%"></i></span></button>`;
    };
    el.innerHTML = head + (d.files.length ? "" : `<div class="pv-empty">${icon("file-check")}<p>No changes yet.</p><small>Edits show up here live as the agent makes them.</small></div>`)
      + (mine.length ? `<div class="tiles">${mine.map(tile).join("")}</div>` : "")
      + (other.length ? `<div class="tiles-h">${other.length} other changed file${other.length === 1 ? "" : "s"} in the folder <small>not edited by this agent, maybe you or another session</small></div><div class="tiles dim">${other.map(tile).join("")}</div>` : "")
      + (noise.length ? `<div class="tiles-h">${noise.length} generated file${noise.length === 1 ? "" : "s"} <small>lockfiles and build output, usually nothing to read</small></div><div class="tiles dim">${noise.map(tile).join("")}</div>` : "");
  }
  el.onclick = (e) => {
    const t = e.target.closest("[data-tile]"); if (t) { state.openFile = t.dataset.tile; refreshChanges(); return; }
    if (e.target.closest("[data-tile-back]")) { state.openFile = null; refreshChanges(); return; }
    const st = e.target.closest("[data-tile-step]"); if (st) { const i = all.findIndex((f) => f.file === state.openFile) + +st.dataset.tileStep; if (all[i]) { state.openFile = all[i].file; refreshChanges(); } }
  };
  paintIcons();
}
function patchHtml(p) {
  if (!p) return `<div class="patch muted">(no textual diff)</div>`;
  const lines = p.split("\n").slice(0, 1500);
  let o = 0, n = 0;
  return `<div class="patch">${lines.map((l) => {
    const h = /^@@ -(\d+)(?:,\d+)? \+(\d+)/.exec(l);
    if (h) { o = +h[1]; n = +h[2]; return `<div class="hh">${esc(l)}</div>`; }
    if (l.startsWith("\\")) return "";
    if (l[0] === "+") return `<div class="a"><i></i><i>${n++}</i><span>${esc(l.slice(1))}</span></div>`;
    if (l[0] === "-") return `<div class="d"><i>${o++}</i><i></i><span>${esc(l.slice(1))}</span></div>`;
    return `<div><i>${o++}</i><i>${n++}</i><span>${esc(l.slice(1))}</span></div>`;
  }).join("")}</div>`;
}
$("#pane").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-chg]"); if (!b || !state.target) return;
  b.disabled = true;
  try {
    if (b.dataset.chg === "apply") { await api(`/api/convos/${state.target.id}/apply`, { method: "POST" }); toast("Applied to your folder as uncommitted changes.", "ok"); }
    if (b.dataset.chg === "discard") { if (!confirmInline(b)) { b.disabled = false; return; } await api(`/api/convos/${state.target.id}/discard`, { method: "POST" }); refreshChanges(); }
  } catch (err) { toast(err.data?.error || err.message, "err"); }
  b.disabled = false;
});

// ---------- Tests ----------
async function refreshTests(full) {
  const c = state.target; if (!c) return;
  const [checks, proj] = await Promise.all([api(`/api/convos/${c.id}/checks`).catch(() => []), full || !state.proj ? api(`/api/project?dir=${encodeURIComponent(c.baseDir || c.cwd)}`).catch(() => null) : state.proj]);
  if (state.target?.id !== c.id) return;
  state.checks = checks; state.proj = proj;
  const latest = checks[0];
  $("#testBadge").textContent = latest?.verdict ? (latest.verdict.verdict === "pass" ? "✓" : "!") : latest?.running ? "…" : "";
  const el = $("#tests"); if (!el || state.tab !== "tests") return;
  const keepFocus = $("#focus")?.value || "";
  el.innerHTML = `<div class="t-run">
      <div class="t-h"><div><b>Test this change in a real browser</b><small>A tester agent reads the diff, picks scenarios that could break, drives muted headless Chrome through them for each persona and viewport, and screenshots everything.</small></div></div>
      <div class="t-go"><input id="focus" placeholder="Optional: what to focus on (e.g. the save flow on mobile)" value="${esc(keepFocus)}"><button class="btn" id="runTest" ${checks.some((x) => x.running) ? "disabled" : ""}>${icon("flask-conical")}Test it</button></div>
      <details class="personas" ${proj && proj.personas.length <= 1 && !checks.length ? "open" : ""}><summary>${icon("users")}Personas and situations <small>${proj ? proj.personas.length : 0} for ${esc(base(c.baseDir || c.cwd))}</small></summary>
        <div class="pp" id="pp">${(proj?.personas || []).map((p, i) => personaRow(p, i)).join("")}</div>
        <button class="linkbtn" id="addP">${icon("plus")}Add persona</button>
        <label class="field"><span>Notes for the tester <small>logins, test accounts, seed data, pages that matter, things never to click</small></span><textarea id="pnotes" rows="3">${esc(proj?.notes || "")}</textarea></label>
        <div class="acts"><button class="btn ghost sm" id="saveP">Save</button></div>
      </details>
    </div>
    <div class="t-list">${checks.map(checkHtml).join("") || `<div class="pv-empty">${icon("flask-conical")}<p>No test runs yet.</p><small>Runs use the ${esc(MODEL_NAMES[state.settings.testModel] || "Sonnet")} tester on your plan, about one agent turn each.</small></div>`}</div>`;
  paintIcons();
  $("#runTest").onclick = async () => {
    $("#runTest").disabled = true;
    try { await api(`/api/convos/${c.id}/checks`, { method: "POST", body: { focus: $("#focus").value.trim() } }); $("#focus").value = ""; refreshTests(); } catch (e) { toast(e.message, "err"); $("#runTest").disabled = false; }
  };
  $("#addP").onclick = () => { const pp = $("#pp"); pp.insertAdjacentHTML("beforeend", personaRow({ name: "", how: "" }, pp.children.length)); paintIcons(); pp.lastElementChild.querySelector("input").focus(); };
  $("#pp").onclick = (e) => { const x = e.target.closest("[data-rmp]"); if (x) x.closest(".prow").remove(); };
  $("#saveP").onclick = async () => {
    const personas = $$(".prow").map((r) => ({ name: r.querySelector("input").value.trim(), how: r.querySelector("textarea").value.trim() })).filter((p) => p.name);
    state.proj = await api(`/api/project?dir=${encodeURIComponent(c.baseDir || c.cwd)}`, { method: "PUT", body: { personas, notes: $("#pnotes").value } });
    toast("Saved for this project.", "ok");
  };
  clearTimeout(state._testPoll);
  if (checks.some((x) => x.running || x.status === "booting")) state._testPoll = setTimeout(() => { if (state.tab === "tests" && state.target?.id === c.id) refreshTests(); }, 2500);
}
const personaRow = (p, i) => `<div class="prow"><input placeholder="Name, e.g. Free user" value="${esc(p.name)}"><textarea rows="2" placeholder="How to be this person: login, plan, data they have">${esc(p.how)}</textarea><button class="iconbtn" data-rmp aria-label="Remove">${icon("x")}</button></div>`;
function checkHtml(x) {
  const shots = x.log.filter((l) => l.type === "shot"), steps = x.log.filter((l) => l.type === "step");
  const v = x.verdict?.verdict;
  const badge = x.running || x.status === "booting" ? `<span class="vb run"><i class="live"></i>${x.status === "booting" ? "Starting app" : "Testing"}</span>` : v ? `<span class="vb ${v}">${{ pass: "Passed", fail: "Failed", partial: "Some failed" }[v] || v}</span>` : `<span class="vb">No verdict</span>`;
  return `<div class="check">
    <div class="ck-h">${badge}<b>${esc(x.focus || "Full check")}</b><small>${ago(x.createdAt)}${x.url ? ` · ${esc(x.url)}` : ""}</small>${x.testerId ? `<a href="/c/${x.testerId}" data-open="${x.testerId}" class="linkbtn">${icon("scroll-text")}Transcript</a>` : ""}</div>
    ${!x.running && steps.some((s) => !s.pass) ? `<button class="btn sm fixit" data-fix="${x.id}">${icon("wrench")}Send failures to the agent</button>` : ""}
    ${x.verdict?.summary ? `<p class="ck-sum">${esc(x.verdict.summary)}</p>` : ""}
    ${steps.length ? `<div class="steps">${steps.map((s) => `<div class="stp ${s.pass ? "ok" : "bad"}">${icon(s.pass ? "circle-check" : "circle-x")}<div><b>${esc(s.scenario)}</b>${s.persona || s.viewport ? `<small>${esc([s.persona, s.viewport].filter(Boolean).join(" · "))}</small>` : ""}${s.notes ? `<p>${esc(s.notes)}</p>` : ""}</div></div>`).join("")}</div>` : ""}
    ${shots.length ? `<div class="shots">${shots.map((s) => `<figure data-shot="./checks/${x.id}/${esc(s.file)}" data-cap="${esc([s.scenario, s.caption, s.persona, s.viewport].filter(Boolean).join(" · "))}"><img loading="lazy" src="./checks/${x.id}/${esc(s.file)}" alt=""><figcaption>${esc(s.caption)}<small>${esc([s.persona, s.viewport].filter(Boolean).join(" · "))}</small></figcaption></figure>`).join("")}</div>` : ""}
    ${!x.running && !steps.length && x.testerReport ? `<div class="prose small">${md(x.testerReport)}</div>` : ""}
  </div>`;
}
$("#pane").addEventListener("click", (e) => {
  const f = e.target.closest("[data-shot]");
  if (f) { const lb = $("#lightbox"); lb.querySelector("img").src = f.dataset.shot; lb.querySelector("p").textContent = f.dataset.cap; lb.showModal(); return; }
  const o = e.target.closest("[data-open]"); if (o) { e.preventDefault(); go(o.dataset.open); }
});
$("#lightbox").addEventListener("click", () => $("#lightbox").close());
// Close the loop: failed scenarios go back to the coding agent as its next message
$("#pane").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-fix]"); if (!b || !state.target) return;
  const x = (state.checks || []).find((c) => c.id === b.dataset.fix); if (!x) return;
  const fails = x.log.filter((l) => l.type === "step" && !l.pass);
  const text = `The tester ran your change in a real browser and these scenarios failed:\n\n${fails.map((f) => `- ${f.scenario}${f.persona || f.viewport ? ` (${[f.persona, f.viewport].filter(Boolean).join(", ")})` : ""}: ${f.notes || "failed"}`).join("\n")}\n\nTester's report:\n${x.testerReport.slice(-1500)}\n\nFix them.`;
  b.disabled = true;
  try {
    await api(`/api/convos/${state.target.id}/send`, { method: "POST", body: { text } });
    toast("Sent to the agent. Hit Test it again when it's done.", "ok");
    if (state.current?.id === state.target.id) go(state.target.id, false);
  } catch (err) { toast(err.message, "err"); b.disabled = false; }
});

// ---------------- settings ----------------
const dlg = $("#settings");
$("#settingsBtn").addEventListener("click", () => {
  const f = dlg.querySelector("form"), s = state.settings;
  for (const [k, v] of Object.entries(s)) { const el = f.elements[k]; if (!el) continue; if (el.type === "checkbox") el.checked = !!v; else el.value = v; }
  dlg.showModal();
});
dlg.addEventListener("close", async () => {
  if (dlg.returnValue !== "save") return;
  const f = dlg.querySelector("form"), out = {};
  for (const el of f.elements) if (el.name) out[el.name] = el.type === "checkbox" ? el.checked : el.value;
  state.settings = await api("/api/settings", { method: "PUT", body: out });
  if (!state.current) renderCtl();
});

// ---------------- boot ----------------
(async () => {
  state.settings = await api("/api/settings");
  await loadList();
  loadUsage();
  route(false);
  paintIcons();
})();

// ---------------- theme ----------------
function paintTheme() {
  const dark = document.documentElement.dataset.theme === "dark";
  $("#themeBtn").innerHTML = icon(dark ? "sun" : "moon");
  paintIcons();
}
$("#themeBtn").addEventListener("click", () => {
  const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = localStorage.theme = t;
  paintTheme();
});
paintTheme();
// Esc backs out of a file to the grid (unless you're typing somewhere).
addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || !state.openFile || state.tab !== "changes" || e.target.closest?.("input,textarea,[contenteditable]")) return;
  state.openFile = null; refreshChanges();
});
