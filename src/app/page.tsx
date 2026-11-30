"use client";

import "./lab/lab.css";
import { GlyphSite } from "./lab/_ui/glyph-site";
import { CleanCard } from "./lab/_ui/contact-kit";
import { CalTiles } from "./lab/_ui/cal-tiles";

/**
 * keugenelee.com: the Glyph design (design lab #7) with the live status + message card from Watcher
 * and the screen-time calendar tiles. Built and picked in /lab/contact and /lab/days (30 Nov 2026).
 */
export default function Home() {
  return <GlyphSite v={{ contact: (l) => <CleanCard live={l} />, live: (l) => <CalTiles live={l} /> }} />;
}
