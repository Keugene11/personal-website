// Hearth demo backend, in the browser. Hearth's real frontend talks to this instead of server.mjs:
// fetch("/api/...") and EventSource are answered from fixtures recorded off a real Hearth run, on a clock,
// so a session replays exactly as it happened (text streaming, tool calls, diff, preview, tests).
(() => {
  const F = window.HEARTH_FIXTURES;
  const now = () => performance.now();
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const SC = Object.fromEntries(F.scenarios.map((s) => [s.key, s]));
  let settings = clone(F.settings);

  // ---- virtual sessions: the recorded ones, finished, plus any a visitor starts (replays) ----
  // v = { id, sc, start (ms, -Infinity = finished), map: [[origId, newId]], patch, blank, canned }
  const sessions = [];
  for (const s of F.scenarios) sessions.push({ id: s.id, sc: s, start: -Infinity, map: [], patch: {} });
  let n = 0;
  const elapsed = (v) => (v.start === -Infinity ? Infinity : now() - v.start);
  const running = (v) => !v.blank && (v.canned ? elapsed(v) < v.canned.end : elapsed(v) < v.sc.done);
  const remap = (v, s) => { for (const [a, b] of v.map) s = s.split(a).join(b); return s; };
  const byId = (id) => {
    for (const v of sessions) {
      if (v.id === id) return { v, orig: v.blank || v.canned ? id : v.sc.id };
      for (const [a, b] of v.map) if (b === id) return { v, orig: a };
      if (!v.map.length && v.sc && v.sc.ids.includes(id)) return { v, orig: id };
    }
    return null;
  };
  // the recorded response for a path at the session's point in time
  const at = (v, path) => {
    const list = v.sc.gets[path];
    if (!list) return null;
    const e = elapsed(v);
    let pick = list[0];
    for (const g of list) if (g.dt <= e) pick = g;
    return JSON.parse(remap(v, pick.body));
  };

  // which app version the preview should show (the preview iframe asks)
  window.__demoAppVersion = (app) => {
    const cur = sessions.find((v) => v.id === state.viewing);
    if (cur && cur.blank) return "before";
    const v = (cur && cur.sc && cur.sc.app === app && !cur.canned ? cur : null) ||
      [...sessions].reverse().find((v) => v.sc && v.sc.app === app && !v.blank && !v.canned);
    return v && elapsed(v) < v.sc.done ? "before" : "after";
  };
  const state = { viewing: null };

  // a preloaded demo must never pull keyboard focus (or the page scroll) away from the site around it
  const focus = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function (o) { if (document.hasFocus()) focus.call(this, { ...(o || {}), preventScroll: true }); };

  // in-page routing: the app uses /c/<id> paths; inside the demo they never touch the real URL bar
  // Opens on an empty new chat (?mode=code for an empty Code screen); ?c=<id> opens a recorded session.
  let path = "/", startMode = "chat";
  try {
    const q = new URLSearchParams(location.search);
    if (q.get("c")) path = "/c/" + q.get("c");
    if (q.get("mode") === "code") startMode = "code";
  } catch {}
  window.__demoPath = () => path;
  const push = history.pushState.bind(history);
  history.pushState = (s, t, u) => { if (typeof u === "string" && /^\/(c|crew)\//.test(u) || u === "/") { path = u; return; } push(s, t, u); };
  try { localStorage.mode = /^\/c\//.test(path) ? (F.scenarios.find((s) => "/c/" + s.id === path) || {}).mode || startMode : startMode; } catch {}

  // ---- event streams ----
  const busListeners = new Set();
  const streamListeners = new Map(); // convo id -> Set
  class FakeES {
    constructor(url) {
      this.url = String(url); this.readyState = 1; this.onmessage = null; this.onerror = null; this._l = [];
      setTimeout(() => this._open(), 0);
    }
    addEventListener(t, fn) { if (t === "message") this._l.push(fn); }
    removeEventListener() {}
    close() { this.readyState = 2; busListeners.delete(this); for (const s of streamListeners.values()) s.delete(this); }
    _send(d) { if (this.readyState === 2) return; const e = { data: JSON.stringify(d) }; this.onmessage?.(e); this._l.forEach((f) => f(e)); }
    _open() {
      if (this.url.endsWith("/api/events")) {
        busListeners.add(this);
        this._send({ t: "hello", running: sessions.filter(running).map((v) => v.id) });
        return;
      }
      const m = /\/api\/convos\/([\w-]+)\/stream$/.exec(this.url);
      if (!m) return;
      const id = m[1], hit = byId(id);
      if (!hit || !running(hit.v)) { this._send({ t: "idle" }); return; }
      const { v, orig } = hit, e = elapsed(v);
      this._send({ t: "reset" });
      const evs = v.canned ? v.canned.stream : (v.sc.streams[orig] || []);
      for (const x of evs) if (x.dt <= e) this._send(v.canned ? x.d : JSON.parse(remap(v, JSON.stringify(x.d))));
      if (!streamListeners.has(id)) streamListeners.set(id, new Set());
      streamListeners.get(id).add(this);
    }
  }
  window.EventSource = FakeES;
  const emitBus = (d) => busListeners.forEach((l) => l._send(d));
  const emitStream = (id, d) => streamListeners.get(id)?.forEach((l) => l._send(d));

  // start replaying a scenario as session v
  function play(v) {
    v.start = now();
    const sc = v.sc;
    const timers = [];
    for (const x of sc.bus) if (x.dt >= 0) timers.push(setTimeout(() => emitBus(JSON.parse(remap(v, JSON.stringify(x.d)))), x.dt));
    for (const [orig, evs] of Object.entries(sc.streams)) {
      const id = remap(v, orig);
      for (const x of evs) timers.push(setTimeout(() => emitStream(id, JSON.parse(remap(v, JSON.stringify(x.d)))), x.dt));
    }
  }

  // a prompt we have no recording for: say so, in Hearth's own voice and format
  const CANNED = "This is a replay demo. Hearth runs Claude on my own Claude plan, so it can't run new prompts for visitors here.\n\nPick one of the suggested prompts instead: each one replays a real session exactly as it happened, with the tool calls, the diff, the live preview and (for the pomodoro timer) the tester agent.";
  function playCanned(v, text) {
    v.start = now();
    const stream = [{ dt: 0, d: { t: "block", kind: "text" } }];
    const words = CANNED.split(/(?<= )/);
    words.forEach((w, i) => stream.push({ dt: 300 + i * 28, d: { t: "text", d: w } }));
    const end = 300 + words.length * 28 + 100;
    const meta = { ms: end, turns: 1, model: v.patch.model || "sonnet" };
    stream.push({ dt: end, d: { t: "done", meta } });
    v.canned = { text, stream, end, meta };
    emitBus({ t: "run", id: v.id, crewId: null, ev: { t: "start" } });
    for (const x of stream) setTimeout(() => emitStream(v.id, x.d), x.dt);
    setTimeout(() => emitBus({ t: "run", id: v.id, crewId: null, ev: { t: "done" } }), end + 10);
  }

  const blankConvo = (v) => ({
    id: v.id, mode: v.mode, title: v.mode === "chat" ? "New chat" : "New session", cwd: v.cwd || null, baseDir: v.cwd || undefined,
    model: v.patch.model || (v.mode === "chat" ? settings.chatModel : settings.codeModel), effort: settings.effort, permission: settings.permission, web: settings.web,
    sessionId: null, messages: [], createdAt: v.created, running: false, appDir: v.cwd || null, ...v.patch,
  });
  function convoOf(v) {
    if (v.blank) return blankConvo(v);
    if (v.canned) {
      const done = !running(v);
      const e = elapsed(v);
      const text = done ? CANNED : v.canned.stream.filter((x) => x.dt <= e && x.d.t === "text").map((x) => x.d.d).join("");
      return { ...blankConvo(v), title: v.canned.text.slice(0, 60), running: !done, runStartedAt: Date.now() - e,
        messages: [{ role: "user", text: v.canned.text, images: [] }, { role: "assistant", blocks: [{ type: "text", text }], ...(done ? { meta: v.canned.meta } : {}), running: !done }] };
    }
    const c = at(v, "/api/convos/" + v.sc.id);
    if (running(v)) { c.running = true; c.runStartedAt = Date.now() - elapsed(v); }
    return { ...c, ...v.patch };
  }
  function listEntry(v) {
    const c = convoOf(v);
    return { id: v.id, mode: c.mode, title: c.title, cwd: c.cwd, model: c.model, updatedAt: v.start === -Infinity ? c.updatedAt : Date.now(), isolated: false, running: running(v) };
  }

  // ---- fetch ----
  const realFetch = window.fetch.bind(window);
  const ok = (body, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));
  const pick = (text, mode) => F.scenarios.find((s) => s.mode === mode && s.prompt.trim().toLowerCase() === String(text).trim().toLowerCase());
  window.fetch = async (input, opts = {}) => {
    const url = new URL(typeof input === "string" ? input : input.url, location.href);
    if (!url.pathname.includes("/api/")) return realFetch(input, opts);
    const p = url.pathname.slice(url.pathname.indexOf("/api/"));
    const method = (opts.method || "GET").toUpperCase();
    const body = opts.body ? JSON.parse(opts.body) : {};
    await new Promise((r) => setTimeout(r, 40));

    if (p === "/api/settings") { if (method === "PUT") settings = { ...settings, ...body }; return ok(settings); }
    if (p === "/api/usage") return ok(F.usage);
    if (p === "/api/crews") return ok([]);
    if (p === "/api/projects") { const dirs = F.scenarios.filter((s) => s.route).map((s) => s.route.dir); return ok({ recent: dirs, dirs }); }
    if (p.startsWith("/api/crews") && method !== "GET") return ok({ error: "Crews aren't part of this replay demo. Try One agent." }, 400);
    if (p === "/api/project") return ok(F.project || { personas: [], notes: "" });
    if (p === "/api/watch" || p === "/api/reveal") return ok({ ok: true });
    if (p === "/api/route") {
      const s = pick(body.text, "code") || F.scenarios.find((s) => s.mode === "code");
      return ok(s.route);
    }
    if (p === "/api/convos" && method === "GET") {
      const order = sessions.slice().reverse();
      const replayed = new Set(sessions.filter((v) => v.map.length).map((v) => v.sc));
      return ok(order.filter((v) => (!v.blank || v.touched) && !(v.start === -Infinity && !v.map.length && replayed.has(v.sc))).map(listEntry));
    }
    if (p === "/api/convos" && method === "POST") {
      const v = { id: "demo-" + (++n) + "-" + Math.random().toString(36).slice(2, 8), blank: true, mode: body.mode === "code" ? "code" : "chat", cwd: body.cwd || null, created: Date.now(), start: -Infinity, map: [], patch: {} };
      sessions.push(v);
      return ok(blankConvo(v));
    }
    let m = /^\/api\/convos\/([\w-]+)(\/\w+)?$/.exec(p);
    if (m) {
      const [, id, sub = ""] = m;
      const hit = byId(id);
      if (!hit) return ok({ error: "not found" }, 404);
      const { v, orig } = hit;
      if (!sub && method === "DELETE") { sessions.splice(sessions.indexOf(v), 1); return ok({ ok: true }); }
      if (!sub && method === "PATCH") { Object.assign(v.patch, body); return ok(convoOf(v)); }
      if (sub === "/send") {
        if (running(v)) return ok({ error: "Still answering." }, 409);
        if (!v.blank) { const fresh = { id: "demo-" + (++n), blank: true, mode: v.mode || v.sc.mode, created: Date.now(), start: -Infinity, map: [], patch: {} }; sessions.push(fresh); playCanned(fresh, body.text); fresh.blank = false; return ok({ ok: true }); }
        const s = pick(body.text, v.mode);
        v.blank = false; v.touched = true;
        if (!s) { playCanned(v, body.text); return ok({ ok: true }); }
        v.sc = s;
        v.map = s.ids.map((o, i) => [o, i === 0 ? v.id : `${o.slice(0, 8)}-r${n}`]);
        play(v);
        return ok({ ok: true });
      }
      if (sub === "/stop") return ok({ ok: true });
      if (v.blank || v.canned) {
        if (!sub) return ok(convoOf(v));
        if (sub === "/changes") return ok({ root: v.cwd, files: [] });
        if (sub === "/checks") return ok([]);
        if (sub === "/preview") { state.viewing = v.id; const sc = F.scenarios.find((s) => s.route && s.route.dir === v.cwd); const g = sc && sc.gets[`/api/convos/${sc.id}/preview`]; return ok(g ? { ...JSON.parse(g[0].body), key: v.cwd } : { key: v.cwd, state: "stopped" }); }
        return ok({});
      }
      state.viewing = v.id;
      if (!sub && method === "GET" && orig === v.sc.id) return ok(convoOf(v));
      if (sub === "/checks" && method === "POST") return ok((at(v, `/api/convos/${orig}/checks`) || [])[0] || {});
      if (sub === "/apply" || sub === "/discard") return ok({ ok: true });
      const r = at(v, `/api/convos/${orig}${sub}`);
      return r ? ok(r) : ok(sub === "/checks" ? [] : {});
    }
    m = /^\/api\/checks\/([\w-]+)$/.exec(p);
    if (m) { const hit = byId(m[1]) || sessions.map((v) => ({ v, orig: m[1] })).find((x) => x.v.sc && x.v.sc.gets[p]); if (hit) { const r = at(hit.v, p); if (r) return ok(r); } return ok({ error: "not found" }, 404); }
    return ok({});
  };

  // ---- suggested prompts on an empty session (the only prompts the demo can replay) ----
  const chips = () => {
    const host = document.querySelector(".hello");
    if (!host || host.querySelector(".demo-chips") || document.querySelector(".user")) return;
    const mode = (localStorage.mode || "chat") === "code" ? "code" : "chat";
    const list = F.scenarios.filter((s) => s.mode === mode);
    if (!list.length) return;
    const box = document.createElement("div");
    box.className = "demo-chips";
    box.innerHTML = `<p>Replay a real session:</p>` + list.map((s, i) => `<button data-i="${i}">${s.prompt.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c])}</button>`).join("");
    box.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      const input = document.getElementById("input");
      input.value = list[+b.dataset.i].prompt; input.dispatchEvent(new Event("input"));
      document.getElementById("send").click();
    });
    host.appendChild(box);
  };
  new MutationObserver(chips).observe(document.documentElement, { childList: true, subtree: true });
  const css = document.createElement("style");
  css.textContent = `.demo-chips{display:flex;flex-direction:column;gap:8px;margin-top:22px;max-width:560px;margin-inline:auto;text-align:left}
.demo-chips p{font-size:13px;color:var(--muted);margin:0 0 2px}
.demo-chips button{font:inherit;font-size:14px;text-align:left;color:var(--ink);background:var(--oat);border:1px solid var(--line);border-radius:12px;padding:10px 14px;cursor:pointer;line-height:1.4}
.demo-chips button:hover{border-color:var(--ink-3)}`;
  document.head.appendChild(css);
})();
