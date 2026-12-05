"use client";

import { useEffect, useState } from "react";

/* ── Live: what I'm doing right now, from Watcher (watcher-rose.vercel.app/api/public/now). ── */
export type ScreenFacts = {
  active_min?: number; work_min?: number; deep_min?: number; switches_per_hour?: number; avg_focus?: number; checks?: number;
  personal_min?: number; longest_block?: { min?: number; category?: string };
};
export type Live = {
  now: { online: boolean; idle: boolean; app: string | null; category: string | null; project?: string | null; personal?: boolean; game?: string | null; focus?: number | null; subject?: string | null; line: string | null; since: number | null; seen?: number | null };
  today: { s: number; e: number; c: string; p?: string | null }[];
  week: { day: string; cats: Record<string, number> }[];
  projects?: { name: string; sec: number; last: number }[];
  heat?: { day: string; work: number; all: number }[];
  log?: { day: string; bullets: string[] }[];
  history?: { day: string; cats: Record<string, number>; active: number | null; deep: number | null; apps: [string, number][] }[];
  screen?: { day: string; total: number; apps: [string, number][]; facts: ScreenFacts | null }[];
  updated: number;
};

/** Am I reachable? "online now" while Watcher sees me at the keyboard; otherwise how long ago it last did. */
export function presence(live: Live | null): { on: boolean; text: string } | null {
  if (!live) return null;
  const { now } = live;
  if (now.online && !now.idle) return { on: true, text: "online now · usually replies in minutes" };
  if (now.online && now.idle) return { on: false, text: `away from keyboard · last active ${ago(now.since ?? now.seen ?? live.updated)}` };
  const t = now.seen ?? now.since;
  return { on: false, text: t ? `last online ${ago(t)}` : "usually replies within a day" };
}
export const FEED = "https://watcher-rose.vercel.app/api/public/now";
// Work in warm/cool colors, the rest in reds and greys, readable on paper and on black.
export const CAT: Record<string, { label: string; color: string }> = {
  coding: { label: "coding", color: "var(--g-acc)" },
  job_hunting: { label: "job hunt", color: "#3fb950" },
  learning: { label: "learning", color: "#58a6ff" },
  communication: { label: "talking", color: "#bc8cff" },
  admin: { label: "admin", color: "#a08a63" },
  browsing: { label: "browsing", color: "#8b949e" },
  personal: { label: "personal", color: "#f778ba" },
  other: { label: "other", color: "#6e7681" },
};
export const cat = (c: string) => CAT[c] ?? CAT.other;
export const hrs = (sec: number) => (sec >= 3600 ? `${Math.floor(sec / 3600)}h${String(Math.round((sec % 3600) / 60)).padStart(2, "0")}m` : `${Math.round(sec / 60)}m`);
export const ago = (t: number) => { const m = Math.max(0, Math.round((Date.now() / 1000 - t) / 60)); return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`; };
export const nyTime = (t: number) => new Date(t * 1000).toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" }).toLowerCase().replace(" ", "");

export function useLive() {
  const [live, setLive] = useState<Live | null>(null);
  useEffect(() => {
    let dead = false;
    const pull = () => fetch(FEED).then((r) => (r.ok ? r.json() : null)).then((d) => { if (!dead && d?.now) setLive(d); }).catch(() => {});
    // Near-live: poll every 15s while the tab is visible, and right away when it comes back into view.
    const tick = () => { if (document.visibilityState === "visible") pull(); };
    pull();
    const id = setInterval(tick, 15_000);
    document.addEventListener("visibilitychange", tick);
    addEventListener("focus", tick);
    return () => { dead = true; clearInterval(id); document.removeEventListener("visibilitychange", tick); removeEventListener("focus", tick); };
  }, []);
  return live;
}

/** Header dot: "● now: coding · chrome", or when I'm away, when Watcher last saw me. */
export function NowDot({ live }: { live: Live | null }) {
  if (!live) return null;
  const { now } = live;
  const on = now.online && !now.idle && now.category;
  return (
    <a href="#live" className="flex items-center gap-1.5 hover:text-(--g-fg)">
      <span className={`w-1.5 h-1.5 rounded-full ${on ? "bg-[#3fb950] animate-pulse" : "bg-(--g-dim)"}`} />
      {on ? <>now: <span style={{ color: cat(now.category!).color }}>{cat(now.category!).label}</span>{now.app ? ` · ${now.app.toLowerCase()}` : ""}</> : <>away{now.since ? ` · seen ${ago(now.since)}` : ""}</>}
    </a>
  );
}

export function LiveFeed({ live }: { live: Live | null }) {
  if (!live) return null;
  const { now, today, week } = live;
  const on = now.online && !now.idle && now.category;
  const t0 = today[0]?.s, t1 = Math.max(today[today.length - 1]?.e ?? 0, now.online ? live.updated : 0);
  const span = t0 && t1 > t0 ? t1 - t0 : 0;
  const totals: Record<string, number> = {};
  for (const b of today) totals[b.c] = (totals[b.c] ?? 0) + (b.e - b.s);
  const maxDay = Math.max(1, ...week.map((d) => Object.values(d.cats).reduce((a, b) => a + b, 0)));
  const used = Object.keys(CAT).filter((c) => today.some((b) => b.c === c) || week.some((d) => d.cats[c]));
  return (
    <section id="live" className="scroll-mt-20 mb-20">
      <p className="text-[12px] text-(--g-mut) mb-4">$ watch keugene --live <span className="text-(--g-dim)"># my screen, summarized by Claude every 5 min (Watcher)</span></p>
      <div className="border border-(--g-line) p-4 sm:p-6" style={{ boxShadow: "var(--g-glow)" }}>
        <p className="text-[15px] sm:text-[17px] leading-snug">
          <span className={on ? "text-[#3fb950]" : "text-(--g-dim)"}>●</span>{" "}
          {on && now.line ? now.line : on ? `${cat(now.category!).label} right now` : "away from the keyboard"}
        </p>
        <p className="mt-1 text-[11px] text-(--g-mut)">{now.since ? `updated ${ago(now.since)}` : ""}{on && now.app ? ` · in ${now.app.toLowerCase()}` : ""}</p>

        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[10.5px] text-(--g-mut)">
          {used.map((c) => <span key={c} className="flex items-center gap-1.5"><span className="w-2 h-2 inline-block" style={{ background: cat(c).color }} />{cat(c).label}</span>)}
        </div>

        {span > 0 && (
          <div className="mt-6">
            <div className="flex flex-wrap justify-between gap-x-3 text-[11px] text-(--g-mut) mb-1.5"><span>today</span><span>{Object.entries(totals).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c, v]) => `${cat(c).label} ${hrs(v)}`).join(" · ")}</span></div>
            <div className="relative h-6 bg-(--g-line)/40 overflow-hidden">
              {today.map((b) => (
                <div key={b.s} title={`${nyTime(b.s)}–${nyTime(b.e)} · ${cat(b.c).label}`} className="absolute inset-y-0" style={{ left: `${((b.s - t0) / span) * 100}%`, width: `${Math.max(0.3, ((b.e - b.s) / span) * 100)}%`, background: cat(b.c).color }} />
              ))}
            </div>
            <div className="flex justify-between text-[10px] text-(--g-dim) mt-1"><span>{nyTime(t0)}</span><span>{now.online ? "now" : nyTime(t1)}</span></div>
          </div>
        )}

        {week.length > 1 && (
          <div className="mt-6 space-y-1.5">
            <p className="text-[11px] text-(--g-mut) mb-1">this week</p>
            {week.map((d) => {
              const total = Object.values(d.cats).reduce((a, b) => a + b, 0);
              const wd = new Date(d.day + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }).toLowerCase();
              return (
                <div key={d.day} className="flex items-center gap-3 text-[11px]">
                  <span className="w-8 text-(--g-mut)">{wd}</span>
                  <div className="flex-1 h-3 flex">
                    <div className="h-full flex" style={{ width: `${(total / maxDay) * 100}%` }}>
                      {Object.keys(CAT).filter((c) => d.cats[c]).map((c) => <div key={c} title={`${cat(c).label} ${hrs(d.cats[c])}`} style={{ width: `${(d.cats[c] / total) * 100}%`, background: cat(c).color }} />)}
                    </div>
                  </div>
                  <span className="w-14 text-right text-(--g-fg) tabular-nums">{hrs(total)}</span>
                </div>
              );
            })}
          </div>
        )}

      </div>
    </section>
  );
}

