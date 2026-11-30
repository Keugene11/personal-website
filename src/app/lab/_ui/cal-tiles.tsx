"use client";

import { useMemo, useState } from "react";
import { AMBER } from "./glyph-kit";
import { type Live } from "./live";
import { build, ymd } from "./history-kit";
import { hm } from "./days-kit";

/**
 * Screen-time tiles on the real calendar: this week (Mon-Sun), the actual month as a month grid,
 * the calendar year as 12 month tiles. Arrows page back. Every tile shows its hours; hover for exact.
 */

type P = "week" | "month" | "year";
const SHADE = [0, 30, 52, 76, 100];
const level = (sec: number, max: number) => (sec <= 0 ? 0 : Math.min(4, 1 + Math.floor((sec / Math.max(1, max)) * 3.999)));
const bg = (lv: number, known: boolean) => (!known ? "color-mix(in srgb, var(--g-line) 28%, transparent)" : lv === 0 ? "color-mix(in srgb, var(--g-line) 70%, transparent)" : `color-mix(in srgb, ${AMBER} ${SHADE[lv]}%, color-mix(in srgb, var(--g-line) 60%, transparent))`);
const fg = (lv: number) => (lv >= 3 ? "var(--g-bg)" : "var(--g-fg)");
const UTC = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d, 12));

