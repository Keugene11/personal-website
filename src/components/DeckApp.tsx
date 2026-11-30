"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, X } from "lucide-react";

/**
 * A clickable replica of Deck on made-up projects. Deck is a desktop app, so there is nothing to embed:
 * this is the same layout (projects left, Claude tabs on top, a Claude Code transcript) running in the page.
 * Nothing here runs a real terminal.
 */

type Line = { k: "tool" | "out" | "text" | "more"; t: string };

const SCRIPTS: Record<string, Line[]> = {
  storefront: [
    { k: "text", t: "Checkout throws on empty carts. Let me find where the total is computed." },
    { k: "tool", t: 'Grep("calcTotal", src/)' },
    { k: "out", t: "src/cart/total.ts:12: export function calcTotal(items) {" },
    { k: "more", t: "… +4 lines (ctrl+o to expand)" },
    { k: "tool", t: "Edit(src/cart/total.ts)" },
    { k: "out", t: "Added an early return of 0 when items is empty." },
    { k: "tool", t: "Bash(pnpm test cart)" },
    { k: "out", t: "✓ 14 passed" },
    { k: "text", t: "Fixed and covered by a test. Committing only src/cart/ and pushing." },
  ],
  "notes-api": [
    { k: "text", t: "Adding rate limiting to the notes endpoints." },
    { k: "tool", t: "Read(src/routes/notes.ts)" },
    { k: "more", t: "… +88 lines (ctrl+o to expand)" },
    { k: "tool", t: "Edit(src/lib/ratelimit.ts)" },
    { k: "out", t: "New limiter: 30 requests per minute per IP." },
    { k: "tool", t: "Bash(npx tsc --noEmit)" },
    { k: "out", t: "No errors." },
    { k: "text", t: "Wired into POST and PATCH. Pushing." },
  ],
  "trip-planner": [
    { k: "text", t: "Map pins drift on zoom. Checking how the projection is set." },
    { k: "tool", t: 'Grep("fitBounds", src/)' },
    { k: "out", t: "src/map/Pins.tsx:41: map.fitBounds(bounds)" },
    { k: "tool", t: "Edit(src/map/Pins.tsx)" },
    { k: "out", t: "Anchor pins by lat/lng instead of pixel offsets." },
    { k: "text", t: "Pins now stay put. Running the visual check." },
  ],
  "side-quest": [
    { k: "text", t: "Starting from scratch: a tiny CLI that renames photos by date." },
    { k: "tool", t: "Bash(git init)" },
    { k: "out", t: "Initialized empty Git repository" },
    { k: "tool", t: "Write(rename.mjs)" },
    { k: "out", t: "Wrote 42 lines." },
    { k: "text", t: "Done. Try it with node rename.mjs ./photos." },
  ],
};
const PROJECTS = [...Object.keys(SCRIPTS), "dotfiles", "resume", "blog", "scratch", "ml-notes", "game-jam", "recipes", "budget"];

type Tab = { id: number; project: string };

function Transcript({ project, fresh }: { project: string; fresh: boolean }) {
  const lines = SCRIPTS[project] ?? [{ k: "text", t: "Ready. What are we working on?" } as Line];
  const [shown, setShown] = useState(fresh ? 0 : lines.length);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (shown >= lines.length) return;
    const id = setTimeout(() => setShown((s) => s + 1), 650);
    return () => clearTimeout(id);
  }, [shown, lines.length]);
  useEffect(() => {
    // Scroll only the transcript's own scroller. scrollIntoView would also
    // scroll every ancestor, including the host page, yanking it mid-scroll.
    let el = endRef.current?.parentElement ?? null;
    while (el && !/(auto|scroll)/.test(getComputedStyle(el).overflowY)) el = el.parentElement;
    if (el) el.scrollTop = el.scrollHeight;
  }, [shown]);
  const working = shown < lines.length;
  return (
    <div className="font-mono text-[12px] leading-[1.6] p-4 space-y-1.5">
      {lines.slice(0, shown).map((l, i) =>
        l.k === "tool" ? (
          <div key={i} className="text-[#d4d4d4] pt-2"><span className="text-[#4ec27a]">●</span> {l.t}</div>
        ) : l.k === "text" ? (
          <div key={i} className="text-[#d4d4d4] pt-2"><span className="text-white">●</span> {l.t}</div>
        ) : l.k === "more" ? (
          <div key={i} className="pl-5 text-[#6a6a6a]">{l.t}</div>
        ) : (
          <div key={i} className="pl-3 text-[#b5b5b5]">
            <span className="text-[#6a6a6a]">└ </span>{l.t}
          </div>
        ),
      )}
      {working && (
        <div className="pt-2 text-[#e07a5f]">✶ Working… <span className="text-[#6a6a6a]">({shown * 3}s · ↓ {(shown * 0.4).toFixed(1)}k tokens)</span></div>
      )}
      <div className="mt-3 border-t border-[#3a3a3a] pt-2 text-[#9d9d9d]">› <span className="text-[#6a6a6a]">type a message (demo only)</span></div>
      <div className="text-[#e5534b]">⏵⏵ bypass permissions on <span className="text-[#6a6a6a]">(shift+tab to cycle) · esc to interrupt</span></div>
      <div ref={endRef} />
    </div>
  );
}

