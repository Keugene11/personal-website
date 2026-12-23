"use client";

import { useEffect, useRef, useState } from "react";
import { EMAIL_B64, intro, projects, taglines, type Project } from "@/data";
import { DemoTabs, DEMOS } from "@/app/lab/_ui/demo";
import { demo as demoState, params, setDemo, setLocked, slug, useStore } from "./store";
import Debug from "./Debug";
import Editor, { addIntro, useEditMode } from "./Editor";

// Plain (13 Dec 2026): one column, serif, real links, a small screenshot per project.
// Picked from the site-variants lab (Projects/site-variants, variant 5).

const SHOT: Record<string, string> = {
  Understudy: "/shots/understudy.jpg",
  Tarrow: "/shots/tarrow.jpg",
  Deck: "/shots/deck.jpg",
  "Godel Lab": "/shots/godel-lab.jpg",
  "Claude clone": "/shots/claude-clone.jpg",
  FounderTube: "/shots/foundertube.jpg",
  Watcher: "/shots/watcher-poster.jpg",
  "Paper Alpha": "/shots/paperalpha.jpg",
  "AI Buildout Watchlist": "/shots/watchlist.jpg",
  Bookshelf: "/shots/bookshelf.jpg",
};
// These projects' first bullet just restates the tagline, so it's skipped.
const KEEP_FIRST = new Set(["Paper Alpha"]);

// "Desktop site" on phones (his call, 21 Dec 2026): a phone can't pinch-zoom out past the page width, so this lays the
// whole page out at desktop width (like the browser's "request desktop site"); pinch in from there. Remembered per device.
const DESKTOP_W = 1100;
function applyViewport(desktop: boolean) {
  const m = document.querySelector('meta[name="viewport"]');
  m?.setAttribute("content", desktop ? `width=${DESKTOP_W}` : "width=device-width, initial-scale=1");
}
function DesktopToggle() {
  const [on, setOn] = useState(false);
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const saved = localStorage.getItem("desktop-site") === "1";
    setPhone(saved || screen.width < 600);
    if (saved) { setOn(true); applyViewport(true); }
  }, []);
  if (!phone) return null;
  return (
    <a href="#" style={{ whiteSpace: "nowrap" }} onClick={(e) => {
      e.preventDefault();
      const next = !on; setOn(next); applyViewport(next);
      if (next) localStorage.setItem("desktop-site", "1"); else localStorage.removeItem("desktop-site");
    }}>{on ? "phone site" : "desktop site"}</a>
  );
}

function Email() {
  const [email, setEmail] = useState<string | null>(null);
  return email ? (
    <a href={`mailto:${email}`}>{email}</a>
  ) : (
    <a href="#" onClick={(e) => { e.preventDefault(); setEmail(atob(EMAIL_B64)); }}>email</a>
  );
}

// Demos boot in the background after the page has loaded, one every STAGGER ms in page order, so
// "Try it" just reveals an app that is already running. Hovering or focusing the button boots that
// one immediately. A booted demo stays mounted (parked off-screen) so opening it never reloads.
// ?preload=0 turns this off (a cold visit), ?preload=all boots every demo at once.
const STAGGER = 1200;
function useAutoBoot(name: string, index: number) {
  useEffect(() => {
    const mode = params().preload;
    if (mode === "off") return;
    let t = 0;
    const go = () => { if (!demoState(name).boot) setDemo(name, { boot: true }); };
    const start = () => { t = window.setTimeout(go, mode === "all" ? 0 : 800 + index * STAGGER); };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => { clearTimeout(t); window.removeEventListener("load", start); };
  }, [name, index]);
}

// While the cursor is inside an open demo, the page itself doesn't scroll: a framed app that hits its own
// bottom would otherwise hand the rest of the wheel to the page (scroll chaining, which a cross-origin
// frame can't opt out of). A demo that slides under the cursor while the page is scrolling doesn't stop
// the page mid-gesture: the lock waits until the page has been still for 300ms.
let over = false;
let lastScroll = 0;
let settle = 0;
function applyLock() {
  document.documentElement.classList.toggle("pl-lock", over && performance.now() - lastScroll >= 300);
}
if (typeof window !== "undefined") {
  window.addEventListener("scroll", () => {
    lastScroll = performance.now();
    clearTimeout(settle);
    settle = window.setTimeout(applyLock, 320);
  }, { passive: true });
}
function lockPage(on: boolean) {
  over = on;
  applyLock();
}
if (typeof window !== "undefined") {
  new MutationObserver(() => setLocked(document.documentElement.classList.contains("pl-lock")))
    .observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
}

function Toggle({ open, onClick, onWarm, children }: { open: boolean; onClick: () => void; onWarm?: () => void; children: React.ReactNode }) {
  return (
    <button className="tog" aria-expanded={open} onClick={onClick} onPointerEnter={onWarm} onFocus={onWarm}>
      <span className="tri" aria-hidden>▶</span>{children}
    </button>
  );
}

