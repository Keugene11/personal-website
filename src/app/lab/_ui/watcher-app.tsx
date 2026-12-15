"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Eye, Pause, Play, RefreshCw, Sparkles, Clock, Monitor } from "lucide-react";
import { FEED, cat, hrs, ago, nyTime, type Live, type ScreenFacts } from "./live";

/**
 * Watcher's dashboard, rebuilt in the page and running on my real public feed
 * (watcher-rose.vercel.app/api/public/now). The real dashboard sits behind Google
 * sign-in and refuses framing, so this is the same layout fed by the same numbers:
 * what Claude saw on my screen at the last check, today's timeline, 7 days of
 * screen time and the nightly log. Nothing here is made up; days with no data say so.
 */

// Dark, like the real dashboard's default (his call, 15 Dec 2026: every portfolio demo opens dark).
const INK = "#ececf1", MUT = "#9a9aa6", LINE = "#2a2a33", INDIGO = "#6366f1", CARD = "#17171d", TRACK = "#24242c", FAINT = "#3b3a6b";
const CHECK_EVERY = 5 * 60; // Watcher checks the screen every 5 minutes

const focusColor = (f?: number | null) => (f == null ? MUT : f >= 7 ? "#4ade80" : f >= 5 ? "#fb923c" : "#f87171");
const mins = (m?: number) => (m == null ? "—" : hrs(Math.round(m * 60)));
const dayLabel = (day: string, today: string) => {
  if (day === today) return "Today";
  const d = new Date(day + "T12:00:00Z");
  const y = new Date(today + "T12:00:00Z");
  if ((y.getTime() - d.getTime()) / 864e5 === 1) return "Yesterday";
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
};
const longDate = (day: string) => new Date(day + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });
const nyDay = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
const appName = (a: string) => (a.length <= 4 ? a.toUpperCase() : a[0].toUpperCase() + a.slice(1));

function useFeed() {
  const [live, setLive] = useState<Live | null>(null);
  const [failed, setFailed] = useState(false);
  const pull = useCallback(async () => {
    try {
      const r = await fetch(FEED, { cache: "no-store" });
      const d = r.ok ? await r.json() : null;
      if (d?.now) { setLive(d); setFailed(false); return d as Live; }
    } catch {}
    setFailed(true);
    return null;
  }, []);
  useEffect(() => {
    pull();
    const id = setInterval(pull, 60_000);
    return () => clearInterval(id);
  }, [pull]);
  return { live, failed, pull };
}

