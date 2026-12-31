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

// What each write replaced, so Undo can put it back (kept while the dev server runs).
const history: { file: string; before: string; after: string }[] = [];
async function save(file: string, after: string) {
  const before = await readFile(path.join(root, file), "utf8");
  await writeFile(path.join(root, file), after);
  history.push({ file, before, after });
}

async function undo() {
  const last = history.pop();
  if (!last) return { ok: false, error: "Nothing to undo." };
  if ((await readFile(path.join(root, last.file), "utf8")) !== last.after) {
    history.length = 0;
    return { ok: false, error: `${last.file} was changed by something else, so I left it alone.` };
  }
  await writeFile(path.join(root, last.file), last.before);
  return { ok: true, file: last.file };
}

// The same text can be written a few ways in source: plain, JS-string escaped, or JSX-escaped.
function forms(s: string): string[] {
  const js = JSON.stringify(s).slice(1, -1);
  const jsx = s.replace(/'/g, "&apos;").replace(/"/g, "&quot;");
  return [...new Set([s, js, jsx])];
}

async function replace(oldText: string, newText: string) {
  // The page shows some lines with a period added (bullets stored without one), so also try without it.
  const tries: [string, string][] = [[oldText, newText]];
  if (oldText.endsWith(".")) tries.push([oldText.slice(0, -1), newText.replace(/\.$/, "")]);
  for (const [o, n] of tries) {
    // Whole strings first ("text" or >text<), so "godel-lab.vercel.app" isn't confused with the URL containing it.
    let hits: { file: string; src: string; form: string; index: number; at: number }[] = [];
    for (const whole of [true, false]) {
      for (const file of FILES) {
        const src = await readFile(path.join(root, file), "utf8");
        forms(o).forEach((form, index) => {
          for (let at = src.indexOf(form); at !== -1; at = src.indexOf(form, at + form.length)) {
            const edges = (src[at - 1] ?? "") + (src[at + form.length] ?? "");
            if (!whole || edges === '""' || edges === "><") hits.push({ file, src, form, index, at });
          }
        });
      }
      if (hits.length) break;
    }
    if (hits.length === 0) continue;
    if (hits.length > 1) return { ok: false, error: `"${o.slice(0, 40)}" appears ${hits.length} times in the source, so I don't know which one to change.` };
    const h = hits[0];
    const value = forms(n)[h.index] ?? n;
    await save(h.file, h.src.slice(0, h.at) + value + h.src.slice(h.at + h.form.length));
    return { ok: true, file: h.file };
  }
  return { ok: false, error: "That text is generated (not written out in the source), so it can't be edited here." };
}

// The array-item line that holds this text, as a JS string literal ("..." with an optional comma).
async function findItem(text: string) {
  const file = "src/data.ts";
  const src = await readFile(path.join(root, file), "utf8");
  const lines = src.split("\n");
  const cands = [text, ...(text.endsWith(".") ? [text.slice(0, -1)] : [])];
  for (const t of cands) {
    const lit = JSON.stringify(t);
    const at = lines.flatMap((l, i) => (l.trim() === lit || l.trim() === lit + "," ? [i] : []));
    if (at.length === 1) return { file, lines, i: at[0] };
    if (at.length > 1) throw new Error("That text appears more than once, so I don't know which one to change.");
  }
  throw new Error("Only list items (bullets, intro paragraphs) can be added or removed.");
}

async function insertAfter(after: string, text: string) {
  const { file, lines, i } = await findItem(after);
  const indent = lines[i].match(/^\s*/)![0];
  if (!lines[i].trimEnd().endsWith(",")) lines[i] = lines[i].trimEnd() + ",";
  lines.splice(i + 1, 0, `${indent}${JSON.stringify(text.trim())},`);
  await save(file, lines.join("\n"));
  return { ok: true, file };
}

async function remove(text: string) {
  const { file, lines, i } = await findItem(text);
  lines.splice(i, 1);
  await save(file, lines.join("\n"));
  return { ok: true, file };
}

async function addIntro(text: string) {
  const file = "src/data.ts";
  const src = await readFile(path.join(root, file), "utf8");
  const m = src.match(/export const intro: string\[\] = \[([\s\S]*?)\];/);
  if (!m) throw new Error("No intro list in src/data.ts.");
  const items: string[] = JSON.parse(`[${m[1].trim().replace(/,\s*$/, "")}]`);
  items.push(text.trim());
  const out = !items.length ? "export const intro: string[] = [];" : `export const intro: string[] = [\n${items.map((t) => `  ${JSON.stringify(t)},`).join("\n")}\n];`;
  await save(file, src.replace(m[0], () => out));
  return { ok: true, file };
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
    if (body.undo) return Response.json(await undo());
    if (body.publish) return Response.json(await publish(body.message));
    if (typeof body.insertAfter === "string" && typeof body.new === "string") return Response.json(await insertAfter(body.insertAfter, body.new));
    if (typeof body.remove === "string") return Response.json(await remove(body.remove));
    if (typeof body.addIntro === "string") return Response.json(await addIntro(body.addIntro));
    if (typeof body.old !== "string" || typeof body.new !== "string" || !body.old.trim()) {
      return Response.json({ ok: false, error: "Bad request." }, { status: 400 });
    }
    return Response.json(await replace(body.old, body.new));
  } catch (e) {
    return Response.json({ ok: false, error: String((e as Error).message ?? e) });
  }
}
