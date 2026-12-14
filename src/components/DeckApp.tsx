"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, X, ArrowLeft, ArrowRight, RotateCw, Monitor, Smartphone, Play } from "lucide-react";

/**
 * A clickable replica of Deck on made-up projects. Deck is a desktop app, so there is nothing to embed:
 * this is the same layout (projects left, Claude tabs on top, live preview on the right) running in the page.
 * Every open tab's agent works at the same time; nothing here runs a real terminal.
 */

type PV = { url?: string; page?: string; dark?: boolean };
type Line = { k: "tool" | "out" | "text" | "more" | "user"; t: string; fx?: PV };

const pv = (url: string) => `Bash(curl -s -G "$DECK_PREVIEW/preview" --data-urlencode "url=${url}")`;
const SHOT = 'Bash(curl -s "$DECK_PREVIEW/shot")';

const SCRIPTS: Record<string, Line[]> = {
  "storefront:fix": [
    { k: "user", t: "checkout crashes when the cart is empty" },
    { k: "text", t: "Opening the cart in the preview to see it first." },
    { k: "tool", t: pv("localhost:3000/cart"), fx: { url: "localhost:3000/cart", page: "cart-broken" } },
    { k: "out", t: "Opened in the preview pane." },
    { k: "tool", t: SHOT },
    { k: "out", t: "TypeError: items.reduce is not a function" },
    { k: "tool", t: 'Grep("calcTotal", src/)' },
    { k: "out", t: "src/cart/total.ts:12: export function calcTotal(items) {" },
    { k: "tool", t: "Edit(src/cart/total.ts)" },
    { k: "out", t: "Return 0 when there are no items.", fx: { page: "cart-fixed" } },
    { k: "tool", t: SHOT },
    { k: "out", t: "Empty cart renders: Subtotal $0.00" },
    { k: "tool", t: "Bash(pnpm test cart)" },
    { k: "out", t: "✓ 14 passed" },
    { k: "tool", t: "Bash(git add src/cart/total.ts src/cart/total.test.ts && git commit -m \"Empty cart total\" && git push)" },
    { k: "out", t: "Another tab is editing src/theme/, so only my two files went in." },
    { k: "text", t: "Fixed, tested and pushed. The cart in the preview is the real page." },
  ],
  "storefront:dark": [
    { k: "user", t: "add a dark mode toggle" },
    { k: "tool", t: "Read(src/theme/tokens.css)" },
    { k: "more", t: "… +64 lines (ctrl+o to expand)" },
    { k: "tool", t: "Edit(src/theme/tokens.css)" },
    { k: "out", t: "Dark palette behind [data-theme=dark]." },
    { k: "tool", t: "Edit(src/components/Nav.tsx)" },
    { k: "out", t: "Moon toggle in the nav, saved to localStorage.", fx: { dark: true } },
    { k: "tool", t: "Bash(npx tsc --noEmit)" },
    { k: "out", t: "No errors." },
    { k: "tool", t: "Bash(git add src/theme/ src/components/Nav.tsx && git commit -m \"Dark mode\" && git push)" },
    { k: "out", t: "Rejected: the other tab pushed first. Rebased and pushed." },
    { k: "text", t: "Dark mode is live in the preview. Only my files were committed." },
  ],
  "trip-planner": [
    { k: "user", t: "map pins drift when you zoom" },
    { k: "tool", t: pv("localhost:5173/trip/lisbon"), fx: { url: "localhost:5173/trip/lisbon", page: "map-drift" } },
    { k: "out", t: "Opened in the preview pane." },
    { k: "tool", t: 'Grep("fitBounds", src/)' },
    { k: "out", t: "src/map/Pins.tsx:41: map.fitBounds(bounds)" },
    { k: "tool", t: "Edit(src/map/Pins.tsx)" },
    { k: "out", t: "Anchor pins to lat/lng instead of pixel offsets.", fx: { page: "map-fixed" } },
    { k: "tool", t: SHOT },
    { k: "out", t: "All 5 pins sit on their spots." },
    { k: "text", t: "Fixed and pushed." },
  ],
  "notes-api": [
    { k: "user", t: "rate limit the notes endpoints" },
    { k: "tool", t: "Read(src/routes/notes.ts)" },
    { k: "more", t: "… +88 lines (ctrl+o to expand)" },
    { k: "tool", t: "Write(src/lib/ratelimit.ts)" },
    { k: "out", t: "30 requests per minute per IP." },
    { k: "tool", t: "Bash(npx tsc --noEmit)" },
    { k: "out", t: "No errors." },
    { k: "tool", t: "Bash(for i in $(seq 31); do curl -so /dev/null -w \"%{http_code} \" localhost:4000/api/notes; done)" },
    { k: "out", t: "200 200 200 … 200 429", fx: { url: "localhost:4000/api/notes", page: "json" } },
    { k: "text", t: "Request 31 gets a 429 with Retry-After. Pushed." },
  ],
};
const PROJECTS = ["storefront", "trip-planner", "notes-api", "dotfiles", "resume", "blog", "ml-notes", "game-jam", "recipes", "budget"];
const VERBS = ["Julienning", "Percolating", "Noodling", "Simmering", "Tinkering", "Pondering", "Whisking", "Clauding"];

