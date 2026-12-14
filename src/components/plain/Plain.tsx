"use client";

import { useEffect, useState } from "react";
import { EMAIL_B64, projects, taglines, type Project } from "@/data";
import { DemoTabs, DEMOS } from "@/app/lab/_ui/demo";

// Plain (13 Dec 2026): one column, serif, real links, a small screenshot per project.
// Picked from the site-variants lab (Projects/site-variants, variant 5).

const SHOT: Record<string, string> = {
  Understudy: "/shots/understudy.jpg",
  Tarrow: "/shots/tarrow.jpg",
  Deck: "/shots/deck.jpg",
  FounderTube: "/shots/foundertube.jpg",
  Watcher: "/shots/watcher-poster.jpg",
  "Paper Alpha": "/shots/paperalpha.jpg",
  "AI Buildout Watchlist": "/shots/watchlist.jpg",
  Bookshelf: "/shots/bookshelf.jpg",
};
// These projects' first bullet just restates the tagline, so it's skipped.
const KEEP_FIRST = new Set(["Paper Alpha"]);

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
const STAGGER = 1200;
function useBoot(index: number) {
  const [boot, setBoot] = useState(false);
  useEffect(() => {
    if (boot) return;
    let t = 0;
    const start = () => { t = window.setTimeout(() => setBoot(true), 800 + index * STAGGER); };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => { clearTimeout(t); window.removeEventListener("load", start); };
  }, [index, boot]);
  return [boot, () => setBoot(true)] as const;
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

function Toggle({ open, onClick, onWarm, children }: { open: boolean; onClick: () => void; onWarm?: () => void; children: React.ReactNode }) {
  return (
    <button className="tog" aria-expanded={open} onClick={onClick} onPointerEnter={onWarm} onFocus={onWarm}>
      <span className="tri" aria-hidden>▶</span>{children}
    </button>
  );
}

function Proj({ p, index }: { p: Project; index: number }) {
  const [demo, setDemo] = useState(false);
  const [more, setMore] = useState(false);
  const [boot, warm] = useBoot(index);
  const bullets = KEEP_FIRST.has(p.name) ? p.bullets : p.bullets.slice(1);
  const [fact, ...rest] = bullets;
  const hasDemo = Boolean(DEMOS[p.name]?.length);
  useEffect(() => { if (!demo) lockPage(false); }, [demo]);
  useEffect(() => () => lockPage(false), []);
  return (
    <div className="proj">
      <a href={p.url} tabIndex={-1} aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={SHOT[p.name]} alt="" loading="lazy" />
      </a>
      <div>
        <h3><a href={p.url}>{p.name}</a></h3>
        <p>{taglines[p.name] ?? p.bullets[0]}</p>
        {fact && <p className="fact">{fact.replace(/\.$/, "")}.</p>}
        <div className="row">
          {hasDemo && <Toggle open={demo} onClick={() => { warm(); setDemo((o) => !o); }} onWarm={warm}>Try it</Toggle>}
          <Toggle open={more} onClick={() => setMore((o) => !o)}>More</Toggle>
        </div>
        {more && (
          <div className="more">
            {rest.length > 0 && <ul>{rest.map((b) => <li key={b}>{b}</li>)}</ul>}
            <p className="built">Built with {p.stack.join(", ")}.</p>
          </div>
        )}
      </div>
      {hasDemo && (boot || demo) && (
        <div
          className={`demo ${demo ? "" : "parked"}`}
          aria-hidden={!demo}
          onPointerEnter={(e) => { if (demo && e.pointerType === "mouse") lockPage(true); }}
          onPointerMove={(e) => { if (demo && e.pointerType === "mouse" && (e.movementX || e.movementY)) lockPage(true); }}
          onPointerLeave={() => lockPage(false)}
        >
          <DemoTabs
            gate
            boot
            name={p.name}
            vw={p.name === "Deck" ? 760 : undefined}
            className="absolute inset-0 bg-white"
            tabClass="text-[13px] text-[#666] hover:bg-black/5"
            activeTabClass="text-[13px] bg-[#1B1B1B] text-white"
          />
        </div>
      )}
    </div>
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
        </p>

        <h2>Things I&apos;ve built</h2>
        {projects.map((p, i) => <Proj key={p.name} p={p} index={i} />)}

        <footer>Last updated December 2026.</footer>
      </main>
    </div>
  );
}