export default function DeckApp({ height = 560 }: { height?: number }) {
  const [tabs, setTabs] = useState<Tab[]>([
    { id: 1, project: "storefront" },
    { id: 2, project: "notes-api" },
  ]);
  const [active, setActive] = useState(1);
  const [query, setQuery] = useState("");
  const [fresh, setFresh] = useState<number[]>([1]);
  const nextId = useRef(3);

  const open = (project: string) => {
    const id = nextId.current++;
    setTabs((t) => [...t, { id, project }]);
    setFresh((f) => [...f, id]);
    setActive(id);
  };
  const close = (id: number) => {
    setTabs((t) => {
      const next = t.filter((x) => x.id !== id);
      if (active === id && next.length) setActive(next[next.length - 1].id);
      return next;
    });
  };
  const cur = tabs.find((t) => t.id === active);
  const count = (p: string) => tabs.filter((t) => t.project === p).length;
  const list = PROJECTS.filter((p) => p.includes(query.toLowerCase())).sort((a, b) => count(b) - count(a));

  return (
    <div className="flex flex-col text-[#cccccc]" style={{ height, background: "#1e1e1e" }}>
      <div className="h-7 flex items-center px-3 text-[11.5px] bg-[#181818] border-b border-[#2b2b2b] flex-shrink-0">
        <b className="mr-2 text-white">Deck</b>
        <span className="text-[#9d9d9d]">C:\Users\you\projects\{cur?.project ?? ""}</span>
        <span className="ml-auto text-[#6a6a6a]">demo</span>
      </div>
      <div className="flex flex-1 min-h-0">
        <aside className="w-[34%] max-w-[190px] min-w-[110px] bg-[#181818] border-r border-[#2b2b2b] flex flex-col">
          <div className="p-2.5 text-[10px] tracking-wider text-[#9d9d9d]">PROJECTS</div>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search…"
            className="mx-2.5 mb-2 rounded bg-[#232323] border border-[#2b2b2b] px-2 py-1 text-[11.5px] outline-none placeholder:text-[#6a6a6a]"
          />
          <div className="flex-1 overflow-auto">
            {list.map((p) => (
              <button
                key={p}
                onClick={() => open(p)}
                className={`w-full flex items-center justify-between px-3 py-1.5 text-[12px] text-left hover:bg-[#2a2d2e] ${cur?.project === p ? "bg-[#37373d]" : ""}`}
              >
                <span className="truncate">{p}</span>
                {count(p) > 0 && <span className="w-4 h-4 rounded-full bg-[#2f81f7] text-white text-[10px] flex items-center justify-center flex-shrink-0">{count(p)}</span>}
              </button>
            ))}
          </div>
        </aside>
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="flex bg-[#181818] border-b border-[#2b2b2b] overflow-x-auto flex-shrink-0">
            {tabs.map((t) => (
              <div
                key={t.id}
                onClick={() => setActive(t.id)}
                className={`flex items-center gap-2 pl-3 pr-2 h-8 text-[12px] border-r border-[#2b2b2b] cursor-pointer whitespace-nowrap ${active === t.id ? "bg-[#1f1f1f] text-white" : "text-[#9d9d9d]"}`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#2f81f7]" />
                {t.project}
                <button onClick={(e) => { e.stopPropagation(); close(t.id); }} className="p-0.5 hover:bg-white/10 rounded" aria-label="Close tab"><X size={11} /></button>
              </div>
            ))}
            {cur && (
              <button onClick={() => open(cur.project)} className="px-3 text-[#9d9d9d] hover:text-white" title="New Claude tab in the same project"><Plus size={14} /></button>
            )}
          </div>
          <div className="flex-1 overflow-auto">
            {cur ? <Transcript key={cur.id} project={cur.project} fresh={fresh.includes(cur.id)} /> : <p className="p-6 text-[12.5px] text-[#6a6a6a]">No tabs open. Click a project on the left.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