type Tab = { id: number; project: string; lines: Line[]; shown: number; seen: boolean; pvReady: boolean; t0: number };

function reply(msg: string): Line[] {
  const word = msg.toLowerCase().match(/[a-z]{4,}/)?.[0] ?? "todo";
  return [
    { k: "user", t: msg },
    { k: "tool", t: `Grep("${word}", src/)` },
    { k: "out", t: "3 matches in 2 files" },
    { k: "tool", t: "Edit(src/app/page.tsx)" },
    { k: "out", t: "Updated.", fx: { page: "reloaded" } },
    { k: "tool", t: "Bash(npx tsc --noEmit)" },
    { k: "out", t: "No errors." },
    { k: "text", t: "Done. (This is a replica, so nothing really ran, but that's the loop: change, check it in the preview, commit only your files.)" },
  ];
}

function Transcript({ tab }: { tab: Tab }) {
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Scroll only the transcript's own scroller. scrollIntoView would also scroll the host page.
    let el = endRef.current?.parentElement ?? null;
    while (el && !/(auto|scroll)/.test(getComputedStyle(el).overflowY)) el = el.parentElement;
    if (el) el.scrollTop = el.scrollHeight;
  }, [tab.shown]);
  const working = tab.shown < tab.lines.length;
  const secs = Math.round(tab.shown * 2.6);
  return (
    <div className="font-mono text-[12px] leading-[1.6] p-4 space-y-1.5">
      {tab.lines.length === 0 && <div className="text-[#9d9d9d]">✻ Welcome to Claude Code. What are we working on?</div>}
      {tab.lines.slice(0, tab.shown).map((l, i) =>
        l.k === "user" ? (
          <div key={i} className="text-[#9d9d9d] bg-[#2a2a2a] px-2 py-1 rounded-sm mt-1">&gt; {l.t}</div>
        ) : l.k === "tool" ? (
          <div key={i} className="text-[#d4d4d4] pt-2 break-all"><span className="text-[#4ec27a]">●</span> {l.t}</div>
        ) : l.k === "text" ? (
          <div key={i} className="text-[#d4d4d4] pt-2"><span className="text-white">●</span> {l.t}</div>
        ) : l.k === "more" ? (
          <div key={i} className="pl-5 text-[#6a6a6a]">{l.t}</div>
        ) : (
          <div key={i} className="pl-3 text-[#b5b5b5]"><span className="text-[#6a6a6a]">└ </span>{l.t}</div>
        ),
      )}
      {working && (
        <div className="pt-2 text-[#e07a5f]">✶ {VERBS[(tab.id + tab.t0) % VERBS.length]}… <span className="text-[#6a6a6a]">({secs}s · ↓ {(tab.shown * 0.4).toFixed(1)}k tokens)</span></div>
      )}
      <div ref={endRef} />
    </div>
  );
}

