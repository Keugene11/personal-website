"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Sun, Moon } from "lucide-react";
import { projects, type LabProject } from "./shared";
import { AMBER, THEMES, AsciiTorus, type Theme, type TorusMood } from "./glyph-kit";
import { useLive, LiveFeed, presence, cat, hrs, ago, nyTime, type Live } from "./live";

/**
 * Review page: every Watcher → personal-site idea, running on the real feed, side by side.
 * The switch at the top fakes the "now" state so each one can be seen online, idle and offline.
 */

export type Mode = "live" | "coding" | "idle" | "offline";

export function fake(live: Live | null, mode: Mode): Live | null {
  if (!live || mode === "live") return live;
  const t = Date.now() / 1000;
  const now = { ...live.now };
  if (mode === "coding") Object.assign(now, { online: true, idle: false, app: "code", category: "coding", project: "understudy", line: "building understudy's autopilot queue", since: t - 90, seen: t });
  if (mode === "idle") Object.assign(now, { online: true, idle: true, app: "chrome", category: null, project: null, line: null, since: t - 38 * 60, seen: t });
  if (mode === "offline") Object.assign(now, { online: false, idle: false, app: null, category: null, project: null, line: null, since: t - 3.2 * 3600, seen: t - 3.1 * 3600 });
  return { ...live, now };
}

export const WORKY = new Set(["coding", "job_hunting", "learning", "communication", "admin"]);
export const isOn = (l: Live | null) => Boolean(l?.now.online && !l.now.idle && l.now.category);

export function moodOf(live: Live | null): { mood: TorusMood; label: string } {
  const n = live?.now;
  if (!n || !n.online) return { mood: { speed: 0.06, dim: 0.22 }, label: "offline: nearly still, faded out" };
  if (n.idle || !n.category) return { mood: { speed: 0.3, dim: 0.45 }, label: "idle: slow, dimmed" };
  if (n.category === "coding") return { mood: { speed: 2.4, dim: 1 }, label: "coding: spinning fast, full ink" };
  if (WORKY.has(n.category)) return { mood: { speed: 1.4, dim: 0.95 }, label: `${cat(n.category).label}: a bit faster than resting` };
  return { mood: { speed: 0.7, dim: 0.7 }, label: `${cat(n.category).label}: lazy spin, half ink` };
}

/* ── frame for each prototype ── */

