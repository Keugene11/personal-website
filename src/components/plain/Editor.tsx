"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

/**
 * Inline text editing, only on the local dev server (never shipped to visitors).
 * Click "Edit text" (or open /?edit=1, or press Ctrl+E), click any text, type:
 *  - Enter saves. On a bullet or paragraph, Enter also opens a new line below it.
 *  - An empty box stays open when you click away or switch tabs. Esc closes it (the old text comes back).
 *  - To delete a bullet or paragraph, press Backspace again once it's empty. Undo brings it back.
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
  let t = el?.closest(SEL) as HTMLElement | null;
  if (!t || t.closest(".ed-bar, .demo, button")) return null;
  // A heading that is just a link: clicking beside the words still edits it.
  if (t.tagName === "H3" && t.children.length === 1) t = t.children[0] as HTMLElement;
  if (t.children.length > 0 || !t.textContent?.trim()) return null;
  return t;
}

// One request at a time, so two quick edits can't overwrite each other in the source file.
let queue: Promise<unknown> = Promise.resolve();
export function post(body: object) {
  const next = queue.then(async () => {
    const r = await fetch("/api/edit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return r.json();
  });
  queue = next.catch(() => {});
  return next;
}

let note: (s: string) => void = () => {};
let bump: () => void = () => {};
const clean = (s: string | null) => (s ?? "").replace(/\s+/g, " ").trim();

// Puts the cursor where you clicked (the end of the text if that isn't inside el).
function placeCaret(el: HTMLElement, at?: { x: number; y: number }) {
  const sel = getSelection();
  const pos = at && document.caretPositionFromPoint?.(at.x, at.y);
  if (pos && el.contains(pos.offsetNode)) sel?.collapse(pos.offsetNode, pos.offset);
  else { sel?.selectAllChildren(el); sel?.collapseToEnd(); }
}

// Boxes being edited, so that leaving edit mode can close them.
const open = new Set<() => void>();

type Finish = (text: string | null, viaEnter: boolean, remove: boolean, el: HTMLElement) => void;

// Makes el editable; calls finish(text | null) when you're done (null = cancelled).
// canRemove: Backspace/Delete on the already empty box asks to delete it.
function editIn(el: HTMLElement, finish: Finish, { at, canRemove = false }: { at?: { x: number; y: number }; canRemove?: boolean } = {}) {
  // React keeps updating this exact text node, and the browser throws it away when you empty the box.
  // So hold on to it and put it back when you're done, or the box stays blank from then on.
  const node = el.firstChild as Text | null;
  const before = el.textContent;
  el.contentEditable = "plaintext-only";
  el.focus();
  placeCaret(el, at);
  const empty = () => !clean(el.textContent);
  const onInput = () => el.classList.toggle("ed-empty", empty());
  let enter = false;
  const end = (keep: boolean, remove = false) => {
    open.delete(close);
    el.removeEventListener("blur", onBlur);
    el.removeEventListener("keydown", onKey);
    el.removeEventListener("input", onInput);
    el.removeAttribute("contenteditable");
    el.classList.remove("ed-empty");
    const text = keep ? clean(el.textContent) : null;
    if (node) {
      node.data = (text && text !== clean(before) ? text : before) ?? "";
      el.replaceChildren(node);
    }
    finish(text, enter, remove, el);
  };
  const onBlur = () => {
    // Switching tab or window: the box still has the cursor when you come back, so leave it as it is.
    if (document.activeElement === el) return;
    // Never close an empty box just because you clicked somewhere else.
    if (empty()) { el.classList.add("ed-empty"); return; }
    end(true);
  };
  const close = () => end(!empty());
  open.add(close);
  const onKey = (k: KeyboardEvent) => {
    if (k.key === "Enter" && !k.shiftKey) { k.preventDefault(); enter = true; end(true); }
    if (k.key === "Escape") { k.preventDefault(); end(false); }
    // Not on key repeat: holding Backspace to clear a box must not go on to delete it.
    if (canRemove && (k.key === "Backspace" || k.key === "Delete") && empty() && !k.repeat) { k.preventDefault(); end(true, true); }
  };
  el.addEventListener("blur", onBlur);
  el.addEventListener("keydown", onKey);
  el.addEventListener("input", onInput);
}

// An empty box placed after `after`. It stays until you type in it, or close it (Esc, Enter or Backspace).
function emptyLine(after: Element, tag: "li" | "p", className: string, placeholder: string, finish: Finish) {
  const next = after.nextElementSibling as HTMLElement | null;
  if (next?.classList.contains("ed-new")) { next.focus(); return; } // already open
  const line = document.createElement(tag);
  line.className = `${className} ed-new`;
  line.dataset.placeholder = placeholder;
  after.after(line);
  editIn(line, finish, { canRemove: true });
}

// The saved copy of a new line, once the page has reloaded it (gives up after 3s).
async function rendered(line: HTMLElement, text: string) {
  const bare = (s: string | null) => clean(s).replace(/\.$/, "");
  for (let i = 0; i < 30; i++) {
    const found = [...document.querySelectorAll<HTMLElement>(LIST)].find((e) => e !== line && !e.classList.contains("ed-new") && bare(e.textContent) === bare(text));
    if (found) return found;
    await new Promise((r) => setTimeout(r, 100));
  }
}

// Saves what was typed in a new line, keeping it on screen until the real one has taken its place.
async function saveLine(line: HTMLElement, text: string, body: object) {
  note("Saving…");
  const r = await post(body).catch((e) => ({ ok: false, error: String(e) }));
  if (!r.ok) { line.remove(); note(r.error); return; }
  bump();
  note(`Added to ${r.file}`);
  const added = await rendered(line, text);
  line.remove();
  return added;
}

// A new list item under `after`. Typing in it adds it to the list.
function newLineAfter(after: HTMLElement, anchorText: string) {
  const isLi = after.tagName === "LI";
  emptyLine(after, isLi ? "li" : "p", isLi ? "" : after.className, "New line… (Enter to save, Esc to cancel)", async (text, viaEnter, _remove, line) => {
    if (!text) { line.remove(); return; }
    const added = await saveLine(line, text, { insertAfter: anchorText, new: text });
    if (added && viaEnter) newLineAfter(added, text); // Enter again keeps going
  });
}

export function addIntro(after: HTMLElement) {
  emptyLine(after, "p", "intro", "Write a paragraph… (Enter to save)", async (text, _enter, _remove, line) => {
    if (!text) { line.remove(); return; }
    await saveLine(line, text, { addIntro: text });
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
      const node = el.firstChild as Text;
      editIn(el, async (text, viaEnter, remove) => {
        if (text === null) return;
        if (!text && !remove) { setMsg(isList ? "Left empty, so I kept the old text. To delete it, press Backspace again while it's empty." : "This one can't be empty, so I kept the old text."); return; }
        if (remove || text !== original) {
          el.classList.add("ed-saving");
          const r = await post(remove ? { remove: original } : { old: original, new: text }).catch((err) => ({ ok: false, error: String(err) }));
          el.classList.remove("ed-saving");
          if (!r.ok) { node.data = original; setMsg(r.error); return; }
          bump();
          setMsg(remove ? "Deleted. Undo brings it back." : `Saved to ${r.file}`);
        }
        if (viaEnter && isList && !remove) newLineAfter(el, text);
      }, { at: { x: e.clientX, y: e.clientY }, canRemove: isList });
    };
    document.addEventListener("click", click, true);
    return () => {
      document.removeEventListener("click", click, true);
      open.forEach((close) => close()); // Done / Ctrl+E
    };
  }, [on]);

  const undo = async () => {
    const r = await post({ undo: true }).catch((err) => ({ ok: false, error: String(err) }));
    if (r.ok) setSaved((n) => Math.max(0, n - 1));
    setMsg(r.ok ? "Undone" : r.error);
  };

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
          <span>{msg || "Click text to change it. Enter at the end of a bullet adds one below. Backspace on an empty one deletes it."}</span>
          <button onClick={undo}>Undo</button>
          <button onClick={publish} disabled={busy}>Publish{saved ? ` (${saved})` : ""}</button>
          <button onClick={() => setMode(false)}>Done</button>
        </>
      ) : (
        <button onClick={() => setMode(true)}>Edit text</button>
      )}
    </div>
  );
}
