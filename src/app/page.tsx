"use client";

import { useEffect, useState } from "react";
import "./lab/lab.css";
import { GlyphSite } from "./lab/_ui/glyph-site";
import { CleanCard } from "./lab/_ui/contact-kit";
import { CalTiles } from "./lab/_ui/cal-tiles";
import { FEEL_DEFAULT, type TorusFeel } from "./lab/_ui/glyph-kit";

/**
 * keugenelee.com: the Glyph design (design lab #7) with the live status + message card from Watcher
 * and the screen-time calendar tiles. Built and picked in /lab/contact and /lab/days (30 Nov 2026).
 *
 * Torus tuning (1 Dec): ?t=1..10 swaps in one of the feels below and shows a picker bar. Without ?t the site is unchanged.
 */
const B = FEEL_DEFAULT;
const FEELS: { name: string; feel: TorusFeel }[] = [
  { name: "live now: original, 20% slower", feel: B },
  { name: "the very first one, exact", feel: { ...B, spin: 1 } },
  { name: "first one, grab-and-turn drag", feel: { ...B, spin: 1, grab: true, sens: 0.008 } },
  { name: "slow drift, grab-and-turn", feel: { ...B, spin: 0.55, grab: true, sens: 0.008, ease: 0.015 } },
  { name: "grab-and-turn, long glide after a flick", feel: { ...B, spin: 0.8, grab: true, sens: 0.01, ease: 0.006 } },
  { name: "grab-and-turn, snaps back fast", feel: { ...B, spin: 0.8, grab: true, sens: 0.008, ease: 0.06 } },
  { name: "soft drag (half strength), slow", feel: { ...B, spin: 0.6, sens: 0.0004, ease: 0.03 } },
  { name: "lively: 1.4x spin, strong drag", feel: { ...B, spin: 1.4, sens: 0.0014 } },
  { name: "first lab torus: bigger, original speed", feel: { ...B, spin: 1, zoom: 0.95 } },
  { name: "same speed on every screen (60fps-locked), grab", feel: { ...B, spin: 0.8, grab: true, sens: 0.008, time: true } },
];

export default function Home() {
  const [t, setT] = useState(0);
  useEffect(() => { const n = Number(new URLSearchParams(location.search).get("t")); if (n >= 1 && n <= FEELS.length) setT(n); }, []);
  const pick = (n: number) => { setT(n); history.replaceState(null, "", `?t=${n}`); };
  return (
    <>
      <GlyphSite key={t} v={{ contact: (l) => <CleanCard live={l} />, live: (l) => <CalTiles live={l} />, feel: t ? FEELS[t - 1].feel : undefined }} />
      {t > 0 && (
        <div className="fixed left-1/2 -translate-x-1/2 z-[300] flex flex-wrap items-center justify-center gap-1 rounded-xl bg-black/85 text-white px-3 py-2 text-[12px] max-w-[calc(100vw-32px)]" style={{ bottom: "calc(16px + env(safe-area-inset-bottom, 0px))", fontFamily: "ui-monospace, monospace" }}>
          {FEELS.map((f, i) => (
            <button key={i} onClick={() => pick(i + 1)} title={f.name} className={`w-7 h-7 rounded-md ${t === i + 1 ? "bg-amber-400 text-black font-bold" : "bg-white/10 hover:bg-white/25"}`}>{i + 1}</button>
          ))}
          <span className="ml-2 opacity-80">{t}. {FEELS[t - 1].name}</span>
        </div>
      )}
    </>
  );
}