export function Proto({ n, title, note, children }: { n: number; title: string; note: string; children: React.ReactNode }) {
  return (
    <section id={`p${n}`} className="border border-(--g-line) p-4 sm:p-6 relative scroll-mt-20">
      <span className="absolute -top-[9px] left-4 bg-(--g-bg) px-2 text-[11px] text-(--g-mut)">[{String(n).padStart(2, "0")}]</span>
      <h2 className="text-[20px] sm:text-[24px] font-bold tracking-tight" style={{ color: AMBER }}>{title}</h2>
      <p className="mt-1 text-[12.5px] text-(--g-mut) max-w-2xl leading-relaxed">{note}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

/* 01 */
export function TorusProto({ live, theme }: { live: Live | null; theme: Theme }) {
  const { mood, label } = moodOf(live);
  return (
    <div>
      <div className="relative h-[340px] border border-(--g-line) overflow-hidden"><AsciiTorus theme={theme} mood={mood} /></div>
      <p className="mt-2 text-[11px] text-(--g-mut)">now: {label}</p>
    </div>
  );
}

/* 02 */
export function Typed({ text }: { text: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    const id = setInterval(() => setN((k) => { if (k >= text.length) { clearInterval(id); return k; } return k + 1; }), 28);
    return () => clearInterval(id);
  }, [text]);
  return <>{text.slice(0, n)}</>;
}

/** The typed "right now: …" line, or how long ago I was last online. */
export function LiveLine({ live, className = "" }: { live: Live | null; className?: string }) {
  const n = live?.now;
  const on = isOn(live);
  const line = !n ? "" : on ? `right now: ${n.line ?? cat(n.category!).label}` : n.online ? "away from keyboard · back soon" : `offline · last online ${ago(n.seen ?? n.since ?? 0)}`;
  if (!n) return null;
  return (
    <p className={`text-[14px] min-h-[1.5em] ${className}`} style={{ color: on ? AMBER : "var(--g-mut)" }}>
      <span className={on ? "text-[#3fb950]" : "text-(--g-dim)"}>● </span><Typed text={line} />
    </p>
  );
}

/** Puts my status in the browser tab title while the page is open. */
export function useLiveTitle(live: Live | null, enabled = true) {
  const n = live?.now;
  const title = !n ? null : isOn(live) ? `● ${cat(n.category!).label}${n.project ? ` · ${n.project}` : ""} — Keugene Lee` : `○ last online ${ago(n.seen ?? n.since ?? 0)} — Keugene Lee`;
  useEffect(() => {
    if (!enabled || !title) return;
    const prev = document.title;
    // Next streams the page's <title> in after hydration, which overwrites an early set; re-assert it.
    const put = () => { if (document.title !== title) document.title = title; };
    put();
    const id = setInterval(put, 2000);
    return () => { clearInterval(id); document.title = prev; };
  }, [enabled, title]);
}

export function SubtitleProto({ live }: { live: Live | null }) {
  const n = live?.now;
  const on = isOn(live);
  const line = !n ? "…" : on ? `right now: ${n.line ?? cat(n.category!).label}` : n.online ? "away from keyboard · back soon" : `offline · last online ${ago(n.seen ?? n.since ?? 0)}`;
  return (
    <div>
      <p className="text-[12px] text-(--g-mut)">$ whoami</p>
      <p className="mt-1 text-[clamp(34px,6vw,64px)] font-extrabold leading-none tracking-tight">KEUGENE LEE</p>
      <p className="mt-4 text-[14px] leading-relaxed max-w-lg">Software engineer building AI-powered products.</p>
      <p className="mt-2 text-[14px] min-h-[1.5em]" style={{ color: on ? AMBER : "var(--g-mut)" }}>
        <span className={on ? "text-[#3fb950]" : "text-(--g-dim)"}>● </span><Typed text={line} />
        <span className="g-caret ml-1 inline-block w-2 h-3.5 align-middle" style={{ background: AMBER }} />
      </p>
    </div>
  );
}

/* 03 + 04 */
export type Row = { proj: LabProject; sec: number; last: number; now: boolean };
export function rows(live: Live | null): Row[] {
  return projects.map((proj) => {
    const key = proj.name.toLowerCase();
    const s = live?.projects?.find((x) => x.name === key);
    return { proj, sec: s?.sec ?? 0, last: s?.last ?? 0, now: isOn(live) && live?.now.project === key };
  });
}

export function StatLine({ r }: { r: Row }) {
  if (r.now) return <p className="text-[11.5px] text-[#3fb950]"><span className="animate-pulse">●</span> working on it right now</p>;
  if (!r.last) return <p className="text-[11.5px] text-(--g-dim)">○ no work on it this week</p>;
  return <p className="text-[11.5px] text-(--g-mut)"><span style={{ color: AMBER }}>●</span> last worked on {ago(r.last)} · {hrs(r.sec)} this week</p>;
}

export function CardsProto({ live, sorted }: { live: Live | null; sorted?: boolean }) {
  const list = useMemo(() => {
    const l = rows(live);
    if (sorted) l.sort((a, b) => Number(b.now) - Number(a.now) || b.last - a.last);
    return l;
  }, [live, sorted]);
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      {list.map((r, i) => (
        <div key={r.proj.name} className={`border p-3.5 transition-colors ${r.now ? "border-[#3fb950]/70" : "border-(--g-line)"}`}>
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-bold text-[16px]" style={{ color: AMBER }}>{sorted && <span className="text-(--g-dim) font-normal mr-2">{i + 1}.</span>}{r.proj.name.toUpperCase()}</p>
            {r.sec > 0 && <div className="h-1.5 w-20 bg-(--g-line)/50"><div className="h-full" style={{ width: `${Math.min(100, (r.sec / Math.max(...list.map((x) => x.sec), 1)) * 100)}%`, background: AMBER }} /></div>}
          </div>
          <p className="mt-1 text-[12.5px] text-(--g-fg) leading-snug line-clamp-2">{r.proj.tagline}</p>
          <div className="mt-2"><StatLine r={r} /></div>
        </div>
      ))}
    </div>
  );
}

