"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { projects, hasDemo, DemoModal, useEmail, LINKS, useReducedMotion, type LabProject, useSmoothScroll } from "./shared";
import { DemoTabs, DEMOS, SPLIT, useNear, type DemoView } from "./demo";
import { AMBER, THEMES, NOISE, AsciiTorus, type Theme, type TorusFeel } from "./glyph-kit";
import { useLive, NowDot, LiveFeed, presence, type Live } from "./live";
import { LiveLine, useLiveTitle, moodOf, rows, StatLine, PillProto, type Row } from "./watcher-kit";
import { Sun, Moon, ArrowUp, Mail, Github, Linkedin, FileText, Check } from "lucide-react";


/** Text that decrypts from random glyphs, left to right. Re-runs when `run` changes. */
function useScramble(text: string, run: number, speed = 1) {
  const [out, setOut] = useState(text);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) { setOut(text); return; }
    let f = 0, raf = 0;
    const total = text.length * 2.2 / speed + 10;
    const tick = () => {
      f++;
      const done = Math.floor((f / total) * text.length);
      setOut(text.split("").map((ch, i) => (i < done || ch === " " ? ch : NOISE[(Math.random() * NOISE.length) | 0])).join(""));
      if (done < text.length) raf = requestAnimationFrame(tick);
      else setOut(text);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text, run, speed, reduced]);
  return out;
}

function Scramble({ text, className, as: Tag = "span", speed }: { text: string; className?: string; as?: "span" | "h1" | "h2" | "h3"; speed?: number }) {
  const [run, setRun] = useState(0);
  const out = useScramble(text, run, speed);
  return <Tag className={className} onMouseEnter={() => setRun((r) => r + 1)} aria-label={text}>{out}</Tag>;
}


function Frame({ name, label, note, near, views }: { name: string; label: string; note: string; near: boolean; views?: DemoView[] }) {
  // A recording or the Deck replica has a fixed 16:10 shape, so the frame takes that shape instead of a
  // screen-height box (which cropped the Watcher video to a zoomed-in slice on tall or narrow screens).
  const v = views ?? DEMOS[name] ?? [];
  const fixed = v.length === 1 && Boolean(v[0].video || v[0].deck);
  return (
    <div className="relative bg-(--g-bg) border border-(--g-acc)/70 min-w-0" style={{ boxShadow: "var(--g-glow)" }}>
      <div className="flex items-center justify-between gap-3 px-3 py-1.5 text-[11px] border-b border-(--g-acc)/70" style={{ color: AMBER }}>
        <span className="truncate">┌─ {label}</span><span className="opacity-60 hidden sm:inline whitespace-nowrap">{note} ─┐</span>
      </div>
      <div className={`relative ${fixed ? "aspect-[16/10] max-h-[85svh]" : "h-[80svh] lg:h-[85svh]"}`}>
        <DemoTabs gate name={name} views={views} boot={near} className="absolute inset-0 bg-white" tabClass="text-neutral-500 hover:bg-black/5 font-mono" activeTabClass="bg-[#0b0a08] text-white font-mono" />
      </div>
    </div>
  );
}

