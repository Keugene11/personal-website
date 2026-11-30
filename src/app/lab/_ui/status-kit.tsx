"use client";

import { useEffect, useState } from "react";
import { AMBER } from "./glyph-kit";
import { cat, ago, hrs, nyTime, type Live } from "./live";

/* Ten ways to show "am I online, and if not, when was I". All read the same feed. */

const GREEN = "#3fb950", YELLOW = "#d29922";

export type Presence = {
  state: "on" | "away" | "off";
  label: string;          // "building understudy" / "away" / "offline"
  detail: string;         // "for 42m" / "last active 12m ago" / "last online 3h ago"
  since: number | null;   // when the current state started (on) or I was last seen
  project: string | null;
  line: string | null;
};

/** Today's checks merged into sessions at the keyboard (personal time counts as away). */
export function sessions(live: Live | null) {
  const out: { s: number; e: number }[] = [];
  for (const b of live?.today ?? []) {
    if (b.c === "personal") continue;
    const last = out[out.length - 1];
    if (last && b.s - last.e <= 600) last.e = Math.max(last.e, b.e);
    else out.push({ s: b.s, e: b.e });
  }
  return out;
}

export function presenceOf(live: Live | null): Presence | null {
  if (!live) return null;
  const n = live.now, now = Date.now() / 1000;
  const sess = sessions(live);
  if (n.online && !n.idle && n.category) {
    const cur = sess[sess.length - 1];
    const start = cur && now - cur.e < 1200 ? cur.s : (n.since ?? now) - 300;
    const what = n.project ? `${n.category === "coding" ? "building" : cat(n.category).label} ${n.project}` : cat(n.category).label;
    return { state: "on", label: what, detail: `for ${hrs(Math.max(60, Math.round(now - start)))}`, since: start, project: n.project ?? null, line: n.line };
  }
  if (n.online) return { state: "away", label: "away", detail: `last active ${ago(n.since ?? n.seen ?? now)}`, since: n.since ?? null, project: null, line: null };
  const t = n.seen ?? n.since;
  return { state: "off", label: "offline", detail: t ? `last online ${ago(t)}` : "offline", since: t ?? null, project: null, line: null };
}
const dot = (s: Presence["state"]) => (s === "on" ? GREEN : s === "away" ? YELLOW : "var(--g-dim)");

/** Re-render every `ms` so "for 42m" / "3h ago" keep moving. */
function useTick(ms = 15000) {
  const [, set] = useState(0);
  useEffect(() => { const id = setInterval(() => set((x) => x + 1), ms); return () => clearInterval(id); }, [ms]);
}

/* ── 01 · discord-style profile card ── */
export function DiscordCard({ live }: { live: Live | null }) {
  useTick();
  const p = presenceOf(live);
  if (!p) return null;
  return (
    <div className="mt-6 w-full max-w-sm rounded-xl overflow-hidden border border-(--g-line) bg-(--g-bg)" style={{ fontFamily: "var(--font-dm-sans), system-ui, sans-serif", boxShadow: "var(--g-glow)" }}>
      <div className="h-14" style={{ background: `linear-gradient(120deg, ${AMBER}, color-mix(in srgb, ${AMBER} 40%, var(--g-bg)))` }} />
      <div className="px-4 pb-4 -mt-8">
        <div className="relative w-16 h-16 rounded-full grid place-items-center text-[24px] font-bold border-[5px] border-(--g-bg)" style={{ background: AMBER, color: "var(--g-bg)", fontFamily: "var(--font-mono-jb), monospace" }}>
          K<span className="absolute -right-1 -bottom-1 w-5 h-5 rounded-full border-[4px] border-(--g-bg)" style={{ background: dot(p.state) }} />
        </div>
        <p className="mt-2 text-[17px] font-bold leading-tight">Keugene Lee</p>
        <p className="text-[12.5px] text-(--g-mut)">keugene · {p.state === "on" ? "online" : p.state === "away" ? "idle" : "offline"}</p>
        <div className="mt-3 rounded-lg p-3 bg-(--g-line)/35">
          <p className="text-[10.5px] font-bold uppercase tracking-wider text-(--g-mut)">{p.state === "on" ? "working on" : "status"}</p>
          {p.state === "on" ? (
            <div className="mt-1.5 flex items-center gap-3">
              <div className="w-11 h-11 rounded-md grid place-items-center text-[18px]" style={{ background: "color-mix(in srgb, var(--g-acc) 22%, transparent)", color: AMBER }}>⌘</div>
              <div className="min-w-0"><p className="text-[13.5px] font-semibold truncate">{p.project ?? p.label}</p><p className="text-[12px] text-(--g-mut) truncate">{p.line ?? p.label}</p><p className="text-[12px] text-(--g-mut)">{p.detail}</p></div>
            </div>
          ) : <p className="mt-1 text-[13.5px]">{p.detail}</p>}
        </div>
      </div>
    </div>
  );
}