/* 05 */
export function WatcherCardProto({ live }: { live: Live | null }) {
  return (
    <div className="border border-(--g-acc)/70" style={{ boxShadow: "var(--g-glow)" }}>
      <div className="flex items-center justify-between gap-3 px-3 py-1.5 text-[11px] border-b border-(--g-acc)/70" style={{ color: AMBER }}>
        <span className="truncate">┌─ watcher-rose.vercel.app ─ live, on me</span><span className="opacity-60 hidden sm:inline">not a recording ─┐</span>
      </div>
      <div className="p-1 [&_section]:mb-0 [&_section>p:first-child]:hidden"><LiveFeed live={live} /></div>
    </div>
  );
}

/* 06 */
export function DmProto({ live }: { live: Live | null }) {
  const here = presence(live);
  return (
    <div className="max-w-md border border-(--g-line) rounded-2xl overflow-hidden" style={{ fontFamily: "var(--font-dm-sans), system-ui, sans-serif" }}>
      <div className="flex items-center gap-3 px-4 py-3">
        <div className="relative w-9 h-9 rounded-full grid place-items-center font-bold text-[14px] text-(--g-bg) bg-(--g-acc)">
          K<span className={`absolute -right-0.5 -bottom-0.5 w-3 h-3 rounded-full border-2 border-(--g-bg) ${here?.on ? "bg-[#3fb950]" : "bg-(--g-dim)"}`} />
        </div>
        <div className="leading-tight">
          <p className="text-[14.5px] font-semibold">Keugene Lee</p>
          <p className="text-[12px] text-(--g-mut)">{here ? <>{here.on && <span className="text-[#3fb950]">● </span>}{here.text}</> : "…"}</p>
        </div>
      </div>
    </div>
  );
}

/* 07 */
export function HeatProto({ live }: { live: Live | null }) {
  const heat = live?.heat ?? [];
  const map = new Map(heat.map((h) => [h.day, h.work]));
  const end = new Date();
  const days: { day: string; work: number }[] = [];
  for (let k = 90; k >= 0; k--) {
    const d = new Date(end.getTime() - k * 864e5).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
    days.push({ day: d, work: map.get(d) ?? -1 });
  }
  // pad so columns are weeks starting Sunday
  const lead = new Date(days[0].day + "T12:00:00Z").getUTCDay();
  const cells = [...Array(lead).fill(null), ...days];
  const tracked = heat.filter((h) => h.work > 0);
  const avg = tracked.length ? tracked.reduce((a, h) => a + h.work, 0) / tracked.length : 0;
  return (
    <div>
      <div className="overflow-x-auto">
        <div className="grid grid-rows-7 grid-flow-col gap-[3px] w-max">
          {cells.map((c, i) => c === null ? <div key={i} className="w-3.5 h-3.5" /> : (
            <div key={c.day} title={c.work < 0 ? `${c.day} · not tracked` : `${c.day} · ${hrs(c.work)} of work`} className="w-3.5 h-3.5"
              style={{ background: c.work < 0 ? "color-mix(in srgb, var(--g-line) 35%, transparent)" : c.work === 0 ? "color-mix(in srgb, var(--g-line) 80%, transparent)" : `color-mix(in srgb, var(--g-acc) ${Math.round(25 + Math.min(1, c.work / (8 * 3600)) * 75)}%, transparent)` }} />
          ))}
        </div>
      </div>
      <p className="mt-3 text-[11px] text-(--g-mut)">work hours a day (coding, job hunt, learning, talking, admin) · {tracked.length} days tracked · avg {hrs(Math.round(avg))} · darker = closer to 8h</p>
    </div>
  );
}

