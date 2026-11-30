"use client";

import { useEffect, useState } from "react";
import { ArrowUp, Send, Phone, Mail } from "lucide-react";
import { AMBER } from "./glyph-kit";
import { type Live } from "./live";
import { useDM, type DM } from "./dm";
import { useVibe, type Vibe } from "./vibe";

/* Ten "status + message me" designs. Each shows what I'm up to right now and lets you message me. */

const SANS = { fontFamily: "var(--font-dm-sans), system-ui, sans-serif" };
const MONO = { fontFamily: "var(--font-mono-jb), ui-monospace, monospace" };

function Avatar({ v, size = 40, ring = "var(--g-bg)" }: { v: Vibe | null; size?: number; ring?: string }) {
  return (
    <span className="relative inline-grid place-items-center rounded-full font-bold shrink-0" style={{ width: size, height: size, background: AMBER, color: "var(--g-bg)", fontSize: size * 0.42, ...MONO }}>
      K<span className="absolute -right-0.5 -bottom-0.5 rounded-full" style={{ width: size * 0.32, height: size * 0.32, background: v?.dot ?? "var(--g-dim)", border: `${Math.max(2, size * 0.07)}px solid ${ring}` }} />
    </span>
  );
}

/** Message bubbles + typing dots, styled by the caller. */
function Thread({ dm, me, you, meText = "inherit", youText = "inherit", radius = "1.1rem", className = "", status = true }: { dm: DM; me: string; you: string; meText?: string; youText?: string; radius?: string; className?: string; status?: boolean }) {
  return (
    <div ref={dm.scroller} className={`overflow-y-auto overscroll-contain space-y-1.5 ${className}`}>
      {dm.thread.map((b, k) => (
        <div key={k} className={`flex flex-col ${b.from === "you" ? "items-end" : "items-start"}`}>
          <div className="max-w-[82%] px-3.5 py-2 text-[14px] leading-snug whitespace-pre-wrap break-words" style={{ background: b.from === "you" ? you : me, color: b.from === "you" ? youText : meText, borderRadius: radius }}>{b.text}</div>
          {status && b.status && (b.status === "failed" && dm.stage === "chat"
            ? <button onClick={() => dm.retry(k)} className="mt-0.5 text-[11px] text-[#e5534b] underline">not sent · tap to retry</button>
            : <span className={`mt-0.5 text-[11px] ${b.status === "failed" ? "text-[#e5534b]" : "opacity-60"}`}>{b.status === "sending" ? "sending…" : b.status === "sent" ? "delivered" : "not sent"}</span>)}
        </div>
      ))}
      {dm.typing && <div className="flex"><div className="px-3.5 py-2.5 flex gap-1" style={{ background: me, borderRadius: radius }}>{[0, 1, 2].map((d) => <span key={d} className="w-1.5 h-1.5 rounded-full bg-current opacity-50 animate-bounce" style={{ animationDelay: `${d * 120}ms`, color: meText }} />)}</div></div>}
    </div>
  );
}

/** Text box that sends on Enter. */
function Composer({ dm, className = "", inputClass = "", button, placeholder }: { dm: DM; className?: string; inputClass?: string; button?: React.ReactNode; placeholder?: string }) {
  return (
    <form onSubmit={(e) => { e.preventDefault(); dm.send(); }} className={`relative flex items-end gap-2 ${className}`}>
      {dm.honeypot}
      <textarea rows={1} value={dm.draft} maxLength={5000} placeholder={placeholder ?? dm.placeholder} onChange={(e) => dm.setDraft(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); dm.send(); } }}
        className={`flex-1 resize-none max-h-32 bg-transparent outline-none ${inputClass}`} />
      {button ?? <button type="submit" disabled={!dm.draft.trim() || dm.typing} aria-label="Send" className="h-9 w-9 shrink-0 grid place-items-center rounded-full disabled:opacity-35" style={{ background: AMBER, color: "var(--g-bg)" }}><ArrowUp size={17} strokeWidth={2.5} /></button>}
    </form>
  );
}

