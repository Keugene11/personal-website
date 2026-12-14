"use client";

import { useSyncExternalStore } from "react";

/**
 * Shared state for the home page's demos, so the debug menu can read and drive what each project row does.
 * boot: the demo is mounted (parked off-screen or open). open: it is on screen. ready: its app finished
 * loading (iframe load, or mounted for the in-page replicas). nonce: bumped to force a cold reload.
 */
export type DemoState = { boot: boolean; open: boolean; ready: boolean; bootAt?: number; readyAt?: number; nonce: number };
type S = { demos: Record<string, DemoState>; locked: boolean };

let state: S = { demos: {}, locked: false };
const subs = new Set<() => void>();

const blank: DemoState = { boot: false, open: false, ready: false, nonce: 0 };
export function demo(name: string): DemoState {
  return state.demos[name] ?? blank;
}

export function setDemo(name: string, patch: Partial<DemoState>) {
  const cur = demo(name);
  const next = { ...cur, ...patch };
  if (patch.boot && !cur.boot) next.bootAt = performance.now();
  if (patch.ready && !cur.ready) next.readyAt = performance.now();
  if (patch.nonce !== undefined && patch.nonce !== cur.nonce) { next.ready = false; next.readyAt = undefined; next.bootAt = performance.now(); }
  state = { ...state, demos: { ...state.demos, [name]: next } };
  subs.forEach((f) => f());
}

export function setLocked(locked: boolean) {
  if (state.locked === locked) return;
  state = { ...state, locked };
  subs.forEach((f) => f());
}

const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const get = () => state;
const server: S = { demos: {}, locked: false };
export function useStore() {
  return useSyncExternalStore(subscribe, get, () => server);
}

export const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** URL switches, read once on load: ?debug=1, ?open=<project-slug>, ?preload=0 (cold) | all (boot everything now). */
export function params() {
  if (typeof window === "undefined") return { debug: false, open: null as string | null, preload: "stagger" };
  const q = new URLSearchParams(location.search);
  return { debug: q.get("debug") === "1", open: q.get("open"), preload: q.get("preload") === "0" ? "off" : q.get("preload") === "all" ? "all" : "stagger" };
}
