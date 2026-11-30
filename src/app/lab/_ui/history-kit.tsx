"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Sun, Moon } from "lucide-react";
import { AMBER, THEMES, type Theme } from "./glyph-kit";
import { useLive, hrs, ago, type Live } from "./live";

/**
 * Review page: screen time over the long run (week, month, year, all), drawn eight ways from Watcher's daily history.
 * Categories fold into four groups + a neutral "browsing & other" so the palette stays validated (dataviz
 * validate_palette: slots 1-4 of the reference palette pass CVD + lightness in both modes).
 */

export const GROUPS = [
  { key: "work", label: "other work", cats: ["job_hunting", "communication", "admin"], light: "#257de0", dark: "#338ced" },
  { key: "build", label: "building", cats: ["coding"], light: "#f47230", dark: "#e76624" },
  { key: "learn", label: "learning", cats: ["learning"], light: "#00b894", dark: "#00a888" },
  { key: "play", label: "personal", cats: ["personal", "gaming", "entertainment"], light: "#f2a600", dark: "#d28e05" },
  { key: "rest", label: "browsing & other", cats: ["browsing", "other"], light: "#a8a092", dark: "#5f5a52" },
] as const;
export type GKey = (typeof GROUPS)[number]["key"];
export const WORKISH: GKey[] = ["work", "build", "learn"];

export type Day = { day: string; date: Date; screen: number; g: Record<GKey, number>; deep: number; apps: [string, number][]; tracked: boolean };
export type Range = "7d" | "30d" | "1y" | "all";
const RANGES: [Range, string][] = [["7d", "week"], ["30d", "month"], ["1y", "year"], ["all", "all time"]];

export const ymd = (d: Date) => d.toISOString().slice(0, 10);
export const dayDate = (s: string) => new Date(s + "T12:00:00Z");
export const fmtDay = (s: string, o: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) => dayDate(s).toLocaleDateString("en-US", { ...o, timeZone: "UTC" }).toLowerCase();
export const h1 = (sec: number) => (sec / 3600).toFixed(1);

export function build(live: Live | null): Day[] {
  const hist = live?.history ?? [];
  const map = new Map(hist.map((h) => [h.day, h]));
  if (!hist.length) return [];
  const last = dayDate(hist[hist.length - 1].day);
  const out: Day[] = [];
  // a full year of days ending today, untracked days kept as gaps
  for (let k = 364; k >= 0; k--) {
    const d = new Date(last.getTime() - k * 864e5), key = ymd(d), h = map.get(key);
    const g = Object.fromEntries(GROUPS.map((x) => [x.key, 0])) as Record<GKey, number>;
    if (h) for (const x of GROUPS) for (const c of x.cats) g[x.key] += h.cats[c] ?? 0;
    const catSum = Object.values(g).reduce((a, b) => a + b, 0);
    out.push({ day: key, date: d, screen: h ? Math.max(h.active ?? 0, catSum) : 0, g, deep: h?.deep ?? 0, apps: h?.apps ?? [], tracked: Boolean(h && (h.active || catSum)) });
  }
  return out;
}

export function slice(days: Day[], r: Range) {
  if (r === "7d") return days.slice(-7);
  if (r === "30d") return days.slice(-30);
  if (r === "1y") return days;
  const first = days.findIndex((d) => d.tracked);
  return first < 0 ? [] : days.slice(first);
}

/* ── shared bits ── */

export function useTip() {
  const [tip, setTip] = useState<{ x: number; y: number; lines: string[] } | null>(null);
  const on = (lines: string[]) => (e: React.MouseEvent) => setTip({ x: e.clientX, y: e.clientY, lines });
  const off = () => setTip(null);
  const el = tip && (
    <div className="fixed z-[200] pointer-events-none border border-(--g-line) bg-(--g-bg) px-2.5 py-1.5 text-[11.5px] shadow-lg" style={{ left: tip.x + 12, top: tip.y + 12 }}>
      {tip.lines.map((l, i) => <p key={i} className={i ? "text-(--g-mut)" : "font-bold"}>{l}</p>)}
    </div>
  );
  return { on, off, el };
}
export const tipLines = (d: Day, theme: Theme) => [fmtDay(d.day, { weekday: "short", month: "short", day: "numeric" }), d.tracked ? `${hrs(d.screen)} on screen` : "not tracked", ...(d.tracked ? GROUPS.filter((x) => d.g[x.key]).map((x) => `${x.label} ${hrs(d.g[x.key])}`) : [])].concat(theme ? [] : []);

