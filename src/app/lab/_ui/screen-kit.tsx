"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sun, Moon } from "lucide-react";
import { AMBER, THEMES, type Theme } from "./glyph-kit";
import { useLive, cat, hrs, ago, CAT, type Live } from "./live";

/**
 * Review page: the same screen-time data drawn eight ways, all from the live Watcher feed.
 * Pick one (or two) for the real site.
 */

const APP_NAMES: Record<string, string> = {
  chrome: "Chrome", msedge: "Edge", firefox: "Firefox", code: "VS Code", cursor: "Cursor", deck: "Deck", claude: "Claude",
  spotify: "Spotify", windowsterminal: "Terminal", slack: "Slack",
  "league of legends": "League", leagueclientux: "League", tft: "TFT", obs64: "OBS", notion: "Notion", figma: "Figma",
};
export const pretty = (a: string) => APP_NAMES[a.toLowerCase()] ?? a;
export const WORK = new Set(["coding", "job_hunting", "learning", "communication", "admin"]);

/** Everything the variants need, derived once from the feed. */
export function useScreen(live: Live | null) {
  if (!live) return null;
  const days = live.screen ?? [];
  const todayKey = live.today.length ? new Date(live.today[live.today.length - 1].e * 1000).toLocaleDateString("en-CA", { timeZone: "America/New_York" }) : "";
  const today = days.find((d) => d.day === todayKey) ?? days[days.length - 1];
  // Category time today comes from Watcher's 5-minute checks (screen time by app comes from the 3s samples).
  const cats: Record<string, number> = {};
  for (const b of live.today) cats[b.c] = (cats[b.c] ?? 0) + (b.e - b.s);
  const catTotal = Object.values(cats).reduce((a, b) => a + b, 0);
  const work = Object.entries(cats).filter(([c]) => WORK.has(c)).reduce((a, [, v]) => a + v, 0);
  // A day's screen time: Watcher's active minutes when the day is finished, else the app total so far.
  const total = (d?: (typeof days)[number]) => (d ? (d.facts?.active_min ? d.facts.active_min * 60 : d.total) : 0);
  const week = days.map((d) => ({ day: d.day, total: total(d), work: (d.facts?.work_min ?? 0) * 60, deep: (d.facts?.deep_min ?? 0) * 60, play: (d.facts?.personal_min ?? 0) * 60, facts: d.facts }));
  const finished = week.filter((d) => d.facts);
  const avg = finished.length ? finished.reduce((a, d) => a + d.total, 0) / finished.length : 0;
  return {
    todayTotal: Math.max(today?.total ?? 0, catTotal),
    apps: (today?.apps ?? []).map(([a, s]) => [pretty(a), s] as [string, number]),
    cats: Object.entries(cats).sort((a, b) => b[1] - a[1]),
    work, catTotal, week, avg, last: finished[finished.length - 1],
    online: live.now.online && !live.now.idle, seen: live.now.seen ?? live.now.since,
  };
}
export type S = NonNullable<ReturnType<typeof useScreen>>;
export const wd = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }).toLowerCase();
export const appColor = (a: string) => (a === "Chrome" ? "#8b949e" : AMBER);

