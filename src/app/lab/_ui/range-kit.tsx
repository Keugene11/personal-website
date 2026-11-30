"use client";

import { useEffect, useMemo, useState } from "react";
import { AMBER, type Theme } from "./glyph-kit";
import { hrs, type Live } from "./live";
import { build, GROUPS, WORKISH, fmtDay, ymd, type Day, type GKey } from "./history-kit";

/* Ten ways to show screen time over the past week / month / year, each a section of the site. */

type P = "week" | "month" | "year";
const N: Record<P, number> = { week: 7, month: 30, year: 365 };
const WORK_C = { light: "#f47230", dark: "#e76624" }, SCREEN_C = { light: "#257de0", dark: "#338ced" };
const h = (sec: number) => (sec < 3600 ? `${Math.round(sec / 60)}m` : `${Math.round(sec / 3600)}h`);
const workOf = (d: Day) => WORKISH.reduce((a, k) => a + d.g[k], 0);

function period(all: Day[], p: P, back = 0) {
  const n = N[p];
  const days = all.slice(Math.max(0, all.length - n * (back + 1)), all.length - n * back);
  const t = days.filter((d) => d.tracked);
  const g = Object.fromEntries(GROUPS.map((x) => [x.key, t.reduce((a, d) => a + d.g[x.key], 0)])) as Record<GKey, number>;
  const apps: Record<string, number> = {};
  for (const d of t) for (const [a, s] of d.apps) apps[a] = (apps[a] ?? 0) + s;
  return {
    days, tracked: t.length,
    screen: t.reduce((a, d) => a + d.screen, 0),
    work: t.reduce((a, d) => a + workOf(d), 0),
    deep: t.reduce((a, d) => a + d.deep, 0),
    personal: g.play, g,
    apps: Object.entries(apps).sort((a, b) => b[1] - a[1]),
  };
}
/** Year view: 52 weekly buckets instead of 365 days. */
function weeks(days: Day[]) {
  const out: { day: string; screen: number; work: number; tracked: boolean }[] = [];
  for (let i = 0; i < days.length; i += 7) {
    const w = days.slice(i, i + 7);
    out.push({ day: w[0].day, screen: w.reduce((a, d) => a + d.screen, 0), work: w.reduce((a, d) => a + workOf(d), 0), tracked: w.some((d) => d.tracked) });
  }
  return out;
}
function bars(all: Day[], p: P) {
  const days = all.slice(-N[p]);
  return p === "year" ? weeks(days) : days.map((d) => ({ day: d.day, screen: d.screen, work: workOf(d), tracked: d.tracked }));
}

function useAll(live: Live | null) { return useMemo(() => build(live), [live]); }

