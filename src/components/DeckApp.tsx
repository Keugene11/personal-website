"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, X, ArrowLeft, ArrowRight, RotateCw, Monitor, Smartphone, Play, PanelLeft } from "lucide-react";

/**
 * A clickable replica of Deck on made-up projects. Deck is a desktop app, so there is nothing to embed:
 * this is the same layout (projects left, Claude tabs on top, live preview on the right) running in the page.
 * Every open tab's agent works at the same time; nothing here runs a real terminal.
 */

type PV = { url?: string; page?: string; flag?: boolean };
type Line = { k: "tool" | "out" | "text" | "more" | "user"; t: string; fx?: PV };

const pv = (url: string) => `Bash(curl -s -G "$DECK_PREVIEW/preview" --data-urlencode "url=${url}")`;
const SHOT = 'Bash(curl -s "$DECK_PREVIEW/shot")';

const SCRIPTS: Record<string, Line[]> = {
  "understudy:perf": [
    { k: "user", t: "the applications page takes ~4s to load for heavy users. find out why and fix it" },
    { k: "text", t: "Opening it in the preview to time it first." },
    { k: "tool", t: pv("localhost:3000/applications"), fx: { url: "localhost:3000/applications", page: "apps-slow" } },
    { k: "out", t: "Opened in the preview pane. List rendered after 4.1s." },
    { k: "tool", t: 'Bash(psql "$DATABASE_URL" -c "EXPLAIN ANALYZE SELECT id, company, role, status FROM applications WHERE user_id = 812 ORDER BY created_at DESC LIMIT 50")' },
    { k: "out", t: "Seq Scan on applications (rows=212,480) · Sort: top-N heapsort · Execution Time: 3,912.4 ms" },
    { k: "text", t: "It reads all 212k rows to return 50. There's no index on (user_id, created_at)." },
    { k: "tool", t: "Write(db/migrations/0042_applications_user_created_idx.sql)" },
    { k: "out", t: "CREATE INDEX CONCURRENTLY applications_user_created_idx ON applications (user_id, created_at DESC);" },
    { k: "tool", t: "Bash(pnpm db:migrate)" },
    { k: "out", t: "Applied 0042_applications_user_created_idx in 6.8s (no table lock)" },
    { k: "tool", t: 'Bash(psql "$DATABASE_URL" -c "EXPLAIN ANALYZE …same query…")' },
    { k: "out", t: "Index Scan using applications_user_created_idx (rows=50) · Execution Time: 0.41 ms" },
    { k: "tool", t: SHOT, fx: { page: "apps-fast" } },
    { k: "out", t: "List renders in 180ms." },
    { k: "tool", t: 'Bash(git add db/migrations/0042_applications_user_created_idx.sql && git commit -m "Index applications by user and date" && git push)' },
    { k: "out", t: "The other tab has uncommitted changes in src/app/applications/, so only the migration went in." },
    { k: "text", t: "4.1s → 180ms. The query now reads 50 rows from the index instead of scanning 212k." },
  ],
  "understudy:export": [
    { k: "user", t: "add a CSV export to the applications page: company, role, status, applied date, job link" },
    { k: "tool", t: "Read(src/app/applications/page.tsx)" },
    { k: "more", t: "… +142 lines (ctrl+o to expand)" },
    { k: "tool", t: "Write(src/app/api/applications/export/route.ts)" },
    { k: "out", t: "Streams rows as CSV, 1,000 at a time, scoped to the signed-in user." },
    { k: "tool", t: "Edit(src/app/applications/page.tsx)" },
    { k: "out", t: "Export CSV button in the toolbar.", fx: { flag: true } },
    { k: "tool", t: "Bash(curl -s -b .dev-cookie localhost:3000/api/applications/export | head -3)" },
    { k: "out", t: "company,role,status,applied_at,url · Ramp,Software Engineer,Submitted,2026-12-15,https://… · Notion,Product Engineer,Interview,2026-12-14,https://…" },
    { k: "tool", t: "Bash(npx tsc --noEmit && pnpm test applications)" },
    { k: "out", t: "No errors. ✓ 23 passed" },
    { k: "tool", t: 'Bash(git add src/app/api/applications/export/ src/app/applications/page.tsx && git commit -m "CSV export" && git push)' },
    { k: "out", t: "Rejected: the other tab pushed first. Rebased onto it and pushed." },
    { k: "text", t: "Export is live in the preview. Another user's rows can't leak: the query filters on the session's user id." },
  ],
  latch: [
    { k: "user", t: "a grant that only allows jobs/** can still reach /admin. check the URL policy" },
    { k: "tool", t: 'Bash(curl -s -o /dev/null -w "%{http_code}" "localhost:4810/proxy/acme/jobs/%2e%2e%2fadmin")' },
    { k: "out", t: "200", fx: { url: "localhost:4810/proxy/acme/jobs/%2e%2e%2fadmin", page: "latch-leak" } },
    { k: "text", t: "The encoded ../ matches the allow rule as-is, then the browser decodes it and lands on /admin." },
    { k: "tool", t: "Read(src/policy/checkUrl.ts)" },
    { k: "more", t: "… +61 lines (ctrl+o to expand)" },
    { k: "tool", t: "Edit(src/policy/checkUrl.ts)" },
    { k: "out", t: "Decode and normalize the path before matching; deny anything that still contains a .. segment." },
    { k: "tool", t: "Bash(npx tsx verify/drt.mts --n 10000)" },
    { k: "out", t: "Differential test vs. the Lean spec: 10,000 random URLs, 0 disagreements" },
    { k: "tool", t: 'Bash(curl -s -o /dev/null -w "%{http_code}" "localhost:4810/proxy/acme/jobs/%2e%2e%2fadmin")' },
    { k: "out", t: "403", fx: { page: "latch-blocked" } },
    { k: "text", t: "Blocked. The encoded case is now a regression test, and the fix is pushed." },
  ],
  "paper-alpha": [
    { k: "user", t: "none of the funds traded for 2 days. figure out why" },
    { k: "tool", t: "Bash(tail -n 4 scripts/logs/daily-2026-12-16.log)" },
    { k: "out", t: "pipeline.lock held since Dec 14 03:12 by pid 18844 (not running) · skipping run" },
    { k: "text", t: "A run that got killed on Dec 14 left its lock behind, so every run since has skipped." },
    { k: "tool", t: "Edit(scripts/lib/lock.sh)" },
    { k: "out", t: "Break a lock older than 3 hours if its process is gone." },
    { k: "tool", t: "Bash(bash scripts/daily.sh --dry)" },
    { k: "out", t: "Stale lock (51h) broken · quant: 14 funds checked, 6 rebalances queued (dry run)" },
    { k: "tool", t: pv("localhost:3000/"), fx: { url: "localhost:3000/", page: "funds" } },
    { k: "out", t: "Opened in the preview pane." },
    { k: "text", t: "Fixed and pushed. Tonight's run catches up the two missed days." },
  ],
  watcher: [
    { k: "user", t: "private browser windows are showing up in my activity feed" },
    { k: "tool", t: 'Grep("is_incognito", .)' },
    { k: "out", t: "common.py:212 · watcher.py:28" },
    { k: "tool", t: pv("localhost:8765/"), fx: { url: "localhost:8765/", page: "watcher-leak" } },
    { k: "out", t: "Opened in the preview pane. An Edge InPrivate title is in the feed." },
    { k: "text", t: "It only recognizes Chrome's Incognito suffix. Edge InPrivate and Firefox private windows slip through." },
    { k: "tool", t: "Edit(common.py)" },
    { k: "out", t: "Recognize InPrivate and Private Browsing too; log them as \"(private)\" with no title or screenshot." },
    { k: "tool", t: "Bash(python -m pytest tests/test_privacy.py -q)" },
    { k: "out", t: "9 passed" },
    { k: "tool", t: SHOT, fx: { page: "watcher-fixed" } },
    { k: "text", t: "Private windows now show as (private). Pushed." },
  ],
};
const PROJECTS = ["understudy", "latch", "paper-alpha", "watcher", "tarrow", "hearth", "wingmate", "gridlock", "foundertube", "personal-website"];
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

