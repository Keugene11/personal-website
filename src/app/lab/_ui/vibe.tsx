"use client";

import { useEffect, useState } from "react";
import { ago, hrs, type Live } from "./live";
import { sessions } from "./status-kit";

/**
 * What I'm up to, said like a person: "locked in", "reading the scaling laws paper",
 * "modeling amazon", "off the clock · playing cs2", "offline".
 */

export type VibeKind = "flow" | "build" | "read" | "model" | "grind" | "talk" | "browse" | "play" | "break" | "away" | "off";
export type Vibe = { kind: VibeKind; head: string; sub: string; on: boolean; dot: string; emoji: string; dur: string | null; start: number | null; game: string | null; subject: string | null };

const GAME_NAMES: Record<string, string> = { cs2: "CS2", csgo: "CS:GO", rdr2: "Red Dead 2", valorant: "Valorant", "valorant-win64-shipping": "Valorant", tft: "TFT", "league of legends": "League", dota2: "Dota 2", minecraft: "Minecraft", fortniteclient: "Fortnite", "fortniteclient-win64-shipping": "Fortnite", r5apex: "Apex", overwatch: "Overwatch", eldenring: "Elden Ring", gta5: "GTA V", chess: "chess", robloxplayerbeta: "Roblox", robloxplayer: "Roblox", roblox: "Roblox", "riotclientservices": "a Riot game", "league of legends.exe": "League" };
/** Watcher reports the process name ("RobloxPlayerBeta"); show the game's real name, never the exe. */
export const gameName = (g: string) => {
  const k = g.toLowerCase().replace(/\.exe$/, "").trim();
  return GAME_NAMES[k] ?? GAME_NAMES[k.replace(/(-win64-shipping|playerbeta|player|launcher|client|beta|_x64|64)$/g, "")] ?? k.replace(/(-win64-shipping|playerbeta|beta|_x64)$/g, "");
};

const MODEL = /\b(model|modeling|modelling|valuation|dcf|10-q|10-k|earnings|balance sheet|income statement|cash flow|comps|s-1)\b/i;
const pick = (xs: string[]) => xs[Math.floor(Date.now() / 3.6e6) % xs.length]; // changes hourly, stable within the hour
/**
 * Watcher's line is written for me, not visitors ("reading situational awareness letter 5 with an ai assistant,
 * pages 137-139"). Keep just the gist: first clause, no tools/page numbers/app names, at most 6 words.
 */