/* ── 02 · door sign ── */
export function DoorSign({ live }: { live: Live | null }) {
  useTick();
  const p = presenceOf(live);
  if (!p) return null;
  const word = p.state === "on" ? "OPEN" : p.state === "away" ? "BACK SOON" : "CLOSED";
  return (
    <div className="mt-8 flex flex-col items-start">
      <style>{`@keyframes g-swing{0%,100%{transform:rotate(-2.5deg)}50%{transform:rotate(2.5deg)}}`}</style>
      <div className="origin-top flex flex-col items-center" style={{ animation: "g-swing 4s ease-in-out infinite" }}>
        <svg width="120" height="28" aria-hidden><path d="M10 28 L60 2 L110 28" fill="none" stroke="var(--g-mut)" strokeWidth="1.5" /><circle cx="60" cy="3" r="3" fill="var(--g-mut)" /></svg>
        <div className="px-6 py-3 rounded-md border-[3px] text-center" style={{ borderColor: p.state === "on" ? GREEN : "var(--g-mut)", background: "var(--g-bg)", boxShadow: p.state === "on" ? `0 0 30px -6px ${GREEN}` : "none" }}>
          <p className="text-[28px] font-black tracking-[0.18em] leading-none" style={{ color: p.state === "on" ? GREEN : "var(--g-fg)" }}>{word}</p>
          <p className="mt-1.5 text-[11px] text-(--g-mut) tracking-wide">{p.state === "on" ? `${p.label} · ${p.detail}` : p.detail}</p>
        </div>
      </div>
    </div>
  );
}

