"use client";

import { useEffect, useState } from "react";

/**
 * Inline text editing, only on the local dev server (never shipped to visitors).
 * Click "Edit text" (or open /?edit=1, or press Ctrl+E), click any text, type, then click away or
 * press Enter: it's saved into the source file (src/data.ts or Plain.tsx). Esc undoes the edit.
 * Publish commits and pushes, which redeploys keugenelee.com.
 */
const SEL = "main :is(h1,h2,h3,p,li,a,footer,span)";

function leaf(el: Element | null): HTMLElement | null {
  const t = el?.closest(SEL) as HTMLElement | null;
  if (!t || t.closest(".ed-bar, button")) return null;
  if (t.children.length > 0 || !t.textContent?.trim()) return null;
  return t;
}

async function post(body: object) {
  const r = await fetch("/api/edit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return r.json();
}

export default function Editor() {
  const [on, setOn] = useState(false);
  const [saved, setSaved] = useState(0);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(location.search).get("edit") === "1") setOn(true);
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "e") { e.preventDefault(); setOn((o) => !o); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("ed-on", on);
    if (!on) return;
    const click = (e: MouseEvent) => {
      const el = leaf(e.target as Element);
      if (!el) return;
      e.preventDefault();
      e.stopPropagation();
      if (el.isContentEditable) return;
      const original = el.textContent ?? "";
      el.contentEditable = "plaintext-only";
      el.focus();
      const done = async (keep: boolean) => {
        el.removeEventListener("blur", onBlur);
        el.removeEventListener("keydown", onKey);
        el.contentEditable = "false";
        el.removeAttribute("contenteditable");
        const now = (el.textContent ?? "").replace(/\s+/g, " ").trim();
        if (!keep || now === original.trim()) { el.textContent = original; return; }
        el.classList.add("ed-saving");
        const r = await post({ old: original.trim(), new: now }).catch((err) => ({ ok: false, error: String(err) }));
        el.classList.remove("ed-saving");
        if (r.ok) { setSaved((n) => n + 1); setMsg(`Saved to ${r.file}`); }
        else { el.textContent = original; setMsg(r.error); }
      };
      const onBlur = () => done(true);
      const onKey = (k: KeyboardEvent) => {
        if (k.key === "Enter" && !k.shiftKey) { k.preventDefault(); el.blur(); }
        if (k.key === "Escape") { el.removeEventListener("blur", onBlur); done(false); }
      };
      el.addEventListener("blur", onBlur);
      el.addEventListener("keydown", onKey);
    };
    document.addEventListener("click", click, true);
    return () => document.removeEventListener("click", click, true);
  }, [on]);

  const publish = async () => {
    setBusy(true);
    setMsg("Publishing…");
    const r = await post({ publish: true }).catch((err) => ({ ok: false, error: String(err) }));
    setBusy(false);
    if (r.ok) setSaved(0);
    setMsg(r.ok ? r.note : r.error);
  };

  return (
    <div className="ed-bar" role="region" aria-label="Text editor">
      {on ? (
        <>
          <b>Editing</b>
          <span>{msg || "Click any text to change it. Enter saves, Esc cancels."}</span>
          <button onClick={publish} disabled={busy}>Publish{saved ? ` (${saved})` : ""}</button>
          <button onClick={() => setOn(false)}>Done</button>
        </>
      ) : (
        <button onClick={() => setOn(true)}>Edit text</button>
      )}
    </div>
  );
}
