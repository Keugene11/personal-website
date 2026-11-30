"use client";

import { useMemo, useState } from "react";
import { AMBER, type Theme } from "./glyph-kit";
import { type Live } from "./live";
import { build, fmtDay, ymd, type Day } from "./history-kit";

/*
 * Ten ways to show ONE number, hours on screen, over the past week / month / year.
 * Every mark shows its exact number on hover (GitHub-contributions style), and darker = more.
 */

type P = "week" | "month" | "year";
const N: Record<P, number> = { week: 7, month: 30, year: 365 };

/** "7h 12m", "45m", "0m" */
export const hm = (sec: number) => { const m = Math.round(sec / 60); return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m` : `${m}m`; };
const h1 = (sec: number) => (sec / 3600).toFixed(1);
const longDay = (d: string) => fmtDay(d, { weekday: "short", month: "short", day: "numeric" });

type Pt = { key: string; label: string; sec: number; tracked: boolean; date: Date };
const dayPts = (days: Day[]): Pt[] => days.map((d) => ({ key: d.day, label: longDay(d.day), sec: d.screen, tracked: d.tracked, date: d.date }));
/** Year rolled up into calendar months (for designs where 365 marks would be too many). */
function monthPts(days: Day[]): Pt[] {
  const m = new Map<string, Pt>();
  for (const d of days) {
    const k = d.day.slice(0, 7);
    const p = m.get(k) ?? { key: k, label: d.date.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).toLowerCase(), sec: 0, tracked: false, date: d.date };
    p.sec += d.screen; p.tracked ||= d.tracked; m.set(k, p);
  }
  return [...m.values()];
}
/** Year rolled up into weeks. */
function weekPts(days: Day[]): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < days.length; i += 7) {
    const w = days.slice(i, i + 7);
    out.push({ key: w[0].day, label: `week of ${fmtDay(w[0].day)}`, sec: w.reduce((a, d) => a + d.screen, 0), tracked: w.some((d) => d.tracked), date: w[0].date });
  }
  return out;
}

/** Five GitHub-style levels: 0 = none, 1-4 by share of the period's busiest mark. */
const level = (sec: number, max: number) => (sec <= 0 ? 0 : Math.min(4, 1 + Math.floor((sec / Math.max(1, max)) * 3.999)));
const SHADE = [0, 30, 52, 76, 100];
const fill = (lv: number, tracked = true) => (!tracked ? "color-mix(in srgb, var(--g-line) 35%, transparent)" : lv === 0 ? "color-mix(in srgb, var(--g-line) 80%, transparent)" : `color-mix(in srgb, ${AMBER} ${SHADE[lv]}%, color-mix(in srgb, var(--g-line) 60%, transparent))`);
const ink = (lv: number) => (lv >= 3 ? "var(--g-bg)" : "var(--g-fg)");

/* ── shared chrome ── */

/** GitHub's tooltip: dark bubble centered above the hovered mark. */
function useHover() {
  const [t, set] = useState<{ x: number; y: number; a: string; b: string } | null>(null);
  const on = (a: string, b: string) => (e: React.MouseEvent<Element>) => {
    const r = (e.currentTarget as Element).getBoundingClientRect();
    set({ x: r.left + r.width / 2, y: r.top, a, b });
  };
  const off = () => set(null);
  const el = t && (
    <div className="fixed z-[200] pointer-events-none -translate-x-1/2 -translate-y-full rounded-md bg-[#24292f] text-white px-2.5 py-1.5 text-[12px] whitespace-nowrap shadow-lg" style={{ left: t.x, top: t.y - 8, fontFamily: "var(--font-dm-sans), system-ui, sans-serif" }}>
      <b>{t.a}</b> <span className="text-white/75">{t.b}</span>
      <span className="absolute left-1/2 -translate-x-1/2 top-full border-[5px] border-transparent border-t-[#24292f]" />
    </div>
  );
  return { on, off, el };
}
type Hover = ReturnType<typeof useHover>;
const tipFor = (h: Hover, p: Pt) => ({ onMouseEnter: h.on(p.tracked ? `${hm(p.sec)} on screen` : "not tracked", `· ${p.label}`), onMouseLeave: h.off });

function Tabs({ p, set }: { p: P; set: (p: P) => void }) {
  return (
    <span className="inline-flex gap-1 text-[11px]">
      {(["week", "month", "year"] as P[]).map((o) => <button key={o} onClick={() => set(o)} className={`px-2.5 py-0.5 border ${p === o ? "border-(--g-acc) bg-(--g-acc) text-(--g-bg)" : "border-(--g-line) text-(--g-mut) hover:border-(--g-acc)"}`}>{o}</button>)}
    </span>
  );
}
function Legend() {
  return <span className="inline-flex items-center gap-1 text-[11px] text-(--g-mut)">less{[0, 1, 2, 3, 4].map((l) => <span key={l} className="w-[11px] h-[11px] rounded-[2px] inline-block" style={{ background: fill(l) }} />)}more</span>;
}

/** Everything a design needs for the chosen period. */
function usePeriod(live: Live | null, init: P = "year") {
  const all = useMemo(() => build(live), [live]);
  const [p, set] = useState<P>(init);
  const days = all.slice(-N[p]);
  const t = days.filter((d) => d.tracked);
  const total = t.reduce((a, d) => a + d.screen, 0);
  const best = [...t].sort((a, b) => b.screen - a.screen)[0];
  const first = all.find((d) => d.tracked);
  return { all, p, set, days, total, avg: t.length ? total / t.length : 0, best, tracked: t.length, first };
}
type Per = ReturnType<typeof usePeriod>;

function Frame({ cmd, per, children, legend = true }: { cmd: string; per: Per; children: React.ReactNode; legend?: boolean }) {
  return (
    <section className="mb-20">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-1">
        <p className="text-[12px] text-(--g-mut)">$ {cmd} --{per.p}</p>
        <Tabs p={per.p} set={per.set} />
      </div>
      <p className="text-[15px] mb-5"><b>{Math.round(per.total / 3600).toLocaleString()} hours</b> on screen in the last {per.p}
        <span className="text-(--g-mut) text-[12.5px]"> · avg {hm(per.avg)}/day{per.best ? ` · most ${hm(per.best.screen)} on ${fmtDay(per.best.day)}` : ""}</span></p>
      {children}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-(--g-mut)">
        <span>{per.first ? `tracking since ${fmtDay(per.first.day)} · hover anything for the exact number` : ""}</span>
        {legend && <Legend />}
      </div>
    </section>
  );
}

/* ── 01 · github contributions ── */
export function Contrib({ live }: { live: Live | null }) {
  const per = usePeriod(live, "year");
  const hov = useHover();
  if (!per.all.length) return null;
  const pts = dayPts(per.days);
  const max = Math.max(1, ...pts.map((x) => x.sec));
  const size = per.p === "year" ? 11 : per.p === "month" ? 26 : 46, gap = per.p === "year" ? 3 : 5;
  const lead = pts[0].date.getUTCDay();
  const cells: (Pt | null)[] = [...Array(lead).fill(null), ...pts];
  const months: { col: number; label: string }[] = [];
  cells.forEach((c, i) => { if (c && (c.date.getUTCDate() === 1 || i === lead)) { const col = Math.floor(i / 7); if (!months.some((m) => col - m.col < 3)) months.push({ col, label: c.date.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }) }); } });
  return (
    <Frame cmd="git log --graph --screen" per={per}>
      <div className="overflow-x-auto pb-1 border border-(--g-line) rounded-md p-4">
        <div className="flex gap-2 w-max">
          <div className="grid grid-rows-7 text-[10px] text-(--g-mut) pt-5" style={{ gap, gridAutoRows: size }}>
            {["", "Mon", "", "Wed", "", "Fri", ""].map((d, i) => <span key={i} style={{ height: size, lineHeight: `${size}px` }}>{per.p === "week" ? "" : d}</span>)}
          </div>
          <div className="relative pt-5">
            {per.p !== "week" && months.map((m) => <span key={m.col} className="absolute top-0 text-[10.5px] text-(--g-mut)" style={{ left: m.col * (size + gap) }}>{m.label}</span>)}
            <div className="grid grid-rows-7 grid-flow-col" style={{ gap }}>
              {cells.map((c, i) => c === null ? <span key={i} style={{ width: size, height: size }} /> : (
                <span key={c.key} {...tipFor(hov, c)} className="rounded-[3px] outline-offset-1 hover:outline hover:outline-1 hover:outline-(--g-fg)" style={{ width: size, height: size, background: fill(level(c.sec, max), c.tracked) }} />
              ))}
            </div>
          </div>
        </div>
      </div>
      {hov.el}
    </Frame>
  );
}

/* ── 02 · skyline with numbers ── */
export function SkylineNums({ live, theme }: { live: Live | null; theme: Theme }) {
  const per = usePeriod(live, "month");
  const hov = useHover();
  if (!per.all.length) return null;
  const pts = per.p === "year" ? weekPts(per.days) : dayPts(per.days);
  const max = Math.max(1, ...pts.map((x) => x.sec));
  const W = 900, H = 250, gap = per.p === "week" ? 22 : 4, bw = (W - gap * (pts.length - 1)) / pts.length;
  const labelAll = pts.length <= 31;
  return (
    <Frame cmd="skyline" per={per} legend={false}>
      <div className="relative overflow-hidden border border-(--g-line)" style={{ background: theme === "dark" ? "linear-gradient(#0e1424,#0b0a08)" : "linear-gradient(#cfd9e6,#f3ecdf)" }}>
        <svg viewBox={`0 0 ${W} ${H + 40}`} className="w-full h-auto block">
          {pts.map((x, i) => {
            const bh = x.tracked ? Math.max(8, (x.sec / max) * (H - 50)) : 3, bx = i * (bw + gap), by = H - bh + 20;
            const rows = Math.floor(bh / 11), cols = Math.max(1, Math.floor(bw / 8));
            return (
              <g key={x.key} {...tipFor(hov, x)} className="cursor-default">
                <rect x={bx} y={20} width={bw} height={H} fill="transparent" />
                <rect x={bx} y={by} width={bw} height={bh} fill={x.sec === max ? AMBER : theme === "dark" ? "#24201a" : "#5f5446"} />
                {bw >= 7 && Array.from({ length: rows * cols }).map((_, k) => ((k * 7919 + i * 31) % 3 === 0) && <rect key={k} x={bx + 2 + (k % cols) * (bw - 2) / cols} y={by + 4 + Math.floor(k / cols) * 11} width={Math.max(2, (bw - 2) / cols - 3)} height={5} fill={x.sec === max ? "#fff3" : "#f5d38a"} opacity="0.55" />)}
                {x.tracked && (labelAll || x.sec === max) && <text x={bx + bw / 2} y={by - 5} textAnchor="middle" fontSize={per.p === "week" ? 14 : 10} fontWeight="700" fill="var(--g-fg)">{h1(x.sec)}</text>}
                {per.p !== "month" && <text x={bx + bw / 2} y={H + 36} textAnchor="middle" fontSize="10" fill="var(--g-mut)">{per.p === "week" ? x.date.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }).toLowerCase() : x.date.getUTCDate() <= 7 ? x.date.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }).toLowerCase() : ""}</text>}
              </g>
            );
          })}
          <line x1={0} x2={W} y1={H + 20} y2={H + 20} stroke="var(--g-mut)" />
        </svg>
      </div>
      <p className="mt-1 text-[11px] text-(--g-mut)">numbers are hours on screen · {per.p === "year" ? "one building per week" : "one building per day"} · tallest in amber</p>
      {hov.el}
    </Frame>
  );
}

/* ── 03 · bars with labels ── */
export function LabeledBars({ live }: { live: Live | null }) {
  const per = usePeriod(live, "week");
  const hov = useHover();
  if (!per.all.length) return null;
  const pts = per.p === "year" ? monthPts(per.days) : dayPts(per.days);
  const max = Math.max(1, ...pts.map((x) => x.sec));
  const avg = per.p === "year" ? (pts.filter((x) => x.tracked).reduce((a, x) => a + x.sec, 0) / Math.max(1, pts.filter((x) => x.tracked).length)) : per.avg;
  return (
    <Frame cmd="chart" per={per} legend={false}>
      <div className="relative h-56 flex items-end gap-[3px] sm:gap-1.5 border-b border-(--g-line) pt-6">
        <div className="absolute inset-x-0 border-t border-dashed border-(--g-mut)/70 z-10 pointer-events-none" style={{ bottom: `${(avg / max) * 85}%` }}><span className="absolute right-0 -top-4 text-[10px] text-(--g-mut) bg-(--g-bg) px-1">avg {hm(avg)}</span></div>
        {pts.map((x) => (
          <div key={x.key} {...tipFor(hov, x)} className="flex-1 h-full flex flex-col justify-end items-center group">
            {x.tracked && pts.length <= 31 && <span className={`mb-1 tabular-nums ${pts.length > 12 ? "text-[9px]" : "text-[12px]"} font-bold`}>{per.p === "year" ? Math.round(x.sec / 3600) : h1(x.sec)}</span>}
            <div className="w-full rounded-t-[4px] group-hover:opacity-80" style={{ height: `${x.tracked ? Math.max(1, (x.sec / max) * 85) : 0.5}%`, background: x.sec === max ? AMBER : "color-mix(in srgb, var(--g-acc) 45%, var(--g-line))" }} />
          </div>
        ))}
      </div>
      <div className="flex gap-[3px] sm:gap-1.5 mt-1">
        {pts.map((x, i) => <span key={x.key} className="flex-1 text-center text-[10px] text-(--g-mut) truncate">{per.p === "week" ? x.date.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }).toLowerCase() : per.p === "year" ? x.date.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }).toLowerCase() : i % 5 === 0 ? fmtDay(x.key) : ""}</span>)}
      </div>
      <p className="mt-1 text-[11px] text-(--g-mut)">{per.p === "year" ? "hours per month" : "hours per day"}</p>
      {hov.el}
    </Frame>
  );
}

/* ── 04 · heat calendar ── */
export function HeatCalendar({ live }: { live: Live | null }) {
  const per = usePeriod(live, "month");
  const hov = useHover();
  if (!per.all.length) return null;
  const map = new Map(per.all.map((d) => [d.day, d]));
  const max = Math.max(1, ...per.days.map((d) => d.screen));
  const end = per.all[per.all.length - 1].date;
  const Month = ({ y, m, small }: { y: number; m: number; small?: boolean }) => {
    const n = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), lead = new Date(Date.UTC(y, m, 1)).getUTCDay();
    return (
      <div>
        <p className={`${small ? "text-[11px]" : "text-[13px]"} font-bold mb-1.5`}>{new Date(Date.UTC(y, m, 1)).toLocaleDateString("en-US", { month: small ? "short" : "long", year: small ? undefined : "numeric", timeZone: "UTC" }).toLowerCase()}</p>
        <div className="grid grid-cols-7" style={{ gap: small ? 2 : 4 }}>
          {!small && ["s", "m", "t", "w", "t", "f", "s"].map((d, i) => <span key={i} className="text-[10px] text-(--g-mut) text-center">{d}</span>)}
          {Array.from({ length: lead }).map((_, i) => <span key={"x" + i} />)}
          {Array.from({ length: n }).map((_, i) => {
            const k = ymd(new Date(Date.UTC(y, m, i + 1, 12))), d = map.get(k), lv = d?.tracked ? level(d.screen, max) : -1;
            const pt: Pt = { key: k, label: longDay(k), sec: d?.screen ?? 0, tracked: Boolean(d?.tracked), date: new Date(k) };
            return (
              <span key={k} {...tipFor(hov, pt)} className={`${small ? "h-[14px] text-[0px]" : "h-12 sm:h-14 p-1.5 text-[11px]"} rounded-[3px] flex flex-col justify-between`} style={{ background: fill(Math.max(0, lv), lv >= 0), color: ink(lv) }}>
                <span className="opacity-70">{i + 1}</span>
                {!small && d?.tracked && <span className="font-bold text-[12.5px] tabular-nums">{h1(d.screen)}h</span>}
              </span>
            );
          })}
        </div>
      </div>
    );
  };
  return (
    <Frame cmd="cal --heat" per={per}>
      {per.p === "week" && (
        <div className="grid grid-cols-7 gap-2">
          {dayPts(per.days).map((x) => { const lv = level(x.sec, max); return (
            <div key={x.key} {...tipFor(hov, x)} className="rounded-md p-3 h-28 flex flex-col justify-between" style={{ background: fill(lv, x.tracked), color: ink(lv) }}>
              <span className="text-[11px] opacity-80">{x.date.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }).toLowerCase()} {x.date.getUTCDate()}</span>
              <span className="text-[20px] font-black tabular-nums">{x.tracked ? `${h1(x.sec)}h` : "–"}</span>
            </div>
          ); })}
        </div>
      )}
      {per.p === "month" && <div className="max-w-2xl"><Month y={end.getUTCFullYear()} m={end.getUTCMonth()} /></div>}
      {per.p === "year" && (
        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-5">
          {Array.from({ length: 12 }).map((_, k) => { const d = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - 11 + k, 1)); return <Month key={k} y={d.getUTCFullYear()} m={d.getUTCMonth()} small />; })}
        </div>
      )}
      {hov.el}
    </Frame>
  );
}

/* ── 05 · spreadsheet ── */
export function Sheet({ live }: { live: Live | null }) {
  const per = usePeriod(live, "month");
  const hov = useHover();
  if (!per.all.length) return null;
  const max = Math.max(1, ...per.days.map((d) => d.screen));
  const rows: (Day | null)[][] = [];
  for (const d of per.days) {
    const dow = (d.date.getUTCDay() + 6) % 7;
    if (!rows.length || dow === 0) rows.push(Array(7).fill(null));
    rows[rows.length - 1][dow] = d;
  }
  const shown = per.p === "year" ? rows.filter((r) => r.some((d) => d?.tracked)) : rows;
  return (
    <Frame cmd="open screentime.xlsx" per={per}>
      <div className="overflow-auto max-h-[460px] border border-(--g-line)">
        <table className="w-full text-[12.5px] tabular-nums border-collapse min-w-[520px]">
          <thead className="sticky top-0 bg-(--g-bg)"><tr className="text-(--g-mut) text-[11px]">{["week of", "mon", "tue", "wed", "thu", "fri", "sat", "sun", "total"].map((c) => <th key={c} className="px-2 py-1.5 text-right first:text-left font-normal border-b border-(--g-line)">{c}</th>)}</tr></thead>
          <tbody>
            {shown.map((r, i) => {
              const f = r.find(Boolean)!, tot = r.reduce((a, d) => a + (d?.tracked ? d.screen : 0), 0);
              return (
                <tr key={i} className="border-b border-(--g-line)/60">
                  <td className="px-2 py-1.5 text-(--g-mut) whitespace-nowrap">{fmtDay(ymd(new Date(f.date.getTime() - ((f.date.getUTCDay() + 6) % 7) * 864e5)))}</td>
                  {r.map((d, k) => { const lv = d?.tracked ? level(d.screen, max) : -1; return (
                    <td key={k} {...(d ? tipFor(hov, dayPts([d])[0]) : {})} className="px-2 py-1.5 text-right" style={{ background: d ? fill(Math.max(0, lv), lv >= 0) : "transparent", color: ink(lv) }}>{d?.tracked ? h1(d.screen) : d ? "–" : ""}</td>
                  ); })}
                  <td className="px-2 py-1.5 text-right font-bold">{tot ? h1(tot) : "–"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-1 text-[11px] text-(--g-mut)">hours on screen per day{per.p === "year" ? " · untracked weeks hidden" : ""}</p>
      {hov.el}
    </Frame>
  );
}

/* ── 06 · area line with crosshair ── */
export function AreaLine({ live }: { live: Live | null }) {
  const per = usePeriod(live, "month");
  const [hi, setHi] = useState<number | null>(null);
  if (!per.all.length) return null;
  const pts = dayPts(per.days);
  const max = Math.max(3600, ...pts.map((x) => x.sec));
  const W = 900, H = 220, PL = 34, PB = 22;
  const x = (i: number) => PL + (i / Math.max(1, pts.length - 1)) * (W - PL - 8);
  const y = (v: number) => H - PB - (v / max) * (H - PB - 14);
  let line = "", area = "", pen = false;
  pts.forEach((p, i) => { if (!p.tracked) { if (pen) area += `L${x(i - 1)},${H - PB}Z`; pen = false; return; } line += `${pen ? "L" : "M"}${x(i)},${y(p.sec)}`; area += `${pen ? "L" : `M${x(i)},${H - PB}L`}${x(i)},${y(p.sec)}`; pen = true; });
  if (pen) area += `L${x(pts.length - 1)},${H - PB}Z`;
  const cur = hi !== null ? pts[hi] : null;
  const ticks = [0, Math.round(max / 3600 / 2), Math.round(max / 3600)];
  return (
    <Frame cmd="plot" per={per} legend={false}>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" onMouseLeave={() => setHi(null)}>
          {ticks.map((t) => <g key={t}><line x1={PL} x2={W - 8} y1={y(t * 3600)} y2={y(t * 3600)} stroke="var(--g-line)" strokeDasharray={t ? "2 4" : ""} /><text x={PL - 6} y={y(t * 3600) + 3} textAnchor="end" fontSize="10" fill="var(--g-mut)">{t}h</text></g>)}
          <path d={area} fill={AMBER} opacity="0.18" />
          <path d={line} fill="none" stroke={AMBER} strokeWidth="2" strokeLinejoin="round" />
          {cur && <><line x1={x(hi!)} x2={x(hi!)} y1={8} y2={H - PB} stroke="var(--g-mut)" />{cur.tracked && <circle cx={x(hi!)} cy={y(cur.sec)} r="4.5" fill={AMBER} stroke="var(--g-bg)" strokeWidth="2" />}</>}
          {pts.map((p, i) => <rect key={p.key} x={x(i) - (W / pts.length) / 2} y={0} width={W / pts.length} height={H} fill="transparent" onMouseEnter={() => setHi(i)} />)}
          <text x={PL} y={H - 6} fontSize="10" fill="var(--g-mut)">{fmtDay(pts[0].key)}</text>
          <text x={W - 8} y={H - 6} fontSize="10" fill="var(--g-mut)" textAnchor="end">today</text>
        </svg>
        {cur && <div className="absolute top-0 pointer-events-none -translate-x-1/2 rounded-md bg-[#24292f] text-white px-2.5 py-1.5 text-[12px] whitespace-nowrap" style={{ left: `${(x(hi!) / W) * 100}%`, fontFamily: "var(--font-dm-sans), system-ui, sans-serif" }}><b>{cur.tracked ? `${hm(cur.sec)} on screen` : "not tracked"}</b> <span className="text-white/75">· {cur.label}</span></div>}
      </div>
    </Frame>
  );
}

/* ── 07 · ranked rows ── */
export function Rows({ live }: { live: Live | null }) {
  const per = usePeriod(live, "week");
  const hov = useHover();
  if (!per.all.length) return null;
  const pts = per.p === "year" ? monthPts(per.days) : dayPts(per.days).reverse();
  const max = Math.max(1, ...pts.map((x) => x.sec));
  return (
    <Frame cmd="ls -t ~/days" per={per} legend={false}>
      <div className={`${per.p === "month" ? "space-y-1" : "space-y-2"} max-w-3xl`}>
        {pts.map((x) => (
          <div key={x.key} {...tipFor(hov, x)} className={`grid grid-cols-[110px_1fr_76px] items-center gap-3 ${per.p === "month" ? "text-[11.5px]" : "text-[13px]"} hover:bg-(--g-line)/30`}>
            <span className="text-(--g-mut) truncate">{per.p === "year" ? x.label.split(" ")[0] : x.label}</span>
            <span className={`${per.p === "month" ? "h-2.5" : "h-4"} bg-(--g-line)/40 rounded-r-[3px] overflow-hidden`}><span className="block h-full rounded-r-[3px]" style={{ width: `${(x.sec / max) * 100}%`, background: x.sec === max ? AMBER : "color-mix(in srgb, var(--g-acc) 55%, var(--g-line))" }} /></span>
            <span className="text-right font-bold tabular-nums">{x.tracked ? (per.p === "year" ? `${Math.round(x.sec / 3600)}h` : hm(x.sec)) : <span className="text-(--g-dim) font-normal">–</span>}</span>
          </div>
        ))}
      </div>
      {hov.el}
    </Frame>
  );
}

/* ── 08 · big number tiles ── */
export function Tiles({ live }: { live: Live | null }) {
  const per = usePeriod(live, "week");
  const hov = useHover();
  if (!per.all.length) return null;
  const pts = per.p === "year" ? monthPts(per.days) : dayPts(per.days);
  const max = Math.max(1, ...pts.map((x) => x.sec));
  const cols = per.p === "week" ? "grid-cols-2 sm:grid-cols-4 lg:grid-cols-7" : per.p === "month" ? "grid-cols-5 sm:grid-cols-7 lg:grid-cols-10" : "grid-cols-3 sm:grid-cols-4 lg:grid-cols-6";
  return (
    <Frame cmd="tiles" per={per}>
      <div className={`grid ${cols} gap-2`}>
        {pts.map((x) => { const lv = x.tracked ? level(x.sec, max) : -1; return (
          <div key={x.key} {...tipFor(hov, x)} className={`rounded-md flex flex-col justify-between ${per.p === "month" ? "p-2 h-16" : "p-3 h-28"}`} style={{ background: fill(Math.max(0, lv), lv >= 0), color: ink(lv) }}>
            <span className={`${per.p === "month" ? "text-[10px]" : "text-[11.5px]"} opacity-80`}>{per.p === "year" ? x.date.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }).toLowerCase() : per.p === "week" ? x.date.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" }).toLowerCase() : x.date.getUTCDate()}</span>
            <span className={`${per.p === "month" ? "text-[14px]" : "text-[28px]"} font-black leading-none tabular-nums`}>{x.tracked ? (per.p === "year" ? `${Math.round(x.sec / 3600)}h` : `${h1(x.sec)}h`) : "–"}</span>
          </div>
        ); })}
      </div>
      {hov.el}
    </Frame>
  );
}

/* ── 09 · bubbles ── */
export function Bubbles({ live }: { live: Live | null }) {
  const per = usePeriod(live, "month");
  const hov = useHover();
  if (!per.all.length) return null;
  const pts = per.p === "year" ? weekPts(per.days) : dayPts(per.days);
  const max = Math.max(1, ...pts.map((x) => x.sec));
  const big = per.p === "week" ? 96 : per.p === "month" ? 52 : 34;
  return (
    <Frame cmd="bubbles" per={per} legend={false}>
      <div className="flex flex-wrap items-center gap-2">
        {pts.map((x) => {
          const d = x.tracked ? Math.max(6, Math.sqrt(x.sec / max) * big) : 4;
          return (
            <div key={x.key} {...tipFor(hov, x)} className="grid place-items-center" style={{ width: big, height: big }}>
              <span className="rounded-full grid place-items-center font-bold tabular-nums transition-transform hover:scale-110" style={{ width: d, height: d, background: x.tracked ? (x.sec === max ? AMBER : "color-mix(in srgb, var(--g-acc) 50%, var(--g-line))") : "var(--g-line)", color: "var(--g-bg)", fontSize: Math.max(0, d / 3.6) }}>
                {x.tracked && d > 26 ? (per.p === "year" ? Math.round(x.sec / 3600) : h1(x.sec)) : ""}
              </span>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-[11px] text-(--g-mut)">bubble area = hours on screen · {per.p === "year" ? "one per week" : "one per day, oldest first"}</p>
      {hov.el}
    </Frame>
  );
}

/* ── 10 · ascii contributions ── */
export function AsciiContrib({ live }: { live: Live | null }) {
  const per = usePeriod(live, "year");
  const hov = useHover();
  if (!per.all.length) return null;
  const pts = dayPts(per.days);
  const max = Math.max(1, ...pts.map((x) => x.sec));
  const CH = ["·", "░", "▒", "▓", "█"];
  const lead = (pts[0].date.getUTCDay() + 6) % 7;
  const cells: (Pt | null)[] = [...Array(lead).fill(null), ...pts];
  const weeks = Math.ceil(cells.length / 7);
  const fs = per.p === "year" ? 13 : per.p === "month" ? 22 : 34;
  return (
    <Frame cmd="screentime --ascii" per={per} legend={false}>
      <pre className="overflow-x-auto leading-[1.05]" style={{ fontSize: fs }}>
        {["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((dn, r) => (
          <span key={dn}><span className="text-(--g-dim) text-[11px] inline-block w-9 align-middle">{dn}</span>
            {Array.from({ length: weeks }).map((_, w) => { const c = cells[w * 7 + r]; if (!c) return <span key={w}> </span>;
              const lv = c.tracked ? level(c.sec, max) : 0;
              return <span key={w} {...tipFor(hov, c)} className="hover:bg-(--g-line)" style={{ color: c.tracked ? AMBER : "var(--g-dim)", opacity: c.tracked ? 0.45 + lv * 0.14 : 0.6 }}>{c.tracked ? CH[lv] : "·"}</span>; })}
            {"\n"}</span>
        ))}
      </pre>
      <p className="mt-2 text-[11px] text-(--g-mut)">· none  ░ some  ▒ more  ▓ lots  █ most</p>
      {hov.el}
    </Frame>
  );
}
