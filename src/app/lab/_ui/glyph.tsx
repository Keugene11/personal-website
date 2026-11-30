"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "./shared";

export const NOISE = "!<>-_\\/[]{}=+*^?#________";
export const MONO = "var(--font-mono-jb), ui-monospace, monospace";

/** Text that decrypts from random glyphs, left to right. Re-runs when `run` changes. */
export function useScramble(text: string, run: number, speed = 1) {
  const [out, setOut] = useState(text);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) { setOut(text); return; }
    let f = 0, raf = 0;
    const total = (text.length * 2.2) / speed + 10;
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

export function Scramble({ text, className, style, speed }: { text: string; className?: string; style?: React.CSSProperties; speed?: number }) {
  const [run, setRun] = useState(0);
  const out = useScramble(text, run, speed);
  return <span className={className} style={style} onMouseEnter={() => setRun((r) => r + 1)} aria-label={text}>{out}</span>;
}

export function useClock(tz = "America/New_York") {
  const [t, setT] = useState("");
  useEffect(() => {
    const f = () => setT(new Date().toLocaleTimeString("en-GB", { timeZone: tz, hour12: false }));
    f(); const id = setInterval(f, 1000); return () => clearInterval(id);
  }, [tz]);
  return t;
}

/**
 * A wall of glyphs over a demo that falls away column by column when `go`
 * flips true, uncovering the live app underneath. Pointer-transparent.
 */
export function GlyphReveal({ go, color = "#ffb23f", bg = "#0b0a08", cell = 14 }: { go: boolean; color?: string; bg?: string; cell?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [gone, setGone] = useState(false);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (gone) return;
    const c = ref.current!, ctx = c.getContext("2d")!;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const W = c.clientWidth, H = c.clientHeight;
    c.width = W * dpr; c.height = H * dpr; ctx.scale(dpr, dpr);
    const cols = Math.ceil(W / (cell * 0.62)), rows = Math.ceil(H / cell);
    const cw = W / cols;
    // each column gets its own fall start + speed so the wall crumbles unevenly
    const start = Array.from({ length: cols }, () => Math.random() * 28);
    const speed = Array.from({ length: cols }, () => 0.6 + Math.random() * 1.4);
    let f = 0, raf = 0;
    ctx.font = `${cell}px ${getComputedStyle(c).fontFamily}`;
    ctx.textBaseline = "top";
    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      let alive = 0;
      for (let x = 0; x < cols; x++) {
        const fall = go ? Math.max(0, (f - start[x]) * speed[x]) : 0;
        const cut = Math.floor(fall); // rows already gone from the top
        if (cut >= rows + 6) continue;
        alive++;
        ctx.fillStyle = bg;
        ctx.fillRect(x * cw, Math.max(0, cut - 1) * cell, cw + 1, H);
        for (let y = Math.max(0, cut - 6); y < rows; y++) {
          const edge = y - cut;
          if (edge < 0) {
            // falling sparks just above the break
            if (Math.random() < 0.35) { ctx.fillStyle = color; ctx.globalAlpha = 0.5; ctx.fillText(NOISE[(Math.random() * NOISE.length) | 0], x * cw, (y + fall * 0.15) * cell); ctx.globalAlpha = 1; }
            continue;
          }
          ctx.fillStyle = edge < 2 ? "#fff" : color;
          ctx.globalAlpha = edge < 2 ? 1 : 0.18 + 0.5 * Math.random() * (edge < 8 ? 1 : 0.4);
          ctx.fillText(NOISE[(Math.random() * NOISE.length) | 0], x * cw, y * cell);
        }
        ctx.globalAlpha = 1;
      }
      f++;
      if (go && alive === 0) { setGone(true); return; }
      raf = requestAnimationFrame(draw);
    };
    if (reduced) { if (go) setGone(true); else { ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); } return; }
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [go, gone, color, bg, cell, reduced]);
  if (gone) return null;
  return <canvas ref={ref} aria-hidden className="absolute inset-0 w-full h-full pointer-events-none z-10" style={{ fontFamily: MONO }} />;
}

/** Latches true once the element is at least `t` visible. */
export function useSeen<T extends HTMLElement>(t = 0.35) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setSeen(true); io.disconnect(); } }, { threshold: t });
    io.observe(el);
    return () => io.disconnect();
  }, [seen, t]);
  return [ref, seen] as const;
}
