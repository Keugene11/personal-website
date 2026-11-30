import { EMAIL_B64 } from "@/data";

/**
 * The site's "send me a message" form. Sends through Resend from the verified
 * understudy.live domain, with Reply-To set to the visitor so a reply goes straight
 * back to them. Spam guards: a honeypot field, length caps, and a per-IP limit in
 * Upstash (5 messages an hour) when the KV env vars are present.
 */

const LIMIT = 5;
const WINDOW_S = 3600;

async function overLimit(ip: string): Promise<boolean> {
  const url = process.env.KV_REST_API_URL, token = process.env.KV_REST_API_TOKEN;
  if (!url || !token) return false;
  try {
    const key = `contact:${ip}`;
    const res = await fetch(`${url}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify([["INCR", key], ["EXPIRE", key, String(WINDOW_S), "NX"]]),
    });
    const [incr] = (await res.json()) as { result: number }[];
    return incr.result > LIMIT;
  } catch {
    return false; // never lose a real message because the limiter is down
  }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Bad request" }, { status: 400 });
  }
  // Bots fill every field; people never see this one.
  if (typeof body.website === "string" && body.website) return Response.json({ ok: true });

  const name = String(body.name ?? "").trim().slice(0, 100);
  const email = String(body.email ?? "").trim().slice(0, 200);
  const message = String(body.message ?? "").trim();
  if (!message) return Response.json({ error: "Write a message first." }, { status: 400 });
  if (message.length > 5000) return Response.json({ error: "That's over 5,000 characters. Trim it a bit?" }, { status: 400 });
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Response.json({ error: "That email doesn't look right." }, { status: 400 });

  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  if (await overLimit(ip)) return Response.json({ error: "Too many messages. Try again in an hour, or email me directly." }, { status: 429 });

  const key = process.env.RESEND_API_KEY;
  if (!key) return Response.json({ error: "Messaging isn't set up yet. Email me directly instead." }, { status: 503 });
  const to = process.env.CONTACT_TO || Buffer.from(EMAIL_B64, "base64").toString();
  const who = name || email || "someone";

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: "keugenelee.com <contact@understudy.live>",
      to: [to],
      ...(email ? { reply_to: email } : {}),
      subject: `Site message from ${who}`,
      text: `${message}\n\n— ${name || "(no name)"} · ${email || "(no email given)"}`,
      html: `<p style="white-space:pre-wrap;font-size:15px">${esc(message)}</p><p style="color:#666">— ${esc(name || "(no name)")} · ${esc(email || "(no email given)")}</p>`,
    }),
  });
  if (!res.ok) {
    console.error("[contact] resend", res.status, (await res.text()).slice(0, 300));
    return Response.json({ error: "Couldn't send right now. Email me directly instead." }, { status: 502 });
  }
  return Response.json({ ok: true });
}