function Card({ p, i, open, stat }: { p: LabProject; i: number; open: () => void; stat?: Row }) {
  const [run, setRun] = useState(0);
  const title = useScramble(p.name.toUpperCase(), run, 0.6);
  const [ref, near] = useNear<HTMLElement>("400px");
  const live = Boolean(DEMOS[p.name]?.length);
  const rec = Boolean(DEMOS[p.name]?.[0]?.video);
  const split = SPLIT[p.name];
  return (
    <article ref={ref} id={p.name.toLowerCase()} onMouseEnter={() => setRun((r) => r + 1)} className="group relative border border-(--g-line) hover:border-(--g-acc) transition-colors p-4 sm:p-6">
      <div className="min-w-0">
      <span className="absolute -top-[9px] left-4 bg-(--g-bg) px-2 text-[11px] text-(--g-mut)">[{String(i).padStart(2, "0")}] ~/projects/{p.name.toLowerCase()}</span>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="text-[24px] sm:text-[30px] font-bold tracking-tight" style={{ color: AMBER }} aria-label={p.name}>{title}</h3>
        <div className="flex gap-2 text-[12px]">
          {hasDemo(p) && !live && <button onClick={open} className="px-2 py-1 bg-(--g-acc) text-(--g-bg) font-bold hover:bg-(--g-fg)">[ run demo ]</button>}
          <a href={p.url} target="_blank" rel="noopener noreferrer" className="px-2 py-1 border border-(--g-acc)/50 hover:bg-(--g-acc)/10">[ open ↗ ]</a>
          {p.github && <a href={p.github} target="_blank" rel="noopener noreferrer" className="px-2 py-1 border border-(--g-acc)/50 hover:bg-(--g-acc)/10">[ src ]</a>}
        </div>
      </div>
      <p className="mt-3 text-[14px] text-(--g-fg) leading-relaxed"><span className="text-(--g-mut)">&gt; </span>{p.tagline}</p>
      {stat && <div className="mt-2"><StatLine r={stat} /></div>}
      <ul className="mt-4 space-y-2 text-[14px] text-(--g-fg) leading-relaxed">
        {p.bullets.slice(1).map((b) => <li key={b} className="pl-4 relative"><span className="absolute left-0" style={{ color: AMBER }}>-</span>{b}</li>)}
      </ul>
      <p className="mt-4 text-[11px] text-(--g-mut) leading-relaxed">deps: {p.stack.map((s) => <span key={s} className="mr-2 inline-block whitespace-nowrap text-(--g-dep)">{s.toLowerCase()}</span>)}</p>
      </div>
      {/* Demos break out of the 1024px text column to nearly the full window, so the app reads at real size. */}
      {(split || live) && (
        <div className="mt-6 relative left-1/2 -translate-x-1/2 w-[calc(100vw-24px)] sm:w-[calc(100vw-48px)] max-w-[1800px]">
          {split ? (
            <div className="grid lg:grid-cols-2 gap-4">
              {split.map((v) => <Frame key={v.label} name={p.name} views={[v]} near={near} label={`${p.urlLabel} ─ ${v.label.toLowerCase()}`} note={v.note ?? "live · just click"} />)}
            </div>
          ) : (
            <Frame name={p.name} near={near} label={`${p.urlLabel} ─ ${rec ? "recording" : "live"}`} note={rec ? "demo data" : "live · just click"} />
          )}
        </div>
      )}
    </article>
  );
}