/** Message + email fields in one go, for the non-chat designs. */
function OneShot({ dm, render }: { dm: DM; render: (a: { msg: string; setMsg: (s: string) => void; email: string; setEmail: (s: string) => void; go: () => void }) => React.ReactNode }) {
  const [msg, setMsg] = useState(""), [email, setEmail] = useState("");
  const go = async () => { if (await dm.submit(msg, email)) { setMsg(""); } };
  return <form className="relative" onSubmit={(e) => { e.preventDefault(); go(); }}>{dm.honeypot}{render({ msg, setMsg, email, setEmail, go })}</form>;
}
const formNote = (dm: DM) => dm.form === "sent" ? "sent. I'll reply to that email, usually within a day." : dm.form === "error" ? dm.formErr : dm.form === "sending" ? "sending…" : "";

function Section({ cmd, children }: { cmd: string; children: React.ReactNode }) {
  return <section id="message" className="scroll-mt-20 mb-20"><p className="text-[12px] text-(--g-mut) mb-4">$ {cmd}</p>{children}</section>;
}

/* ── 01 · discord: profile popout + DM ── */
export function DiscordDM({ live }: { live: Live | null }) {
  const v = useVibe(live), dm = useDM();
  return (
    <Section cmd="./dm keugene --discord">
      <div className="grid md:grid-cols-[300px_minmax(0,1fr)] rounded-xl overflow-hidden border border-black/40 shadow-2xl bg-[#313338] text-[#dbdee1]" style={SANS}>
        <aside className="bg-[#232428]">
          <div className="h-16" style={{ background: `linear-gradient(120deg, ${AMBER}, #7c2306)` }} />
          <div className="px-4 pb-4 -mt-9">
            <Avatar v={v} size={76} ring="#232428" />
            <p className="mt-2 text-[19px] font-bold text-white leading-tight">Keugene Lee</p>
            <p className="text-[13px] text-[#b5bac1]">keugene</p>
            {v && <div className="mt-3 rounded-lg bg-[#111214] p-3">
              <p className="text-[13.5px] text-white">{v.emoji} {v.head}</p>
              <p className="mt-2 text-[10.5px] font-bold uppercase tracking-wider text-[#b5bac1]">{v.on ? "right now" : "status"}</p>
              <p className="mt-1 text-[13px] leading-snug">{v.sub}</p>
            </div>}
          </div>
        </aside>
        <div className="flex flex-col min-h-[340px]">
          <div className="px-4 py-3 border-b border-black/30 flex items-center gap-2 text-white font-semibold text-[15px]"><span className="text-[#80848e] text-[20px] leading-none">@</span>keugene</div>
          <Thread dm={dm} me="#2b2d31" you={AMBER} youText="#111" meText="#dbdee1" radius="0.6rem" className="flex-1 max-h-[300px] p-4" />
          <Composer dm={dm} className="m-3 rounded-lg bg-[#383a40] px-3 py-2" inputClass="text-[14.5px] text-[#dbdee1] placeholder:text-[#80848e] py-1.5" placeholder={dm.stage === "message" ? "Message @keugene" : dm.placeholder} />
        </div>
      </div>
    </Section>
  );
}

/* ── 02 · imessage ── */
export function IMessage({ live }: { live: Live | null }) {
  const v = useVibe(live), dm = useDM();
  return (
    <Section cmd="./dm keugene --imessage">
      <div className="max-w-md mx-auto sm:mx-0 rounded-[2rem] border-[6px] border-[#1c1c1e] bg-white text-black overflow-hidden shadow-2xl" style={SANS}>
        <div className="flex flex-col items-center pt-4 pb-3 bg-[#f6f6f6] border-b border-black/10">
          <Avatar v={v} size={54} ring="#f6f6f6" />
          <p className="mt-1.5 text-[13px] font-semibold">Keugene ›</p>
          {v && <p className="text-[11.5px] text-black/55">{v.emoji} {v.head}{v.on ? "" : ` · ${v.sub}`}</p>}
        </div>
        <Thread dm={dm} me="#e9e9eb" you="#0a84ff" youText="#fff" meText="#000" className="h-[300px] px-3 py-3" />
        {v?.on && <p className="text-center text-[10.5px] text-black/40 pb-1">{v.sub}</p>}
        <Composer dm={dm} className="px-3 pb-3 pt-1" inputClass="rounded-full border border-black/15 px-4 py-2 text-[15px] placeholder:text-black/35" placeholder="iMessage" button={<button type="submit" disabled={!dm.draft.trim() || dm.typing} className="h-9 w-9 shrink-0 grid place-items-center rounded-full bg-[#0a84ff] text-white disabled:opacity-35" aria-label="Send"><ArrowUp size={18} strokeWidth={2.6} /></button>} />
      </div>
    </Section>
  );
}