/* 08 */
export function LogProto({ live }: { live: Live | null }) {
  const log = live?.log ?? [];
  if (!log.length) return <p className="text-[12px] text-(--g-mut)">writing the first entries… (each finished day is written once, then cached)</p>;
  return (
    <div className="space-y-4">
      {log.map((d) => (
        <div key={d.day}>
          <p className="text-[12px]" style={{ color: AMBER }}>{new Date(d.day + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).toLowerCase()}</p>
          <ul className="mt-1 space-y-1">
            {d.bullets.map((b) => <li key={b} className="pl-4 relative text-[13.5px] leading-snug"><span className="absolute left-0 text-(--g-mut)">-</span>{b}</li>)}
          </ul>
        </div>
      ))}
    </div>
  );
}

/* 09 */
export function TitleProto({ live }: { live: Live | null }) {
  const [on, setOn] = useState(false);
  const n = live?.now;
  const title = !n ? "Keugene Lee" : isOn(live) ? `● ${cat(n.category!).label}${n.project ? ` · ${n.project}` : ""} — Keugene Lee` : `○ last online ${ago(n.seen ?? n.since ?? 0)} — Keugene Lee`;
  useEffect(() => {
    if (!on) return;
    const prev = document.title;
    document.title = title;
    return () => { document.title = prev; };
  }, [on, title]);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-2 rounded-t-lg border border-b-0 border-(--g-line) px-3 py-1.5 text-[12px] max-w-full" style={{ fontFamily: "var(--font-dm-sans), system-ui, sans-serif" }}>
        <span className="w-3.5 h-3.5 rounded-sm bg-(--g-acc) shrink-0" /><span className="truncate">{title}</span>
      </div>
      <button onClick={() => setOn((v) => !v)} className="px-2 py-1 border border-(--g-acc)/60 text-[12px] hover:bg-(--g-acc) hover:text-(--g-bg)">{on ? "[ restore this tab's title ]" : "[ try it on this tab ]"}</button>
    </div>
  );
}

/* 10 */
export function PillProto({ live, show }: { live: Live | null; show: boolean }) {
  if (!show || !live) return null;
  const on = isOn(live);
  const today = live.today.filter((b) => WORKY.has(b.c)).reduce((a, b) => a + (b.e - b.s), 0);
  return (
    <a href="#p10" className="fixed left-4 z-[95] flex items-center gap-2 rounded-full border border-(--g-line) bg-(--g-bg)/90 backdrop-blur px-3 py-1.5 text-[11.5px] shadow-lg" style={{ bottom: "calc(64px + env(safe-area-inset-bottom, 0px))" }}>
      <span className={on ? "text-[#3fb950] animate-pulse" : "text-(--g-dim)"}>●</span>
      {on ? <><span style={{ color: cat(live.now.category!).color }}>{cat(live.now.category!).label}</span>{live.now.project && <span className="text-(--g-mut)">· {live.now.project}</span>}</> : <span className="text-(--g-mut)">last online {ago(live.now.seen ?? live.now.since ?? 0)}</span>}
      <span className="text-(--g-dim)">· {hrs(today)} of work today</span>
    </a>
  );
}

/* ── page ── */