type Bubble = { from: "me" | "you"; text: string; status?: "sending" | "sent" | "failed" };
const HELLO: Bubble[] = [{ from: "me", text: "hey, I'm Keugene. leave a message and your email, and I'll reply to you there." }];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** A DM thread with me: write a message, I ask where to reply, it lands in my inbox. */
function DirectMessage({ live }: { live: Live | null }) {
  const here = presence(live);
  const [thread, setThread] = useState<Bubble[]>(HELLO);
  const [draft, setDraft] = useState("");
  const [stage, setStage] = useState<"message" | "email" | "chat">("message");
  const [first, setFirst] = useState("");
  const [email, setEmail] = useState("");
  const [typing, setTyping] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [trap, setTrap] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = scroller.current; if (el) el.scrollTop = el.scrollHeight; }, [thread, typing]);

  const reply = (text: string, delay = 700) => {
    setTyping(true);
    setTimeout(() => { setTyping(false); setThread((t) => [...t, { from: "me", text }]); }, delay);
  };
  /** Update the status of every bubble still marked "sending". */
  const settle = (status: Bubble["status"]) => setThread((t) => t.map((b) => (b.status === "sending" ? { ...b, status } : b)));

  const deliver = async (message: string, replyTo: string) => {
    try {
      const res = await fetch("/api/contact", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, email: replyTo, website: trap }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "couldn't send that one. try again?");
      settle("sent");
      return true;
    } catch (x) {
      settle("failed");
      reply(x instanceof Error ? x.message : "couldn't send that one. try again?", 300);
      return false;
    }
  };

  const finish = async (replyTo: string) => {
    setStage("chat");
    setEmail(replyTo);
    if (await deliver(first, replyTo)) confirm(replyTo);
  };

  const confirm = (replyTo: string) => {
    setConfirmed(true);
    reply(`sent. my reply will land in ${replyTo}, usually within a day.`);
  };

  /** Resend a bubble that failed. If it was the first message, confirm once it lands. */
  const retry = async (k: number) => {
    const b = thread[k];
    if (!b || b.status !== "failed" || !email) return;
    setThread((t) => t.map((x, i) => (i === k ? { ...x, status: "sending" } : x)));
    if ((await deliver(b.text, email)) && !confirmed) confirm(email);
  };

  const send = async () => {
    const text = draft.trim();
    if (!text || typing) return;
    setDraft("");
    if (stage === "message") {
      setThread((t) => [...t, { from: "you", text, status: "sending" }]);
      setFirst(text);
      setStage("email");
      reply("got it. what's your email? that's where my reply goes.");
    } else if (stage === "email") {
      setThread((t) => [...t, { from: "you", text }]);
      if (!EMAIL_RE.test(text)) { reply("hmm, that doesn't look like an email. I need one to write you back."); return; }
      await finish(text);
    } else {
      setThread((t) => [...t, { from: "you", text, status: "sending" }]);
      await deliver(text, email);
    }
  };

  const placeholder = stage === "email" ? "you@example.com" : stage === "chat" ? "send another message…" : "write a message…";
  return (
    <div className="max-w-xl border border-(--g-line) bg-(--g-bg) overflow-hidden rounded-2xl" style={{ fontFamily: "var(--font-dm-sans), system-ui, sans-serif", boxShadow: "var(--g-glow)" }}>
      <div className="flex items-center gap-3 px-4 py-3 border-b border-(--g-line)">
        <div className="relative w-9 h-9 rounded-full grid place-items-center font-bold text-[14px] text-(--g-bg) bg-(--g-acc)" style={{ fontFamily: "var(--font-mono-jb), monospace" }}>
          K
          <span className={`absolute -right-0.5 -bottom-0.5 w-3 h-3 rounded-full border-2 border-(--g-bg) ${here?.on ? "bg-[#3fb950]" : "bg-(--g-dim)"}`} />
        </div>
        <div className="leading-tight">
          <p className="text-[14.5px] font-semibold text-(--g-fg)">Keugene Lee</p>
          <p className="text-[12px] text-(--g-mut)">{here ? <>{here.on && <span className="text-[#3fb950]">● </span>}{here.text}</> : "usually replies within a day"}</p>
        </div>
      </div>
      <div ref={scroller} className="min-h-[120px] max-h-[320px] overflow-y-auto px-4 py-4 space-y-2 overscroll-contain">
        {thread.map((b, k) => (
          <div key={k} className={`flex flex-col ${b.from === "you" ? "items-end" : "items-start"}`}>
            <div className={`max-w-[80%] px-3.5 py-2 text-[14.5px] leading-snug whitespace-pre-wrap break-words rounded-2xl ${b.from === "you" ? "bg-(--g-acc) text-(--g-bg) rounded-br-md" : "bg-(--g-line)/60 text-(--g-fg) rounded-bl-md"}`}>{b.text}</div>
            {b.status && (
              b.status === "failed" && stage === "chat" ? (
                <button type="button" onClick={() => retry(k)} className="mt-0.5 text-[11px] text-[#e5534b] underline underline-offset-2">not sent · tap to retry</button>
              ) : (
                <span className={`mt-0.5 text-[11px] ${b.status === "failed" ? "text-[#e5534b]" : "text-(--g-mut)"}`}>
                  {b.status === "sending" ? "sending…" : b.status === "sent" ? "delivered" : "not sent"}
                </span>
              )
            )}
          </div>
        ))}
        {typing && (
          <div className="flex">
            <div className="px-3.5 py-2.5 rounded-2xl rounded-bl-md bg-(--g-line)/60 flex gap-1">
              {[0, 1, 2].map((d) => <span key={d} className="w-1.5 h-1.5 rounded-full bg-(--g-mut) animate-bounce" style={{ animationDelay: `${d * 120}ms` }} />)}
            </div>
          </div>
        )}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); send(); }} className="relative flex items-end gap-2 p-3 border-t border-(--g-line)">
        {/* honeypot: hidden from people, filled by bots */}
        <input tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} name="website" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
        <textarea
          rows={1} value={draft} maxLength={5000} placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
          className="flex-1 resize-none max-h-32 rounded-2xl border border-(--g-line) focus:border-(--g-acc) bg-transparent px-3.5 py-2 text-[14.5px] text-(--g-fg) placeholder:text-(--g-dim) outline-none"
        />
        <button type="submit" disabled={!draft.trim() || typing} aria-label="Send" className="h-9 w-9 shrink-0 grid place-items-center rounded-full bg-(--g-acc) text-(--g-bg) disabled:opacity-35 transition-opacity">
          <ArrowUp size={17} strokeWidth={2.5} />
        </button>
      </form>
    </div>
  );
}

