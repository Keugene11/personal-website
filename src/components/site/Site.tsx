"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpRight, Check, FileText, Github, Linkedin, Mail, Moon, Sun } from "lucide-react";
import { projects, useEmail, LINKS, type LabProject } from "@/app/lab/_ui/shared";
import { DemoTabs, DEMOS, SPLIT, useNear, type DemoView } from "@/app/lab/_ui/demo";
import { useLive } from "@/app/lab/_ui/live";
import { useVibe, type Vibe } from "@/app/lab/_ui/vibe";
import { useDM } from "@/app/lab/_ui/dm";

/**
 * keugenelee.com in the Geist language (Vercel). Same projects, copy, demos and
 * contact flow as the Glyph build it replaces; only the presentation changed.
 */

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const pad = (n: number) => String(n).padStart(2, "0");

function usePhone() {
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const m = matchMedia("(max-width: 640px)");
    const f = () => setPhone(m.matches);
    f();
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return phone;
}

/* ── theme: instant switch, no cross-fade (geist) ─────────────────────── */
function ThemeToggle() {
  const [theme, setTheme] = useState<"light" | "dark" | null>(null);
  useEffect(() => { setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light"); }, []);
  const flip = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("site-theme", next); } catch {}
    setTheme(next);
  };
  const label = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button type="button" onClick={flip} className="btn btn-ghost btn-icon" aria-label={label} title={label}>
      {theme === "dark" ? <Sun size={16} strokeWidth={1.5} /> : <Moon size={16} strokeWidth={1.5} />}
    </button>
  );
}