const TRAIL = new Set(["a", "an", "the", "and", "or", "of", "to", "for", "with", "on", "in", "at", "by", "from", "about", "into", "via", "his", "her", "my", "their", "its", "this", "that", "some", "while", "then"]);
const PREP = new Set(["on", "about", "of", "for", "to", "in", "with", "from", "into", "at", "by", "and"]);
/** Watcher's model sometimes answers with a refusal ("i can't turn this note into a status line…") instead of a line. */
const META = /^\s*(i|i'm|i'd|i'll|sorry|unfortunately|here's|here is)\b|\b(i can'?t|i cannot|i'?m (not able|unable)|i won'?t|status line|this note|the note|as written)\b/i;
export function gist(line: string): string {
  if (META.test(line)) return "";
  // first clause, and only the first activity ("reading X and debugging Y" -> "reading X")
  let s = line.split(/[,;:(—|]| - |\s+(?:and|while|then|plus|&)\s+(?=\w+ing\b)/i)[0];
  s = s
    .replace(/\b(with|using|via|in|through)\s+(an?\s+|the\s+)?(ai|claude|chatgpt|gpt|llm|copilot|cursor|chrome|vs ?code|assistant)\b.*$/i, "")
    .replace(/\b(on\s+)?(pages?|pp?\.?|ch(apter)?\.?|section)\s*\d[\d\s\-–]*.*$/i, "")
    .trim();
  const all = s.split(/\s+/).filter(Boolean);
  let w = all.slice(0, 6);
  // Cut short? End at a phrase boundary ("essay on ai's" -> "essay"), never mid-phrase.
  if (all.length > 6) {
    const k = w.findLastIndex((x, i) => i >= 2 && PREP.has(x.toLowerCase()));
    if (k > 0) w = w.slice(0, k);
  }
  while (w.length > 2 && (TRAIL.has(w[w.length - 1].toLowerCase()) || /'s$/i.test(w[w.length - 1]) && all.length > w.length)) w.pop();
  return w.join(" ");
}
const nyHour = () => Number(new Date().toLocaleTimeString("en-GB", { timeZone: "America/New_York", hour12: false }).slice(0, 2));

export function vibeOf(live: Live | null): Vibe | null {
  const v = vibeCore(live);
  if (!v || !live) return null;
  const n = live.now, now = Date.now() / 1000;
  const sess = sessions(live), cur = sess[sess.length - 1];
  const start = v.on ? (cur && now - cur.e < 1200 ? cur.s : (n.since ?? now) - 300) : null;
  return { ...v, start, game: n.game ?? null, subject: v.on ? (n.subject ?? null) : null };
}

function vibeCore(live: Live | null): Omit<Vibe, "start" | "game" | "subject"> | null {
  if (!live) return null;
  const n = live.now as Live["now"] & { personal?: boolean; game?: string | null; focus?: number | null };
  const now = Date.now() / 1000;
  const sess = sessions(live), cur = sess[sess.length - 1];
  const dur = cur && now - cur.e < 1200 ? hrs(Math.max(60, Math.round(now - cur.s))) : null;
  const G = "#3fb950", Y = "#d29922", D = "var(--g-dim)";
  if (!n.online) {
    const t = n.seen ?? n.since, h = nyHour();
    return { kind: "off", on: false, dot: D, emoji: "💤", dur: null, head: h >= 1 && h < 10 ? "asleep" : "offline", sub: t ? `last online ${ago(t)}` : "offline" };
  }
  if (n.game) return { kind: "play", on: true, dot: Y, emoji: "🎮", dur, head: "off the clock", sub: `playing ${gameName(n.game)}${dur ? ` for ${dur}` : ""}` };
  if (n.personal) return { kind: "break", on: true, dot: Y, emoji: "🍿", dur, head: "on a break", sub: "back in a bit" };
  if (n.idle || !n.category) return { kind: "away", on: false, dot: Y, emoji: "🚶", dur: null, head: "away", sub: `stepped away · last active ${ago(n.since ?? n.seen ?? now)}` };
  const line = gist(n.line ?? ""), f = n.focus ?? 0, proj = n.project;
  const durS = dur ? ` · for ${dur}` : "";
  switch (n.category) {
    case "coding":
      return f >= 6
        ? { kind: "flow", on: true, dot: G, emoji: "🔒", dur, head: pick(["locked in", "in flow state", "in the zone", "cooking"]), sub: `${line || `building ${proj ?? "something"}`}${durS}` }
        : { kind: "build", on: true, dot: G, emoji: "🛠️", dur, head: pick(["building", "shipping", "tinkering"]), sub: `${line || `working on ${proj ?? "a project"}`}${durS}` };
    case "learning":
      return MODEL.test(line)
        ? { kind: "model", on: true, dot: G, emoji: "📈", dur, head: pick(["modeling stocks", "in a spreadsheet", "doing the math"]), sub: `${line}${durS}` }
        : { kind: "read", on: true, dot: G, emoji: "📖", dur, head: "reading", sub: `${line.replace(/^reading\s+/i, "") || "something long"}${durS}` };
    case "job_hunting": return { kind: "grind", on: true, dot: G, emoji: "📨", dur, head: "on the grind", sub: `sending things out${durS}` };
    case "communication": return { kind: "talk", on: true, dot: G, emoji: "💬", dur, head: "in the dms", sub: `answering messages${durS} · good time to send one` };
    case "browsing": return { kind: "browse", on: true, dot: Y, emoji: "🧭", dur, head: "researching", sub: `${line || "poking around the internet"}${durS}` };
    default: return { kind: "build", on: true, dot: G, emoji: "⚡", dur, head: "working", sub: `${line || "at the desk"}${durS}` };
  }
}

/** Re-render every 30s so durations and "x ago" keep moving. */
export function useVibe(live: Live | null) {
  const [, t] = useState(0);
  useEffect(() => { const id = setInterval(() => t((x) => x + 1), 30000); return () => clearInterval(id); }, []);
  return vibeOf(live);
}
