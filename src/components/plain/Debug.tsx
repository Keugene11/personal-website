"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

const noop = () => () => {};
import { projects } from "@/data";
import { DEMOS } from "@/app/lab/_ui/demo";
import { params, setDemo, slug, useStore, type DemoState } from "./store";

/**
 * Debug menu for the home page. Hidden from visitors: it only renders with ?debug=1, and ` (backtick) folds it.
 * Shows each demo's state (idle, loading, ready, open) with how long it took, the scroll lock, and the preload
 * mode, plus buttons to drive them. Every state it can show is also reachable by URL (see store.ts params()).
 */
const named = projects.filter((p) => DEMOS[p.name]?.length).map((p) => p.name);

function status(d: DemoState) {
  if (!d.boot) return { t: "idle", c: "#8a8a8a" };
  if (!d.ready) return { t: "loading", c: "#c98a00" };
  return d.open ? { t: "open", c: "#1A47C4" } : { t: "ready", c: "#1f8a4c" };
}
const ms = (a?: number, b?: number) => (a !== undefined && b !== undefined ? `${((b - a) / 1000).toFixed(1)}s` : "");

export default function Debug() {
  // The URL as an external store: "" on the server, location.search after hydration, without an effect.
  const search = useSyncExternalStore(noop, () => location.search, () => "");
  const on = new URLSearchParams(search).get("debug") === "1";
  const mode = search ? params().preload : "stagger";
  const [folded, setFolded] = useState(false);
  const [now, setNow] = useState(0);
  const { demos, locked } = useStore();

  useEffect(() => {
    if (!on) return;
    const k = (e: KeyboardEvent) => { if (e.key === "`" && !(e.target instanceof HTMLInputElement)) setFolded((f) => !f); };
    window.addEventListener("keydown", k);
    const t = setInterval(() => setNow(performance.now()), 500); // keeps "loading for Ns" counting
    return () => { window.removeEventListener("keydown", k); clearInterval(t); };
  }, [on]);
  if (!on) return null;

  const all = (patch: Partial<DemoState>) => named.forEach((n) => setDemo(n, patch));
  const go = (q: string) => { location.search = q; };
  const readyCount = named.filter((n) => demos[n]?.ready).length;

  return (
    <div className="dbg" role="region" aria-label="Debug menu">
      <div className="dbg-head" onClick={() => setFolded((f) => !f)}>
        <b>debug</b>
        <span>{readyCount}/{named.length} ready · preload {mode} · scroll {locked ? <em className="lock">locked</em> : "free"}</span>
        <span className="dbg-fold">{folded ? "▴" : "▾"}</span>
      </div>
      {!folded && (
        <>
          <table>
            <tbody>
              {named.map((n) => {
                const d = demos[n] ?? { boot: false, open: false, ready: false, nonce: 0 };
                const s = status(d);
                const took = d.ready ? ms(d.bootAt, d.readyAt) : d.boot ? `${ms(d.bootAt, now)}…` : "";
                return (
                  <tr key={n}>
                    <td><a href={`#${slug(n)}`}>{n}</a></td>
                    <td><span className="dbg-dot" style={{ background: s.c }} />{s.t}</td>
                    <td className="num">{took}</td>
                    <td className="acts">
                      <button onClick={() => setDemo(n, { boot: true, open: !d.open })}>{d.open ? "close" : "open"}</button>
                      <button onClick={() => setDemo(n, { boot: true, nonce: d.nonce + 1 })} disabled={!d.boot}>reload</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="dbg-row">
            <button onClick={() => all({ boot: true })}>boot all</button>
            <button onClick={() => all({ boot: true, open: true })}>open all</button>
            <button onClick={() => all({ open: false })}>close all</button>
          </div>
          <div className="dbg-row">
            <button onClick={() => go("?debug=1&preload=0")}>cold visit</button>
            <button onClick={() => go("?debug=1")}>normal</button>
            <button onClick={() => go("?debug=1&preload=all")}>preload all</button>
            <button onClick={() => document.documentElement.classList.remove("pl-lock")}>unlock scroll</button>
          </div>
          <p className="dbg-hint">` folds this · ?open=deck opens a demo by URL</p>
        </>
      )}
    </div>
  );
}