function Header() {
  return (
    <header className="hdr">
      <div className="wrap">
        <a href="#top" className="brand">Keugene Lee</a>
        <nav className="hdr-nav" aria-label="Main">
          <a href="#work" className="btn btn-ghost hide-sm">Work</a>
          <a href="#message" className="btn btn-ghost hide-sm">Contact</a>
          <a href="/resume.pdf" target="_blank" rel="noopener noreferrer" className="btn btn-light">
            <FileText size={16} strokeWidth={1.5} />Resume
          </a>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}

/* ── live status from Watcher ─────────────────────────────────────────── */
function dotClass(v: Vibe | null) {
  if (!v) return "dot";
  return v.on ? "dot on" : v.kind === "away" ? "dot away" : "dot";
}

function StatusPill({ v }: { v: Vibe | null }) {
  return (
    <a href="#message" className="status" aria-live="polite">
      <span className={dotClass(v)} aria-hidden />
      {v ? (
        <span>
          <b>{v.on ? "Online" : v.kind === "away" ? "Away" : "Offline"}</b>
          {" · "}
          {v.on ? `${v.head}` : v.sub}
        </span>
      ) : (
        <span>Live status</span>
      )}
    </a>
  );
}

/* ── hero: who he is + everything he's built, on the first screen ─────── */
function EmailButton({ big = true }: { big?: boolean }) {
  const { email, copied, reveal } = useEmail();
  return (
    <button
      type="button"
      onClick={reveal}
      className={`btn btn-light ${big ? "btn-lg" : ""} ${email ? "" : "btn-icon"}`}
      aria-label={email ? `Email ${email}, copied` : "Show email"}
      title={email ? "Copied to clipboard" : "Show email"}
    >
      <Mail size={16} strokeWidth={1.5} />
      {email && <span className="mono" style={{ fontSize: 13 }}>{email}</span>}
      {copied && <Check size={14} strokeWidth={2} />}
    </button>
  );
}

function Hero({ v }: { v: Vibe | null }) {
  return (
    <section id="top" className="hero">
      <div className="hero-copy">
        <StatusPill v={v} />
        <h1 className="h1">
          Keugene Lee
          <br />
          <span className="soft">
            <span className="nw">Software engineer</span>
            <br />
            <span className="nw">building AI&#8209;powered</span>
            <br />
            products.
          </span>
        </h1>
        <p className="lead">Open for freelance &amp; contract work.</p>
        <div className="ctas">
          <a href="#message" className="btn btn-dark btn-lg">Message me</a>
          <a href="/resume.pdf" target="_blank" rel="noopener noreferrer" className="btn btn-light btn-lg">
            <FileText size={16} strokeWidth={1.5} />Resume
          </a>
          <span className="icons">
            <a href={LINKS.github} target="_blank" rel="noopener noreferrer" className="btn btn-light btn-lg btn-icon" aria-label="GitHub" title="GitHub">
              <Github size={16} strokeWidth={1.5} />
            </a>
            <a href={LINKS.linkedin} target="_blank" rel="noopener noreferrer" className="btn btn-light btn-lg btn-icon" aria-label="LinkedIn" title="LinkedIn">
              <Linkedin size={16} strokeWidth={1.5} />
            </a>
            <EmailButton />
          </span>
        </div>
      </div>

      <nav className="hero-index" aria-label="Projects">
        <p className="eyebrow">Selected work · {projects.length} projects</p>
        <ol className="idx" style={{ listStyle: "none", padding: 0, margin: "12px 0 0" }}>
          {projects.map((p, i) => (
            <li key={p.name}>
              <a href={`#${slug(p.name)}`}>
                <span className="n mono tnum">{pad(i + 1)}</span>
                <span className="t"><b>{p.name}</b> <span>{p.tagline}</span></span>
                <ArrowDown size={16} strokeWidth={1.5} aria-hidden />
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </section>
  );
}

/* ── a project: copy block, then its live demo full width ────────────── */
function Frame({ name, views, label, note, near, phone }: { name: string; views?: DemoView[]; label: string; note: string; near: boolean; phone: boolean }) {
  const v = views ?? DEMOS[name] ?? [];
  const fixed = v.length === 1 && Boolean(v[0].video || v[0].deck);
  // On a phone, a web app renders at a real phone width (its own mobile layout at ~0.9x) instead of a
  // 900px desktop shrunk to 0.38x. The in-page replicas and the recording only have a desktop layout.
  const web = v.some((x) => x.url);
  const vw = phone && web ? 390 : 900;
  return (
    <div className="frame">
      <div className="frame-bar mono">
        <span className={`dot ${note.startsWith("demo") ? "" : "on"}`} style={{ animation: "none", boxShadow: "none" }} aria-hidden />
        <span className="url">{label}</span>
        <span className="note">{note}</span>
      </div>
      <div className={`frame-body ${fixed && !phone ? "fixed" : ""}`} style={fixed && phone ? { height: "auto", aspectRatio: "16 / 10" } : undefined}>
        <DemoTabs
          gate
          name={name}
          views={views}
          boot={near}
          vw={vw}
          className="absolute inset-0 bg-white"
          tabClass="font-mono text-[12px] text-[#4d4d4d] hover:bg-[#f2f2f2]"
          activeTabClass="font-mono text-[12px] bg-[#171717] text-white"
        />
      </div>
    </div>
  );
}

function Project({ p, i, total, phone }: { p: LabProject; i: number; total: number; phone: boolean }) {
  const [ref, near] = useNear<HTMLElement>("400px");
  const live = Boolean(DEMOS[p.name]?.length);
  const rec = Boolean(DEMOS[p.name]?.[0]?.video);
  const split = SPLIT[p.name];
  return (
    <section ref={ref} id={slug(p.name)} className="proj" aria-labelledby={`${slug(p.name)}-h`}>
      <div className="proj-head">
        <div className="proj-title">
          <p className="eyebrow mono tnum">{pad(i + 1)} / {pad(total)}</p>
          <h2 id={`${slug(p.name)}-h`} className="h2">{p.name}</h2>
          <p className="tagline">{p.tagline}</p>
          <div className="proj-links">
            <a href={p.url} target="_blank" rel="noopener noreferrer" className="btn btn-light">
              <span className="mono" style={{ fontSize: 13 }}>{p.urlLabel}</span>
              <ArrowUpRight size={16} strokeWidth={1.5} />
            </a>
            {p.github && (
              <a href={p.github} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">
                <Github size={16} strokeWidth={1.5} />Source
              </a>
            )}
          </div>
        </div>
        <div className="proj-body">
          <ul className="bullets">
            {p.bullets.slice(1).map((b) => <li key={b}>{b}</li>)}
          </ul>
          <div className="stack mono" aria-label="Built with">
            {p.stack.map((s) => <span key={s} className="chip">{s}</span>)}
          </div>
        </div>
      </div>

      {(split || live) && (
        <div className={`demos ${split ? "split" : ""}`}>
          {split ? (
            split.map((v) => (
              <Frame key={v.label} name={p.name} views={[v]} near={near} phone={phone} label={`${p.urlLabel} · ${v.label.toLowerCase()}`} note={v.note ?? "live · just click"} />
            ))
          ) : (
            <Frame name={p.name} near={near} phone={phone} label={`${p.urlLabel} · ${rec ? "recording" : "live"}`} note={rec ? "demo data" : "live · just click"} />
          )}
        </div>
      )}
    </section>
  );
}

/* ── contact: what I'm doing right now + a DM that lands in my inbox ──── */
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
    if (key.startsWith("g:")) {
      const id = STEAM[key.slice(2)];
      Promise.resolve(id ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${id}/header.jpg` : null).then((src) => { if (!dead) setImg({ key, src }); });
    } else wikiImage(key.slice(2)).then((src) => { if (!dead) setImg({ key, src }); });
    return () => { dead = true; };
  }, [key]);
  return key && img?.key === key ? img.src : null;
}

function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(() => Date.now() / 1000);
  useEffect(() => { const id = setInterval(() => setNow(Date.now() / 1000), 1000); return () => clearInterval(id); }, []);
  const t = Math.max(0, Math.floor(now - since)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  return <span className="tnum">{h ? `${h}h ` : ""}{h || m ? `${String(m).padStart(h ? 2 : 1, "0")}m ` : ""}{String(s).padStart(2, "0")}s</span>;
}

function Contact({ v }: { v: Vibe | null }) {
  const dm = useDM();
  const img = useActivityImage(v);
  return (
    <section id="message" className="contact" aria-labelledby="message-h">
      <div className="contact-copy">
        <p className="eyebrow">Contact</p>
        <h2 id="message-h" className="h2">Message me</h2>
        <p className="tagline" style={{ color: "var(--fg-2)" }}>Messages go straight to my email.</p>
        {v && (
          <div className="now">
            {img && <img src={img} alt="" className={v.game ? "now-wide" : ""} />}
            <div className="min-w-0">
              <p className="now-head"><span className={dotClass(v)} style={{ display: "inline-block", marginRight: 8, verticalAlign: 1 }} aria-hidden />{v.on ? v.head : v.kind === "away" ? "Away" : "Offline"}</p>
              <p className="now-sub">
                {v.on ? v.sub.replace(/ · for \S+$/, "").replace(/ for \S+$/, "") : v.sub}
                {v.on && v.start ? <> · for <Elapsed since={v.start} /></> : null}
              </p>
            </div>
          </div>
        )}
        <p className="fine">Status from Watcher, an app on my PC that checks what I&apos;m doing every few minutes.</p>
      </div>

      <div className="contact-card">
        <div className="chat">
          <div className="chat-head">
            <span className="avatar" aria-hidden>K<span className={dotClass(v)} /></span>
            <div className="min-w-0">
              <p className="chat-name">Keugene Lee</p>
              <p className="chat-meta">{v ? (v.on ? "Online" : v.kind === "away" ? "Away" : "Offline") : "Usually replies within a day"}</p>
            </div>
          </div>
          <div ref={dm.scroller} className="thread" aria-live="polite">
            {dm.thread.map((b, k) => (
              <div key={k} className={`bubble-row ${b.from === "you" ? "you" : ""}`}>
                <div className="bubble">{b.text}</div>
                {b.status && (b.status === "failed" && dm.stage === "chat"
                  ? <button type="button" onClick={() => dm.retry(k)} className="bubble-status err" style={{ textDecoration: "underline", background: "none", border: 0, cursor: "pointer" }}>Not sent · tap to retry</button>
                  : <span className={`bubble-status ${b.status === "failed" ? "err" : ""}`}>{b.status === "sending" ? "Sending…" : b.status === "sent" ? "Delivered" : "Not sent"}</span>)}
              </div>
            ))}
            {dm.typing && <div className="typing" aria-label="Typing"><i /><i /><i /></div>}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); dm.send(); }} className="composer">
            {dm.honeypot}
            <textarea
              rows={1}
              value={dm.draft}
              maxLength={5000}
              placeholder={dm.placeholder}
              aria-label={dm.stage === "email" ? "Your email" : "Message"}
              onChange={(e) => dm.setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); dm.send(); } }}
            />
            <button type="submit" disabled={!dm.draft.trim() || dm.typing} aria-label="Send" className="btn btn-dark btn-lg btn-icon">
              <ArrowUp size={16} strokeWidth={2} />
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="ftr">
      <div className="wrap">
        <span>© {new Date().getFullYear()} Keugene Lee</span>
        <nav aria-label="Elsewhere">
          <a className="link2" href={LINKS.github} target="_blank" rel="noopener noreferrer">GitHub</a>
          <a className="link2" href={LINKS.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>
          <a className="link2" href="/resume.pdf" target="_blank" rel="noopener noreferrer">Resume</a>
        </nav>
      </div>
    </footer>
  );
}

export default function Site() {
  const live = useLive();
  const v = useVibe(live);
  const phone = usePhone();
  return (
    <div className="site">
      <Header />
      <main className="wrap">
        <Hero v={v} />
        <div id="work" style={{ scrollMarginTop: "var(--header)" }}>
          {projects.map((p, i) => <Project key={p.name} p={p} i={i} total={projects.length} phone={phone} />)}
        </div>
        <Contact v={v} />
      </main>
      <Footer />
    </div>
  );
}
