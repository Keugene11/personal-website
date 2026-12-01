"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "./shared";

/* The Glyph design's shared pieces: theme tokens and the ASCII torus. Used by /lab/7 and /lab/watcher. */

export const AMBER = "var(--g-acc)";
// Both palettes as variables, so every class above reads the same tokens in either theme.
export const THEMES = {
  dark: { "--g-bg": "#0b0a08", "--g-fg": "#e9dcc2", "--g-mut": "#8a7a5c", "--g-line": "#3a2f1d", "--g-acc": "#ffb23f", "--g-dim": "#5c513e", "--g-dep": "#c9a96b", "--g-crt": "0.07", "--g-art": "#ffb23f", "--g-art-lo": "0.55", "--g-art-w": "500", "--g-scan": "rgba(255,178,63,0.05)", "--g-glow": "0 0 70px -24px #ffb23f" },
  // Light is ink on paper, not a faded dark theme: deep ink, a saturated rust accent, and the torus drawn bold.
  light: { "--g-bg": "#f3ecdf", "--g-fg": "#1a140c", "--g-mut": "#5f4b2c", "--g-line": "#c9b58f", "--g-acc": "#c2410c", "--g-dim": "#86714d", "--g-dep": "#9a3412", "--g-crt": "0.06", "--g-art": "#7c2306", "--g-art-lo": "0.22", "--g-art-w": "800", "--g-scan": "rgba(194,65,12,0.10)", "--g-glow": "0 14px 40px -18px rgba(120,60,10,0.45)" },
} as const;
export type Theme = keyof typeof THEMES;
export const RAMP = " .,:;-=+*cxoO#%@";
export const NOISE = "!<>-_\\/[]{}=+*^?#________";

/**
 * Raymarched torus rendered into a character grid on a canvas. Each cell marches
 * one ray; the diffuse term picks a glyph from RAMP and a shade, so the lit side is
 * dense and strong and the far side fades. Shades come from the theme's --g-art /
 * --g-art-lo / --g-art-w, re-read when the theme flips. Cursor drags the rotation
 * and leaves a trail of random glyphs that fades out.
 */
/** How lively the torus is: `speed` scales its spin, `dim` its ink (1 = normal). Read every frame, so changing it never restarts the canvas. */
export type TorusMood = { speed: number; dim: number };

/**
 * The original torus from the first Glyph build (29 Nov): plain text in a <pre>, one amber color, smaller.
 * `theme` and `mood` are accepted for compatibility; mood still speeds up / slows down the spin.
 */
/** Feel knobs (torus tuning, 1 Dec). spin: x the original base speed · sens: drag strength · ease: how fast it settles back
 * after a drag · grab: torus follows the cursor (vs. drag sets a spin speed) · time: same speed on any refresh rate · zoom: 1.25 normal, lower = bigger. */
export type TorusFeel = { spin: number; sens: number; ease: number; grab: boolean; time: boolean; zoom: number };
export const FEEL_DEFAULT: TorusFeel = { spin: 0.6, sens: 0.0008, ease: 0.02, grab: false, time: false, zoom: 1.25 };