function Tabs({ p, set, opts = ["week", "month", "year"] }: { p: P; set: (p: P) => void; opts?: P[] }) {
  return (
    <span className="inline-flex gap-1 text-[11px]">
      {opts.map((o) => <button key={o} onClick={() => set(o)} className={`px-2 py-0.5 border ${p === o ? "border-(--g-acc) bg-(--g-acc) text-(--g-bg)" : "border-(--g-line) text-(--g-mut) hover:border-(--g-acc)"}`}>{o}</button>)}
    </span>
  );
}
function Head({ cmd, note, children }: { cmd: string; note?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
      <p className="text-[12px] text-(--g-mut)">$ {cmd}{note && <span className="text-(--g-dim)"> # {note}</span>}</p>
      {children}
    </div>
  );
}
const since = (all: Day[]) => { const f = all.find((d) => d.tracked); return f ? fmtDay(f.day) : "–"; };

/* ── 01 · odometer ── */
function Digit({ d }: { d: string }) {
  const n = Number(d);
  if (Number.isNaN(n)) return <span className="inline-block">{d}</span>;
  return (
    <span className="inline-block overflow-hidden align-bottom" style={{ height: "1em" }}>
      <span className="flex flex-col transition-transform duration-[1200ms]" style={{ transform: `translateY(-${n}em)`, transitionTimingFunction: "cubic-bezier(.2,.9,.2,1)" }}>
        {"0123456789".split("").map((x) => <span key={x} style={{ height: "1em", lineHeight: "1em" }}>{x}</span>)}
      </span>
    </span>
  );
}
export function Odometer({ live, theme }: { live: Live | null; theme: Theme }) {
  const all = useAll(live);
  const [p, set] = useState<P>("week");
  const [shown, setShown] = useState(0);
  const s = period(all, p);
  useEffect(() => { const id = setTimeout(() => setShown(Math.round(s.screen / 360) / 10), 60); return () => clearTimeout(id); }, [s.screen]);
  if (!all.length) return null;
  const parts: [string, number, string][] = [["work", s.work, WORK_C[theme]], ["personal", s.personal, GROUPS[3][theme]], ["other", Math.max(0, s.screen - s.work - s.personal), GROUPS[4][theme]]];
  return (
    <section className="mb-20">
      <Head cmd={`odometer --${p}`} note="hours on screen"><Tabs p={p} set={set} /></Head>
      <div className="border border-(--g-line) p-5 sm:p-7">
        <p className="text-[clamp(52px,10vw,110px)] font-black leading-none tracking-tight tabular-nums" style={{ color: AMBER }}>
          {shown.toFixed(1).split("").map((c, i) => <Digit key={i} d={c} />)}<span className="text-[0.35em] text-(--g-mut) ml-2 font-bold">hrs</span>
        </p>
        <p className="mt-2 text-[13px] text-(--g-mut)">on screen this {p} · {s.tracked} days tracked{p === "year" ? ` (since ${since(all)})` : ""}</p>
        <div className="mt-5 flex h-2.5 gap-[2px]">{parts.filter(([, v]) => v > 0).map(([k, v, c]) => <div key={k} style={{ flex: v, background: c }} className="first:rounded-l-[3px] last:rounded-r-[3px]" />)}</div>
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[12px]">{parts.map(([k, v, c]) => <span key={k}><span style={{ color: c }}>■</span> {k} <b>{h(v)}</b></span>)}</div>
      </div>
    </section>
  );
}

/* ── 02 · split-flap board ── */
function Flap({ text, width }: { text: string; width: number }) {
  const chars = text.toUpperCase().padEnd(width).slice(0, width).split("");
  return (
    <span className="inline-flex gap-[3px]">
      {chars.map((c, i) => (
        <span key={i + c} className="relative w-[1.05em] h-[1.5em] grid place-items-center rounded-[3px] bg-[#1b1a17] text-[#f2e9d8] font-bold overflow-hidden" style={{ animation: `g-flip .5s ${i * 40}ms both` }}>
          {c}<span className="absolute inset-x-0 top-1/2 h-px bg-black/60" />
        </span>
      ))}
    </span>
  );
}
export function FlapBoard({ live }: { live: Live | null }) {
  const all = useAll(live);
  if (!all.length) return null;
  const w = period(all, "week"), m = period(all, "month"), y = period(all, "year");
  const rows: [string, string][] = [
    ["THIS WEEK", h(w.screen)], ["THIS MONTH", h(m.screen)], ["THIS YEAR", h(y.screen)],
    ["WORK SHARE", `${Math.round((m.work / Math.max(1, m.screen)) * 100)}%`], ["TOP APP", (m.apps[0]?.[0] ?? "-").slice(0, 7)],
  ];
  return (
    <section className="mb-20">
      <style>{`@keyframes g-flip{0%{transform:rotateX(90deg);opacity:.2}60%{transform:rotateX(-12deg)}100%{transform:rotateX(0);opacity:1}}`}</style>
      <Head cmd="departures --screen" note={`tracked since ${since(all)}`} />
      <div className="inline-block max-w-full overflow-x-auto rounded-md p-4 sm:p-5 bg-[#0d0c0a] shadow-2xl text-[clamp(13px,2.2vw,20px)]" style={{ fontFamily: "var(--font-mono-jb), monospace" }}>
        <p className="text-[11px] tracking-[0.3em] text-[#c9a96b] mb-3">SCREEN TIME · KEUGENE · NYC</p>
        <div className="space-y-2">{rows.map(([k, v]) => <div key={k} className="flex gap-4 items-center"><Flap text={k} width={10} /><Flap text={v} width={7} /></div>)}</div>
      </div>
    </section>
  );
}

/* ── 03 · skyline ── */
export function Skyline({ live, theme }: { live: Live | null; theme: Theme }) {
  const all = useAll(live);
  const [p, set] = useState<P>("month");
  if (!all.length) return null;
  const b = bars(all, p);
  const max = Math.max(1, ...b.map((x) => x.screen));
  const W = 900, H = 260, gap = p === "week" ? 18 : 4, bw = (W - gap * (b.length - 1)) / b.length;
  return (
    <section className="mb-20">
      <Head cmd={`skyline --${p}`} note={`each building is a ${p === "year" ? "week" : "day"}; height = screen time, lit windows = work`}><Tabs p={p} set={set} /></Head>
      <div className="overflow-hidden border border-(--g-line)" style={{ background: theme === "dark" ? "linear-gradient(#0e1424,#0b0a08)" : "linear-gradient(#cfd9e6,#f3ecdf)" }}>
        <svg viewBox={`0 0 ${W} ${H + 24}`} className="w-full h-auto block" role="img" aria-label={`screen time per ${p === "year" ? "week" : "day"} as a skyline`}>
          <circle cx={W - 70} cy={46} r={18} fill={theme === "dark" ? "#f2e9d8" : "#fff7e0"} opacity="0.85" />
          {b.map((x, i) => {
            const bh = x.tracked ? Math.max(10, (x.screen / max) * (H - 30)) : 4, bx = i * (bw + gap), by = H - bh;
            const cols = Math.max(1, Math.floor(bw / 9)), rows = Math.floor(bh / 12), total = cols * rows;
            const litN = Math.round(total * (x.screen ? x.work / x.screen : 0));
            return (
              <g key={x.day}>
                <title>{`${p === "year" ? "week of " : ""}${fmtDay(x.day)} · ${hrs(x.screen)} on screen · ${hrs(x.work)} work`}</title>
                <rect x={bx} y={by} width={bw} height={bh} fill={theme === "dark" ? "#1d1a16" : "#5f5446"} />
                {bw >= 7 && Array.from({ length: total }).map((_, k) => {
                  const c = k % cols, r = Math.floor(k / cols);
                  const on = ((k * 7919) % total) < litN;
                  return <rect key={k} x={bx + 2 + c * (bw - 2) / cols} y={by + 4 + r * 12} width={Math.max(2, (bw - 2) / cols - 3)} height={6} fill={on ? AMBER : theme === "dark" ? "#2b2720" : "#4a4236"} />;
                })}
              </g>
            );
          })}
          <rect x={0} y={H} width={W} height={24} fill={theme === "dark" ? "#0b0a08" : "#d8ccb4"} />
          <text x={4} y={H + 16} fontSize="11" fill="var(--g-mut)">{fmtDay(b[0].day)}</text>
          <text x={W - 4} y={H + 16} fontSize="11" fill="var(--g-mut)" textAnchor="end">today</text>
        </svg>
      </div>
    </section>
  );
}

/* ── 04 · activity rings ── */
function Rings({ screen, work, size, theme }: { screen: number; work: number; size: number; theme: Theme }) {
  const ring = (r: number, frac: number, c: string, sw: number) => {
    const L = 2 * Math.PI * r;
    return <g><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={c} strokeOpacity="0.18" strokeWidth={sw} /><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={c} strokeWidth={sw} strokeLinecap="round" strokeDasharray={`${L * Math.min(1, frac)} ${L}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} /></g>;
  };
  const sw = size / 9;
  return <svg width={size} height={size}>{ring(size / 2 - sw / 2, screen / (12 * 3600), SCREEN_C[theme], sw)}{ring(size / 2 - sw * 1.6, work / (6 * 3600), WORK_C[theme], sw)}</svg>;
}
export function ActivityRings({ live, theme }: { live: Live | null; theme: Theme }) {
  const all = useAll(live);
  const [p, set] = useState<P>("week");
  if (!all.length) return null;
  const b = bars(all, p);
  const size = p === "week" ? 84 : p === "month" ? 48 : 40;
  const scale = p === "year" ? 7 : 1;
  return (
    <section className="mb-20">
      <Head cmd={`rings --${p}`} note={`outer = screen (goal 12h${p === "year" ? "/day" : ""}), inner = work (goal 6h)`}><Tabs p={p} set={set} /></Head>
      <div className={`flex flex-wrap ${p === "week" ? "gap-5" : "gap-2"}`}>
        {b.map((x) => (
          <div key={x.day} className="flex flex-col items-center" title={`${fmtDay(x.day)} · ${hrs(x.screen)} screen · ${hrs(x.work)} work`} style={{ opacity: x.tracked ? 1 : 0.3 }}>
            <Rings screen={x.screen / scale} work={x.work / scale} size={size} theme={theme} />
            {p !== "year" && <span className="mt-1 text-[10.5px] text-(--g-mut)">{p === "week" ? new Date(x.day + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }).toLowerCase() : Number(x.day.slice(8))}</span>}
          </div>
        ))}
      </div>
      <p className="mt-3 text-[11.5px] text-(--g-mut)"><span style={{ color: SCREEN_C[theme] }}>●</span> screen <span className="ml-3" style={{ color: WORK_C[theme] }}>●</span> work{p === "year" ? " · one set of rings per week (daily average)" : ""}</p>
    </section>
  );
}

/* ── 05 · du -sh ── */
export function DiskUsage({ live }: { live: Live | null }) {
  const all = useAll(live);
  const [p, set] = useState<P>("month");
  if (!all.length) return null;
  const s = period(all, p);
  const rows = GROUPS.map((x) => [x.label.replace(/ /g, "-"), s.g[x.key]] as const).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...rows.map(([, v]) => v));
  return (
    <section className="mb-20">
      <Head cmd={`du -sh ~/time/this-${p}/*`}><Tabs p={p} set={set} /></Head>
      <pre className="text-[13px] leading-[1.8] overflow-x-auto">
        {rows.map(([k, v]) => <span key={k}><span className="tabular-nums" style={{ color: AMBER }}>{h(v).padStart(5)}</span>  {(k + "/").padEnd(18)}<span className="text-(--g-dim)">{"▇".repeat(Math.max(1, Math.round((v / max) * 24)))}</span>{"\n"}</span>)}
        {s.apps.length > 0 && <span className="text-(--g-mut)">{"".padStart(5)}  by-app/ <span className="text-(--g-dim)"># same hours, counted per app</span>{"\n"}</span>}
        {s.apps.slice(0, 4).map(([a, v], i, arr) => <span key={a} className="text-(--g-mut)">{h(v).padStart(5)}  {i === arr.length - 1 ? "└──" : "├──"} {a.toLowerCase()}{"\n"}</span>)}
        <span className="text-(--g-dim)">{"─".repeat(32)}</span>{"\n"}
        <span className="font-bold tabular-nums">{h(s.screen).padStart(5)}</span>  total <span className="text-(--g-dim)"># {s.tracked} days</span>
      </pre>
    </section>
  );
}

/* ── 06 · block-character chart ── */
export function Spark({ live }: { live: Live | null }) {
  const all = useAll(live);
  const [p, set] = useState<P>("year");
  if (!all.length) return null;
  const b = bars(all, p);
  const max = Math.max(1, ...b.map((x) => x.screen));
  const ROWS = 8, BL = " ▁▂▃▄▅▆▇█";
  const lines = Array.from({ length: ROWS }, (_, r) => b.map((x) => {
    if (!x.tracked) return r === ROWS - 1 ? "·" : " ";
    const v = (x.screen / max) * ROWS, lvl = ROWS - 1 - r;
    return v >= lvl + 1 ? "█" : v > lvl ? BL[Math.round((v - lvl) * 8)] : " ";
  }).join(p === "week" ? "   " : p === "month" ? " " : ""));
  return (
    <section className="mb-20">
      <Head cmd={`spark --${p}`} note={`one column per ${p === "year" ? "week" : "day"}`}><Tabs p={p} set={set} /></Head>
      <pre className="text-[13px] leading-[1.05] overflow-x-auto" style={{ color: AMBER }}>
        {lines.map((l, i) => <span key={i}><span className="text-(--g-dim)">{i === 0 ? `${Math.round(max / 3600)}h`.padStart(4) : i === ROWS - 1 ? "  0h" : "    "} │</span>{l}{"\n"}</span>)}
        <span className="text-(--g-dim)">{"     └" + "─".repeat(lines[0].length)}</span>{"\n"}
        <span className="text-(--g-mut)">{"      " + fmtDay(b[0].day)}{" ".repeat(Math.max(1, lines[0].length - 13))}today</span>
      </pre>
    </section>
  );
}

/* ── 07 · year in pixels ── */
export function YearPixels({ live, theme }: { live: Live | null; theme: Theme }) {
  const all = useAll(live);
  if (!all.length) return null;
  const map = new Map(all.map((d) => [d.day, d]));
  const year = all[all.length - 1].date.getUTCFullYear();
  const max = Math.max(1, ...all.map((d) => d.screen));
  const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  return (
    <section className="mb-20">
      <Head cmd={`pixels --${year}`} note="a dot per day; brighter = more hours on screen" />
      <div className="overflow-x-auto">
        <div className="w-max space-y-[5px]">
          {months.map((m, mi) => (
            <div key={m} className="flex items-center gap-[5px]">
              <span className="w-8 text-[10.5px] text-(--g-mut)">{m}</span>
              {Array.from({ length: 31 }).map((_, di) => {
                const date = new Date(Date.UTC(year, mi, di + 1, 12));
                if (date.getUTCMonth() !== mi) return <span key={di} className="w-[13px] h-[13px]" />;
                const d = map.get(ymd(date));
                const v = d?.tracked ? d.screen / max : -1;
                return <span key={di} title={`${m} ${di + 1}${d?.tracked ? ` · ${hrs(d.screen)}` : ""}`} className="w-[13px] h-[13px] rounded-full" style={{ background: v < 0 ? "color-mix(in srgb, var(--g-line) 55%, transparent)" : `color-mix(in srgb, ${WORK_C[theme]} ${Math.round(20 + v * 80)}%, transparent)` }} />;
              })}
            </div>
          ))}
        </div>
      </div>
      <p className="mt-3 text-[11.5px] text-(--g-mut)">{all.filter((d) => d.tracked).length} days lit so far · started {since(all)}</p>
    </section>
  );
}

/* ── 08 · this vs last ── */
export function VsLast({ live, theme }: { live: Live | null; theme: Theme }) {
  const all = useAll(live);
  const [p, set] = useState<P>("week");
  if (!all.length) return null;
  const a = period(all, p), b = period(all, p, 1);
  const rows: [string, number, number, boolean][] = [["on screen", a.screen, b.screen, false], ["work", a.work, b.work, true], ["deep work", a.deep, b.deep, true], ["personal", a.personal, b.personal, false]];
  return (
    <section className="mb-20">
      <Head cmd={`diff last-${p} this-${p}`}><Tabs p={p} set={set} opts={["week", "month"]} /></Head>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {rows.map(([k, now, prev, good]) => {
          const d = now - prev, up = d >= 0, has = b.tracked > 0;
          const tone = !has ? "var(--g-mut)" : (up === good) ? "#3fb950" : d === 0 ? "var(--g-mut)" : "#e5534b";
          return (
            <div key={k} className="border border-(--g-line) p-4">
              <p className="text-[10.5px] uppercase tracking-widest text-(--g-mut)">{k}</p>
              <p className="mt-2 text-[30px] font-black leading-none tabular-nums">{h(now)}</p>
              <p className="mt-2 text-[12px] tabular-nums" style={{ color: tone }}>{has ? `${up ? "▲" : "▼"} ${h(Math.abs(d))} vs last ${p}` : `no last ${p} yet`}</p>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-[11px] text-(--g-mut)">green = moving the right way (more work, less screen) · <span style={{ color: WORK_C[theme] }}>{a.tracked}</span> vs {b.tracked} days tracked</p>
    </section>
  );
}

/* ── 09 · radial spokes ── */
export function Radial({ live, theme }: { live: Live | null; theme: Theme }) {
  const all = useAll(live);
  const [p, set] = useState<P>("month");
  if (!all.length) return null;
  const b = bars(all, p);
  const max = Math.max(1, ...b.map((x) => x.screen));
  const S = 300, C = S / 2, r0 = 46, r1 = C - 12;
  const s = period(all, p);
  return (
    <section className="mb-20">
      <Head cmd={`radar --${p}`} note={`a spoke per ${p === "year" ? "week" : "day"}, clockwise from the top`}><Tabs p={p} set={set} /></Head>
      <div className="flex flex-wrap items-center gap-8">
        <svg width={S} height={S} viewBox={`0 0 ${S} ${S}`} className="max-w-full h-auto">
          <circle cx={C} cy={C} r={r1} fill="none" stroke="var(--g-line)" strokeDasharray="2 4" />
          <circle cx={C} cy={C} r={r0} fill="none" stroke="var(--g-line)" />
          {b.map((x, i) => {
            const a = (i / b.length) * Math.PI * 2 - Math.PI / 2, len = x.tracked ? (x.screen / max) * (r1 - r0) : 0, wl = x.screen ? len * (x.work / x.screen) : 0;
            const sw = Math.max(2, Math.min(14, ((2 * Math.PI * r0) / b.length) * 0.7));
            const P1 = (r: number) => [C + r * Math.cos(a), C + r * Math.sin(a)];
            const [ax, ay] = P1(r0), [bx, by] = P1(r0 + wl), [cx, cy] = P1(r0 + len);
            return <g key={x.day}><title>{`${fmtDay(x.day)} · ${hrs(x.screen)} screen · ${hrs(x.work)} work`}</title>
              {len > 0 && <line x1={ax} y1={ay} x2={cx} y2={cy} stroke={GROUPS[4][theme]} strokeWidth={sw} strokeLinecap="round" />}
              {wl > 0 && <line x1={ax} y1={ay} x2={bx} y2={by} stroke={WORK_C[theme]} strokeWidth={sw} strokeLinecap="round" />}
            </g>;
          })}
          <text x={C} y={C - 2} textAnchor="middle" fontSize="20" fontWeight="800" fill="var(--g-fg)">{h(s.screen)}</text>
          <text x={C} y={C + 15} textAnchor="middle" fontSize="10" fill="var(--g-mut)">this {p}</text>
        </svg>
        <div className="text-[12.5px] space-y-1.5"><p><span style={{ color: WORK_C[theme] }}>■</span> work <b>{h(s.work)}</b></p><p><span style={{ color: GROUPS[4][theme] }}>■</span> rest of screen time <b>{h(Math.max(0, s.screen - s.work))}</b></p><p className="text-(--g-mut)">longest spoke: {hrs(max)}</p></div>
      </div>
    </section>
  );
}

/* ── 10 · receipt for the period ── */
export function PeriodReceipt({ live }: { live: Live | null }) {
  const all = useAll(live);
  const [p, set] = useState<P>("week");
  if (!all.length) return null;
  const s = period(all, p);
  const first = s.days[0]?.day, last = s.days[s.days.length - 1]?.day;
  const line = (l: string, r: string) => <div key={l} className="flex gap-2"><span>{l}</span><span className="flex-1 overflow-hidden whitespace-nowrap opacity-40">{".".repeat(80)}</span><span className="tabular-nums">{r}</span></div>;
  return (
    <section className="mb-20">
      <Head cmd={`print receipt --${p}`}><Tabs p={p} set={set} /></Head>
      <div className="max-w-xs bg-[#fbf7ee] text-[#1a140c] px-5 py-6 text-[12px] leading-relaxed shadow-xl" style={{ clipPath: "polygon(0 0,100% 0,100% calc(100% - 8px),95% 100%,90% calc(100% - 8px),85% 100%,80% calc(100% - 8px),75% 100%,70% calc(100% - 8px),65% 100%,60% calc(100% - 8px),55% 100%,50% calc(100% - 8px),45% 100%,40% calc(100% - 8px),35% 100%,30% calc(100% - 8px),25% 100%,20% calc(100% - 8px),15% 100%,10% calc(100% - 8px),5% 100%,0 calc(100% - 8px))" }}>
        <p className="text-center font-bold tracking-widest">KEUGENE&apos;S SCREEN</p>
        <p className="text-center text-[10.5px]">{first && fmtDay(first).toUpperCase()} – {last && fmtDay(last).toUpperCase()} · NYC</p>
        <p className="my-2 text-center">--------------------------------</p>
        {GROUPS.filter((x) => s.g[x.key] > 0).map((x) => line(x.label.toUpperCase(), h(s.g[x.key])))}
        <p className="my-2 text-center">--------------------------------</p>
        {s.apps.slice(0, 4).map(([a, v]) => line(a.toUpperCase(), h(v)))}
        <p className="my-2 text-center">================================</p>
        <div className="flex justify-between font-bold text-[13px]"><span>TOTAL</span><span>{h(s.screen)}</span></div>
        <div className="flex justify-between"><span>DAYS</span><span>{s.tracked}</span></div>
        <div className="flex justify-between"><span>OF WHICH WORK</span><span>{Math.round((s.work / Math.max(1, s.screen)) * 100)}%</span></div>
        <p className="mt-3 text-center text-[10.5px]">NO REFUNDS ON TIME SPENT<br />*** WATCHER ***</p>
      </div>
    </section>
  );
}