/** The made-up app each project serves, as the preview pane would show it. */
function Page({ p }: { p: PV }) {
  if (!p.page) return null;
  if (p.page === "json") {
    return (
      <pre className="p-4 font-mono text-[12px] leading-relaxed text-[#222] bg-white h-full">{`HTTP/1.1 429 Too Many Requests
retry-after: 41
x-ratelimit-limit: 30
x-ratelimit-remaining: 0

{ "error": "rate_limited", "retryAfter": 41 }`}</pre>
    );
  }
  if (p.page.startsWith("map")) {
    const drift = p.page === "map-drift";
    const spots = [[22, 30], [48, 22], [64, 52], [36, 66], [78, 34]];
    return (
      <div className="h-full flex flex-col bg-white text-[#222]">
        <div className="px-4 py-2.5 border-b text-[13px] font-semibold">Lisbon · 3 days</div>
        <div className="relative flex-1 m-3 rounded-lg overflow-hidden" style={{ background: "linear-gradient(135deg,#dfeee0,#cfe3f2)" }}>
          <div className="absolute inset-0" style={{ backgroundImage: "linear-gradient(#ffffff88 1px,transparent 1px),linear-gradient(90deg,#ffffff88 1px,transparent 1px)", backgroundSize: "28px 28px" }} />
          {spots.map(([x, y], i) => (
            <div key={i}>
              <div className="absolute w-2.5 h-2.5 rounded-full bg-[#1f6feb] opacity-40" style={{ left: `${x}%`, top: `${y}%` }} />
              <div className="absolute text-[18px] transition-all duration-700" style={{ left: `calc(${x + (drift ? 9 - i * 4 : 0)}% - 6px)`, top: `calc(${y + (drift ? 7 + i * 2 : 0)}% - 20px)` }}>📍</div>
            </div>
          ))}
        </div>
        <div className="px-4 pb-3 text-[11px] text-[#666]">{drift ? "Pins off their spots after zooming" : "5 stops · pins anchored"}</div>
      </div>
    );
  }
  // storefront /cart
  const dark = p.dark;
  const c = dark ? { bg: "#111418", fg: "#e8e8e8", mut: "#8b9199", line: "#262b31", card: "#181c21" } : { bg: "#ffffff", fg: "#1b1b1b", mut: "#6b6b6b", line: "#ececec", card: "#fafafa" };
  return (
    <div className="h-full transition-colors duration-500" style={{ background: c.bg, color: c.fg }}>
      <div className="flex items-center justify-between px-4 py-2.5 border-b text-[13px]" style={{ borderColor: c.line }}>
        <b>storefront</b>
        <span className="flex gap-3 items-center" style={{ color: c.mut }}>Shop<span>Cart (0)</span>{dark !== undefined && <span>{dark ? "☾" : "☀"}</span>}</span>
      </div>
      <div className="p-4">
        <div className="text-[18px] font-semibold">Your cart</div>
        {p.page === "cart-broken" ? (
          <div className="mt-3 rounded-md border border-[#f3c1c1] bg-[#fff4f4] p-3 font-mono text-[11.5px] text-[#b42318]">
            <div className="font-semibold">Unhandled Runtime Error</div>
            <div className="mt-1">TypeError: items.reduce is not a function</div>
            <div className="mt-2 text-[#9a5a5a]">src/cart/total.ts (13:16)</div>
          </div>
        ) : (
          <div className="mt-3 rounded-lg border p-4 text-[13px]" style={{ borderColor: c.line, background: c.card }}>
            <div style={{ color: c.mut }}>Your cart is empty.</div>
            <div className="mt-3 flex justify-between font-semibold"><span>Subtotal</span><span>$0.00</span></div>
            <div className="mt-3 rounded-md text-center py-2 text-[12px] font-semibold" style={{ background: dark ? "#e8e8e8" : "#1b1b1b", color: dark ? "#111" : "#fff" }}>Browse products</div>
          </div>
        )}
      </div>
    </div>
  );
}

function Dot({ s, size = 14 }: { s: "working" | "done" | null; size?: number }) {
  if (s === "working") return <span className="rounded-full flex-none animate-spin" style={{ width: size - 4, height: size - 4, border: "2px solid #ffb000", borderRightColor: "transparent" }} />;
  if (s === "done") return <span className="rounded-full flex-none grid place-items-center bg-[#2f81f7] text-white text-[9px] font-bold" style={{ width: size, height: size }}>✓</span>;
  return null;
}

