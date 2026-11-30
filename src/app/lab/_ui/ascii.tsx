"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "./shared";

const NOISE = "!<>-_\/[]{}=+*^?#________";
const RAMP = " .,:;-=+*cxoO#%@";

/**
 * Raymarched torus rendered into a character grid. Each cell marches one ray,
 * the diffuse term picks a glyph from RAMP. Cursor drags the rotation and leaves
 * a trail of random glyphs that fades out.
 */
export function AsciiTorus({ color = "#ffb23f", fontSize = 12 }: { color?: string; fontSize?: number }) {
  const ref = useRef<HTMLPreElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const pre = ref.current!, box = wrap.current!;
    let cols = 80, rows = 40;
    const CW = fontSize * 0.6, CH = fontSize * 1.08; // must match the font metrics below
    const heat: number[] = [];
    const size = () => {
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
      rx += vx; ry += vy;
      if (!drag) { vx += (0.004 - vx) * 0.02; vy += (0.011 - vy) * 0.02; }
      const cxr = Math.cos(rx), sxr = Math.sin(rx), cyr = Math.cos(ry), syr = Math.sin(ry);
      const aspect = (cols * CW) / (rows * CH);
      let s = "";
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const h = heat[j * cols + i];
          if (h > 0.05) { heat[j * cols + i] = h * 0.9; s += NOISE[(Math.random() * NOISE.length) | 0]; continue; }
          // ray from camera at z=-3.2
          const u = ((i + 0.5) / cols * 2 - 1) * aspect * 0.78;
          const v = -((j + 0.5) / rows * 2 - 1) * 0.78;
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
    frame();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); box.removeEventListener("pointerdown", down); window.removeEventListener("pointerup", up); box.removeEventListener("pointermove", move); };
  }, [reduced]);
  return (
    <div ref={wrap} className="absolute inset-0 overflow-hidden cursor-grab active:cursor-grabbing touch-none select-none" aria-hidden>
      <pre ref={ref} className="m-0 whitespace-pre" style={{ color, fontSize, lineHeight: `${fontSize * 1.08}px`, fontFamily: "var(--font-mono-jb), monospace", letterSpacing: 0 }} />
    </div>
  );
}