/* ── 03 · status page ── */
export function StatusPage({ live }: { live: Live | null }) {
  useTick();
  const p = presenceOf(live);
  if (!p || !live) return null;
  const hist = new Map((live.history ?? []).map((h) => [h.day, h]));
  const last = live.history?.length ? new Date(live.history[live.history.length - 1].day + "T12:00:00Z") : new Date();
  const days = Array.from({ length: 45 }, (_, k) => {
    const d = new Date(last.getTime() - (44 - k) * 864e5).toISOString().slice(0, 10), h = hist.get(d);
    const work = h ? Object.entries(h.cats).filter(([c]) => ["coding", "learning", "job_hunting", "communication", "admin"].includes(c)).reduce((a, [, v]) => a + v, 0) : -1;
    return { d, work };
  });
  const tracked = days.filter((x) => x.work >= 0), up = tracked.filter((x) => x.work >= 3600);
  const banner = p.state === "on" ? { c: GREEN, t: "All systems operational", s: `keugene is ${p.label} (${p.detail})` } : p.state === "away" ? { c: YELLOW, t: "Degraded performance", s: `keugene stepped away · ${p.detail}` } : { c: "#e5534b", t: "Scheduled maintenance (probably sleeping)", s: `keugene is offline · ${p.detail}` };
  const rows: [string, boolean, string][] = [["keyboard", p.state === "on", p.state === "on" ? "operational" : p.state === "away" ? "idle" : "offline"], ["dm inbox", true, "operational · replies within a day"], ["shipping", up.length > 0, `${up.length} of the last ${tracked.length} tracked days had 1h+ of work`]];
  return (
    <section className="mb-20" style={{ fontFamily: "var(--font-dm-sans), system-ui, sans-serif" }}>
      <p className="text-[12px] text-(--g-mut) mb-4" style={{ fontFamily: "var(--font-mono-jb), monospace" }}>$ curl status.keugenelee.com</p>
      <div className="rounded-lg overflow-hidden border border-(--g-line)">
        <div className="px-5 py-4 text-white" style={{ background: banner.c }}><p className="text-[17px] font-bold">{banner.t}</p><p className="text-[13px] opacity-90">{banner.s}</p></div>
        <div className="divide-y divide-(--g-line)">
          {rows.map(([name, ok, note]) => (
            <div key={name} className="flex items-center justify-between gap-3 px-5 py-3 text-[14px]">
              <span className="font-medium">{name}</span>
              <span className="text-[12.5px] flex items-center gap-1.5" style={{ color: ok ? GREEN : "var(--g-mut)" }}>{ok ? "✓" : "○"} {note}</span>
            </div>
          ))}
          <div className="px-5 py-4">
            <div className="flex justify-between text-[12px] text-(--g-mut) mb-2"><span>uptime, last 45 days</span><span>{tracked.length ? `${Math.round((up.length / tracked.length) * 100)}% of tracked days` : ""}</span></div>
            <div className="flex gap-[2px] h-8">{days.map((x) => <div key={x.d} title={`${x.d} · ${x.work < 0 ? "not tracked" : hrs(x.work) + " of work"}`} className="flex-1 rounded-[2px]" style={{ background: x.work < 0 ? "color-mix(in srgb, var(--g-line) 60%, transparent)" : x.work >= 3600 ? GREEN : YELLOW }} />)}</div>
            <div className="flex justify-between text-[11px] text-(--g-mut) mt-1.5"><span>45 days ago</span><span>today</span></div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── 04 · the window in the building ── */
export function Window({ live }: { live: Live | null }) {
  useTick();
  const p = presenceOf(live);
  if (!p) return null;
  const on = p.state === "on";
  // a fixed pseudo-random pattern of neighbours' lights, mine is at row 3, col 4
  const lit = (r: number, c: number) => ((r * 7 + c * 13) % 5 === 0) || ((r + c * 3) % 7 === 1);
  return (
    <section className="mb-20">
      <p className="text-[12px] text-(--g-mut) mb-4">$ look up <span className="text-(--g-dim)"># 4th floor, 5th window from the left</span></p>
      <div className="flex flex-wrap items-end gap-8">
        <div className="relative p-3 pt-6 border-2 border-(--g-line)" style={{ background: "color-mix(in srgb, var(--g-line) 30%, var(--g-bg))" }}>
          <div className="absolute -top-3 left-6 right-6 h-3 border-2 border-b-0 border-(--g-line)" />
          <div className="grid grid-cols-8 gap-2">
            {Array.from({ length: 6 * 8 }).map((_, i) => {
              const r = Math.floor(i / 8), c = i % 8, mine = r === 2 && c === 4;
              const glow = mine ? on : lit(r, c);
              return <div key={i} className="w-6 h-8 sm:w-7 sm:h-9 relative" style={{ background: glow ? (mine ? AMBER : "color-mix(in srgb, #f5d38a 55%, transparent)") : "color-mix(in srgb, var(--g-fg) 8%, transparent)", boxShadow: mine && on ? `0 0 26px 4px ${AMBER}` : "none", outline: mine ? `1.5px solid ${AMBER}` : "none", outlineOffset: 2 }}>
                {mine && <span className="absolute -right-2 -top-2 w-2 h-2 rounded-full" style={{ background: dot(p.state) }} />}
              </div>;
            })}
          </div>
        </div>
        <div className="max-w-xs">
          <p className="text-[22px] font-bold leading-tight" style={{ color: on ? AMBER : "var(--g-fg)" }}>{on ? "light's on." : p.state === "away" ? "light's on, desk's empty." : "light's off."}</p>
          <p className="mt-2 text-[13px] text-(--g-mut) leading-relaxed">{on ? `I'm at my desk ${p.label}, ${p.detail}.` : p.state === "away" ? `stepped away · ${p.detail}.` : `${p.detail}.`} that outlined window is me, lit by Watcher in real time.</p>
        </div>
      </div>
    </section>
  );
}

/* ── 05 · chat-style "active now" ── */
export function ActiveNow({ live }: { live: Live | null }) {
  useTick();
  const p = presenceOf(live);
  if (!p) return null;
  return (
    <div className="mt-5 inline-flex items-center gap-3 rounded-full border border-(--g-line) pl-1.5 pr-4 py-1.5" style={{ fontFamily: "var(--font-dm-sans), system-ui, sans-serif" }}>
      <span className="relative w-8 h-8 rounded-full grid place-items-center text-[13px] font-bold" style={{ background: AMBER, color: "var(--g-bg)" }}>K<span className="absolute -right-0.5 -bottom-0.5 w-3 h-3 rounded-full border-2 border-(--g-bg)" style={{ background: dot(p.state) }} /></span>
      <span className="text-[13.5px]">{p.state === "on" ? <>Active now <span className="text-(--g-mut)">· {p.label}</span></> : p.state === "away" ? <>Away <span className="text-(--g-mut)">· {p.detail.replace("last active ", "active ")}</span></> : <>Active {p.detail.replace("last online ", "")}</>}</span>
      {p.state === "on" && (
        <span className="flex gap-1 rounded-full bg-(--g-line)/60 px-2.5 py-2" aria-label="typing">
          {[0, 1, 2].map((d) => <span key={d} className="w-1.5 h-1.5 rounded-full bg-(--g-mut) animate-bounce" style={{ animationDelay: `${d * 140}ms` }} />)}
        </span>
      )}
    </div>
  );
}

/* ── 06 · tail -f status.log ── */
export function TailLog({ live }: { live: Live | null }) {
  useTick();
  const p = presenceOf(live);
  if (!p || !live) return null;
  const ev: { t: number; text: string; tone: "on" | "off" | "info" }[] = [];
  let prevEnd = 0, prevP: string | null = null;
  for (const s of sessions(live)) {
    if (prevEnd) ev.push({ t: prevEnd, text: "went away", tone: "off" });
    ev.push({ t: s.s, text: "came online", tone: "on" });
    for (const b of live.today) if (b.s >= s.s && b.s < s.e && b.p && b.p !== prevP) { ev.push({ t: b.s, text: `switched to ${b.p}`, tone: "info" }); prevP = b.p; }
    prevEnd = s.e;
  }
  if (p.state !== "on" && prevEnd) ev.push({ t: prevEnd, text: p.state === "off" ? "went offline" : "went away", tone: "off" });
  const shown = ev.slice(-9);
  return (
    <section className="mb-20">
      <p className="text-[12px] text-(--g-mut) mb-3">$ tail -f ~/status.log</p>
      <pre className="text-[12.5px] leading-[1.75] border-l-2 pl-4 overflow-x-auto" style={{ borderColor: AMBER }}>
        {shown.length === 0 && <span className="text-(--g-mut)">no activity today yet{"\n"}</span>}
        {shown.map((e, i) => <span key={i}><span className="text-(--g-dim)">{nyTime(e.t).padStart(7)}  </span><span style={{ color: e.tone === "on" ? GREEN : e.tone === "off" ? "var(--g-mut)" : "var(--g-fg)" }}>{e.text}</span>{"\n"}</span>)}
        <span className="text-(--g-dim)">{"    now  "}</span><span style={{ color: p.state === "on" ? AMBER : "var(--g-mut)" }}>{p.state === "on" ? `${p.label}, ${p.detail}` : p.detail}</span> <span className="g-caret inline-block w-2 h-3.5 align-middle" style={{ background: AMBER }} />
      </pre>
    </section>
  );
}

/* ── 07 · heartbeat ── */
export function Heartbeat({ live }: { live: Live | null }) {
  useTick();
  const p = presenceOf(live);
  if (!p) return null;
  const on = p.state === "on";
  const beat = "l 30 0 l 6 -4 l 6 4 l 8 0 l 4 10 l 6 -38 l 6 44 l 5 -16 l 6 0 l 7 -6 l 7 6 l 30 0";
  return (
    <div className="mt-6 max-w-md">
      <style>{`@keyframes g-ecg{from{transform:translateX(0)}to{transform:translateX(-121px)}}`}</style>
      <div className="relative h-16 overflow-hidden border-y border-(--g-line)">
        <svg className="absolute inset-y-0 left-0" width="1200" height="64" viewBox="0 0 1200 64" style={{ animation: on ? "g-ecg 1.4s linear infinite" : "none" }} aria-hidden>
          <path d={on ? `M 0 40 ${Array(10).fill(beat).join(" ")}` : "M 0 40 L 1200 40"} fill="none" stroke={on ? GREEN : "var(--g-mut)"} strokeWidth="2" strokeLinejoin="round" />
        </svg>
        <div className="absolute inset-y-0 right-0 w-16" style={{ background: "linear-gradient(to right, transparent, var(--g-bg))" }} />
      </div>
      <p className="mt-2 text-[12.5px]" style={{ color: on ? GREEN : "var(--g-mut)" }}>{on ? <>♥ alive and {p.label} · {p.detail}</> : p.state === "away" ? <>– resting · {p.detail}</> : <>flatline · {p.detail}</>}</p>
    </div>
  );
}

/* ── 08 · 24-hour clock ── */
export function DayClock({ live }: { live: Live | null }) {
  useTick(30000);
  const p = presenceOf(live);
  if (!p || !live) return null;
  const R = 92, C = 110;
  const nyMin = (t: number) => { const d = new Date(t * 1000); const [h, m] = d.toLocaleTimeString("en-GB", { timeZone: "America/New_York", hour12: false }).split(":").map(Number); return h * 60 + m; };
  const pt = (min: number, r: number) => { const a = (min / 1440) * Math.PI * 2 - Math.PI / 2; return [C + r * Math.cos(a), C + r * Math.sin(a)]; };
  const arc = (a: number, b: number) => { if (b < a) b += 1440; const [x1, y1] = pt(a, R), [x2, y2] = pt(b, R); return `M ${x1} ${y1} A ${R} ${R} 0 ${b - a > 720 ? 1 : 0} 1 ${x2} ${y2}`; };
  const nowM = nyMin(Date.now() / 1000), [hx, hy] = pt(nowM, R + 14);
  const sess = sessions(live);
  const online = sess.reduce((a, s) => a + (s.e - s.s), 0);
  return (
    <section className="mb-20">
      <p className="text-[12px] text-(--g-mut) mb-4">$ clock --today <span className="text-(--g-dim)"># amber = when I was at the keyboard today (new york time)</span></p>
      <div className="flex flex-wrap items-center gap-8">
        <svg width="220" height="220" viewBox="0 0 220 220" role="img" aria-label={`online ${hrs(online)} today`}>
          <circle cx={C} cy={C} r={R} fill="none" stroke="var(--g-line)" strokeWidth="14" />
          {sess.map((s) => <path key={s.s} d={arc(nyMin(s.s), nyMin(s.e))} fill="none" stroke={AMBER} strokeWidth="14" />)}
          {[0, 6, 12, 18].map((h) => { const [x, y] = pt(h * 60, R - 22); return <text key={h} x={x} y={y + 3} textAnchor="middle" fontSize="10" fill="var(--g-mut)">{h === 0 ? "12a" : h === 12 ? "12p" : h < 12 ? `${h}a` : `${h - 12}p`}</text>; })}
          {(() => { const [ix, iy] = pt(nowM, R - 34); return <line x1={ix} y1={iy} x2={hx} y2={hy} stroke="var(--g-fg)" strokeWidth="1.5" />; })()}
          <circle cx={hx} cy={hy} r="5" fill={dot(p.state)} stroke="var(--g-bg)" strokeWidth="2" />
          <text x={C} y={C - 4} textAnchor="middle" fontSize="15" fontWeight="800" fill={p.state === "on" ? GREEN : "var(--g-fg)"}>{p.state === "on" ? "online" : p.state === "away" ? "away" : "offline"}</text>
          <text x={C} y={C + 14} textAnchor="middle" fontSize="10" fill="var(--g-mut)">{p.state === "on" ? p.detail : p.detail.replace("last ", "")}</text>
        </svg>
        <div className="text-[13px] space-y-1.5">
          <p><b>{hrs(online)}</b> <span className="text-(--g-mut)">at the keyboard today</span></p>
          <p><b>{sess.length}</b> <span className="text-(--g-mut)">sitting{sess.length === 1 ? "" : "s"}</span></p>
          {sess[0] && <p className="text-(--g-mut)">first on at {nyTime(sess[0].s)}</p>}
        </div>
      </div>
    </section>
  );
}

/* ── 09 · giant status ── */
export function GiantStatus({ live }: { live: Live | null }) {
  useTick();
  const p = presenceOf(live);
  if (!p) return null;
  const big = p.state === "on" ? "ONLINE NOW" : p.state === "away" ? "BRB" : `OFFLINE`;
  return (
    <div className="mt-7">
      <p className="text-[clamp(30px,5.2vw,58px)] font-black leading-none tracking-tight flex items-center gap-3" style={{ color: p.state === "on" ? GREEN : "var(--g-fg)" }}>
        <span className={`inline-block w-[0.45em] h-[0.45em] rounded-full ${p.state === "on" ? "animate-pulse" : ""}`} style={{ background: dot(p.state) }} />{big}
      </p>
      <p className="mt-2 text-[14px] text-(--g-mut)">{p.state === "on" ? <>{p.line ?? p.label} · {p.detail}</> : <>{p.detail} · messages still reach me</>}</p>
    </div>
  );
}

/* ── 10 · ticker tape ── */
export function Ticker({ live }: { live: Live | null }) {
  useTick();
  const p = presenceOf(live);
  if (!p || !live) return null;
  const sess = sessions(live);
  const today = sess.reduce((a, s) => a + (s.e - s.s), 0);
  const items = [
    p.state === "on" ? `● ONLINE · ${p.label.toUpperCase()}` : p.state === "away" ? "◐ AWAY" : "○ OFFLINE",
    p.detail.toUpperCase(),
    `AT THE KEYBOARD TODAY ${hrs(today).toUpperCase()}`,
    ...(live.projects ?? []).slice(0, 3).map((x) => `${x.name.toUpperCase()} ${hrs(x.sec).toUpperCase()} THIS WEEK`),
    "DM ME BELOW",
  ];
  const run = items.join("     ·     ");
  return (
    <div className="overflow-hidden border-b border-(--g-line) text-[11.5px] tracking-[0.14em] py-1.5" style={{ background: p.state === "on" ? AMBER : "var(--g-line)", color: p.state === "on" ? "var(--g-bg)" : "var(--g-fg)" }}>
      <style>{`@keyframes g-tick{from{transform:translateX(0)}to{transform:translateX(-50%)}}`}</style>
      <div className="whitespace-nowrap w-max font-bold" style={{ animation: "g-tick 40s linear infinite" }}>{run}     ·     {run}     ·     </div>
    </div>
  );
}
