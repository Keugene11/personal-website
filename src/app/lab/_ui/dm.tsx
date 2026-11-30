"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Messaging me from the site, as a hook so every contact design can wear its own UI.
 * Two ways in: a chat flow (message, then "what's your email?") and a one-shot form.
 * Both POST /api/contact (Resend, Reply-To = the visitor), with a honeypot field for bots.
 */

export type Bubble = { from: "me" | "you"; text: string; status?: "sending" | "sent" | "failed" };
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function useDM(hello = "hey, it's keugene. what's up? drop a message and your email and I'll get back to you.") {
  const [thread, setThread] = useState<Bubble[]>([{ from: "me", text: hello }]);
  const [draft, setDraft] = useState("");
  const [stage, setStage] = useState<"message" | "email" | "chat">("message");
  const [first, setFirst] = useState("");
  const [email, setEmail] = useState("");
  const [typing, setTyping] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [trap, setTrap] = useState("");
  const [form, setForm] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [formErr, setFormErr] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = scroller.current; if (el) el.scrollTop = el.scrollHeight; }, [thread, typing]);

  const reply = (text: string, delay = 700) => {
    setTyping(true);
    setTimeout(() => { setTyping(false); setThread((t) => [...t, { from: "me", text }]); }, delay);
  };
  const settle = (status: Bubble["status"]) => setThread((t) => t.map((b) => (b.status === "sending" ? { ...b, status } : b)));

  const post = async (message: string, replyTo: string) => {
    const res = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message, email: replyTo, website: trap }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "couldn't send that one. try again?");
  };
  const deliver = async (message: string, replyTo: string) => {
    try { await post(message, replyTo); settle("sent"); return true; }
    catch (x) { settle("failed"); reply(x instanceof Error ? x.message : "couldn't send that one. try again?", 300); return false; }
  };
  const confirm = (replyTo: string) => { setConfirmed(true); reply(`sent. my reply will land in ${replyTo}, usually within a day.`); };

  /** Chat flow: first message, then the email, then any follow-ups. */
  const send = async () => {
    const text = draft.trim();
    if (!text || typing) return;
    setDraft("");
    if (stage === "message") {
      setThread((t) => [...t, { from: "you", text, status: "sending" }]);
      setFirst(text); setStage("email");
      reply("got it. what's your email? that's where my reply goes.");
    } else if (stage === "email") {
      setThread((t) => [...t, { from: "you", text }]);
      if (!EMAIL_RE.test(text)) { reply("hmm, that doesn't look like an email. I need one to write you back."); return; }
      setStage("chat"); setEmail(text);
      if (await deliver(first, text)) confirm(text);
    } else {
      setThread((t) => [...t, { from: "you", text, status: "sending" }]);
      await deliver(text, email);
    }
  };
  const retry = async (k: number) => {
    const b = thread[k];
    if (!b || b.status !== "failed" || !email) return;
    setThread((t) => t.map((x, i) => (i === k ? { ...x, status: "sending" } : x)));
    if ((await deliver(b.text, email)) && !confirmed) confirm(email);
  };

  /** One-shot form: message + email together. */
  const submit = async (message: string, replyTo: string) => {
    if (!message.trim()) { setForm("error"); setFormErr("write something first"); return false; }
    if (!EMAIL_RE.test(replyTo.trim())) { setForm("error"); setFormErr("I need a real email to write back"); return false; }
    setForm("sending");
    try { await post(message.trim(), replyTo.trim()); setForm("sent"); return true; }
    catch (x) { setForm("error"); setFormErr(x instanceof Error ? x.message : "couldn't send. try again?"); return false; }
  };

  const placeholder = stage === "email" ? "you@example.com" : stage === "chat" ? "send another message…" : "write a message…";
  const honeypot = <input tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} name="website" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />;
  return { thread, draft, setDraft, send, retry, stage, typing, placeholder, scroller, honeypot, submit, form, formErr, email };
}
export type DM = ReturnType<typeof useDM>;
