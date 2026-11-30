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

export function AsciiTorus({ theme, mood }: { theme: string; mood?: TorusMood }) {
  const moodRef = useRef<TorusMood>({ speed: 1, dim: 1 });
  const speed = mood?.speed ?? 1, dim = mood?.dim ?? 1;
  useEffect(() => { moodRef.current = { speed, dim }; }, [speed, dim]);
  const ref = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const canvas = ref.current!, box = wrap.current!;
    const ctx = canvas.getContext("2d")!;
    const css = getComputedStyle(box);
    const art = css.getPropertyValue("--g-art").trim() || "#ffb23f";
    const lo = parseFloat(css.getPropertyValue("--g-art-lo")) || 1;
    const weight = css.getPropertyValue("--g-art-w").trim() || "400";
    const trail = css.getPropertyValue("--g-acc").trim() || art;
    const fontFamily = getComputedStyle(document.body).getPropertyValue("--font-mono-jb").trim() || "monospace";
    let cols = 80, rows = 40;
    const CW = 7.2, CH = 13;
    const heat: number[] = [];
    const size = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = box.clientWidth * dpr; canvas.height = box.clientHeight * dpr;
      canvas.style.width = `${box.clientWidth}px`; canvas.style.height = `${box.clientHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = `${weight} 12px ${fontFamily}, monospace`;
      ctx.textBaseline = "top";
      cols = Math.max(20, Math.floor(box.clientWidth / CW));
      rows = Math.max(12, Math.floor(box.clientHeight / CH));
      heat.length = cols * rows; heat.fill(0);
    };
    size();
    const ro = new ResizeObserver(size); ro.observe(box);
    let rx = 0.6, ry = 0, vx = 0.004, vy = 0.011;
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
      if (drag) { vy = (e.clientX - drag.x) * 0.0008; vx = (e.clientY - drag.y) * 0.0008; drag = { x: e.clientX, y: e.clientY }; }
    };
    box.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    box.addEventListener("pointermove", move);
    let raf = 0;
    const R1 = 0.42, R2 = 1.0;
    const frame = () => {
      const m = moodRef.current;
      rx += vx * m.speed; ry += vy * m.speed;
      if (!drag) { vx += (0.004 - vx) * 0.02; vy += (0.011 - vy) * 0.02; }
      const cxr = Math.cos(rx), sxr = Math.sin(rx), cyr = Math.cos(ry), syr = Math.sin(ry);
      const aspect = (cols * CW) / (rows * CH);
      ctx.clearRect(0, 0, cols * CW + CW, rows * CH + CH);
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const h = heat[j * cols + i];
          if (h > 0.05) {
            heat[j * cols + i] = h * 0.9;
            ctx.globalAlpha = Math.min(1, h + 0.2); ctx.fillStyle = trail;
            ctx.fillText(NOISE[(Math.random() * NOISE.length) | 0], i * CW, j * CH);
            continue;
          }
          const u = ((i + 0.5) / cols * 2 - 1) * aspect * 0.78;
          const v = -((j + 0.5) / rows * 2 - 1) * 0.78;
          const len = Math.hypot(u, v, 1.6);
          const dx = u / len, dy = v / len, dz = 1.6 / len;
          let t = 0, hit = false, px = 0, py = 0, pz = 0;
          for (let k = 0; k < 28; k++) {
            px = dx * t; py = dy * t; pz = -3.2 + dz * t;
            let y1 = py * cxr - pz * sxr, z1 = py * sxr + pz * cxr;
            const x2 = px * cyr + z1 * syr; z1 = -px * syr + z1 * cyr;
            const q = Math.hypot(x2, y1) - R2;
            const d = Math.hypot(q, z1) - R1;
            if (d < 0.01) { hit = true; px = x2; py = y1; pz = z1; break; }
            t += d;
            if (t > 6) break;
          }
          if (!hit) continue;
          const k2 = Math.hypot(px, py);
          let nx = px - (px / k2) * R2, ny = py - (py / k2) * R2, nz = pz;
          const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
          const nx1 = nx * cyr - nz * syr, nz1 = nx * syr + nz * cyr;
          const ny2 = ny * cxr + nz1 * sxr, nz2 = -ny * sxr + nz1 * cxr;
          const L = Math.max(0, nx1 * -0.5 + ny2 * 0.6 + nz2 * -0.62);
          ctx.globalAlpha = (lo + (1 - lo) * Math.min(1, L * 1.15)) * m.dim;
          ctx.fillStyle = art;
          ctx.fillText(RAMP[Math.min(RAMP.length - 1, 1 + Math.floor(L * (RAMP.length - 1)))], i * CW, j * CH);
        }
      }
      ctx.globalAlpha = 1;
      if (!reduced) raf = requestAnimationFrame(frame);
    };
    frame();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); box.removeEventListener("pointerdown", down); window.removeEventListener("pointerup", up); box.removeEventListener("pointermove", move); };
  }, [reduced, theme]);
  return (
    <div ref={wrap} className="absolute inset-0 overflow-hidden cursor-grab active:cursor-grabbing touch-none select-none" aria-hidden>
      <canvas ref={ref} className="block" />
    </div>
  );
}