/** What a version of the site turns on. Empty = the plain Glyph page at /lab/7. */
export type SiteVariant = {
  torusMood?: boolean;      // torus spins/dims with what I'm doing
  feel?: TorusFeel;         // torus speed / drag tuning
  subtitle?: boolean;       // typed "right now: …" line in the hero
  cardStats?: boolean;      // "last worked on 2h ago · 6h this week" on each card
  sortCards?: boolean;      // cards ordered by most recent work
  pill?: boolean;           // floating now-playing pill
  tabTitle?: boolean;       // status in the browser tab
  headerDot?: boolean;      // "● now: coding · chrome" in the top bar (default on)
  /** Replaces the default live section right under the hero. */
  live?: (live: Live | null, theme: Theme) => React.ReactNode;
  /** Rendered in the hero, under the one-line pitch. */
  hero?: (live: Live | null, theme: Theme) => React.ReactNode;
  /** Rendered above the top bar (e.g. a ticker). */
  top?: (live: Live | null, theme: Theme) => React.ReactNode;
  /** Replaces the default DM box; the status + message design. Shown first, under the hero. */
  contact?: (live: Live | null, theme: Theme) => React.ReactNode;
  /** Rendered after the projects, before the footer. */
  after?: (live: Live | null, theme: Theme) => React.ReactNode;
};