/* ── 03 · terminal talk ── */
export function TermTalk({ live }: { live: Live | null }) {
  const v = useVibe(live), dm = useDM("keugene here. type a message, hit enter, I'll ask where to reply.");
  return (
    <Section cmd="talk keugene@nyc">
      <div className="border border-(--g-line) max-w-3xl" style={MONO}>
        <div className="px-4 py-2 border-b border-(--g-line) text-[12px] flex flex-wrap gap-x-3 justify-between" style={{ background: "color-mix(in srgb, var(--g-acc) 12%, transparent)" }}>
          <span>[keugene: <span style={{ color: v?.dot }}>{v?.head ?? "…"}</span>]</span><span className="text-(--g-mut)">{v?.sub}</span>
        </div>
        <div ref={dm.scroller} className="h-[260px] overflow-y-auto p-4 text-[13.5px] leading-relaxed">
          {dm.thread.map((b, k) => (
            <p key={k}><span style={{ color: b.from === "me" ? AMBER : "var(--g-mut)" }}>&lt;{b.from === "me" ? "keugene" : "you"}&gt;</span> {b.text}
              {b.status && <span className={`ml-2 text-[11px] ${b.status === "failed" ? "text-[#e5534b]" : "text-(--g-dim)"}`}>[{b.status === "sending" ? "sending" : b.status === "sent" ? "delivered" : "not sent"}]</span>}
              {b.status === "failed" && dm.stage === "chat" && <button onClick={() => dm.retry(k)} className="ml-1 text-[11px] underline text-[#e5534b]">retry</button>}</p>
          ))}
          {dm.typing && <p className="text-(--g-mut)">* keugene is typing…</p>}
        </div>
        <Composer dm={dm} className="border-t border-(--g-line) px-4 py-3 items-center" inputClass="text-[14px] placeholder:text-(--g-dim)" placeholder={dm.stage === "email" ? "your email" : "say something"}
          button={<span className="text-(--g-dim) text-[11px] shrink-0">⏎ send</span>} />
      </div>
    </Section>
  );
}