export function AsciiTorus({ mood, feel = FEEL_DEFAULT }: { theme?: string; mood?: TorusMood; feel?: TorusFeel }) {
  const feelRef = useRef(feel); feelRef.current = feel;
  const moodRef = useRef<TorusMood>({ speed: 1, dim: 1 });
  const speed = mood?.speed ?? 1, dim = mood?.dim ?? 1;
  useEffect(() => { moodRef.current = { speed, dim }; }, [speed, dim]);
  const ref = useRef<HTMLPreElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const pre = ref.current!, box = wrap.current!;
    let cols = 80, rows = 40;
    const CW = 7.2, CH = 13; // must match the font metrics below
    const heat: number[] = [];
    const size = () => {
      cols = Math.max(20, Math.floor(box.clientWidth / CW));
      rows = Math.max(12, Math.floor(box.clientHeight / CH));
      heat.length = cols * rows; heat.fill(0);
    };
    size();
    const ro = new ResizeObserver(size); ro.observe(box);
    const f0 = feelRef.current;
    let rx = 0.6, ry = 0, vx = 0.004 * f0.spin, vy = 0.011 * f0.spin, last = 0;
    let drag: { x: number; y: number } | null = null;
    const down = (e: PointerEvent) => { drag = { x: e.clientX, y: e.clientY }; };
    const up = () => { drag = null; };
    const move = (e: PointerEvent) => {
      const r = box.getBoundingClientRect();
      const cx = Math.floor((e.clientX - r.left) / CW), cy = Math.floor((e.clientY - r.top) / CH);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) {
        const x = cx + dx, y = cy + dy;
        if (x >= 0 && y >= 0 && x < cols && y < rows) heat[y * cols + x] = 1;
      }
      if (drag) {
        const f = feelRef.current, ddx = (e.clientX - drag.x) * f.sens, ddy = (e.clientY - drag.y) * f.sens;
        if (f.grab) { ry += ddx; rx += ddy; vy = vy * 0.5 + ddx * 0.5; vx = vx * 0.5 + ddy * 0.5; } else { vy = ddx; vx = ddy; }
        drag = { x: e.clientX, y: e.clientY };
      }
    };
    box.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    box.addEventListener("pointermove", move);
    let raf = 0;
    const R1 = 0.42, R2 = 1.0;
    const frame = (now = 0) => {
      const m = moodRef.current, f = feelRef.current;
      const k = f.time && last && now ? Math.min(3, (now - last) / 16.67) : 1; last = now;
      if (!(drag && f.grab)) { rx += vx * m.speed * k; ry += vy * m.speed * k; }
      if (!drag) { const e = 1 - Math.pow(1 - f.ease, k); vx += (0.004 * f.spin - vx) * e; vy += (0.011 * f.spin - vy) * e; }
      const cxr = Math.cos(rx), sxr = Math.sin(rx), cyr = Math.cos(ry), syr = Math.sin(ry);
      const aspect = (cols * CW) / (rows * CH);
      let s = "";
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const h = heat[j * cols + i];
          if (h > 0.05) { heat[j * cols + i] = h * 0.9; s += NOISE[(Math.random() * NOISE.length) | 0]; continue; }
          // ray from camera at z=-3.2
          const u = ((i + 0.5) / cols * 2 - 1) * aspect * f.zoom;
          const v = -((j + 0.5) / rows * 2 - 1) * f.zoom;
          let ox = 0, oy = 0, oz = -3.2;
          const len = Math.hypot(u, v, 1.6);
          const dx = u / len, dy = v / len, dz = 1.6 / len;
          let t = 0, hit = false, px = 0, py = 0, pz = 0;
          for (let k = 0; k < 28; k++) {
            px = ox + dx * t; py = oy + dy * t; pz = oz + dz * t;
            // rotate point into torus space
            let y1 = py * cxr - pz * sxr, z1 = py * sxr + pz * cxr;
            const x2 = px * cyr + z1 * syr; z1 = -px * syr + z1 * cyr;
            const q = Math.hypot(x2, y1) - R2;
            const d = Math.hypot(q, z1) - R1;
            if (d < 0.01) { hit = true; px = x2; py = y1; pz = z1; break; }
            t += d;
            if (t > 6) break;
          }
          if (!hit) { s += " "; continue; }
          // normal of torus in its own space
          const k2 = Math.hypot(px, py);
          const cx = (px / k2) * R2, cy = (py / k2) * R2;
          let nx = px - cx, ny = py - cy, nz = pz;
          const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
          // rotate normal back to view space (inverse rotation)
          const nx1 = nx * cyr - nz * syr, nz1 = nx * syr + nz * cyr;
          const ny2 = ny * cxr + nz1 * sxr, nz2 = -ny * sxr + nz1 * cxr;
          const L = Math.max(0, nx1 * -0.5 + ny2 * 0.6 + nz2 * -0.62);
          s += RAMP[Math.min(RAMP.length - 1, 1 + Math.floor(L * (RAMP.length - 1)))];
        }
        s += "\n";
      }
      pre.textContent = s;
      if (!reduced) raf = requestAnimationFrame(frame);
    };
    frame(0);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); box.removeEventListener("pointerdown", down); window.removeEventListener("pointerup", up); box.removeEventListener("pointermove", move); };
  }, [reduced]);
  return (
    <div ref={wrap} className="absolute inset-0 overflow-hidden cursor-grab active:cursor-grabbing touch-none select-none" aria-hidden>
      <pre ref={ref} className="m-0 text-[12px] leading-[13px] tracking-[0] whitespace-pre" style={{ color: "var(--g-acc)", opacity: dim, fontFamily: "var(--font-mono-jb), monospace", letterSpacing: 0 }} />
    </div>
  );
}
