"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { X, Github, Linkedin, Mail, Check } from "lucide-react";
import { DemoTabs } from "./demo";
import { EMAIL_B64, projects as base, taglines, type Project } from "@/data";

// Lab copy of the project list. Same source as the live site, with the crawl
// figures brought up to date (the 7-day cleanup took open roles to ~180k).
export type LabProject = Project & { tagline: string; year: string };
const YEAR: Record<string, string> = { Understudy: "2026", Tarrow: "2026", Deck: "2026", Otto: "2026", SoundSense: "2026", Watcher: "2026", Daily: "2026" };
export const projects: LabProject[] = base.map((p) => ({
  ...p,
  bullets: p.bullets.map((b) => b.replace("390,000+ roles across 20,000+", "180,000+ open roles across 22,000+")),
  tagline: taglines[p.name] ?? p.bullets[0],
  year: YEAR[p.name] ?? "2026",
}));
export const hasDemo = (p: Project) => Boolean(p.demos || p.image);

export const LINKS = {
  github: "https://github.com/Keugene11",
  linkedin: "https://www.linkedin.com/in/keugene-lee-286246268/",
};

/** Email that only exists in the DOM after a click (same trick as EmailReveal). */
export function useEmail() {
  const [email, setEmail] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const reveal = async () => {
    const a = email ?? atob(EMAIL_B64);
    setEmail(a);
    try {
      await navigator.clipboard.writeText(a);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };
  return { email, copied, reveal };
}

export function Socials({ className = "", size = 18 }: { className?: string; size?: number }) {
  const { email, copied, reveal } = useEmail();
  return (
    <div className={`flex items-center gap-4 ${className}`}>
      <button onClick={reveal} className="flex items-center gap-1.5 opacity-70 hover:opacity-100 transition-opacity" aria-label="Show email">
        <Mail size={size} strokeWidth={1.5} />
        {email && <span className="text-[13px]">{email}</span>}
        {copied && <Check size={13} />}
      </button>
      <a href={LINKS.github} target="_blank" rel="noopener noreferrer" className="opacity-70 hover:opacity-100 transition-opacity" aria-label="GitHub"><Github size={size} strokeWidth={1.5} /></a>
      <a href={LINKS.linkedin} target="_blank" rel="noopener noreferrer" className="opacity-70 hover:opacity-100 transition-opacity" aria-label="LinkedIn"><Linkedin size={size} strokeWidth={1.5} /></a>
    </div>
  );
}

/** Live demo in a sheet over the page, so dark designs don't have to restyle the light embeds. */
export function DemoModal({ project, onClose }: { project: LabProject | null; onClose: () => void }) {
  useEffect(() => {
    if (!project) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = prev; };
  }, [project, onClose]);
  if (!project) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm lab-fade" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="lab-sheet relative w-full sm:w-[min(960px,94vw)] max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-[#fafafa] text-[#1a1a1a] p-4 sm:p-6 shadow-2xl"
        style={{ fontFamily: "var(--font-dm-sans), system-ui, sans-serif" }}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-[22px] font-semibold tracking-tight">{project.name}</h3>
            <p className="text-[14px] text-[#555] mt-1">{project.tagline}</p>
          </div>
          <button onClick={onClose} className="shrink-0 rounded-full p-2 hover:bg-black/5" aria-label="Close"><X size={18} /></button>
        </div>
        <div className="mt-4 h-[min(68vh,620px)] rounded-xl overflow-clip border border-black/10">
          <DemoTabs name={project.name} className="h-full" />
        </div>
      </div>
    </div>
  );
}

const VERSIONS = [
  ["/lab/1", "Signal"],
  ["/lab/2", "Shell"],
  ["/lab/3", "Kinetic"],
  ["/lab/4", "OS"],
  ["/lab/5", "Board"],
  ["/lab/6", "Dither"],
  ["/lab/7", "Glyph"],
  ["/lab/8", "Kinetic v1"],
  ["/lab/9", "Aurora"],
  ["/lab/10", "Canvas"],
  ["/lab/11", "Fluid"],
  ["/lab/12", "Braille"],
  ["/lab/13", "Teletext"],
  ["/lab/14", "BBS"],
  ["/lab/15", "Flyover"],
];

/** Hop between the five versions. Review aid only. */
export function LabNav() {
  const path = usePathname();
  return (
    <nav
      className="fixed left-1/2 -translate-x-1/2 z-[90] flex gap-1 rounded-full bg-black/80 text-white p-1 text-[11px] backdrop-blur-md max-w-[94vw] overflow-x-auto shadow-lg ring-1 ring-white/10"
      style={{ bottom: "calc(12px + env(safe-area-inset-bottom, 0px))", fontFamily: "var(--font-dm-sans), sans-serif" }}
    >
      <Link href="/lab" className="px-3 py-1.5 rounded-full whitespace-nowrap hover:bg-white/15">All</Link>
      {VERSIONS.map(([h, l], i) => (
        <Link key={h} href={h} className={`px-3 py-1.5 rounded-full whitespace-nowrap transition-colors ${path === h ? "bg-white text-black" : "hover:bg-white/15"}`}>
          {i + 1} · {l}
        </Link>
      ))}
    </nav>
  );
}

/** True when some element between `el` and the page could still scroll in the wheel's direction. */
function innerScrolls(el: Element | null, dy: number) {
  for (; el && el !== document.documentElement && el !== document.body; el = el.parentElement) {
    const o = getComputedStyle(el).overflowY;
    if ((o === "auto" || o === "scroll") && el.scrollHeight > el.clientHeight + 1) {
      if (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true;
    }
  }
  return false;
}

/**
 * Lenis-style smooth wheel for the long scrolling pages. Mouse wheels jump
 * ~100px per notch; this eases the page toward the summed target instead.
 * Trackpads (small, already-smooth deltas), ctrl-zoom, inner scrollers and
 * reduced motion all keep native scrolling.
 */
export function useSmoothScroll() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let target = scrollY, raf = 0, running = false;
    const max = () => document.documentElement.scrollHeight - innerHeight;
    const jump = (y: number) => scrollTo({ top: y, behavior: "instant" });
    // Track our own position: scrollY snaps to device pixels under display
    // scaling, so comparing against it can leave the loop chasing a target it
    // can never land on (which pins the page in place).
    let pos = 0;
    const step = () => {
      const d = target - pos;
      if (Math.abs(d) < 1) { jump(target); running = false; return; }
      pos += d * 0.14;
      jump(pos);
      raf = requestAnimationFrame(step);
    };
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const dy = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaY;
      const notch = e.deltaMode !== 0 || Math.abs(dy) >= 50;
      if (!notch || innerScrolls(e.target as Element, dy)) { target = scrollY; return; }
      e.preventDefault();
      if (!running) target = scrollY;
      target = Math.max(0, Math.min(max(), target + dy));
      if (!running) { running = true; pos = scrollY; raf = requestAnimationFrame(step); }
    };
    // Keys, anchors, scrollbar drags: drop any glide and follow the real position.
    const sync = () => { if (!running) target = scrollY; };
    const stop = () => { cancelAnimationFrame(raf); running = false; target = scrollY; };
    addEventListener("wheel", wheel, { passive: false });
    addEventListener("scroll", sync, { passive: true });
    addEventListener("keydown", stop);
    addEventListener("pointerdown", stop);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("wheel", wheel); removeEventListener("scroll", sync);
      removeEventListener("keydown", stop); removeEventListener("pointerdown", stop);
    };
  }, []);
}

export function useReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => {
    const m = matchMedia("(prefers-reduced-motion: reduce)");
    setR(m.matches);
    const f = () => setR(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return r;
}