/* ── 04 · slack ── */
export function SlackDM({ live }: { live: Live | null }) {
  const v = useVibe(live), dm = useDM();
  return (
    <Section cmd="./dm keugene --slack">
      <div className="rounded-lg border border-(--g-line) overflow-hidden max-w-3xl bg-(--g-bg)" style={SANS}>
        <div className="flex items-center gap-3 px-4 py-3 border-b border-(--g-line)">
          <Avatar v={v} size={36} />
          <div className="min-w-0">
            <p className="font-bold text-[15px] leading-tight">Keugene Lee <span className="ml-1 text-[13px] font-normal">{v?.emoji}</span></p>
            {v && <p className="text-[12.5px] text-(--g-mut) truncate">{v.head} — {v.sub}</p>}
          </div>
          {v?.on && <span className="ml-auto text-[11px] px-2 py-0.5 rounded-full shrink-0" style={{ background: "color-mix(in srgb, #3fb950 18%, transparent)", color: "#3fb950" }}>● active</span>}
        </div>
        <div ref={dm.scroller} className="h-[260px] overflow-y-auto px-4 py-3 space-y-3">
          {dm.thread.map((b, k) => (
            <div key={k} className="flex gap-2.5">
              {b.from === "me" ? <Avatar v={null} size={32} /> : <span className="w-8 h-8 rounded-md grid place-items-center bg-(--g-line) text-[13px] font-bold shrink-0">Y</span>}
              <div><p className="text-[13.5px] font-bold">{b.from === "me" ? "Keugene Lee" : "You"} <span className="text-[11px] font-normal text-(--g-mut)">{b.status === "sending" ? "sending…" : b.status === "failed" ? "not sent" : ""}</span></p><p className="text-[14px] leading-snug">{b.text}</p>
                {b.status === "failed" && dm.stage === "chat" && <button onClick={() => dm.retry(k)} className="text-[11px] underline text-[#e5534b]">retry</button>}</div>
            </div>
          ))}
          {dm.typing && <p className="text-[12px] text-(--g-mut)">Keugene is typing…</p>}
        </div>
        <div className="m-3 rounded-lg border border-(--g-line)">
          <div className="flex gap-3 px-3 pt-2 text-[12px] text-(--g-mut) font-bold"><span>B</span><span className="italic">I</span><span className="line-through">S</span><span>🔗</span></div>
          <Composer dm={dm} className="px-3 pb-2 pt-1" inputClass="text-[14.5px] py-1.5 placeholder:text-(--g-dim)" placeholder={dm.stage === "message" ? "Message Keugene Lee" : dm.placeholder}
            button={<button type="submit" disabled={!dm.draft.trim() || dm.typing} className="h-8 w-8 grid place-items-center rounded-md disabled:opacity-35" style={{ background: "#007a5a", color: "#fff" }} aria-label="Send"><Send size={15} /></button>} />
        </div>
      </div>
    </Section>
  );
}

/* ── 05 · answering machine ── */
export function AnsweringMachine({ live }: { live: Live | null }) {
  const v = useVibe(live), dm = useDM();
  const lcd = v ? (v.on ? `KEUGENE IS ${v.head.toUpperCase()}` : `KEUGENE IS ${v.kind === "off" ? "OFFLINE" : "AWAY"}`) : "…";
  return (
    <Section cmd="call keugene">
      <div className="max-w-lg rounded-2xl p-5 shadow-2xl bg-[#2a2723] text-[#e9dcc2]" style={MONO}>
        <div className="flex items-center gap-3">
          <span className={`w-3 h-3 rounded-full ${v?.on ? "animate-pulse" : ""}`} style={{ background: v?.on ? "#e5534b" : "#555", boxShadow: v?.on ? "0 0 10px #e5534b" : "none" }} />
          <div className="flex-1 rounded-md px-3 py-2 bg-[#1b2a1b] text-[#9ef59e] text-[13px] tracking-wider overflow-hidden whitespace-nowrap" style={{ textShadow: "0 0 6px #9ef59e88" }}>{lcd}</div>
          <Phone size={20} />
        </div>
        <p className="mt-4 text-[13.5px] leading-relaxed">“Hey, it&apos;s Keugene. {v?.on ? `I'm ${v.head} right now (${v.sub}), so I can't pick up.` : `I'm ${v?.kind === "off" ? "offline" : "away"} (${v?.sub ?? "…"}).`} Leave a message after the beep.” <span className="text-[#c9a96b]">*beep*</span></p>
        <OneShot dm={dm} render={({ msg, setMsg, email, setEmail }) => (
          <div className="mt-4 space-y-2">
            <textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={3} maxLength={5000} placeholder="your message" className="w-full resize-none rounded-md bg-[#1d1b18] border border-white/10 px-3 py-2 text-[14px] outline-none focus:border-[#c9a96b]" />
            <div className="flex gap-2">
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="your email (so I can call back)" className="flex-1 min-w-0 rounded-md bg-[#1d1b18] border border-white/10 px-3 py-2 text-[13.5px] outline-none focus:border-[#c9a96b]" />
              <button type="submit" disabled={dm.form === "sending"} className="px-4 rounded-md bg-[#e5534b] text-white text-[13px] font-bold disabled:opacity-50">● REC</button>
            </div>
            <p className="text-[12px] text-[#c9a96b] min-h-[1.2em]">{formNote(dm)}</p>
          </div>
        )} />
      </div>
    </Section>
  );
}