function Card({ title, icon, children, className = "" }: { title: string; icon?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border p-5 ${className}`} style={{ borderColor: LINE, background: CARD }}>
      <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.08em] uppercase" style={{ color: MUT }}>{icon}{title}</p>
      <div className="mt-3">{children}</div>
    </div>
  );
}

function Bar({ label, value, max, right, color = INDIGO, faint }: { label: React.ReactNode; value: number; max: number; right: string; color?: string; faint?: number }) {
  return (
    <div className="flex items-center gap-3 text-[13px]">
      <span className="w-28 truncate" style={{ color: INK }}>{label}</span>
      <div className="relative flex-1 h-2 rounded-full" style={{ background: TRACK }}>
        {faint != null && <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${(faint / max) * 100}%`, background: FAINT }} />}
        <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.max(1.5, (value / max) * 100)}%`, background: color }} />
      </div>
      <span className="w-16 text-right tabular-nums font-mono text-[12px]" style={{ color: MUT }}>{right}</span>
    </div>
  );
}

export default function WatcherApp({ height }: { height?: number }) {
  const { live, failed, pull } = useFeed();
  const [sel, setSel] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [checking, setChecking] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => { const id = setInterval(() => setTick((t) => t + 1), 1000); return () => clearInterval(id); }, []);
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(null), 6000); return () => clearTimeout(id); }, [toast]);

  const today = nyDay();
  const days = useMemo(() => {
    const s = live?.screen ?? [];
    return [...s].sort((a, b) => b.day.localeCompare(a.day));
  }, [live]);
  const day = sel ?? days[0]?.day ?? today;
  const scr = days.find((d) => d.day === day);
  // The feed only computes a day's facts once it's over, so today's come from the live timeline.
  const todayFacts = useMemo((): ScreenFacts | null => {
    const tl = live?.today ?? [];
    if (!tl.length) return null;
    const sum = (keep: (c: string) => boolean) => tl.filter((b) => keep(b.c)).reduce((a, b) => a + (b.e - b.s), 0) / 60;
    const WORK = new Set(["coding", "job_hunting", "learning", "communication", "admin"]);
    let longest = { min: 0, category: "" };
    for (const b of tl) if (WORK.has(b.c) && (b.e - b.s) / 60 > longest.min) longest = { min: Math.round((b.e - b.s) / 60), category: b.c };
    return { active_min: Math.round(sum(() => true)), work_min: Math.round(sum((c) => WORK.has(c))), personal_min: Math.round(sum((c) => c === "personal")), longest_block: longest.min ? longest : undefined };
  }, [live]);
  const factsOf = (d?: { day: string; facts: ScreenFacts | null }) => d?.facts ?? (d?.day === today ? todayFacts : null);
  const f = factsOf(scr ?? { day, facts: null });
  const week = live?.week.find((w) => w.day === day);
  const log = live?.log?.find((l) => l.day === day);
  const isToday = day === (days[0]?.day ?? today) && day === today;

  const n = live?.now;
  const on = Boolean(n?.online && !n.idle);
  // Count down to the next 5-minute check from when the PC last checked in.
  void tick;
  const left = n?.seen && on && !paused ? Math.max(0, CHECK_EVERY - ((Date.now() / 1000 - n.seen) % CHECK_EVERY)) : null;

  const checkNow = async () => {
    if (checking) return;
    setChecking(true);
    const [d] = await Promise.all([pull(), new Promise((r) => setTimeout(r, 1400))]);
    setChecking(false);
    const now = d?.now;
    setToast(!now ? "Couldn't reach Watcher just now." : now.online && !now.idle && now.line ? `Claude, ${ago(now.seen ?? now.since ?? 0)}: ${now.line}` : now.online ? "At the PC but idle, nothing to review." : `PC is off. Last check ${ago(now.seen ?? now.since ?? 0)}.`);
  };

  const apps = (scr?.apps ?? []).slice(0, 6);
  const appTotal = scr?.total || apps.reduce((a, [, s]) => a + s, 0) || 1;
  const cats = Object.entries(week?.cats ?? {}).sort((a, b) => b[1] - a[1]);
  const catMax = Math.max(1, ...cats.map(([, v]) => v));
  const weekRows = [...days].reverse();
  const weekMax = Math.max(1, ...weekRows.map((d) => factsOf(d)?.active_min ?? 0));
  const tl = live?.today ?? [];
  const t0 = tl[0]?.s, t1 = Math.max(tl[tl.length - 1]?.e ?? 0, n?.online ? live!.updated : 0);
  const span = t0 && t1 > t0 ? t1 - t0 : 0;

  return (
    <div className="relative w-full overflow-y-auto overscroll-contain" style={{ height: height ?? "100%", background: "#0f0f13", color: INK, fontFamily: "var(--font-dm-sans), Inter, system-ui, sans-serif" }}>
      <div className="px-7 pt-5 pb-8">
        {/* top bar */}
        <div className="flex items-center gap-3">
          <Eye size={20} style={{ color: INDIGO }} />
          <span className="text-[17px] font-bold tracking-tight">watcher</span>
          <span className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px]" style={{ borderColor: LINE, background: CARD }}>
            <span className={`w-2 h-2 rounded-full ${paused ? "bg-neutral-400" : on ? "bg-green-600 animate-pulse" : "bg-neutral-400"}`} />
            {paused ? "Paused" : on ? "Watching" : n?.online ? "Idle" : n ? "PC off" : "Connecting"}
          </span>
          <span className="min-w-0 flex-1 truncate text-[12.5px]" style={{ color: MUT }}>
            {n && on && <><b style={{ color: INK }}>{appName(n.app ?? "screen")}</b>{n.subject ? ` · ${n.subject}` : ""}</>}
            {n && !on && (n.seen ? `last check ${ago(n.seen)}` : "")}
            {left != null && <> · next check in <span className="font-mono">{Math.floor(left / 60)}:{String(Math.floor(left % 60)).padStart(2, "0")}</span></>}
          </span>
          <button onClick={() => setPaused((p) => !p)} className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12.5px] hover:brightness-125" style={{ borderColor: LINE, background: CARD }}>
            {paused ? <Play size={13} /> : <Pause size={13} />}{paused ? "Resume" : "Pause"}
          </button>
          <button onClick={checkNow} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] text-white hover:opacity-90" style={{ background: INDIGO }}>
            <RefreshCw size={13} className={checking ? "animate-spin" : ""} />{checking ? "Checking…" : "Check now"}
          </button>
        </div>

        {!live && (
          <div className="mt-24 text-center text-[13px]" style={{ color: MUT }}>
            {failed ? "Watcher's feed didn't answer. The PC may be off; try the recording tab." : "Connecting to Watcher…"}
          </div>
        )}

        {live && (
          <>
            {/* now: the last thing Claude saw */}
            <div className="mt-4 flex items-start gap-3 rounded-2xl border px-5 py-3.5" style={{ borderColor: on ? FAINT : LINE, background: CARD }}>
              <Monitor size={16} className="mt-0.5 shrink-0" style={{ color: on ? INDIGO : MUT }} />
              <div className="min-w-0">
                <p className="text-[14px] leading-snug">{on && n?.line ? n.line : on ? `${cat(n!.category ?? "other").label} right now` : n?.online ? "At the PC, but idle" : "PC is off right now"}</p>
                <p className="mt-0.5 text-[11.5px]" style={{ color: MUT }}>
                  Live on Keugene&apos;s PC · what Claude saw at the last check{n?.seen ? `, ${nyTime(n.seen)} ET` : ""}
                  {on && n?.focus != null && <> · focus <b style={{ color: focusColor(n.focus) }}>{n.focus}</b>/10</>}
                  {on && n?.category && <> · <span style={{ color: cat(n.category).color === "var(--g-acc)" ? INDIGO : cat(n.category).color }}>{cat(n.category).label}</span></>}
                </p>
              </div>
            </div>

            {/* day tabs */}
            <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
              {days.map((d) => (
                <button key={d.day} onClick={() => setSel(d.day)} className="shrink-0 rounded-xl border px-3 py-2 text-left transition-colors" style={{ borderColor: d.day === day ? INDIGO : LINE, background: d.day === day ? "#1e1f3a" : CARD }}>
                  <p className="text-[12.5px] font-semibold">{dayLabel(d.day, today)}</p>
                  <p className="flex items-center gap-1 text-[11px]" style={{ color: MUT }}>
                    <span className="w-1.5 h-1.5 rounded-full" style={{ background: focusColor(d.facts?.avg_focus) }} />
                    focus {d.facts?.avg_focus?.toFixed(1) ?? "—"} · {mins(factsOf(d)?.active_min)}
                  </p>
                </button>
              ))}
            </div>

            {/* heading + stats */}
            <div className="mt-5 flex items-end justify-between gap-6">
              <h2 className="text-[26px] font-bold tracking-tight leading-none">{dayLabel(day, today) === "Today" ? "Today" : new Date(day + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" })}, {longDate(day)}</h2>
              <div className="flex gap-6 text-right">
                {[
                  [mins(f?.active_min), "active"],
                  [f?.avg_focus?.toFixed(1) ?? "—", "avg focus", focusColor(f?.avg_focus)],
                  [mins(f?.deep_min), "deep work"],
                  [String(f?.checks ?? "—"), "checks"],
                  [String(f?.switches_per_hour ?? "—"), "switches/hr"],
                ].map(([v, l, c]) => (
                  <div key={l}>
                    <p className="font-mono text-[17px] leading-none" style={{ color: c ?? INK }}>{v}</p>
                    <p className="mt-1 text-[11px]" style={{ color: MUT }}>{l}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-5 grid grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] gap-4 items-start">
              <div className="space-y-4 min-w-0">
                <Card title="Daily log" icon={<Sparkles size={12} style={{ color: INDIGO }} />} className="border-[#3b3a6b]">
                  {log ? (
                    <ol className="space-y-2.5">
                      {log.bullets.map((b, i) => (
                        <li key={b} className="flex gap-3 text-[14px] leading-snug">
                          <span className="grid place-items-center w-6 h-6 shrink-0 rounded-md text-[12px] font-semibold text-white" style={{ background: INDIGO }}>{i + 1}</span>
                          <span className="pt-0.5">{b}</span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-[13.5px] leading-relaxed" style={{ color: MUT }}>
                      {isToday ? "Claude writes this day up after midnight, from every check. Until then, the timeline and screen time on this page fill in live." : "No log for this day."}
                    </p>
                  )}
                  {f && (
                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <div className="rounded-xl px-4 py-3" style={{ background: "#2a1517" }}>
                        <p className="text-[10.5px] font-semibold tracking-[0.08em] uppercase text-red-400">What cost time</p>
                        <ul className="mt-1.5 space-y-1 text-[12.5px] leading-snug">
                          {f.switches_per_hour != null && <li>{f.switches_per_hour} app switches an hour</li>}
                          {f.personal_min != null && f.personal_min > 0 && <li>{mins(f.personal_min)} on personal stuff</li>}
                          {f.active_min != null && f.work_min != null && <li>{mins(Math.max(0, f.active_min - f.work_min))} at the PC that wasn&apos;t work</li>}
                        </ul>
                      </div>
                      <div className="rounded-xl px-4 py-3" style={{ background: "#12261a" }}>
                        <p className="text-[10.5px] font-semibold tracking-[0.08em] uppercase text-green-400">What went well</p>
                        <ul className="mt-1.5 space-y-1 text-[12.5px] leading-snug">
                          {f.longest_block?.min ? <li>Longest focused block: {mins(f.longest_block.min)}{f.longest_block.category ? ` of ${cat(f.longest_block.category).label}` : ""}</li> : null}
                          {f.deep_min != null && <li>{mins(f.deep_min)} of deep work</li>}
                          {f.work_min != null && <li>{mins(f.work_min)} of work in total</li>}
                        </ul>
                      </div>
                    </div>
                  )}
                  <p className="mt-3 text-[11px]" style={{ color: MUT }}>Written by Claude from {f?.checks ?? "the day's"} checks · scrubbed of names, links and money before it&apos;s public</p>
                </Card>

                <Card title="Where your time went" icon={<Clock size={12} />}>
                  {apps.length ? (
                    <div className="space-y-2.5">
                      {apps.map(([a, s]) => <Bar key={a} label={appName(a)} value={s} max={apps[0][1]} right={`${hrs(s)}`} />)}
                      <p className="pt-1 text-[11px]" style={{ color: MUT }}>{hrs(appTotal)} of screen time · {Math.round((apps[0][1] / appTotal) * 100)}% in {appName(apps[0][0])}</p>
                    </div>
                  ) : <p className="text-[13px]" style={{ color: MUT }}>No screen time recorded.</p>}
                </Card>
              </div>

              <div className="space-y-4 min-w-0">
                {isToday && span > 0 && (
                  <Card title="Through the day">
                    <div className="relative h-14 rounded-md overflow-hidden" style={{ background: TRACK }}>
                      {tl.map((b) => (
                        <div key={b.s} title={`${nyTime(b.s)}–${nyTime(b.e)} · ${cat(b.c).label}`} className="absolute inset-y-0" style={{ left: `${((b.s - t0!) / span) * 100}%`, width: `${Math.max(0.4, ((b.e - b.s) / span) * 100)}%`, background: cat(b.c).color === "var(--g-acc)" ? INDIGO : cat(b.c).color }} />
                      ))}
                    </div>
                    <div className="mt-1.5 flex justify-between font-mono text-[10.5px]" style={{ color: MUT }}><span>{nyTime(t0!)}</span><span>{n?.online ? "now" : nyTime(t1)}</span></div>
                  </Card>
                )}

                <Card title="Last 7 days">
                  <div className="space-y-2">
                    {weekRows.map((d) => (
                      <button key={d.day} onClick={() => setSel(d.day)} className="block w-full rounded-md px-1 -mx-1 hover:bg-white/5" style={{ background: d.day === day ? "#1e1f3a" : undefined }}>
                        <Bar
                          label={<span className={d.day === day ? "font-semibold" : ""}>{new Date(d.day + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })}</span>}
                          value={d.facts?.deep_min ?? 0} faint={factsOf(d)?.active_min ?? 0} max={weekMax} color="#3fb950" right={mins(factsOf(d)?.active_min)}
                        />
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-[11px]" style={{ color: MUT }}>faint = active · solid = deep work</p>
                </Card>

                <Card title="By activity">
                  {cats.length ? (
                    <div className="space-y-2.5">
                      {cats.map(([c, v]) => <Bar key={c} label={cat(c).label} value={v} max={catMax} right={hrs(v)} color={cat(c).color === "var(--g-acc)" ? INDIGO : cat(c).color} />)}
                    </div>
                  ) : <p className="text-[13px]" style={{ color: MUT }}>No activity recorded.</p>}
                </Card>
              </div>
            </div>
          </>
        )}
      </div>

      {toast && (
        <div className="sticky bottom-4 mx-auto w-fit max-w-[80%] rounded-xl px-4 py-2.5 text-[13px] text-white shadow-lg" style={{ background: "#2a2a36" }}>{toast}</div>
      )}
    </div>
  );
}