const tab = (id: number, project: string, key?: string, shown = 0): Tab => ({
  id, project, lines: key ? SCRIPTS[key] : [], shown, seen: false, pvReady: false, t0: id * 3,
});

// The demo opens mid-action: three agents already working, the first one has the broken cart up in the preview.
const START: [string, string, number][] = [["storefront", "storefront:fix", 4], ["storefront", "storefront:dark", 3], ["trip-planner", "trip-planner", 2]];
const startTabs = () => START.map(([p, k, n], i) => tab(i + 1, p, k, n));
const startPvs = (): Record<string, PV> => ({
  storefront: { url: "localhost:3000/cart", page: "cart-broken" },
  "trip-planner": { url: "localhost:5173/trip/lisbon", page: "map-drift" },
});

export default function DeckApp({ height = 560 }: { height?: number }) {
  const nextId = useRef(START.length + 1);
  const make = (project: string, key?: string): Tab => tab(nextId.current++, project, key);
  const [tabs, setTabs] = useState<Tab[]>(startTabs);
  const [active, setActive] = useState(1);
  const [query, setQuery] = useState("");
  const [msg, setMsg] = useState("");
  const [phone, setPhone] = useState(false);
  const [pvs, setPvs] = useState<Record<string, PV>>(startPvs);
  // Only plays while it is actually on screen, and starts over each time it comes into view, so a demo
  // that was preloaded off-screen opens on the action instead of on a finished transcript.
  const root = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let was = false;
    const io = new IntersectionObserver((e) => {
      const v = e.some((x) => x.isIntersecting);
      if (v && !was) {
        nextId.current = START.length + 1;
        setPvs(startPvs());
        setTabs(startTabs());
        setActive(1);
      }
      was = v;
      setVisible(v);
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const activeRef = useRef(active);
  useEffect(() => { activeRef.current = active; }, [active]);

  // Every working tab advances on its own clock, so background agents keep going while you watch another.
  useEffect(() => {
    if (!visible) return;
    const id = setInterval(() => {
      setTabs((ts) => {
        const fx: [string, PV][] = [];
        const next = ts.map((t) => {
          if (t.shown >= t.lines.length || Math.random() < 0.2) return t;
          const line = t.lines[t.shown];
          let pvReady = t.pvReady;
          if (line.fx) { fx.push([t.project, line.fx]); if (t.id !== activeRef.current) pvReady = true; }
          const shown = t.shown + 1;
          return { ...t, shown, pvReady, seen: t.seen || (shown >= t.lines.length && t.id === activeRef.current) };
        });
        if (fx.length) setPvs((all) => { const o = { ...all }; for (const [p, f] of fx) o[p] = { ...o[p], ...f, page: f.page === "reloaded" ? o[p]?.page : f.page ?? o[p]?.page }; return o; });
        return next;
      });
    }, 600);
    return () => clearInterval(id);
  }, [visible]);

  const focus = (id: number) => {
    setActive(id);
    setTabs((ts) => ts.map((t) => (t.id === id && t.shown >= t.lines.length ? { ...t, seen: true, pvReady: false } : t.id === id ? { ...t, pvReady: false } : t)));
  };
  const open = (project: string) => {
    const key = project === "notes-api" && !tabs.some((t) => t.project === "notes-api") ? "notes-api" : undefined;
    const t = make(project, key);
    setTabs((ts) => [...ts, t]);
    setActive(t.id);
  };
  const close = (id: number) => {
    setTabs((ts) => {
      const next = ts.filter((x) => x.id !== id);
      if (active === id && next.length) setActive(next[next.length - 1].id);
      return next;
    });
  };
  const send = () => {
    const m = msg.trim();
    if (!m || !cur) return;
    setMsg("");
    setTabs((ts) => ts.map((t) => (t.id === cur.id ? { ...t, lines: [...t.lines, ...reply(m)], seen: false } : t)));
  };
  const replay = () => {
    nextId.current = START.length + 1;
    setPvs(startPvs());
    setTabs(startTabs());
    setActive(1);
  };

  const cur = tabs.find((t) => t.id === active);
  const status = (t: Tab) => (t.shown < t.lines.length ? "working" : t.lines.length && !t.seen && t.id !== active ? "done" : null);
  const projStatus = (p: string) => {
    const s = tabs.filter((t) => t.project === p).map(status);
    return s.includes("working") ? "working" : s.includes("done") ? "done" : null;
  };
  const count = (p: string) => tabs.filter((t) => t.project === p).length;
  const list = PROJECTS.filter((p) => p.includes(query.toLowerCase())).sort((a, b) => count(b) - count(a));
  const page = cur ? pvs[cur.project] : undefined;
  const busy = cur ? cur.shown < cur.lines.length : false;

  return (
    <div ref={root} className="flex flex-col text-[#cccccc] select-none" style={{ height, background: "#1e1e1e", fontFamily: "'Segoe UI', system-ui, sans-serif" }}>
      <div className="h-7 flex items-center px-3 text-[11.5px] bg-[#1f1f1f] border-b border-[#2b2b2b] flex-shrink-0">
        <b className="mr-2 text-white">Deck</b>
        <span className="text-[#9d9d9d] truncate">C:\Users\you\projects\{cur?.project ?? ""}</span>
        <button onClick={replay} className="ml-auto flex items-center gap-1 text-[#6a6a6a] hover:text-white" title="Restart the demo"><RotateCw size={11} /> replay</button>
      </div>
      <div className="flex flex-1 min-h-0">
        <aside className="w-[150px] flex-none bg-[#181818] border-r border-[#2b2b2b] flex flex-col">
          <div className="px-3 pt-2.5 pb-2 text-[10px] tracking-wider text-[#9d9d9d]">PROJECTS</div>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search…" className="mx-2.5 mb-2 rounded bg-[#313131] border border-[#3c3c3c] px-2 py-1 text-[11.5px] outline-none placeholder:text-[#6a6a6a]" />
          <div className="flex-1 overflow-auto">
            {list.map((p) => (
              <button key={p} onClick={() => open(p)} title="Open a new Claude tab here" className={`w-full flex items-center gap-1.5 pl-3 pr-2 h-6 text-[12px] text-left hover:bg-[#2a2d2e] ${cur?.project === p ? "bg-[#37373d]" : ""}`}>
                <span className="w-3.5 flex justify-center"><Dot s={projStatus(p)} size={12} /></span>
                <span className="truncate flex-1">{p}</span>
                {count(p) > 0 && <span className="px-1.5 rounded-full bg-[#0078d4] text-white text-[10px] leading-4">{count(p)}</span>}
              </button>
            ))}
          </div>
        </aside>
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="flex bg-[#181818] border-b border-[#2b2b2b] overflow-x-auto flex-shrink-0">
            {tabs.map((t) => {
              const s = status(t);
              return (
                <div key={t.id} onClick={() => focus(t.id)}
                  className={`flex items-center gap-1.5 pl-3 pr-1.5 h-8 text-[12px] border-r border-[#2b2b2b] cursor-pointer whitespace-nowrap border-t ${active === t.id ? "bg-[#1f1f1f] text-white border-t-[#0078d4]" : "text-[#9d9d9d] border-t-transparent"} ${s === "done" ? "!bg-[#1c2b44] !text-white font-semibold" : ""}`}
                  style={{ boxShadow: s === "working" ? "inset 0 -2px 0 #ffb000" : s === "done" ? "inset 0 -2px 0 #2f81f7" : undefined }}>
                  <Dot s={s} size={13} />
                  {t.project}
                  {t.pvReady && <span className="text-[#0078d4] text-[9px]">●</span>}
                  <button onClick={(e) => { e.stopPropagation(); close(t.id); }} className="p-0.5 hover:bg-white/10 rounded" aria-label="Close tab"><X size={11} /></button>
                </div>
              );
            })}
            {cur && <button onClick={() => open(cur.project)} className="px-3 text-[#9d9d9d] hover:text-white" title="New Claude tab in the same project"><Plus size={14} /></button>}
          </div>
          <div className="flex-1 overflow-auto select-text">
            {cur ? <Transcript tab={cur} /> : <p className="p-6 text-[12.5px] text-[#6a6a6a]">No tabs open. Click a project on the left.</p>}
          </div>
          {cur && (
            <div className="px-4 pb-2 font-mono text-[12px] flex-shrink-0">
              <form onSubmit={(e) => { e.preventDefault(); send(); }} className="border-t border-b border-[#3a3a3a] py-1.5 flex gap-2">
                <span className="text-[#9d9d9d]">›</span>
                <input value={msg} onChange={(e) => setMsg(e.target.value)} placeholder={busy ? "type to queue a message…" : "ask this agent something…"} className="flex-1 bg-transparent outline-none text-[#d4d4d4] placeholder:text-[#5a5a5a]" />
              </form>
              <div className="pt-1 text-[#e5534b]">⏵⏵ bypass permissions on <span className="text-[#6a6a6a]">(shift+tab to cycle)</span></div>
            </div>
          )}
        </div>
        <div className="w-[36%] flex-none flex flex-col border-l border-[#2b2b2b] bg-[#111]">
          <div className="flex h-[26px] bg-[#181818] border-b border-[#2b2b2b] flex-shrink-0">
            <div className="flex items-center px-2.5 text-[11.5px] bg-[#1f1f1f] text-white border-t border-t-[#0078d4] border-r border-[#2b2b2b] max-w-[160px] truncate">{page?.url ? page.url.split("/").slice(1).join("/") || "home" : "New tab"}</div>
          </div>
          <div className="flex items-center gap-1 h-8 px-1.5 bg-[#181818] border-b border-[#2b2b2b] text-[#9d9d9d] flex-shrink-0">
            <ArrowLeft size={13} className="opacity-40" /><ArrowRight size={13} className="opacity-40" /><RotateCw size={12} className="mx-0.5" />
            <div className="flex-1 min-w-0 h-[22px] px-2.5 rounded-full border border-[#3c3c3c] bg-[#262626] text-[11.5px] leading-[20px] truncate text-[#cccccc]">{page?.url ? `http://${page.url}` : ""}</div>
            <div className="flex rounded-md bg-[#262626] border border-[#3c3c3c] p-[2px] gap-[2px]">
              <button onClick={() => setPhone(false)} className={`px-1.5 h-[18px] rounded ${!phone ? "bg-[#0078d4] text-white" : ""}`} aria-label="PC"><Monitor size={11} /></button>
              <button onClick={() => setPhone(true)} className={`px-1.5 h-[18px] rounded ${phone ? "bg-[#0078d4] text-white" : ""}`} aria-label="Phone"><Smartphone size={11} /></button>
            </div>
          </div>
          <div className={`flex-1 min-h-0 relative ${phone ? "bg-[#111] flex justify-center py-3" : "bg-white"}`}>
            {page?.page ? (
              <div key={`${page.page}${page.dark}`} className={`${phone ? "w-[62%] rounded-xl overflow-hidden shadow-[0_0_0_1px_#333,0_10px_40px_rgba(0,0,0,.6)]" : "absolute inset-0"}`}>
                <Page p={page} />
              </div>
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center bg-[#1e1e1e] text-[#9d9d9d]">
                <div className="text-[15px] text-[#cccccc]">Live preview</div>
                <div className="text-[11.5px] leading-relaxed max-w-[220px]">The app you&apos;re building runs here. Claude opens the page it just changed and screenshots it to check its own work.</div>
                {cur && SCRIPTS_FOR_START[cur.project] && (
                  <button onClick={() => setPvs((a) => ({ ...a, [cur.project]: SCRIPTS_FOR_START[cur.project] }))} className="flex items-center gap-2 px-3.5 py-2 rounded-md bg-[#0078d4] hover:bg-[#1a8ae6] text-white text-[12px]">
                    <Play size={10} fill="white" /> Start <code className="font-mono text-[11px] opacity-90">pnpm dev</code>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** What "Start" shows for a project whose agent hasn't opened a page yet. */
const SCRIPTS_FOR_START: Record<string, PV> = {
  storefront: { url: "localhost:3000/cart", page: "cart-broken" },
  "trip-planner": { url: "localhost:5173/trip/lisbon", page: "map-drift" },
};