export function Variant({ n, title, note, children }: { n: number; title: string; note: string; children: React.ReactNode }) {
  return (
    <section id={`v${n}`} className="border border-(--g-line) p-4 sm:p-6 relative scroll-mt-20">
      <span className="absolute -top-[9px] left-4 bg-(--g-bg) px-2 text-[11px] text-(--g-mut)">[{String(n).padStart(2, "0")}]</span>
      <h2 className="text-[20px] sm:text-[24px] font-bold tracking-tight" style={{ color: AMBER }}>{title}</h2>
      <p className="mt-1 text-[12.5px] text-(--g-mut) max-w-2xl leading-relaxed">{note}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

/* 01: phone-style screen time card */
export function PhoneCard({ s }: { s: S }) {
  const max = Math.max(1, ...s.apps.map(([, v]) => v));
  return (
    <div className="max-w-md rounded-3xl border border-(--g-line) p-5" style={{ fontFamily: "var(--font-dm-sans), system-ui, sans-serif" }}>
      <p className="text-[12px] text-(--g-mut) uppercase tracking-wider">Screen time · today</p>
      <p className="mt-1 text-[40px] font-bold leading-none">{hrs(s.todayTotal).replace("h", "h ")}</p>
      <p className="mt-1 text-[12.5px] text-(--g-mut)">{s.avg ? `${s.todayTotal > s.avg ? "above" : "below"} his daily average of ${hrs(Math.round(s.avg))}` : ""}</p>
      <div className="mt-4 h-2.5 rounded-full overflow-hidden flex bg-(--g-line)/40">
        {s.cats.map(([c, v]) => <div key={c} style={{ width: `${(v / s.catTotal) * 100}%`, background: cat(c).color }} title={`${cat(c).label} ${hrs(v)}`} />)}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] text-(--g-mut)">
        {s.cats.slice(0, 4).map(([c, v]) => <span key={c}><span style={{ color: cat(c).color }}>●</span> {cat(c).label} {hrs(v)}</span>)}
      </div>
      <p className="mt-5 text-[12px] text-(--g-mut) uppercase tracking-wider">Most used</p>
      <ul className="mt-2 space-y-2.5">
        {s.apps.slice(0, 5).map(([a, v]) => (
          <li key={a} className="grid grid-cols-[80px_1fr_56px] items-center gap-3 text-[13.5px]">
            <span className="truncate">{a}</span>
            <span className="h-1.5 rounded-full bg-(--g-line)/40"><span className="block h-full rounded-full" style={{ width: `${(v / max) * 100}%`, background: appColor(a) }} /></span>
            <span className="text-right text-(--g-mut) tabular-nums">{hrs(v)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* 02: htop-style process table */
export function Top({ s }: { s: S }) {
  const total = s.apps.reduce((a, [, v]) => a + v, 0) || 1;
  const [tick, setTick] = useState(0);
  useEffect(() => { const id = setInterval(() => setTick((t) => t + 1), 1000); return () => clearInterval(id); }, []);
  return (
    <div className="text-[12.5px] overflow-x-auto">
      <p className="text-(--g-mut)">keugene@nyc:~$ top -o time <span className="text-(--g-dim)"># refreshes every 60s</span></p>
      <p className="mt-2"><span className="text-(--g-mut)">up</span> {hrs(s.todayTotal)} <span className="text-(--g-mut)">today ·</span> work {hrs(s.work)} <span className="text-(--g-mut)">· status</span> <span className={s.online ? "text-[#3fb950]" : "text-(--g-dim)"}>{s.online ? "running" : `sleeping (${ago(s.seen ?? 0)})`}</span></p>
      <table className="mt-3 w-full min-w-[420px]">
        <thead><tr className="text-left" style={{ background: AMBER, color: "var(--g-bg)" }}><th className="px-2 font-bold">PID</th><th className="px-2 font-bold">APP</th><th className="px-2 font-bold text-right">TIME</th><th className="px-2 font-bold text-right">%</th><th className="px-2 font-bold w-1/3">LOAD</th></tr></thead>
        <tbody>
          {s.apps.slice(0, 8).map(([a, v], i) => (
            <tr key={a} className={i === 0 ? "bg-(--g-line)/40" : ""}>
              <td className="px-2 text-(--g-mut)">{1000 + i * 137 + (a.length * 31) % 97}</td>
              <td className="px-2">{a.toLowerCase()}</td>
              <td className="px-2 text-right tabular-nums">{hrs(v)}</td>
              <td className="px-2 text-right tabular-nums">{((v / total) * 100).toFixed(1)}</td>
              <td className="px-2 whitespace-nowrap" style={{ color: appColor(a) }}>{"|".repeat(Math.max(1, Math.round((v / total) * 30)))}<span className="text-(--g-dim)">{i === 0 && tick % 2 ? "▌" : ""}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* 03: work vs play ring */
export function Ring({ s }: { s: S }) {
  const play = s.catTotal - s.work;
  const r = 70, c = 2 * Math.PI * r, w = s.catTotal ? s.work / s.catTotal : 0;
  return (
    <div className="flex flex-wrap items-center gap-8">
      <svg width="180" height="180" viewBox="0 0 180 180" role="img" aria-label={`work ${hrs(s.work)}, everything else ${hrs(play)}`}>
        <circle cx="90" cy="90" r={r} fill="none" stroke="var(--g-line)" strokeWidth="16" />
        <circle cx="90" cy="90" r={r} fill="none" stroke="#f778ba" strokeWidth="16" strokeDasharray={`${c * (1 - w)} ${c}`} strokeDashoffset={-c * w} transform="rotate(-90 90 90)" />
        <circle cx="90" cy="90" r={r} fill="none" stroke={AMBER} strokeWidth="16" strokeDasharray={`${c * w} ${c}`} transform="rotate(-90 90 90)" />
        <text x="90" y="86" textAnchor="middle" fill="var(--g-fg)" fontSize="26" fontWeight="800">{Math.round(w * 100)}%</text>
        <text x="90" y="108" textAnchor="middle" fill="var(--g-mut)" fontSize="11">of today is work</text>
      </svg>
      <div className="text-[13px] space-y-1.5">
        <p><span style={{ color: AMBER }}>■</span> work <b className="ml-2">{hrs(s.work)}</b></p>
        <p><span className="text-[#f778ba]">■</span> everything else <b className="ml-2">{hrs(play)}</b></p>
        <p className="text-(--g-mut) text-[11.5px] pt-2">work = coding, job hunt, learning, talking, admin</p>
      </div>
    </div>
  );
}

/* 04: week of screen time, work highlighted */
export function WeekBars({ s }: { s: S }) {
  const max = Math.max(1, ...s.week.map((d) => d.total));
  return (
    <div>
      <div className="relative flex items-end gap-2 sm:gap-4 h-48 border-b border-(--g-line)">
        {s.avg > 0 && <div className="absolute inset-x-0 border-t border-dashed border-(--g-mut)/60" style={{ bottom: `${(s.avg / max) * 100}%` }}><span className="absolute right-0 -top-4 text-[10px] text-(--g-mut)">avg {hrs(Math.round(s.avg))}</span></div>}
        {s.week.map((d) => (
          <div key={d.day} className="flex-1 flex flex-col justify-end h-full" title={`${d.day} · ${hrs(d.total)} on screen · ${hrs(d.work)} work`}>
            <div className="w-full bg-(--g-line)/70 relative" style={{ height: `${(d.total / max) * 100}%` }}>
              <div className="absolute bottom-0 inset-x-0" style={{ height: d.total ? `${Math.min(1, d.work / d.total) * 100}%` : 0, background: AMBER }} />
            </div>
          </div>
        ))}
      </div>
      <div className="flex gap-2 sm:gap-4 mt-1.5">
        {s.week.map((d) => <div key={d.day} className="flex-1 text-center text-[10.5px] text-(--g-mut)">{wd(d.day)}<br /><span className="text-(--g-fg)">{hrs(d.total)}</span></div>)}
      </div>
      <p className="mt-3 text-[11px] text-(--g-mut)"><span style={{ color: AMBER }}>■</span> work · <span className="text-(--g-line)">■</span> rest of screen time</p>
    </div>
  );
}

/* 05: one-line stat strip */
export function Strip({ s }: { s: S }) {
  const f = s.last?.facts;
  const items: [string, string][] = [
    ["on screen today", hrs(s.todayTotal)],
    ["working", hrs(s.work)],
    ...(f ? ([["deep work yday", `${f.deep_min ?? 0}m`], ["focus yday", `${f.avg_focus ?? "–"}/10`], ["switches/hr", String(f.switches_per_hour ?? "–")]] as [string, string][]) : []),
  ];
  return (
    <div className="flex flex-wrap border border-(--g-line) divide-x divide-(--g-line)">
      {items.map(([k, v]) => (
        <div key={k} className="px-4 py-3 min-w-[120px] flex-1">
          <p className="text-[22px] font-bold leading-none tabular-nums" style={{ color: AMBER }}>{v}</p>
          <p className="mt-1.5 text-[10.5px] text-(--g-mut) uppercase tracking-wider">{k}</p>
        </div>
      ))}
    </div>
  );
}

/* 06: receipt */
export function Receipt({ s }: { s: S }) {
  const date = new Date().toLocaleDateString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric" }).toUpperCase();
  const line = (l: string, r: string, k?: string) => (
    <div key={k ?? l} className="flex gap-2"><span>{l}</span><span className="flex-1 overflow-hidden whitespace-nowrap text-(--g-dim)">{".".repeat(60)}</span><span className="tabular-nums">{r}</span></div>
  );
  return (
    <div className="max-w-xs mx-auto sm:mx-0 bg-[#fbf7ee] text-[#1a140c] px-5 py-6 text-[12px] leading-relaxed shadow-xl [--g-dim:#b5a88f]" style={{ clipPath: "polygon(0 0,100% 0,100% calc(100% - 8px),95% 100%,90% calc(100% - 8px),85% 100%,80% calc(100% - 8px),75% 100%,70% calc(100% - 8px),65% 100%,60% calc(100% - 8px),55% 100%,50% calc(100% - 8px),45% 100%,40% calc(100% - 8px),35% 100%,30% calc(100% - 8px),25% 100%,20% calc(100% - 8px),15% 100%,10% calc(100% - 8px),5% 100%,0 calc(100% - 8px))" }}>
      <p className="text-center font-bold tracking-widest">KEUGENE&apos;S SCREEN</p>
      <p className="text-center text-[10.5px]">{date} · NEW YORK, NY</p>
      <p className="my-2 text-center">--------------------------------</p>
      {s.apps.slice(0, 6).map(([a, v]) => line(a.toUpperCase(), hrs(v)))}
      <p className="my-2 text-center">--------------------------------</p>
      {s.cats.slice(0, 5).map(([c, v]) => line(cat(c).label.toUpperCase(), hrs(v), "c" + c))}
      <p className="my-2 text-center">================================</p>
      <div className="flex justify-between font-bold text-[13px]"><span>TOTAL</span><span>{hrs(s.todayTotal)}</span></div>
      <div className="flex justify-between"><span>OF WHICH WORK</span><span>{hrs(s.work)}</span></div>
      <p className="mt-3 text-center text-[10.5px]">THANK YOU FOR WATCHING<br />*** WATCHER ***</p>
    </div>
  );
}

/* 07: ascii bars */
export function Ascii({ s }: { s: S }) {
  const max = Math.max(1, ...s.apps.map(([, v]) => v));
  const W = 28;
  return (
    <pre className="text-[12.5px] leading-[1.55] overflow-x-auto">
      <span className="text-(--g-mut)">$ screentime --today</span>{"\n"}
      {s.apps.slice(0, 7).map(([a, v]) => {
        const n = Math.max(1, Math.round((v / max) * W));
        return <span key={a}>{a.toLowerCase().padEnd(10).slice(0, 10)} <span style={{ color: appColor(a) }}>{"█".repeat(n)}</span><span className="text-(--g-dim)">{"░".repeat(W - n)}</span> {hrs(v).padStart(6)}{"\n"}</span>;
      })}
      <span className="text-(--g-mut)">{"─".repeat(10 + W + 9)}</span>{"\n"}
      {"total".padEnd(10)} {" ".repeat(W)} <span style={{ color: AMBER }}>{hrs(s.todayTotal).padStart(6)}</span>
    </pre>
  );
}

/* 08: honest week report */
export function Report({ s }: { s: S }) {
  const f = s.week.filter((d) => d.facts);
  if (!f.length) return <p className="text-[12px] text-(--g-mut)">no finished days yet</p>;
  const sum = (k: "total" | "work" | "deep" | "play") => f.reduce((a, d) => a + d[k], 0);
  const best = [...f].sort((a, b) => b.work - a.work)[0];
  const focus = f.reduce((a, d) => a + (d.facts?.avg_focus ?? 0), 0) / f.length;
  const rows: [string, string][] = [
    ["screen time", `${hrs(Math.round(sum("total") / f.length))}/day`],
    ["work", `${hrs(Math.round(sum("work") / f.length))}/day`],
    ["deep work (25min+ unbroken)", `${hrs(Math.round(sum("deep") / f.length))}/day`],
    ["personal time", `${hrs(Math.round(sum("play") / f.length))}/day`],
    ["avg focus (claude's 1–10)", `${focus.toFixed(1)}`],
    ["best day", `${wd(best.day)} · ${hrs(best.work)} of work`],
  ];
  return (
    <div className="max-w-lg">
      <p className="text-[12px] text-(--g-mut) mb-2">last {f.length} days, averaged</p>
      <div className="divide-y divide-(--g-line) border-y border-(--g-line)">
        {rows.map(([k, v]) => <div key={k} className="flex justify-between py-2 text-[13.5px]"><span className="text-(--g-mut)">{k}</span><span className="font-bold tabular-nums">{v}</span></div>)}
      </div>
    </div>
  );
}

export default function ScreenTimeLab() {
  const live = useLive();
  const s = useScreen(live);
  const [theme, setTheme] = useState<Theme>("dark");
  return (
    <div className="min-h-screen bg-(--g-bg) text-(--g-fg) transition-colors" style={{ ...THEMES[theme], colorScheme: theme, fontFamily: "var(--font-mono-jb), ui-monospace, monospace" } as React.CSSProperties}>
      <div className="sticky top-0 z-50 bg-(--g-bg)/95 backdrop-blur border-b border-(--g-line) px-4 sm:px-8 py-3 flex flex-wrap items-center gap-3 text-[12px]">
        <Link href="/lab/watcher" className="text-(--g-mut) hover:text-(--g-fg)">← watcher prototypes</Link>
        <span className="font-bold" style={{ color: AMBER }}>screen time · 8 ways</span>
        <button onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))} className="ml-auto px-2 py-0.5 border border-(--g-line) hover:border-(--g-acc) flex items-center gap-1">{theme === "dark" ? <Sun size={12} /> : <Moon size={12} />}{theme === "dark" ? "light" : "dark"}</button>
      </div>
      <main className="px-4 sm:px-8 pt-8 pb-40 max-w-5xl mx-auto space-y-10">
        <p className="text-[12.5px] text-(--g-mut) leading-relaxed max-w-2xl">
          Same data, eight looks, all live from Watcher{live ? ` (updated ${ago(live.updated)})` : " (loading…)"}. Today&apos;s app times come from Watcher&apos;s 3-second samples; categories come from its 5-minute Claude checks.
          Legend: {Object.keys(CAT).slice(0, 4).map((c) => <span key={c} className="mr-2"><span style={{ color: cat(c).color }}>●</span> {cat(c).label}</span>)}
        </p>
        {!s ? <p className="text-(--g-mut)">loading the feed…</p> : (
          <>
            <Variant n={1} title="phone-style screen time" note="Looks like the Screen Time page on a phone: today's total, a category bar and your most-used apps."><PhoneCard s={s} /></Variant>
            <Variant n={2} title="top / htop" note="A process table of your apps today, ranked by time. Fits the terminal look of Glyph best."><Top s={s} /></Variant>
            <Variant n={3} title="work vs everything else" note="One ring: how much of today on screen was work."><Ring s={s} /></Variant>
            <Variant n={4} title="the week, work highlighted" note="Daily screen time for the week, with the work part filled in amber and the daily average dashed."><WeekBars s={s} /></Variant>
            <Variant n={5} title="stat strip" note="Five numbers in a row. The smallest footprint; could sit right under the hero."><Strip s={s} /></Variant>
            <Variant n={6} title="receipt" note="Today printed as a receipt. Silly, memorable, screenshot-able."><Receipt s={s} /></Variant>
            <Variant n={7} title="ascii bars" note="Plain-text bar chart of apps, in the same character style as the torus."><Ascii s={s} /></Variant>
            <Variant n={8} title="honest weekly report" note="Averages over the finished days, including the stuff that isn't work. The most transparent version."><Report s={s} /></Variant>
          </>
        )}
      </main>
    </div>
  );
}