/* ── 06 · sticky notes ── */
export function Stickies({ live }: { live: Live | null }) {
  const v = useVibe(live), dm = useDM();
  return (
    <Section cmd="cat ~/desk/stickies">
      <OneShot dm={dm} render={({ msg, setMsg, email, setEmail }) => (
        <div className="flex flex-wrap gap-6 items-start" style={SANS}>
          <div className="w-60 min-h-[200px] p-5 bg-[#ffe66d] text-[#2b2410] shadow-xl -rotate-2" style={{ fontFamily: "'Comic Sans MS', 'Marker Felt', var(--font-dm-sans), cursive" }}>
            <p className="text-[12px] opacity-60">status</p>
            <p className="text-[26px] font-bold leading-tight mt-1">{v?.head ?? "…"}</p>
            <p className="mt-2 text-[14px] leading-snug">{v?.sub}</p>
            <p className="mt-3 text-[22px]">{v?.emoji}</p>
          </div>
          <div className="w-72 p-5 bg-[#a0e7ff] text-[#0e2a33] shadow-xl rotate-1">
            <p className="text-[12px] opacity-60">leave me a note</p>
            <textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={4} maxLength={5000} placeholder="write here…" className="mt-1 w-full resize-none bg-transparent outline-none text-[15px] placeholder:text-[#0e2a33]/40 leading-7" style={{ backgroundImage: "repeating-linear-gradient(transparent 0 27px, #0e2a3322 27px 28px)" }} />
            <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="your email" className="w-full bg-transparent border-b border-[#0e2a33]/30 outline-none text-[14px] py-1 placeholder:text-[#0e2a33]/40" />
            <div className="mt-3 flex items-center justify-between gap-2"><span className="text-[12px]">{formNote(dm)}</span><button type="submit" className="px-3 py-1.5 bg-[#0e2a33] text-white text-[13px] rounded-sm">stick it ↗</button></div>
          </div>
        </div>
      )} />
    </Section>
  );
}

/* ── 07 · pager ── */
export function Pager({ live }: { live: Live | null }) {
  const v = useVibe(live), dm = useDM();
  const text = v ? `${v.head.toUpperCase()} · ${v.sub.toUpperCase()}` : "…";
  return (
    <Section cmd="page keugene">
      <style>{`@keyframes g-page{from{transform:translateX(100%)}to{transform:translateX(-100%)}}`}</style>
      <div className="max-w-md rounded-[1.4rem] p-4 bg-[#16161a] shadow-2xl border-4 border-[#2c2c33]" style={MONO}>
        <div className="rounded-md bg-[#8fa37a] text-[#1b2614] px-3 py-3 overflow-hidden shadow-inner">
          <div className="flex justify-between text-[10px] opacity-70"><span>KEUGENE</span><span>{v?.on ? "● ON" : "○ OFF"}</span></div>
          <div className="mt-1 whitespace-nowrap text-[18px] font-bold tracking-wide" style={{ animation: "g-page 14s linear infinite" }}>{text}</div>
        </div>
        <OneShot dm={dm} render={({ msg, setMsg, email, setEmail }) => (
          <div className="mt-3 space-y-2 text-[#d7d7de]">
            <input value={msg} onChange={(e) => setMsg(e.target.value)} maxLength={5000} placeholder="your message" className="w-full rounded-md bg-[#232329] px-3 py-2 text-[14px] outline-none" />
            <div className="flex gap-2">
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="callback email" className="flex-1 min-w-0 rounded-md bg-[#232329] px-3 py-2 text-[13.5px] outline-none" />
              <button type="submit" className="px-4 rounded-md bg-[#8fa37a] text-[#1b2614] font-bold text-[13px]">PAGE</button>
            </div>
            <p className="text-[11.5px] text-[#8fa37a] min-h-[1.2em]">{formNote(dm)}</p>
          </div>
        )} />
      </div>
    </Section>
  );
}

