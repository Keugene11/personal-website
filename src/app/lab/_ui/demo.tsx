"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCw, ExternalLink } from "lucide-react";
import DeckApp from "@/components/DeckApp";
import WatcherApp from "./watcher-app";

// Always the real deployment: .env.local points NEXT_PUBLIC_UNDERSTUDY_BASE at a
// long-dead local server (localhost:3101), which made every Understudy demo blank.
const UBASE = "https://understudy.live";

// Every demo opens in its app's dark theme (his call, 15 Dec 2026). Each app reads ?theme=dark before first paint
// and keeps it like a toggle. Understudy's signed-in views go through /api/demo/enter, so the param rides inside `next`.
const dark = (url: string) => url + (url.includes("?") ? "&" : "?") + "theme=dark";
const light = (url: string) => url + (url.includes("?") ? "&" : "?") + "theme=light";
// Understudy opens light (his call, 17 Dec 2026). The theme is saved like a toggle, so it is passed explicitly.
const uapp = (path: string) => `${UBASE}/api/demo/enter?next=${encodeURIComponent(light(path))}`;

export type DemoView = { label: string; url?: string; deck?: true; watcher?: true; video?: string; image?: string; poster?: string; note?: string };
/** Every project's real, live views. Deck is a desktop app, so it gets its in-page replica. */
export const DEMOS: Record<string, DemoView[]> = {
  Understudy: [
    { label: "Applications", url: uapp("/applications") },
    // One application opened: every question the employer asked and what Understudy answered.
    { label: "Answers", url: uapp("/applications/b3a189d5-3505-4d82-8ea5-7901feeaa2c3") },
    { label: "Reach out", url: uapp("/posts") },
    { label: "Landing", url: light(`${UBASE}/home?guest=1`) },
  ],
  // Tarrow and Bookshelf open light (his call, 17 Dec 2026). Tarrow's app pages need sign-in, so only these load signed out.
  Tarrow: [
    { label: "Chat", url: light("https://tarrow.vercel.app") },
    { label: "Pricing", url: light("https://tarrow.vercel.app/pricing") },
    { label: "Sign up", url: light("https://tarrow.vercel.app/signup") },
  ],
  Deck: [{ label: "Deck", deck: true }],
  Bookshelf: [{ label: "My shelf", url: light("https://bookshelf-demo-ten.vercel.app") }],
  FounderTube: [{ label: "Watch", url: dark("https://foundertube-hazel.vercel.app") }],
  "Paper Alpha": [{ label: "Funds", url: dark("https://paper-alpha-ten.vercel.app") }],
  "AI Buildout Watchlist": [{ label: "Live prices", url: dark("https://salp-watch-public.vercel.app") }],
  // Unofficial Godel Terminal rebuild. ?w= opens a window; the first load of the bond screens can take a while.
  "Godel Lab": [
    { label: "World Bonds", url: "https://godel-lab.vercel.app/?w=WB&look=claude&mode=dark" },
    { label: "Brazil", url: "https://godel-lab.vercel.app/?w=BRGV&look=claude&mode=dark" },
    { label: "Fund holdings", url: "https://godel-lab.vercel.app/?w=HLDR:VFIAX&look=claude&mode=dark" },
  ],
  Otto: [
    { label: "Try Otto", url: "https://cluely-delta.vercel.app/demo" },
    { label: "Landing", url: "https://cluely-delta.vercel.app" },
  ],
  SoundSense: [{ label: "Discover", url: "https://soundsense.vercel.app" }],
  // The real dashboard sits behind sign-in and refuses framing, so "Live on me" is its layout rebuilt in the
  // page, fed by Watcher's public feed on me. The recording (demo data) shows the full coaching feedback.
  Watcher: [
    { label: "Live on me", watcher: true },
    { label: "Recording", video: "/watcher-demo.mp4", poster: "/watcher-poster.jpg" },
  ],
  // Claude clone (his call, 17 Dec 2026): the claude.ai rebuild (frontend_god/clones/claude, deployed as claude-clone-demo),
  // opening on an empty chat in dark, plus its landing and pricing pages. The Claude Code tab is Hearth's real frontend
  // relabeled Claude, on a fake in-page backend replaying a recorded session (hearth/tools/demo/build.mjs).
  "Claude clone": [
    { label: "Chat", url: "https://claude-clone-demo.vercel.app/chat.html" },
    { label: "Landing", url: "https://claude-clone-demo.vercel.app/" },
    { label: "Pricing", url: "https://claude-clone-demo.vercel.app/pricing.html" },
    { label: "Claude Code", url: "/hearth-demo/index.html?c=17a80287-b8c4-402b-be5f-81bc6c044a19" },
  ],
  Daily: [{ label: "Plan a day", url: "https://getdaily.live" }],
};