export function Legend({ theme }: { theme: Theme }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-(--g-mut)">
      {GROUPS.map((g) => <span key={g.key} className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[2px] inline-block" style={{ background: g[theme] }} />{g.label}</span>)}
    </div>
  );
}

export function Design({ n, title, note, children }: { n: number; title: string; note: string; children: React.ReactNode }) {
  return (
    <section id={`d${n}`} className="border border-(--g-line) p-4 sm:p-6 relative scroll-mt-28">
      <span className="absolute -top-[9px] left-4 bg-(--g-bg) px-2 text-[11px] text-(--g-mut)">[{String(n).padStart(2, "0")}]</span>
      <h2 className="text-[20px] sm:text-[24px] font-bold tracking-tight" style={{ color: AMBER }}>{title}</h2>
      <p className="mt-1 text-[12.5px] text-(--g-mut) max-w-2xl leading-relaxed">{note}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

/* 01: year heatmap */
export function YearHeat({ days, theme, tip }: { days: Day[]; theme: Theme; tip: ReturnType<typeof useTip> }) {
  const [metric, setMetric] = useState<"screen" | "work">("screen");
  const val = (d: Day) => (metric === "screen" ? d.screen : WORKISH.reduce((a, k) => a + d.g[k], 0));
  const max = Math.max(1, ...days.map(val));
  const lead = days.length ? days[0].date.getUTCDay() : 0;
  const cells: (Day | null)[] = [...Array(lead).fill(null), ...days];
  const months: { col: number; label: string }[] = [];
  cells.forEach((c, i) => { if (c && c.date.getUTCDate() === 1) months.push({ col: Math.floor(i / 7), label: fmtDay(c.day, { month: "short" }) }); });
  return (
    <div>
      <div className="flex gap-1 mb-3 text-[11px]">
        {(["screen", "work"] as const).map((m) => <button key={m} onClick={() => setMetric(m)} className={`px-2 py-0.5 border ${metric === m ? "border-(--g-acc) text-(--g-fg)" : "border-(--g-line) text-(--g-mut)"}`}>{m === "screen" ? "screen time" : "work time"}</button>)}
      </div>
      <div className="overflow-x-auto pb-1">
        <div className="relative w-max pt-4">
          {months.map((m) => <span key={m.label + m.col} className="absolute top-0 text-[10px] text-(--g-mut)" style={{ left: m.col * 14 }}>{m.label}</span>)}
          <div className="grid grid-rows-7 grid-flow-col gap-[3px]">
            {cells.map((c, i) => c === null ? <div key={i} className="w-[11px] h-[11px]" /> : (
              <div key={c.day} onMouseMove={tip.on(tipLines(c, theme))} onMouseLeave={tip.off} className="w-[11px] h-[11px] rounded-[2px]"
                style={{ background: !c.tracked ? "color-mix(in srgb, var(--g-line) 40%, transparent)" : `color-mix(in srgb, ${theme === "dark" ? "#e76624" : "#f47230"} ${Math.round(18 + (val(c) / max) * 82)}%, transparent)` }} />
            ))}
          </div>
        </div>
      </div>
      <p className="mt-2 text-[11px] text-(--g-mut)">less <span className="inline-flex gap-[2px] align-middle mx-1">{[18, 40, 62, 82, 100].map((p) => <span key={p} className="w-[10px] h-[10px] rounded-[2px] inline-block" style={{ background: `color-mix(in srgb, ${theme === "dark" ? "#e76624" : "#f47230"} ${p}%, transparent)` }} />)}</span> more · max {hrs(max)} · faint = not tracked yet</p>
    </div>
  );
}

/* 02: month calendar */
export function Calendar({ days, theme, tip }: { days: Day[]; theme: Theme; tip: ReturnType<typeof useTip> }) {
  const last = days[days.length - 1];
  const [off, setOff] = useState(0);
  const ref = new Date(Date.UTC(last.date.getUTCFullYear(), last.date.getUTCMonth() - off, 1));
  const y = ref.getUTCFullYear(), m = ref.getUTCMonth();
  const n = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const map = new Map(days.map((d) => [d.day, d]));
  const max = Math.max(1, ...days.map((d) => d.screen));
  return (
    <div>
      <div className="flex items-center gap-3 mb-3 text-[12px]">
        <button onClick={() => setOff((o) => o + 1)} className="px-2 border border-(--g-line) hover:border-(--g-acc)">‹</button>
        <span className="font-bold w-28 text-center">{ref.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).toLowerCase()}</span>
        <button disabled={off === 0} onClick={() => setOff((o) => Math.max(0, o - 1))} className="px-2 border border-(--g-line) hover:border-(--g-acc) disabled:opacity-30">›</button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-[10.5px] text-(--g-mut) mb-1">{["sun", "mon", "tue", "wed", "thu", "fri", "sat"].map((d) => <span key={d} className="px-1">{d}</span>)}</div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: ref.getUTCDay() }).map((_, i) => <div key={"x" + i} />)}
        {Array.from({ length: n }).map((_, i) => {
          const key = ymd(new Date(Date.UTC(y, m, i + 1, 12))), d = map.get(key);
          return (
            <div key={key} onMouseMove={d ? tip.on(tipLines(d, theme)) : undefined} onMouseLeave={tip.off} className={`border p-1.5 min-h-[64px] flex flex-col justify-between ${d?.tracked ? "border-(--g-line)" : "border-(--g-line)/40 opacity-50"}`}>
              <span className="text-[10.5px] text-(--g-mut)">{i + 1}</span>
              {d?.tracked && (
                <div>
                  <p className="text-[12.5px] font-bold tabular-nums">{h1(d.screen)}<span className="text-(--g-mut) font-normal">h</span></p>
                  <div className="mt-1 h-1.5 flex gap-px" style={{ width: `${Math.max(12, (d.screen / max) * 100)}%` }}>
                    {GROUPS.filter((x) => d.g[x.key]).map((x) => <span key={x.key} className="h-full first:rounded-l-[2px] last:rounded-r-[2px]" style={{ flex: d.g[x.key], background: x[theme] }} />)}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* 03: stacked bars over time */
export function Stacked({ days, theme, range, tip }: { days: Day[]; theme: Theme; range: Range; tip: ReturnType<typeof useTip> }) {
  // a year is 52 weekly bars; a week or month is one bar a day
  const weekly = range === "1y" || (range === "all" && days.length > 45);
  const bars: Day[] = !weekly ? days : (() => {
    const out: Day[] = [];
    for (let i = 0; i < days.length; i += 7) {
      const wk = days.slice(i, i + 7);
      const g = Object.fromEntries(GROUPS.map((x) => [x.key, wk.reduce((a, d) => a + d.g[x.key], 0)])) as Record<GKey, number>;
      out.push({ day: wk[0].day, date: wk[0].date, screen: wk.reduce((a, d) => a + d.screen, 0), g, deep: 0, apps: [], tracked: wk.some((d) => d.tracked) });
    }
    return out;
  })();
  const max = Math.max(1, ...bars.map((b) => b.screen));
  return (
    <div>
      <Legend theme={theme} />
      <div className="mt-3 flex items-end gap-[2px] h-52 border-b border-(--g-line)">
        {bars.map((b) => {
          const other = Math.max(0, b.screen - Object.values(b.g).reduce((a, v) => a + v, 0));
          return (
            <div key={b.day} onMouseMove={tip.on([weekly ? `week of ${fmtDay(b.day)}` : fmtDay(b.day, { weekday: "short", month: "short", day: "numeric" }), b.tracked ? `${hrs(b.screen)} on screen` : "not tracked", ...GROUPS.filter((x) => b.g[x.key]).map((x) => `${x.label} ${hrs(b.g[x.key])}`)])} onMouseLeave={tip.off}
              className="flex-1 h-full flex flex-col justify-end gap-[2px] min-w-[3px]">
              {other > 0 && <div style={{ height: `${(other / max) * 100}%`, background: GROUPS[4][theme] }} />}
              {[...GROUPS].reverse().filter((x) => b.g[x.key]).map((x, i, arr) => <div key={x.key} className={i === arr.length - 1 ? "" : ""} style={{ height: `${(b.g[x.key] / max) * 100}%`, background: x[theme], borderRadius: i === 0 && !other ? "3px 3px 0 0" : 0 }} />)}
            </div>
          );
        })}
      </div>
      <div className="flex justify-between mt-1 text-[10.5px] text-(--g-mut)"><span>{bars[0] && fmtDay(bars[0].day)}</span><span>{weekly ? "one bar per week" : "one bar per day"}</span><span>{bars.length ? "today" : ""}</span></div>
    </div>
  );
}

/* 04: wrapped */
export function Wrapped({ days, all }: { days: Day[]; all: Day[] }) {
  const t = days.filter((d) => d.tracked);
  if (!t.length) return <p className="text-[12px] text-(--g-mut)">nothing tracked in this range yet</p>;
  const total = t.reduce((a, d) => a + d.screen, 0);
  const work = t.reduce((a, d) => a + WORKISH.reduce((s, k) => s + d.g[k], 0), 0);
  const apps: Record<string, number> = {};
  for (const d of t) for (const [a, s] of d.apps) apps[a] = (apps[a] ?? 0) + s;
  const topApp = Object.entries(apps).sort((a, b) => b[1] - a[1])[0];
  const g = GROUPS.map((x) => [x, t.reduce((a, d) => a + d.g[x.key], 0)] as const).sort((a, b) => b[1] - a[1])[0];
  const best = [...t].sort((a, b) => b.screen - a.screen)[0];
  let streak = 0, cur = 0;
  for (const d of all) { cur = WORKISH.reduce((s, k) => s + d.g[k], 0) >= 3600 ? cur + 1 : 0; streak = Math.max(streak, cur); }
  const cards: [string, string, string][] = [
    [`${Math.round(total / 3600)}h`, "on screen", `${t.length} days tracked`],
    [`${Math.round((work / Math.max(1, total)) * 100)}%`, "of it was work", `${Math.round(work / 3600)}h of building, learning and job stuff`],
    [topApp ? topApp[0].toLowerCase() : "–", "top app", topApp ? `${Math.round(topApp[1] / 3600)}h` : ""],
    [g[0].label, "most of my time", `${Math.round(g[1] / 3600)}h`],
    [fmtDay(best.day), "biggest day", `${hrs(best.screen)} on screen`],
    [`${streak}d`, "longest streak", "days in a row with 1h+ of work"],
  ];
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
      {cards.map(([big, label, sub], i) => (
        <div key={label} className="p-4 min-h-[130px] flex flex-col justify-between" style={{ background: i % 3 === 0 ? "var(--g-acc)" : "color-mix(in srgb, var(--g-line) 55%, transparent)", color: i % 3 === 0 ? "var(--g-bg)" : "var(--g-fg)" }}>
          <p className="text-[11px] uppercase tracking-widest opacity-75">{label}</p>
          <div>
            <p className="text-[clamp(24px,4vw,36px)] font-extrabold leading-none tracking-tight">{big}</p>
            <p className="mt-1.5 text-[11px] opacity-75">{sub}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

/* 05: line chart, screen vs work, 7-day average */
export function Lines({ days, theme, tip }: { days: Day[]; theme: Theme; tip: ReturnType<typeof useTip> }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720, H = 200, P = 28;
  const pts = days.map((d) => ({ d, s: d.tracked ? d.screen : null, w: d.tracked ? WORKISH.reduce((a, k) => a + d.g[k], 0) : null }));
  const max = Math.max(3600, ...pts.map((p) => p.s ?? 0));
  const x = (i: number) => P + (i / Math.max(1, pts.length - 1)) * (W - P * 2);
  const y = (v: number) => H - 20 - (v / max) * (H - 40);
  const avg = (k: "s" | "w") => pts.map((_, i) => { const win = pts.slice(Math.max(0, i - 6), i + 1).filter((p) => p[k] !== null); return win.length ? win.reduce((a, p) => a + (p[k] as number), 0) / win.length : null; });
  // a gap (untracked day) lifts the pen, so the line never bridges missing data
  const path = (vals: (number | null)[]) => {
    let d = "", pen = false;
    vals.forEach((v, i) => { if (v === null) { pen = false; return; } d += `${pen ? "L" : "M"}${x(i)},${y(v)}`; pen = true; });
    return d;
  };
  const sA = avg("s"), wA = avg("w");
  const ticks = [0, max / 2, max];
  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[520px] h-auto" onMouseLeave={() => { setHover(null); tip.off(); }}>
        {ticks.map((t) => <g key={t}><line x1={P} x2={W - P} y1={y(t)} y2={y(t)} stroke="var(--g-line)" strokeDasharray={t ? "2 4" : ""} /><text x={P - 4} y={y(t) + 3} textAnchor="end" fontSize="9" fill="var(--g-mut)">{Math.round(t / 3600)}h</text></g>)}
        <path d={path(sA)} fill="none" stroke={theme === "dark" ? "#338ced" : "#257de0"} strokeWidth="2" strokeLinejoin="round" />
        <path d={path(wA)} fill="none" stroke={theme === "dark" ? "#e76624" : "#f47230"} strokeWidth="2" strokeLinejoin="round" />
        {pts.map((p, i) => p.s !== null && <circle key={i} cx={x(i)} cy={y(p.s)} r="2.5" fill={theme === "dark" ? "#338ced" : "#257de0"} opacity="0.45" />)}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={10} y2={H - 20} stroke="var(--g-mut)" />}
        {pts.map((p, i) => <rect key={"h" + i} x={x(i) - (W / pts.length) / 2} y={0} width={W / pts.length} height={H} fill="transparent"
          onMouseMove={(e) => { setHover(i); tip.on([fmtDay(p.d.day, { weekday: "short", month: "short", day: "numeric" }), p.s === null ? "not tracked" : `screen ${hrs(p.s)} · work ${hrs(p.w ?? 0)}`, sA[i] !== null ? `7-day avg: screen ${hrs(Math.round(sA[i]!))} · work ${hrs(Math.round(wA[i] ?? 0))}` : ""])(e); }} />)}
        <text x={W - P} y={sA[sA.length - 1] !== null ? y(sA[sA.length - 1]!) - 6 : 12} textAnchor="end" fontSize="10" fill="var(--g-fg)">screen (7-day avg)</text>
        <text x={W - P} y={wA[wA.length - 1] !== null ? y(wA[wA.length - 1]!) + 14 : 24} textAnchor="end" fontSize="10" fill="var(--g-fg)">work (7-day avg)</text>
      </svg>
      <p className="text-[11px] text-(--g-mut) mt-1">dots = single days · lines = rolling 7-day average · gaps = not tracked</p>
    </div>
  );
}

/* 06: where it went (proportional blocks) */
export function Blocks({ days, theme }: { days: Day[]; theme: Theme }) {
  const t = days.filter((d) => d.tracked);
  const g = GROUPS.map((x) => ({ x, v: t.reduce((a, d) => a + d.g[x.key], 0) })).filter((e) => e.v > 0).sort((a, b) => b.v - a.v);
  const total = g.reduce((a, e) => a + e.v, 0) || 1;
  const apps: Record<string, number> = {};
  for (const d of t) for (const [a, s] of d.apps) apps[a] = (apps[a] ?? 0) + s;
  const topApps = Object.entries(apps).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const appTotal = topApps.reduce((a, [, v]) => a + v, 0) || 1;
  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] text-(--g-mut) mb-1.5">by activity</p>
        <div className="flex h-24 gap-[2px]">
          {g.map(({ x, v }) => (
            <div key={x.key} className="relative p-2 min-w-0 overflow-hidden" style={{ flex: v, background: x[theme] }}>
              {v / total > 0.07 && <p className="text-[11.5px] font-bold leading-tight" style={{ color: "#111" }}>{x.label}<br /><span className="font-normal">{Math.round(v / 3600)}h · {Math.round((v / total) * 100)}%</span></p>}
            </div>
          ))}
        </div>
      </div>
      {topApps.length > 0 && (
        <div>
          <p className="text-[11px] text-(--g-mut) mb-1.5">by app</p>
          <div className="flex h-14 gap-[2px]">
            {topApps.map(([a, v], i) => (
              <div key={a} className="p-2 min-w-0 overflow-hidden border border-(--g-line)" style={{ flex: v, background: i === 0 ? "color-mix(in srgb, var(--g-acc) 25%, transparent)" : "transparent" }}>
                {v / appTotal > 0.06 && <p className="text-[11.5px] leading-tight truncate"><b>{a.toLowerCase()}</b> {Math.round(v / 3600)}h</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* 07: weekday averages */
export function Weekdays({ days, theme }: { days: Day[]; theme: Theme }) {
  const names = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const agg = names.map((n, i) => {
    const t = days.filter((d) => d.tracked && d.date.getUTCDay() === i);
    const s = t.length ? t.reduce((a, d) => a + d.screen, 0) / t.length : 0;
    const w = t.length ? t.reduce((a, d) => a + WORKISH.reduce((x, k) => x + d.g[k], 0), 0) / t.length : 0;
    return { n, s, w, k: t.length };
  });
  const max = Math.max(1, ...agg.map((a) => a.s));
  const order = [1, 2, 3, 4, 5, 6, 0];
  return (
    <div className="space-y-2 max-w-xl">
      {order.map((i) => { const a = agg[i]; return (
        <div key={a.n} className="grid grid-cols-[34px_1fr_120px] items-center gap-3 text-[12px]">
          <span className="text-(--g-mut)">{a.n}</span>
          <div className="h-4 bg-(--g-line)/30 relative rounded-r-[3px] overflow-hidden" style={{ width: `${(a.s / max) * 100}%` }}>
            <div className="absolute inset-y-0 left-0" style={{ width: `${a.s ? (a.w / a.s) * 100 : 0}%`, background: theme === "dark" ? "#e76624" : "#f47230" }} />
            <div className="absolute inset-0 bg-(--g-mut)/25 -z-10" />
          </div>
          <span className="tabular-nums text-right">{a.k ? <>{hrs(Math.round(a.s))} <span className="text-(--g-mut)">· {hrs(Math.round(a.w))} work</span></> : <span className="text-(--g-dim)">–</span>}</span>
        </div>
      ); })}
      <p className="text-[11px] text-(--g-mut) pt-1">average per weekday · orange = work part · grey = rest of screen time</p>
    </div>
  );
}

/* 08: terminal weekly log */
export function WeekLog({ days }: { days: Day[] }) {
  const SP = "▁▂▃▄▅▆▇█";
  // calendar weeks, Monday first, newest on top, so the "m t w t f s s" columns are real weekdays
  const byMon = new Map<string, (Day | null)[]>();
  for (const d of days) {
    const dow = (d.date.getUTCDay() + 6) % 7;
    const mon = ymd(new Date(d.date.getTime() - dow * 864e5));
    if (!byMon.has(mon)) byMon.set(mon, Array(7).fill(null));
    byMon.get(mon)![dow] = d;
  }
  const weeks = [...byMon.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([mon, w]) => ({ mon, w }));
  const max = Math.max(1, ...days.map((d) => d.screen));
  const rows = weeks.filter(({ w }) => w.some((d) => d?.tracked));
  const first = days.find((d) => d.tracked);
  return (
    <pre className="text-[12.5px] leading-[1.7] overflow-x-auto">
      <span className="text-(--g-mut)">$ watcher log --weekly</span>{"\n"}
      <span className="text-(--g-dim)">{"week of".padEnd(10)}{"m t w t f s s".padEnd(16)}{"screen".padStart(8)}{"work".padStart(8)}{"  deep"}</span>{"\n"}
      {rows.map(({ mon, w }) => {
        const t = w.filter((d): d is Day => Boolean(d));
        const s = t.reduce((a, d) => a + d.screen, 0), wk = t.reduce((a, d) => a + WORKISH.reduce((x, k) => x + d.g[k], 0), 0), deep = t.reduce((a, d) => a + d.deep, 0);
        const spark = w.map((d) => (d?.tracked ? SP[Math.min(7, Math.floor((d.screen / max) * 8))] : "·")).join(" ");
        return <span key={mon}>{fmtDay(mon).padEnd(10)}<span style={{ color: AMBER }}>{spark.padEnd(16)}</span>{`${Math.round(s / 3600)}h`.padStart(8)}{`${Math.round((wk / Math.max(1, s)) * 100)}%`.padStart(8)}{`${Math.round(deep / 3600)}h`.padStart(6)}{"\n"}</span>;
      })}
      <span className="text-(--g-dim)">{rows.length} weeks · tracking since {first ? fmtDay(first.day) : "–"}</span>
    </pre>
  );
}

export default function HistoryLab() {
  const live = useLive();
  const [theme, setTheme] = useState<Theme>("dark");
  const [range, setRange] = useState<Range>("30d");
  const tip = useTip();
  const all = useMemo(() => build(live), [live]);
  const days = useMemo(() => slice(all, range), [all, range]);
  const tracked = all.filter((d) => d.tracked);
  const ranged = range !== "1y" && range !== "all";

  return (
    <div className="min-h-screen bg-(--g-bg) text-(--g-fg) transition-colors" style={{ ...THEMES[theme], colorScheme: theme, fontFamily: "var(--font-mono-jb), ui-monospace, monospace" } as React.CSSProperties}>
      <div className="sticky top-0 z-50 bg-(--g-bg)/95 backdrop-blur border-b border-(--g-line) px-4 sm:px-8 py-3 flex flex-wrap items-center gap-3 text-[12px]">
        <Link href="/lab/screentime" className="text-(--g-mut) hover:text-(--g-fg)">← today</Link>
        <span className="font-bold" style={{ color: AMBER }}>screen time history · 8 designs</span>
        <span className="ml-auto flex items-center gap-1 text-(--g-mut)">
          range:
          {RANGES.map(([r, l]) => <button key={r} onClick={() => setRange(r)} className={`px-2 py-0.5 border ${range === r ? "border-(--g-acc) bg-(--g-acc) text-(--g-bg)" : "border-(--g-line) hover:border-(--g-acc)"}`}>{l}</button>)}
          <button onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))} className="ml-2 px-2 py-0.5 border border-(--g-line) hover:border-(--g-acc) flex items-center gap-1">{theme === "dark" ? <Sun size={12} /> : <Moon size={12} />}{theme === "dark" ? "light" : "dark"}</button>
        </span>
      </div>
      <main className="px-4 sm:px-8 pt-8 pb-40 max-w-5xl mx-auto space-y-10">
        <p className="text-[12.5px] text-(--g-mut) leading-relaxed max-w-2xl">
          {live ? <>Watcher has tracked <b className="text-(--g-fg)">{tracked.length} days</b> so far (since {tracked[0] ? fmtDay(tracked[0].day) : "–"}), so the year views are mostly empty for now and fill in as it runs. Updated {ago(live.updated)}.</> : "loading the feed…"}{" "}
          The <span style={{ color: AMBER }}>range</span> switch up top changes designs 3–8; 1 and 2 always cover the year / a month.
        </p>
        {all.length > 0 && (
          <>
            <Design n={1} title="year heatmap" note="GitHub-style: a square per day for the last 12 months, darker = more hours. Toggle screen time vs work time."><YearHeat days={all} theme={theme} tip={tip} /></Design>
            <Design n={2} title="calendar" note="A real month calendar: hours on screen each day with a mini bar of what they went to. Arrows page through months."><Calendar days={all} theme={theme} tip={tip} /></Design>
            <Design n={3} title="stacked bars over time" note={`What each ${ranged ? "day" : "week"} went to, stacked. A year switches to one bar per week.`}><Stacked days={days} theme={theme} range={range} tip={tip} /></Design>
            <Design n={4} title="wrapped" note="Spotify Wrapped for my screen: six big numbers for the range."><Wrapped days={days} all={all} /></Design>
            <Design n={5} title="trend lines" note="Screen time and work time as rolling 7-day averages, with each day as a dot. Shows whether I'm trending up or down."><Lines days={days} theme={theme} tip={tip} /></Design>
            <Design n={6} title="where it went" note="The whole range split into proportional blocks: by activity, then by app."><Blocks days={days} theme={theme} /></Design>
            <Design n={7} title="by weekday" note="Average day for each weekday, work part highlighted. Which days I actually show up."><Weekdays days={days} theme={theme} /></Design>
            <Design n={8} title="terminal weekly log" note="One line per week with a sparkline of the days, total hours, % work and deep work. The most Glyph-like."><WeekLog days={days} /></Design>
          </>
        )}
      </main>
      {tip.el}
    </div>
  );
}