/* ── 08 · big sentence ── */
export function BigSentence({ live }: { live: Live | null }) {
  const v = useVibe(live), dm = useDM();
  return (
    <Section cmd="echo $STATUS">
      <p className="text-[clamp(30px,5.5vw,60px)] font-black leading-[1.05] tracking-tight">
        keugene is <span style={{ color: v?.on ? AMBER : "var(--g-mut)" }}>{v?.head ?? "…"}</span> rn.
      </p>
      <p className="mt-3 text-[15px] text-(--g-mut)">{v?.emoji} {v?.sub}</p>
      <div className="mt-8 max-w-2xl">
        <Thread dm={dm} me="color-mix(in srgb, var(--g-line) 60%, transparent)" you={AMBER} youText="var(--g-bg)" className="max-h-[220px] mb-3" />
        <Composer dm={dm} className="border-b-2 pb-2 items-center" inputClass="text-[18px] py-1 placeholder:text-(--g-dim)" placeholder={dm.stage === "message" ? "say something to him →" : dm.placeholder} />
      </div>
    </Section>
  );
}

/* ── 09 · postcard ── */
export function Postcard({ live }: { live: Live | null }) {
  const v = useVibe(live), dm = useDM();
  return (
    <Section cmd="mail keugene">
      <OneShot dm={dm} render={({ msg, setMsg, email, setEmail }) => (
        <div className="max-w-2xl grid sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] bg-[#fbf7ee] text-[#2b2410] shadow-2xl p-5 gap-5" style={SANS}>
          <textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={7} maxLength={5000} placeholder="Dear Keugene,…" className="resize-none bg-transparent outline-none text-[16px] leading-7 placeholder:text-[#2b2410]/35" style={{ fontFamily: "'Segoe Script', 'Bradley Hand', cursive" }} />
          <div className="sm:border-l border-[#2b2410]/20 sm:pl-5 flex flex-col">
            <div className="self-end w-24 h-28 border-2 border-dashed border-[#c2410c]/60 p-1.5 rotate-2 text-center flex flex-col justify-center" style={MONO}>
              <span className="text-[22px]">{v?.emoji}</span><span className="text-[9.5px] font-bold uppercase leading-tight text-[#c2410c]">{v?.head}</span>
            </div>
            <p className="mt-2 text-[10.5px] text-right text-[#2b2410]/60" style={MONO}>postmarked nyc · {v?.sub}</p>
            <div className="mt-auto pt-4 space-y-2 text-[14px]">
              <p className="border-b border-[#2b2410]/25 pb-1">to: Keugene Lee, New York</p>
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="from: your@email.com" className="w-full bg-transparent border-b border-[#2b2410]/25 pb-1 outline-none placeholder:text-[#2b2410]/40" />
              <div className="flex items-center justify-between gap-2 pt-1"><span className="text-[12px] text-[#c2410c]">{formNote(dm)}</span><button type="submit" className="px-3 py-1.5 bg-[#c2410c] text-white text-[13px] rounded-sm flex items-center gap-1.5"><Mail size={14} /> send</button></div>
            </div>
          </div>
        </div>
      )} />
    </Section>
  );
}

/* ── 10 · clean card: status on top, message below (the one on the homepage) ── */

// Games get their Steam header art; everything else a Wikipedia photo of the "subject" the feed names.
const STEAM: Record<string, number> = { cs2: 730, csgo: 730, rdr2: 1174180, dota2: 570, eldenring: 1245620, gta5: 271590, r5apex: 1172470 };
const wikiCache = new Map<string, Promise<string | null>>();
function wikiImage(title: string) {
  if (!wikiCache.has(title)) {
    wikiCache.set(title, fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}`)
      .then((r) => (r.ok ? r.json() : null)).then((d) => d?.thumbnail?.source ?? d?.originalimage?.source ?? null).catch(() => null));
  }
  return wikiCache.get(title)!;
}
function useActivityImage(v: Vibe | null) {
  const [img, setImg] = useState<{ key: string; src: string | null } | null>(null);
  const key = v?.game ? `g:${v.game}` : v?.subject ? `w:${v.subject}` : "";
  useEffect(() => {
    if (!key) return;
    let dead = false;
    if (key.startsWith("g:")) { const id = STEAM[key.slice(2)]; Promise.resolve(id ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${id}/header.jpg` : null).then((src) => { if (!dead) setImg({ key, src }); }); }
    else wikiImage(key.slice(2)).then((src) => { if (!dead) setImg({ key, src }); });
    return () => { dead = true; };
  }, [key]);
  return key && img?.key === key ? img.src : null;
}