/** `mapLive` lets a review page fake the state (online / away / offline) on top of the real feed. */
export function GlyphSite({ v = {}, mapLive }: { v?: SiteVariant; mapLive?: (l: Live | null) => Live | null }) {
  useSmoothScroll();
  const [demo, setDemo] = useState<LabProject | null>(null);
  const { email, copied, reveal } = useEmail();
  const [clock, setClock] = useState("");
  const real = useLive();
  const live = mapLive ? mapLive(real) : real;
  useLiveTitle(live, Boolean(v.tabTitle));
  const stats = rows(live);
  const list = v.sortCards ? [...stats].sort((a, b) => Number(b.now) - Number(a.now) || b.last - a.last) : stats;
  useEffect(() => {
    const t = () => setClock(new Date().toLocaleTimeString("en-US", { timeZone: "America/New_York", hour12: false }));
    t(); const id = setInterval(t, 1000); return () => clearInterval(id);
  }, []);
  const close = useCallback(() => setDemo(null), []);
  const [theme, setTheme] = useState<Theme>("dark");
  useEffect(() => {
    try {
      const saved = localStorage.getItem("glyph-theme");
      if (saved === "light" || saved === "dark") setTheme(saved);
      else if (matchMedia("(prefers-color-scheme: light)").matches) setTheme("light");
    } catch {}
  }, []);
  const flip = () => setTheme((t) => {
    const n = t === "dark" ? "light" : "dark";
    try { localStorage.setItem("glyph-theme", n); } catch {}
    return n;
  });
  return (
    <div className="min-h-screen bg-(--g-bg) text-(--g-fg) relative overflow-x-hidden transition-colors" style={{ ...THEMES[theme], colorScheme: theme, fontFamily: "var(--font-mono-jb), ui-monospace, monospace" } as React.CSSProperties}>
      {/* CRT texture */}
      <div aria-hidden className="pointer-events-none fixed inset-0 z-[60] " style={{ opacity: "var(--g-crt)", backgroundImage: "repeating-linear-gradient(0deg, #000 0 1px, transparent 1px 3px)" }} />
      <div aria-hidden className="g-scanline pointer-events-none fixed inset-x-0 top-0 h-24 z-[61]" style={{ backgroundImage: "linear-gradient(to bottom, transparent, var(--g-scan), transparent)" }} />

      {v.top?.(live, theme)}
      <div className="flex justify-between items-center text-[11px] text-(--g-mut) px-4 sm:px-8 py-3 border-b border-(--g-line)">
        <span>keugene@nyc:~</span>
        <span className="flex items-center gap-4">
          <span className="hidden sm:inline">ny {clock}</span>
          {v.headerDot !== false && <span className="hidden sm:flex"><NowDot live={live} /></span>}
          <button onClick={flip} className="flex items-center gap-1.5 px-2 py-0.5 border border-(--g-line) hover:border-(--g-acc) hover:text-(--g-fg)" aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}>
            {theme === "dark" ? <Sun size={12} /> : <Moon size={12} />}{theme === "dark" ? "light" : "dark"}
          </button>
        </span>
      </div>

      <header className="relative min-h-[88svh] grid lg:grid-cols-2">
        <div className="relative z-10 px-4 sm:px-8 pt-14 pb-10 flex flex-col justify-center">
          <p className="text-[12px] text-(--g-mut)">$ whoami</p>
          <Scramble as="h1" text="KEUGENE LEE" speed={0.7} className="mt-2 text-[clamp(44px,8vw,92px)] font-extrabold leading-[0.95] tracking-tight" />
          {v.subtitle && <LiveLine live={live} className="mt-3 max-w-md" />}
          {v.hero?.(live, theme)}
          <div className="mt-6 flex flex-wrap gap-2 text-[13px]">
            <button onClick={reveal} title="Email" aria-label="Show email" className="h-9 min-w-9 px-2 grid place-items-center border border-(--g-acc)/60 bg-(--g-bg) hover:bg-(--g-acc) hover:text-(--g-bg) transition-colors flex! items-center gap-2">
              <Mail size={17} strokeWidth={1.8} />{email && <span className="text-[13px]">{email}</span>}{copied && <Check size={14} />}
            </button>
            <a href={LINKS.github} target="_blank" rel="noopener noreferrer" title="GitHub" aria-label="GitHub" className="h-9 min-w-9 px-2 grid place-items-center border border-(--g-acc)/60 bg-(--g-bg) hover:bg-(--g-acc) hover:text-(--g-bg) transition-colors"><Github size={17} strokeWidth={1.8} /></a>
            <a href={LINKS.linkedin} target="_blank" rel="noopener noreferrer" title="LinkedIn" aria-label="LinkedIn" className="h-9 min-w-9 px-2 grid place-items-center border border-(--g-acc)/60 bg-(--g-bg) hover:bg-(--g-acc) hover:text-(--g-bg) transition-colors"><Linkedin size={17} strokeWidth={1.8} /></a>
            <a href="/resume.pdf" target="_blank" rel="noopener noreferrer" title="Resume (PDF)" aria-label="Resume" className="h-9 min-w-9 px-2 grid place-items-center border border-(--g-acc)/60 bg-(--g-bg) hover:bg-(--g-acc) hover:text-(--g-bg) transition-colors"><FileText size={17} strokeWidth={1.8} /></a>
            <a href="#message" className="h-9 px-3 grid place-items-center bg-(--g-acc) text-(--g-bg) font-bold hover:bg-(--g-fg)">[ message me ]</a>
          </div>
          <p className="mt-10 text-[11px] text-(--g-dim) hidden lg:block">drag the torus ↗</p>
        </div>
        <div className="absolute inset-0 lg:relative opacity-40 lg:opacity-100">
          <AsciiTorus theme={theme} mood={v.torusMood ? moodOf(live).mood : undefined} feel={v.feel} />
        </div>
      </header>

      <main className="px-4 sm:px-8 pb-32 max-w-5xl mx-auto">
        {v.contact ? (
          <>
            {v.contact(live, theme)}
            {v.live ? v.live(live, theme) : <LiveFeed live={live} />}
          </>
        ) : (
          <>
            {v.live ? v.live(live, theme) : <LiveFeed live={live} />}
            <section id="message" className="scroll-mt-20 mb-20">
              <p className="text-[12px] text-(--g-mut) mb-4">$ ./dm keugene <span className="text-(--g-dim)"># goes straight to my inbox</span></p>
              <DirectMessage live={live} />
            </section>
          </>
        )}

        <p className="text-[12px] text-(--g-mut) mb-8">$ ls -la ./projects <span className="text-(--g-dim)"># {projects.length} entries</span></p>
        <div className="space-y-10">
          {list.map((r, i) => <Card key={r.proj.name} p={r.proj} i={i} open={() => setDemo(r.proj)} stat={v.cardStats ? r : undefined} />)}
        </div>
        {v.after?.(live, theme)}

        <p className="mt-20 text-[12px] text-(--g-dim)">[process exited with code 0] · © {new Date().getFullYear()} keugene lee</p>
      </main>
      <DemoModal project={demo} onClose={close} />
      <PillProto live={live} show={Boolean(v.pill)} />
    </div>
  );
}