export function CalTiles({ live }: { live: Live | null }) {
  const all = useMemo(() => build(live), [live]);
  const map = useMemo(() => new Map(all.map((d) => [d.day, d])), [all]);
  const [p, setP] = useState<P>("month");
  const [off, setOff] = useState(0);
  const [tip, setTip] = useState<{ x: number; y: number; a: string; b: string } | null>(null);
  if (!all.length) return null;
  const today = all[all.length - 1].date;
  const todayKey = ymd(today);
  const sec = (k: string) => map.get(k)?.screen ?? 0;
  const known = (k: string) => Boolean(map.get(k)?.tracked);
  const hover = (a: string, b: string) => (e: React.MouseEvent) => { const r = (e.currentTarget as Element).getBoundingClientRect(); setTip({ x: r.left + r.width / 2, y: r.top, a, b }); };

  // the period being shown
  type Tile = { key: string; top: string; sec: number; known: boolean; future: boolean; label: string; blank?: boolean };
  let title = "", tiles: Tile[] = [], cols = "grid-cols-7", tall = "h-24 sm:h-28";
  if (p === "week") {
    const mon = UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - ((today.getUTCDay() + 6) % 7) - off * 7);
    tiles = Array.from({ length: 7 }, (_, i) => {
      const d = UTC(mon.getUTCFullYear(), mon.getUTCMonth(), mon.getUTCDate() + i), k = ymd(d);
      return { key: k, top: d.toLocaleDateString("en-US", { weekday: "short", day: "numeric", timeZone: "UTC" }).toLowerCase(), sec: sec(k), known: known(k), future: k > todayKey, label: d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" }).toLowerCase() };
    });
    const sun = UTC(mon.getUTCFullYear(), mon.getUTCMonth(), mon.getUTCDate() + 6);
    title = off === 0 ? "this week" : `${mon.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })} – ${sun.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`.toLowerCase();
  } else if (p === "month") {
    const y = today.getUTCFullYear(), m = today.getUTCMonth() - off, first = UTC(y, m, 1), n = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    const lead = (first.getUTCDay() + 6) % 7;
    tiles = [...Array.from({ length: lead }, (_, i) => ({ key: "b" + i, top: "", sec: 0, known: false, future: false, label: "", blank: true })),
      ...Array.from({ length: n }, (_, i) => { const d = UTC(first.getUTCFullYear(), first.getUTCMonth(), i + 1), k = ymd(d); return { key: k, top: String(i + 1), sec: sec(k), known: known(k), future: k > todayKey, label: d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).toLowerCase() }; })];
    title = first.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).toLowerCase();
    tall = "h-16 sm:h-20";
  } else {
    const y = today.getUTCFullYear() - off;
    tiles = Array.from({ length: 12 }, (_, m) => {
      let s = 0, k = false;
      const n = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      for (let d = 1; d <= n; d++) { const key = ymd(UTC(y, m, d)); s += sec(key); k ||= known(key); }
      const first = UTC(y, m, 1);
      return { key: `${y}-${m}`, top: first.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }).toLowerCase(), sec: s, known: k, future: ymd(first) > todayKey, label: first.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).toLowerCase() };
    });
    title = String(y); cols = "grid-cols-3 sm:grid-cols-4 lg:grid-cols-6";
  }
  const real = tiles.filter((t) => !t.blank);
  const max = Math.max(1, ...real.map((t) => t.sec));
  const total = real.reduce((a, t) => a + t.sec, 0), days = real.filter((t) => t.known).length;
  const fmt = (s: number) => (p === "year" ? `${Math.round(s / 3600)}h` : `${(s / 3600).toFixed(1)}h`);
  const canFwd = off > 0;
  const first = all.find((d) => d.tracked);

  return (
    <section className="mb-20">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <p className="text-[12px] text-(--g-mut)">$ screentime --{p}</p>
        <span className="inline-flex gap-1 text-[11px]">
          {(["week", "month", "year"] as P[]).map((o) => <button key={o} onClick={() => { setP(o); setOff(0); }} className={`px-2.5 py-0.5 border ${p === o ? "border-(--g-acc) bg-(--g-acc) text-(--g-bg)" : "border-(--g-line) text-(--g-mut) hover:border-(--g-acc)"}`}>{o}</button>)}
        </span>
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <div className="flex items-center gap-3">
          <button onClick={() => setOff((o) => o + 1)} className="w-7 h-7 border border-(--g-line) hover:border-(--g-acc)" aria-label="Previous">‹</button>
          <p className="text-[20px] font-bold min-w-[10ch]">{title}</p>
          <button onClick={() => setOff((o) => Math.max(0, o - 1))} disabled={!canFwd} className="w-7 h-7 border border-(--g-line) hover:border-(--g-acc) disabled:opacity-30" aria-label="Next">›</button>
        </div>
        <p className="text-[13px]"><b>{Math.round(total / 3600)} hours</b> on screen <span className="text-(--g-mut)">· {days ? `avg ${hm(total / days)}/day over ${days} day${days === 1 ? "" : "s"}` : "nothing tracked"}</span></p>
      </div>
      {p !== "year" && <div className="grid grid-cols-7 gap-1.5 mb-1.5 text-[10.5px] text-(--g-mut)">{["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((d) => <span key={d} className="px-1">{d}</span>)}</div>}
      <div className={`grid ${cols} gap-1.5`}>
        {tiles.map((t) => {
          if (t.blank) return <div key={t.key} />;
          const lv = t.known ? level(t.sec, max) : 0;
          return (
            <div key={t.key} onMouseEnter={hover(t.known ? `${hm(t.sec)} on screen` : t.future ? "hasn't happened yet" : "not tracked", `· ${t.label}`)} onMouseLeave={() => setTip(null)}
              className={`rounded-md p-2 sm:p-2.5 flex flex-col justify-between ${tall} ${t.key === todayKey ? "ring-2 ring-(--g-fg)" : ""} ${t.future ? "opacity-40" : ""}`} style={{ background: bg(lv, t.known), color: fg(lv) }}>
              <span className="text-[10.5px] sm:text-[11.5px] opacity-80">{t.top}{t.key === todayKey ? " · today" : ""}</span>
              <span className={`${p === "month" ? "text-[13px] sm:text-[17px]" : "text-[20px] sm:text-[26px]"} font-black leading-none tabular-nums`}>{t.known ? fmt(t.sec) : t.future ? "" : "–"}</span>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-[11px] text-(--g-mut)">hours on screen{first ? ` · tracked by Watcher since ${first.date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).toLowerCase()}` : ""} · darker = more · hover a tile for the exact time</p>
      {tip && (
        <div className="fixed z-[200] pointer-events-none -translate-x-1/2 -translate-y-full rounded-md bg-[#24292f] text-white px-2.5 py-1.5 text-[12px] whitespace-nowrap shadow-lg" style={{ left: tip.x, top: tip.y - 8, fontFamily: "var(--font-dm-sans), system-ui, sans-serif" }}>
          <b>{tip.a}</b> <span className="text-white/75">{tip.b}</span>
          <span className="absolute left-1/2 -translate-x-1/2 top-full border-[5px] border-transparent border-t-[#24292f]" />
        </div>
      )}
    </section>
  );
}