/** "2h 26m 13s", ticking every second. */
function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(() => Date.now() / 1000);
  useEffect(() => { const id = setInterval(() => setNow(Date.now() / 1000), 1000); return () => clearInterval(id); }, []);
  const t = Math.max(0, Math.floor(now - since)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60;
  return <span className="tabular-nums">{h ? `${h}h ` : ""}{h || m ? `${String(m).padStart(h ? 2 : 1, "0")}m ` : ""}{String(sec).padStart(2, "0")}s</span>;
}

function OnlineBadge({ v }: { v: Vibe | null }) {
  const state = !v ? "…" : v.kind === "off" ? "offline" : v.kind === "away" ? "away" : "online";
  const c = state === "online" ? "#3fb950" : state === "away" ? "#d29922" : "var(--g-mut)";
  return (
    <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-[0.12em] px-2.5 py-1 rounded-full" style={{ color: c, background: `color-mix(in srgb, ${state === "offline" ? "#888" : c} 14%, transparent)` }}>
      <span className={`w-2 h-2 rounded-full ${state === "online" ? "animate-pulse" : ""}`} style={{ background: c, boxShadow: state === "online" ? `0 0 8px ${c}` : "none" }} />{state}
    </span>
  );
}

export function CleanCard({ live }: { live: Live | null }) {
  const v = useVibe(live), dm = useDM();
  const img = useActivityImage(v);
  const off = v && !v.on;
  return (
    <Section cmd="./dm keugene">
      <div className="max-w-xl rounded-2xl border border-(--g-line) overflow-hidden bg-(--g-bg)" style={{ ...SANS, boxShadow: "var(--g-glow)" }}>
        <div className="p-5" style={{ background: "color-mix(in srgb, var(--g-acc) 8%, transparent)" }}>
          <div className="flex items-center gap-3">
            <Avatar v={v} size={46} />
            <div className="min-w-0 flex-1">
              <p className="text-[16.5px] font-semibold leading-tight">Keugene Lee</p>
              <p className="text-[12.5px] text-(--g-mut)">{off ? v.sub : v?.on ? "usually replies in minutes right now" : "…"}</p>
            </div>
            <OnlineBadge v={v} />
          </div>
          {v?.on && (
            <div className="mt-4 flex items-center gap-3.5 rounded-xl p-3 bg-(--g-bg)/70 border border-(--g-line)">
              {img
                ? <img src={img} alt="" className={`${v.game ? "w-24 h-11" : "w-14 h-14"} rounded-lg object-cover shrink-0`} />
                : <span className="w-14 h-14 rounded-lg grid place-items-center text-[26px] shrink-0" style={{ background: "color-mix(in srgb, var(--g-acc) 14%, transparent)" }}>{v.emoji}</span>}
              <div className="min-w-0">
                <p className="text-[15px] font-bold leading-tight" style={{ color: v.kind === "play" ? "#e5534b" : AMBER }}>{v.head}</p>
                <p className="mt-0.5 text-[13px] text-(--g-fg) leading-snug">{v.sub.replace(/ · for \S+$/, "").replace(/ for \S+$/, "")}</p>
                {v.start && <p className="mt-1 text-[11.5px] text-(--g-mut)">for <Elapsed since={v.start} /></p>}
              </div>
            </div>
          )}
        </div>
        <Thread dm={dm} me="color-mix(in srgb, var(--g-line) 55%, transparent)" you={AMBER} youText="var(--g-bg)" className="max-h-[260px] px-5 py-4" />
        <Composer dm={dm} className="px-4 pb-4" inputClass="rounded-xl border border-(--g-line) focus:border-(--g-acc) px-3.5 py-2.5 text-[15px] placeholder:text-(--g-dim)" />
      </div>
      <p className="mt-2 text-[11px] text-(--g-dim) max-w-xl">status from Watcher, an app on my PC that checks what I&apos;m doing every few minutes · messages go straight to my email</p>
    </Section>
  );
}