function Proj({ p, index }: { p: Project; index: number }) {
  const { demos } = useStore();
  const st = demos[p.name] ?? demoState(p.name);
  const demo = st.open, boot = st.boot;
  const warm = () => { if (!demoState(p.name).boot) setDemo(p.name, { boot: true }); };
  const [moreOpen, setMore] = useState(false);
  const editing = useEditMode();
  const more = moreOpen || editing; // edit mode shows every bullet
  useAutoBoot(p.name, index);
  const box = useRef<HTMLDivElement>(null);
  const bullets = KEEP_FIRST.has(p.name) ? p.bullets : p.bullets.slice(1);
  const [fact, ...rest] = bullets;
  const hasDemo = Boolean(DEMOS[p.name]?.length);
  const local = Boolean(DEMOS[p.name]?.[0] && !DEMOS[p.name][0].url);
  useEffect(() => { if (!demo) lockPage(false); }, [demo]);
  // ?open=<slug> opens this demo on load and scrolls to it.
  useEffect(() => {
    if (params().open === slug(p.name)) {
      setDemo(p.name, { boot: true, open: true });
      setTimeout(() => box.current?.scrollIntoView({ block: "center" }), 50);
    }
  }, [p.name]);
  // Ready = the framed app fired load (load doesn't bubble, so listen in the capture phase);
  // the in-page replicas and recordings are ready as soon as they mount.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    if (local) { setDemo(p.name, { ready: true }); return; }
    const on = (e: Event) => { if ((e.target as Element).tagName === "IFRAME") setDemo(p.name, { ready: true }); };
    el.addEventListener("load", on, true);
    return () => el.removeEventListener("load", on, true);
  }, [boot, local, p.name, st.nonce]);
  useEffect(() => () => lockPage(false), []);
  return (
    <div className="proj" id={slug(p.name)}>
      {/* The picture toggles the project's demo open/closed (his call, 17 Dec 2026); projects without one link to the site. */}
      <a
        href={p.url}
        tabIndex={-1}
        aria-hidden="true"
        className={hasDemo ? "shot-open" : undefined}
        onClick={(e) => { if (!hasDemo) return; e.preventDefault(); setDemo(p.name, { boot: true, open: !demo }); }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={SHOT[p.name]} alt="" loading="lazy" />
      </a>
      <div>
        {/* The name toggles the description ("More") instead of leaving for the site (his call, 17 Dec 2026). */}
        <h3><a href={p.url} aria-expanded={more} onClick={(e) => { e.preventDefault(); setMore((o) => !o); }}>{p.name}</a></h3>
        <p>{taglines[p.name] ?? p.bullets[0]}</p>
        {fact && <p className="fact">{fact.replace(/\.$/, "")}.</p>}
        <div className="row">
          {hasDemo && <Toggle open={demo} onClick={() => setDemo(p.name, { boot: true, open: !demo })} onWarm={warm}>Try it</Toggle>}
          <Toggle open={more} onClick={() => setMore((o) => !o)}>More</Toggle>
        </div>
        {more && (
          <div className="more">
            {rest.length > 0 && <ul>{rest.map((b) => <li key={b}>{b}</li>)}</ul>}
            <p className="built">Built with {p.stack.join(", ")}.</p>
            {(p.urlLabel || (p.github && p.github !== p.url)) && (
              <p className="plinks">
                {p.urlLabel && <a className="ext" href={p.url} target="_blank" rel="noopener noreferrer">{p.urlLabel}<span aria-hidden> ↗</span></a>}
                {p.github && p.github !== p.url && <a className="ext" href={p.github} target="_blank" rel="noopener noreferrer">GitHub<span aria-hidden> ↗</span></a>}
              </p>
            )}
          </div>
        )}
      </div>
      {hasDemo && (boot || demo) && (
        <div
          ref={box}
          className={`demo ${demo ? "" : "parked"}`}
          aria-hidden={!demo}
          onPointerEnter={(e) => { if (demo && e.pointerType === "mouse") lockPage(true); }}
          onPointerMove={(e) => { if (demo && e.pointerType === "mouse" && (e.movementX || e.movementY)) lockPage(true); }}
          onPointerLeave={() => lockPage(false)}
        >
          <DemoTabs
            key={st.nonce}
            gate
            boot
            name={p.name}
            vw={p.name === "Deck" ? 760 : p.name === "Claude clone" || p.name === "Godel Lab" ? 1100 : undefined}
            className="absolute inset-0 bg-white"
            tabClass="text-[13px] text-[#666] hover:bg-black/5"
            activeTabClass="text-[13px] bg-[#1B1B1B] text-white"
          />
        </div>
      )}
    </div>
  );
}

function IntroAdd() {
  const editing = useEditMode();
  if (!editing) return null;
  return (
    <button className="ed-add" onClick={(e) => addIntro(e.currentTarget)}>+ Add paragraph</button>
  );
}

export default function Plain() {
  return (
    <div className="pl">
      <main>
        <h1>Keugene Lee</h1>
        <p className="links">
          <Email />
          <a href="https://github.com/Keugene11" target="_blank" rel="noopener noreferrer">github</a>
          <a href="https://www.linkedin.com/in/keugene-lee-286246268/" target="_blank" rel="noopener noreferrer">linkedin</a>
          <a href="/resume.pdf" target="_blank" rel="noopener noreferrer">resume</a>
          <DesktopToggle />
        </p>
        {intro.map((t) => <p key={t} className="intro">{t}</p>)}
        <IntroAdd />

        <h2>Things I&apos;ve built</h2>
        {projects.map((p, i) => <Proj key={p.name} p={p} index={i} />)}

        <footer>Last updated December 2026.</footer>
      </main>
      <Debug />
      {process.env.NODE_ENV === "development" && <Editor />}
    </div>
  );
}
