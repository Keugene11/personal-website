"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

/**
 * Inline text editing, only on the local dev server (never shipped to visitors).
 * Click "Edit text" (or open /?edit=1, or press Ctrl+E), click any text, type:
 *  - Enter saves. On a bullet or paragraph, Enter also opens a new line below it.
 *  - Clearing a bullet or paragraph and saving deletes it. Esc cancels.
 * Edits are written into src/data.ts (or Plain.tsx). Publish commits and pushes, which redeploys.
 */
const SEL = "main :is(h1,h2,h3,p,li,a,footer,span)";
// Text that lives in a list in data.ts, so it can get a new line after it or be deleted.
const LIST = ".more li, p.fact, p.intro";

// Edit mode is shared so the page can open every "More" and show the add buttons.
let mode = false;
const subs = new Set<() => void>();
function setMode(on: boolean) { mode = on; subs.forEach((f) => f()); }
export function useEditMode() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => mode, () => false);
}

function leaf(el: Element | null): HTMLElement | null {
  const t = el?.closest(SEL) as HTMLElement | null;
  if (!t || t.closest(".ed-bar, button")) return null;
  if (t.children.length > 0 || !t.textContent?.trim()) return null;
  return t;
}

export async function post(body: object) {
  const r = await fetch("/api/edit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return r.json();
}

let note: (s: string) => void = () => {};
let bump: () => void = () => {};
const clean = (s: string | null) => (s ?? "").replace(/\s+/g, " ").trim();

// Makes el editable; calls finish(text | null) when you're done (null = cancelled).
function editIn(el: HTMLElement, finish: (text: string | null, viaEnter: boolean) => void) {
  el.contentEditable = "plaintext-only";
  el.focus();
  const sel = getSelection();
  sel?.selectAllChildren(el);
  sel?.collapseToEnd();
  let enter = false;
  const end = (keep: boolean) => {
    el.removeEventListener("blur", onBlur);
    el.removeEventListener("keydown", onKey);
    el.removeAttribute("contenteditable");
    finish(keep ? clean(el.textContent) : null, enter);
  };
  const onBlur = () => end(true);
  const onKey = (k: KeyboardEvent) => {
    if (k.key === "Enter" && !k.shiftKey) { k.preventDefault(); enter = true; end(true); }
    if (k.key === "Escape") { k.preventDefault(); end(false); }
  };
  el.addEventListener("blur", onBlur);
  el.addEventListener("keydown", onKey);
}

// A temporary empty line after `after` (same kind of element). Typing in it adds a new list item.
function newLineAfter(after: HTMLElement, anchorText: string) {
  const isLi = after.tagName === "LI";
  const line = document.createElement(isLi ? "li" : "p");
  line.className = `ed-new ${isLi ? "" : after.className}`;
  line.dataset.placeholder = "New line… (Enter to save, Esc to cancel)";
  after.after(line);
  editIn(line, async (text, viaEnter) => {
    line.remove();
    if (!text) return;
    note("Saving…");
    const r = await post({ insertAfter: anchorText, new: text }).catch((e) => ({ ok: false, error: String(e) }));
    if (r.ok) { bump(); note(`Added to ${r.file}`); } else note(r.error);
    // Enter again keeps going: open another line after the one just added, once it has rendered.
    if (r.ok && viaEnter) {
      setTimeout(() => {
        const added = [...document.querySelectorAll<HTMLElement>(LIST)].find((e) => clean(e.textContent).replace(/\.$/, "") === text.replace(/\.$/, ""));
        if (added) newLineAfter(added, text);
      }, 700);
    }
  });
}

export function addIntro(after: HTMLElement) {
  const line = document.createElement("p");
  line.className = "intro ed-new";
  line.dataset.placeholder = "Write a paragraph… (Enter to save)";
  after.after(line);
  editIn(line, async (text) => {
    line.remove();
    if (!text) return;
    const r = await post({ addIntro: text }).catch((e) => ({ ok: false, error: String(e) }));
    if (r.ok) { bump(); note(`Added to ${r.file}`); } else note(r.error);
  });
}

export default function Editor() {
  const on = useEditMode();
  const [saved, setSaved] = useState(0);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  note = setMsg;
  bump = () => setSaved((n) => n + 1);

  useEffect(() => {
    if (new URLSearchParams(location.search).get("edit") === "1") setMode(true);
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "e") { e.preventDefault(); setMode(!mode); }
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
      if (el.isContentEditable || el.classList.contains("ed-new")) return;
      const original = clean(el.textContent);
      const isList = el.matches(LIST);
      editIn(el, async (text, viaEnter) => {
        if (text === null) { el.textContent = original; return; }
        let anchor = original;
        if (text !== original) {
          if (!text && !isList) { el.textContent = original; return; }
          el.classList.add("ed-saving");
          const r = await post(text ? { old: original, new: text } : { remove: original }).catch((err) => ({ ok: false, error: String(err) }));
          el.classList.remove("ed-saving");
          if (!r.ok) { el.textContent = original; setMsg(r.error); return; }
          bump();
          setMsg(text ? `Saved to ${r.file}` : "Deleted");
          anchor = text;
        }
        if (viaEnter && isList && text) newLineAfter(el, anchor);
      });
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
          <span>{msg || "Click text to change it. Enter at the end of a bullet adds one below. Empty it to delete."}</span>
          <button onClick={publish} disabled={busy}>Publish{saved ? ` (${saved})` : ""}</button>
          <button onClick={() => setMode(false)}>Done</button>
        </>
      ) : (
        <button onClick={() => setMode(true)}>Edit text</button>
      )}
    </div>
  );
}