/** Projects shown as two screens side by side instead of tabs: the public site and the signed-in app. */
export const SPLIT: Record<string, DemoView[]> = {
  Understudy: [
    { label: "Landing", url: light(`${UBASE}/home?guest=1`), note: "public site" },
    { label: "App", url: uapp("/applications"), note: "demo account · read-only" },
  ],
};

/**
 * understudy.live's frame-ancestors only names keugenelee.com, its vercel
 * aliases and localhost:3000. Anywhere else Chrome paints a broken-page icon,
 * so we show a real card instead of a dead frame.
 */
const UNDERSTUDY_PARENTS = /^(https:\/\/(www\.)?keugenelee\.com|https:\/\/personalwebsite-(rho-ten|keugenes-projects|git-master-keugenes-projects)\.vercel\.app|http:\/\/localhost:\d+)$/;
function blockedHere(url?: string) {
  if (!url || typeof window === "undefined") return false;
  return url.startsWith(UBASE) && !UNDERSTUDY_PARENTS.test(location.origin);
}

const ALLOW = "autoplay; encrypted-media; fullscreen; clipboard-write; microphone; camera; display-capture";

/** Starts false, latches true once the element gets within `margin` of the viewport. */
export function useNear<T extends HTMLElement>(margin = "300px") {
  const ref = useRef<T>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    const io = new IntersectionObserver((e) => {
      if (e.some((x) => x.isIntersecting)) { setNear(true); io.disconnect(); }
    }, { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [near, margin]);
  return [ref, near] as const;
}

/**
 * A real app rendered at a desktop viewport (`vw` px wide) and scaled down to
 * whatever box it sits in, so a 1280px app reads as itself inside a 500px card.
 * Nothing loads until `boot`; `interactive` toggles pointer events so a canvas
 * or carousel can own the drag until the visitor focuses the demo.
 */
export function Embed({
  view, boot = true, interactive = true, vw = 900, placeholder, onLoad, desktop = false,
}: {
  view: DemoView; boot?: boolean; interactive?: boolean; vw?: number; placeholder?: React.ReactNode; onLoad?: () => void;
  /** On a phone, show the desktop layout scaled down (the "Desktop view" toggle) instead of the app's own mobile width. */
  desktop?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [loaded, setLoaded] = useState(false);
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    const el = box.current!;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => { setBlocked(blockedHere(view.url)); }, [view.url]);
  const local = Boolean(view.deck || view.watcher || view.video || view.image);
  // Everything, Deck's replica included, lays out at a desktop width and scales down to the box,
  // so a small card shows the real desktop layout instead of a cramped reflow.
  // On a phone-sized box, web apps render at the box's own width (they're responsive) instead of a 900px desktop
  // shrunk to ~40%, which was unreadable (his call, 21 Dec 2026). Deck's and Watcher's replicas are desktop-only, so they still scale.
  const fit = !desktop && size.w > 0 && size.w < 600 && !view.deck && !view.watcher ? size.w : vw;
  const s = size.w ? Math.min(1, size.w / fit) : 1;
  const w = size.w / s, h = size.h / s;

  return (
    <div ref={box} className="relative w-full h-full overflow-clip bg-[#0b0b0b]">
      {blocked ? (
        <div className="absolute inset-0 grid place-items-center bg-neutral-50 p-6 text-center">
          <div className="max-w-xs text-[13px] text-neutral-600 leading-relaxed">
            <p className="text-[15px] font-semibold text-neutral-900">{view.label} runs live on keugenelee.com</p>
            <p className="mt-1.5">Understudy only lets its own domains embed it, so this preview host can&apos;t frame it.</p>
            <a href={view.url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-neutral-900 text-white px-4 py-2 text-[12px]">Open the live app <ExternalLink size={12} /></a>
          </div>
        </div>
      ) : view.video ? (
        boot && <video src={view.video} poster={view.poster} autoPlay muted loop playsInline className="absolute inset-0 w-full h-full object-contain bg-white" />
      ) : view.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        boot && <img src={view.image} alt={view.label} className="absolute inset-0 bg-[#1f1e1d]" style={{ width: "100%", height: "100%", aspectRatio: "auto", border: 0, objectFit: "contain", objectPosition: "center" }} />
      ) : view.watcher ? (
        boot && size.h > 0 && <div style={{ width: w, height: h, transform: `scale(${s})`, transformOrigin: "0 0", pointerEvents: interactive ? "auto" : "none" }}><WatcherApp height={h} /></div>
      ) : view.deck ? (
        boot && size.h > 0 && <div style={{ width: w, height: h, transform: `scale(${s})`, transformOrigin: "0 0", pointerEvents: interactive ? "auto" : "none" }}><DeckApp height={h} /></div>
      ) : (
        boot && size.w > 0 && (
          <iframe
            key={nonce}
            src={view.url}
            title={view.label}
            allow={ALLOW}
            onLoad={() => { setLoaded(true); onLoad?.(); }}
            className="absolute left-0 top-0 border-0 bg-[#0b0b0b]"
            style={{ width: w, height: h, transform: `scale(${s})`, transformOrigin: "0 0", pointerEvents: interactive ? "auto" : "none" }}
          />
        )
      )}
      {!local && !blocked && !loaded && (
        <div className="absolute inset-0 grid place-items-center pointer-events-none">
          {placeholder ?? <BootShimmer />}
        </div>
      )}
      {!local && boot && interactive && (
        <div className="absolute right-2 bottom-2 flex gap-1 opacity-0 hover:opacity-100 focus-within:opacity-100 transition-opacity">
          <button onClick={() => { setLoaded(false); setNonce((n) => n + 1); }} className="rounded-md bg-black/70 text-white p-1.5" aria-label="Reload demo"><RotateCw size={12} /></button>
          <a href={view.url} target="_blank" rel="noopener noreferrer" className="rounded-md bg-black/70 text-white p-1.5" aria-label="Open in new tab"><ExternalLink size={12} /></a>
        </div>
      )}
    </div>
  );
}

function BootShimmer() {
  return (
    <div className="flex flex-col items-center gap-3 text-[12px] text-neutral-400">
      <div className="w-8 h-8 rounded-full border-2 border-neutral-700 border-t-neutral-300 animate-spin" />
      booting live app…
    </div>
  );
}

/**
 * True while the page itself is scrolling (and for a beat after). A demo uses it to lay a transparent shield over
 * its iframe so a wheel gesture that's scrolling *past* the demo keeps scrolling the page instead of getting caught
 * by the app inside. The moment scrolling stops the shield is gone, so a click goes straight into the app.
 */
function usePageScrolling(on: boolean, settle = 220) {
  const [scrolling, setScrolling] = useState(false);
  useEffect(() => {
    if (!on) return;
    let t = 0;
    const fire = () => { setScrolling(true); clearTimeout(t); t = window.setTimeout(() => setScrolling(false), settle); };
    window.addEventListener("scroll", fire, { passive: true });
    return () => { window.removeEventListener("scroll", fire); clearTimeout(t); };
  }, [on, settle]);
  return scrolling;
}

/** Tabs over an Embed for projects with more than one view. */
export function DemoTabs({ name, views: given, boot, interactive, vw, className = "", tabClass, activeTabClass, placeholder, gate }: {
  name: string; views?: DemoView[]; boot?: boolean; interactive?: boolean; vw?: number; className?: string; tabClass?: string; activeTabClass?: string; placeholder?: React.ReactNode;
  /** Keep the page's scroll from getting trapped in the demo. No click-to-enter: the app is usable straight away. */
  gate?: boolean;
}) {
  const views = given ?? DEMOS[name] ?? [];
  const [i, setI] = useState(0);
  // Phones get a "Desktop view" toggle: a framed app can't be pinch-zoomed out, so this is the zoom-out (his call, 21 Dec 2026).
  const [desktop, setDesktop] = useState(false);
  // Every tab stays mounted once loaded, and the others preload in the background shortly after the first, so
  // switching tabs is instant instead of re-booting the app (his call, 17 Dec 2026).
  const [mounted, setMounted] = useState<Set<number>>(() => new Set([0]));
  useEffect(() => { setMounted((m) => (m.has(i) ? m : new Set(m).add(i))); }, [i]);
  useEffect(() => {
    if (!boot || views.length < 2) return;
    const t = setTimeout(() => setMounted(new Set(views.map((_, k) => k))), 2500);
    return () => clearTimeout(t);
  }, [boot, views]);
  const scrolling = usePageScrolling(Boolean(gate));
  // The shield is only for a demo that slid under a resting cursor mid-scroll. Once the visitor actually moves the
  // mouse onto it, the demo owns the wheel: without this, every page-scroll tick re-armed the shield and a cursor
  // sitting on the demo kept scrolling the page. Moves with zero movement are the browser's synthetic post-scroll
  // hover updates, not the visitor, so they don't count.
  const wrap = useRef<HTMLDivElement>(null);
  const [engaged, setEngaged] = useState(false);
  useEffect(() => {
    if (!gate) return;
    const move = (e: PointerEvent) => {
      if (!e.movementX && !e.movementY) return;
      setEngaged(Boolean(wrap.current?.contains(e.target as Node)));
    };
    document.addEventListener("pointermove", move, { passive: true });
    return () => document.removeEventListener("pointermove", move);
  }, [gate]);
  if (!views.length) return null;
  return (
    <div className={`flex flex-col min-h-0 ${className}`}>
      <div className={`${views.length > 1 ? "flex" : "flex min-[600px]:hidden"} items-center gap-1 p-1.5 overflow-x-auto shrink-0`}>
        {views.length > 1 && views.map((v, k) => (
          <button key={v.label} onClick={() => setI(k)} className={`${k === i ? activeTabClass ?? "bg-black text-white" : tabClass ?? "text-neutral-500 hover:text-black"} whitespace-nowrap text-[11px] px-2.5 py-1 rounded-md transition-colors`}>{v.label}</button>
        ))}
        <button
          onClick={() => setDesktop((d) => !d)}
          aria-pressed={desktop}
          className={`${tabClass ?? "text-neutral-500"} min-[600px]:hidden ml-auto shrink-0 whitespace-nowrap text-[11px] px-2.5 py-1 rounded-md border border-black/15`}
        >{desktop ? "Phone view" : "Desktop view"}</button>
      </div>
      <div ref={wrap} className="relative flex-1 min-h-0">
        {views.map((v, k) => mounted.has(k) && (
          <div key={v.label} className="absolute inset-0" style={{ visibility: k === i ? "visible" : "hidden" }} aria-hidden={k !== i}>
            <Embed view={v} boot={boot} interactive={interactive} vw={vw} placeholder={placeholder} desktop={desktop} />
          </div>
        ))}
        {gate && scrolling && !engaged && <div aria-hidden className="absolute inset-0" />}
      </div>
    </div>
  );
}