/** What each project's dev server shows, as the preview pane would. */
function Page({ p }: { p: PV }) {
  if (!p.page) return null;
  if (p.page.startsWith("latch")) {
    const ok = p.page === "latch-blocked";
    return (
      <pre className="p-4 font-mono text-[12px] leading-relaxed text-[#222] bg-white h-full whitespace-pre-wrap">{ok ? `HTTP/1.1 403 Forbidden
x-latch-grant: acme-careers
x-latch-rule: default deny

{ "error": "blocked_by_policy",
  "path": "/admin",
  "reason": "outside allow jobs/**" }` : `HTTP/1.1 200 OK
x-latch-grant: acme-careers
x-latch-rule: allow jobs/**

<title>Acme · Admin console</title>
<h1>Admin console</h1>
<a href="/admin/users">Users (1,204)</a>`}</pre>
    );
  }
  if (p.page === "funds") {
    const rows: [string, string, string][] = [["Argus", "+4.8%", "today 4:31pm"], ["Claude's Book", "+3.1%", "today 4:30pm"], ["Momentum", "+2.6%", "today 4:30pm"], ["Situational Awareness", "+6.2%", "today 4:30pm"], ["Kullamägi", "−1.4%", "today 3:00pm"], ["S&P 500 (SPY)", "+1.9%", "benchmark"]];
    return (
      <div className="h-full bg-white text-[#1b1b1b] text-[12px]">
        <div className="px-4 py-2.5 border-b font-semibold text-[13px]">Paper Alpha · 16 funds vs the S&amp;P 500</div>
        <table className="w-full">
          <tbody>{rows.map(([n, r, t]) => (
            <tr key={n} className="border-b border-[#f0f0f0]"><td className="px-4 py-1.5">{n}</td><td className={`px-2 text-right font-mono ${r.startsWith("−") ? "text-[#b42318]" : "text-[#1a7f37]"}`}>{r}</td><td className="px-4 text-right text-[#888]">{t}</td></tr>
          ))}</tbody>
        </table>
      </div>
    );
  }
  if (p.page.startsWith("watcher")) {
    const leak = p.page === "watcher-leak";
    const rows: [string, string, string][] = [["4:12", "Code", "paper-alpha · daily.sh"], ["4:09", "Chrome", "EXPLAIN ANALYZE docs · PostgreSQL"], leak ? ["4:05", "Edge", "Apartments under $2,000 · StreetEasy - InPrivate"] : ["4:05", "Edge", "(private)"], ["3:58", "Deck", "latch · 2 agents working"]];
    return (
      <div className="h-full bg-[#141414] text-[#e6e6e6] text-[12px]">
        <div className="px-4 py-2.5 border-b border-[#262626] font-semibold text-[13px]">Watcher · today <span className="text-[#888] font-normal">5h 42m focused</span></div>
        {rows.map(([t, a, w]) => (
          <div key={t} className={`flex gap-3 px-4 py-1.5 border-b border-[#1f1f1f] ${leak && a === "Edge" ? "bg-[#3a1d1d]" : ""}`}><span className="text-[#777] font-mono w-9">{t}</span><span className="w-14 text-[#aaa]">{a}</span><span className="truncate">{w}</span></div>
        ))}
      </div>
    );
  }
  // understudy /applications
  const slow = p.page === "apps-slow";
  const rows: [string, string, string][] = [["Ramp", "Software Engineer", "Submitted"], ["Notion", "Product Engineer", "Interview"], ["Vercel", "Software Engineer, DX", "Submitted"], ["Linear", "Product Engineer", "Viewed"], ["Anthropic", "Software Engineer", "Submitted"]];
  return (
    <div className="h-full bg-white text-[#1b1b1b] text-[12px]">
      <div className="flex items-center justify-between px-4 py-2.5 border-b">
        <b className="text-[13px]">Applications <span className="font-normal text-[#888]">· 1,284</span></b>
        <span className="flex gap-2 items-center">
          {p.flag && <span className="px-2 py-0.5 rounded border text-[11px]">Export CSV</span>}
          <span className={`px-1.5 py-0.5 rounded font-mono text-[10.5px] ${slow ? "bg-[#fff1e6] text-[#b54708]" : "bg-[#e9f7ef] text-[#1a7f37]"}`}>{slow ? "4.1s" : "180ms"}</span>
        </span>
      </div>
      {rows.map(([c, r, st]) => (
        <div key={c} className="flex justify-between px-4 py-2 border-b border-[#f3f3f3]"><span><b>{c}</b> <span className="text-[#666]">{r}</span></span><span className="text-[#666]">{st}</span></div>
      ))}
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

// The demo opens mid-action: four agents already working, the first one timing the slow page in the preview.
const START: [string, string, number][] = [["understudy", "understudy:perf", 4], ["understudy", "understudy:export", 3], ["latch", "latch", 2], ["paper-alpha", "paper-alpha", 1]];
const startTabs = () => START.map(([p, k, n], i) => tab(i + 1, p, k, n));
const startPvs = (): Record<string, PV> => ({
  understudy: { url: "localhost:3000/applications", page: "apps-slow" },
});

export default function DeckApp({ height = 560 }: { height?: number }) {
  const nextId = useRef(START.length + 1);
  const make = (project: string, key?: string): Tab => tab(nextId.current++, project, key);
  const [tabs, setTabs] = useState<Tab[]>(startTabs);
  const [active, setActive] = useState(1);
  const [query, setQuery] = useState("");
  const [msg, setMsg] = useState("");
  const [phone, setPhone] = useState(false);
  const [side, setSide] = useState(false); // projects sidebar starts collapsed (his call, 17 Dec 2026)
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
    const key = project === "watcher" && !tabs.some((t) => t.project === "watcher") ? "watcher" : undefined;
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
        <button onClick={() => setSide((o) => !o)} className={`mr-2 -ml-1 p-0.5 rounded hover:bg-white/10 ${side ? "text-white" : "text-[#9d9d9d]"}`} title={side ? "Hide projects" : "Show projects"} aria-label="Toggle projects sidebar"><PanelLeft size={13} /></button>
        <b className="mr-2 text-white">Deck</b>
        <span className="text-[#9d9d9d] truncate">C:\Users\you\projects\{cur?.project ?? ""}</span>
        <button onClick={replay} className="ml-auto flex items-center gap-1 text-[#6a6a6a] hover:text-white" title="Restart the demo"><RotateCw size={11} /> replay</button>
      </div>
      <div className="flex flex-1 min-h-0">
        {side && <aside className="w-[150px] flex-none bg-[#181818] border-r border-[#2b2b2b] flex flex-col">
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
        </aside>}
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
              <div key={`${page.page}${page.flag}`} className={`${phone ? "w-[62%] rounded-xl overflow-hidden shadow-[0_0_0_1px_#333,0_10px_40px_rgba(0,0,0,.6)]" : "absolute inset-0"}`}>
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
  understudy: { url: "localhost:3000/applications", page: "apps-slow" },
  "paper-alpha": { url: "localhost:3000/", page: "funds" },
  watcher: { url: "localhost:8765/", page: "watcher-leak" },
};