export default function WatcherLab() {
  const real = useLive();
  const [mode, setMode] = useState<Mode>("live");
  const [theme, setTheme] = useState<Theme>("dark");
  const [pill, setPill] = useState(true);
  useEffect(() => { try { const t = localStorage.getItem("glyph-theme"); if (t === "light" || t === "dark") setTheme(t); } catch {} }, []);
  const live = fake(real, mode);

  return (
    <div className="min-h-screen bg-(--g-bg) text-(--g-fg) transition-colors" style={{ ...THEMES[theme], colorScheme: theme, fontFamily: "var(--font-mono-jb), ui-monospace, monospace" } as React.CSSProperties}>
      <div className="sticky top-0 z-50 bg-(--g-bg)/95 backdrop-blur border-b border-(--g-line) px-4 sm:px-8 py-3 flex flex-wrap items-center gap-3 text-[12px]">
        <Link href="/lab/7" className="text-(--g-mut) hover:text-(--g-fg)">← glyph</Link>
        <span className="font-bold" style={{ color: AMBER }}>watcher × site · prototypes</span>
        <span className="ml-auto flex items-center gap-1 text-(--g-mut)">
          state:
          {(["live", "coding", "idle", "offline"] as Mode[]).map((m) => (
            <button key={m} onClick={() => setMode(m)} className={`px-2 py-0.5 border ${mode === m ? "border-(--g-acc) bg-(--g-acc) text-(--g-bg)" : "border-(--g-line) hover:border-(--g-acc)"}`}>{m}</button>
          ))}
          <button onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))} className="ml-2 px-2 py-0.5 border border-(--g-line) hover:border-(--g-acc) flex items-center gap-1">{theme === "dark" ? <Sun size={12} /> : <Moon size={12} />}{theme === "dark" ? "light" : "dark"}</button>
        </span>
      </div>

      <main className="px-4 sm:px-8 pt-8 pb-40 max-w-5xl mx-auto space-y-10">
        <p className="text-[12.5px] text-(--g-mut) leading-relaxed max-w-2xl">
          Every idea below runs on my real Watcher feed{real ? <> (updated {ago(real.updated)}{real.now.seen ? `, PC last checked in ${nyTime(real.now.seen)}` : ""})</> : " (loading…)"}.
          Use <span style={{ color: AMBER }}>state</span>{" "}up top to see each one while I&apos;m coding, idle or offline. Tell Claude the numbers you like.
        </p>

        <Proto n={1} title="the torus reacts to me" note="The hero torus spins fast and bright while I code, slows and dims when I'm idle, and nearly stops when I'm offline. No text needed.">
          <TorusProto live={live} theme={theme} />
        </Proto>

        <Proto n={2} title="live subtitle under my name" note="A typed line in the hero, rewritten every time Watcher checks in. Offline, it says how long ago I was last on.">
          <SubtitleProto live={live} />
        </Proto>

        <Proto n={3} title="live stats on each project card" note="Each card says when I last worked on it and how long this week, from project names found in Watcher's checks. The one I'm in right now glows green.">
          <CardsProto live={live} />
        </Proto>

        <Proto n={4} title="cards sorted by what I'm working on" note="Same cards, ordered by most recent work, so whatever I'm shipping this week leads the page.">
          <CardsProto live={live} sorted />
        </Proto>

        <Proto n={5} title="watcher's card shows my real week" note="The Watcher project demo stops being a recording and becomes the product running on me, live.">
          <WatcherCardProto live={live} />
        </Proto>

        <Proto n={6} title="dm box: online now / last online (shipped on glyph)" note="Already live on /lab/7. Green and 'usually replies in minutes' while I'm at the keyboard; otherwise how long ago I was last on.">
          <DmProto live={live} />
        </Proto>

        <Proto n={7} title="90-day heatmap" note="GitHub-style grid of work hours a day. Harder to fake than a commit graph. Fills in as Watcher's history grows.">
          <HeatProto live={live} />
        </Proto>

        <Proto n={8} title="ship log, written nightly" note="Claude reads each finished day's checks and writes 2–3 public bullets. Names, companies I contact, links and money are scrubbed. Honest about off days.">
          <LogProto live={live} />
        </Proto>

        <Proto n={9} title="status in the browser tab" note="The tab title shows what I'm doing, so it updates even while the tab sits in the background.">
          <TitleProto live={live} />
        </Proto>

        <Proto n={10} title="'now playing' pill" note="A small floating pill in the corner on every page, like Spotify's now-playing. It's the one at bottom-left right now.">
          <button onClick={() => setPill((v) => !v)} className="px-2 py-1 border border-(--g-acc)/60 text-[12px] hover:bg-(--g-acc) hover:text-(--g-bg)">{pill ? "[ hide pill ]" : "[ show pill ]"}</button>
        </Proto>
      </main>
      <PillProto live={live} show={pill} />
    </div>
  );
}
