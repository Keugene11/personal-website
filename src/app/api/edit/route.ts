import { execFile } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

/**
 * Inline text editor backend (dev only). The page's edit mode sends {old, new} for a piece of text
 * you changed; this finds that string in the files below and swaps it in place, so the edit lands
 * in the source and hot-reloads. {publish: true} commits those files and pushes, which deploys.
 * In production every request is a 404.
 */
const FILES = ["src/data.ts", "src/components/plain/Plain.tsx"];
const run = promisify(execFile);
const root = process.cwd();

// The same text can be written a few ways in source: plain, JS-string escaped, or JSX-escaped.
function forms(s: string): string[] {
  const js = JSON.stringify(s).slice(1, -1);
  const jsx = s.replace(/'/g, "&apos;").replace(/"/g, "&quot;");
  return [...new Set([s, js, jsx])];
}

function count(hay: string, needle: string) {
  let n = 0, i = 0;
  while ((i = hay.indexOf(needle, i)) !== -1) { n++; i += needle.length; }
  return n;
}

async function replace(oldText: string, newText: string) {
  // The page shows some lines with a period added (bullets stored without one), so also try without it.
  const tries: [string, string][] = [[oldText, newText]];
  if (oldText.endsWith(".")) tries.push([oldText.slice(0, -1), newText.replace(/\.$/, "")]);
  for (const [o, n] of tries) {
    const hits: { file: string; src: string; form: string; index: number }[] = [];
    for (const file of FILES) {
      const src = await readFile(path.join(root, file), "utf8");
      forms(o).forEach((form, index) => { for (let k = count(src, form); k > 0; k--) hits.push({ file, src, form, index }); });
    }
    if (hits.length === 0) continue;
    if (hits.length > 1) return { ok: false, error: `"${o.slice(0, 40)}" appears ${hits.length} times in the source, so I don't know which one to change.` };
    const h = hits[0];
    const value = forms(n)[h.index] ?? n;
    await writeFile(path.join(root, h.file), h.src.replace(h.form, () => value));
    return { ok: true, file: h.file };
  }
  return { ok: false, error: "That text is generated (not written out in the source), so it can't be edited here." };
}

async function publish(message?: string) {
  const { stdout } = await run("git", ["status", "--porcelain", "--", ...FILES], { cwd: root });
  if (!stdout.trim()) return { ok: true, note: "Nothing to publish." };
  await run("git", ["add", "--", ...FILES], { cwd: root });
  await run("git", ["commit", "-m", message?.trim() || "Edit site text", "--", ...FILES], { cwd: root });
  try {
    await run("git", ["push"], { cwd: root });
  } catch {
    await run("git", ["pull", "--rebase", "--autostash"], { cwd: root });
    await run("git", ["push"], { cwd: root });
  }
  return { ok: true, note: "Pushed. keugenelee.com redeploys in about a minute." };
}

export async function POST(req: Request) {
  if (process.env.NODE_ENV === "production") return new Response("Not found", { status: 404 });
  const body = await req.json().catch(() => ({}));
  try {
    if (body.publish) return Response.json(await publish(body.message));
    if (typeof body.old !== "string" || typeof body.new !== "string" || !body.old.trim()) {
      return Response.json({ ok: false, error: "Bad request." }, { status: 400 });
    }
    return Response.json(await replace(body.old, body.new));
  } catch (e) {
    return Response.json({ ok: false, error: String((e as Error).message ?? e) }, { status: 500 });
  }
}
