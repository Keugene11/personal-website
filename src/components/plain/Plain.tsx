"use client";

import { useState } from "react";
import { EMAIL_B64, projects, taglines } from "@/data";

// Plain (13 Dec 2026): one column, serif, real links, a small screenshot per project.
// Picked from the site-variants lab (Projects/site-variants, variant 5).

const SHOT: Record<string, string> = {
  Understudy: "/shots/understudy.jpg",
  Tarrow: "/shots/tarrow.jpg",
  Deck: "/shots/deck.jpg",
  FounderTube: "/shots/foundertube.jpg",
  Watcher: "/shots/watcher-poster.jpg",
  "Paper Alpha": "/shots/paperalpha.jpg",
  "AI Buildout Watchlist": "/shots/watchlist.jpg",
  Bookshelf: "/shots/bookshelf.jpg",
};
// These projects' first bullet just restates the tagline, so it's skipped.
const KEEP_FIRST = new Set(["Paper Alpha"]);

function Email() {
  const [email, setEmail] = useState<string | null>(null);
  return email ? (
    <a href={`mailto:${email}`}>{email}</a>
  ) : (
    <a href="#" onClick={(e) => { e.preventDefault(); setEmail(atob(EMAIL_B64)); }}>email</a>
  );
}

export default function Plain() {
  return (
    <div className="pl">
      <main>
        <h1>Keugene Lee</h1>
        <p className="links">
          <Email />
          <a href="https://github.com/Keugene11" target="_blank" rel="noopener noreferrer">github</a>
          <a href="https://www.linkedin.com/in/keugene-lee-286246268/" target="_blank" rel="noopener noreferrer">linkedin</a>
          <a href="/resume.pdf" target="_blank" rel="noopener noreferrer">resume</a>
        </p>

        <h2>Things I&apos;ve built</h2>
        {projects.map((p) => {
          const bullets = KEEP_FIRST.has(p.name) ? p.bullets : p.bullets.slice(1);
          const [fact, ...rest] = bullets;
          return (
            <div className="proj" key={p.name}>
              <a href={p.url} tabIndex={-1} aria-hidden="true">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={SHOT[p.name]} alt="" loading="lazy" />
              </a>
              <div>
                <h3><a href={p.url}>{p.name}</a></h3>
                <p>{taglines[p.name] ?? p.bullets[0]}</p>
                {fact && <p className="fact">{fact.replace(/\.$/, "")}.</p>}
                <details>
                  <summary>More</summary>
                  {rest.length > 0 && <ul>{rest.map((b) => <li key={b}>{b}</li>)}</ul>}
                  <p className="built">Built with {p.stack.join(", ")}.</p>
                </details>
              </div>
            </div>
          );
        })}

        <footer>Last updated December 2026.</footer>
      </main>
    </div>
  );
}
