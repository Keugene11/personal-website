export const EMAIL_B64 = "a2V1Z2VuZWxlZTExQGdtYWlsLmNvbQ==";

export type Project = {
  name: string;
  url: string;
  urlLabel: string;
  github?: string;
  demoHeight?: number;
  demos?: { label: string; url: string }[];
  image?: string;
  stack: string[];
  bullets: string[];
};
export const projects: Project[] = [
  {
    name: "Understudy",
    url: "https://understudy.live",
    urlLabel: "understudy.live",
    demoHeight: 560,
    demos: [
      // The public site, signed out. understudy.live's frame-ancestors allows
      // keugenelee.com by name, so it renders in the embed.
      { label: "Try Understudy", url: "https://understudy.live" },
    ],
    stack: ["Next.js 16", "React 19", "TypeScript", "Neon Postgres", "OpenRouter", "Playwright", "Chrome Extension (MV3)", "Gmail API", "Stripe", "Tailwind CSS"],
    bullets: [
      "Fully autonomous job applier: finds roles that fit you, answers every question, and submits the application itself",
      "140 users and 7,000+ applications sent, choosing from 180,000+ open roles crawled from 22,000+ career boards",
      "Creates Workday and other ATS accounts for each employer and reads verification codes from your Gmail",
      "$0.005 of model cost per application, by filtering on structured fields before any model call",
    ],
  },
  {
    name: "Tarrow",
    url: "https://tarrow.vercel.app",
    urlLabel: "tarrow.vercel.app",
    demoHeight: 560,
    demos: [
      // The real app, signed out: visitors land straight in the chat, and only
      // sending a message asks them to sign in. Checked it sets no
      // X-Frame-Options or frame-ancestors, so it renders in the embed.
      { label: "Try Tarrow", url: "https://tarrow.vercel.app" },
    ],
    stack: ["Next.js 16", "React 19", "TypeScript", "Neon", "OpenRouter", "Groq", "Capacitor", "Stripe", "StoreKit 2", "Whisper", "Tailwind CSS"],
    bullets: [
      "AI personal assistant that starts by interviewing you about your goals, then works toward them with you",
      "Researches, finds the right people and their emails, and drafts outreach for your approval",
      "Runs multi-step tasks and approval-gated recurring routines in a terminal-style chat",
      "Web, iOS and Android from one codebase, with subscriptions verified server-side against Stripe, StoreKit 2 and Google Play",
    ],
  },
  {
    name: "Deck",
    url: "https://github.com/Keugene11/deck",
    urlLabel: "github.com/Keugene11/deck",
    github: "https://github.com/Keugene11/deck",
    image: "/deck.png",
    demoHeight: 520,
    stack: ["Electron", "xterm.js", "node-pty", "JavaScript"],
    bullets: [
      "Desktop app for running many Claude Code agents in parallel: every project on the left, its agents as tabs on top",
      "Injects a coordination prompt into every session, so parallel agents in one repo commit only their own files",
      "Per-tab Claude Code lifecycle hooks show which agents are working and which are waiting on you",
      "Live preview pane beside the terminal: every agent can open the page it just changed, screenshot it, and read its console errors to check its own work",
      "Updates in place: terminals live in a background host, so Deck can restart into a new version without killing running agents",
    ],
  },
  {
    name: "Hearth",
    url: "/hearth-demo/index.html",
    urlLabel: "Full screen",
    stack: ["Node.js", "Claude Code CLI", "Server-sent events", "Git worktrees", "Playwright", "Vanilla JS"],
    bullets: [
      "My own Claude and Claude Code in one web app, running on my Claude plan instead of an API key",
      "Every Code session gets a workbench: a live git diff, a replay of the agent's edits, the app's dev server booted in a preview, and a tester agent that clicks through it in headless Chrome",
      "Agents can work in isolated git worktrees, so several build at once and you apply or discard each one",
      "Crews: a lead agent splits the job, workers build in parallel and talk on a shared board, and Hearth merges their branches into one preview",
      "Chat runs with about 1k tokens of overhead per turn instead of Claude Code's ~37k",
    ],
  },
  {
    name: "FounderTube",
    url: "https://foundertube-hazel.vercel.app",
    urlLabel: "foundertube-hazel.vercel.app",
    github: "https://github.com/Keugene11/foundertube",
    demoHeight: 560,
    demos: [{ label: "Watch", url: "https://foundertube-hazel.vercel.app" }],
    stack: ["Python", "DuckDB", "Hugging Face", "Claude", "bge embeddings", "YouTube Data API", "Vanilla JS"],
    bullets: [
      "YouTube without the algorithm, inspired by Andrej Karpathy's HackerTube: only videos that real people recommended on Hacker News",
      "Scanned every HN story and comment since 2006 for YouTube links, ranked 39,000+ videos by how many distinct people recommended them",
      "Claude sorts each video into 29 topics; 10 curated feeds are built offline by matching bge embeddings to a plain-English description of each feed",
      "Static site with no backend: For You learns from what you open, entirely in your browser, and every video shows the HN threads that recommended it",
    ],
  },
  {
    name: "Watcher",
    url: "https://watcher-rose.vercel.app",
    urlLabel: "watcher-rose.vercel.app",
    github: "https://github.com/Keugene11/watcher",
    demoHeight: 520,
    stack: ["Python", "SQLite", "Claude API", "PyInstaller", "Next.js 16", "Neon", "Stripe", "Playwright"],
    bullets: [
      "AI coach that watches your screen all day and tells you how to be more productive",
      "Screenshots your work every minute; Claude reviews them and flags the shortcut you do by hand or the rabbit hole you're in",
      "Daily dashboard and debrief: time per app, focus scores, deep-work blocks, and the 3 changes that would save the most time",
      "Shipped as a one-click Windows app with Google sign-in and Stripe billing: 7-day trial, then $10/month",
      "Runs all day for $0.10 to $0.22, and never sends a screenshot while a bank, password manager, DM or incognito window is open",
    ],
  },
  {
    name: "Paper Alpha",
    url: "https://paper-alpha-ten.vercel.app",
    urlLabel: "paper-alpha-ten.vercel.app",
    github: "https://github.com/Keugene11/paper-alpha",
    demoHeight: 560,
    demos: [{ label: "See the funds", url: "https://paper-alpha-ten.vercel.app" }],
    stack: ["Next.js 16", "React 19", "TypeScript", "Claude Code", "Yahoo Finance", "SEC EDGAR"],
    bullets: [
      "Sixteen $100,000 paper funds opened at the same bell and benchmarked against the S&P 500",
      "Four are run by Claude, which researches the news and writes a thesis, target and stop for every bet; the rest are classic quant strategies like momentum, Magic Formula, 13F clones and Kullamägi's breakout setups",
      "Fills come from real daily price bars, and every order is a git commit, so the track record can't be edited after the fact",
      "Runs itself: Claude researches three times a trading day, the quant funds rebalance after the close, and every trade gets a written justification",
      "A research desk reviews each quant fund's news, papers and filings and retunes its rules, with parameter bounds enforced in code and tests",
    ],
  },
  {
    name: "AI Buildout Watchlist",
    url: "https://salp-watch-public.vercel.app",
    urlLabel: "salp-watch-public.vercel.app",
    demoHeight: 560,
    demos: [{ label: "Live prices", url: "https://salp-watch-public.vercel.app" }],
    stack: ["Python", "Vercel Functions", "Yahoo Finance", "Vanilla JS"],
    bullets: [
      "Live dashboard of the public companies in Situational Awareness LP's latest letter, grouped by theme",
      "Prices refresh every 15 seconds from a small serverless quote API, across US, Korean, Japanese and German listings",
      "Day, week, month, YTD and 1-year returns, drawdown from the high, and a 6-month sparkline per stock",
      "Rebuilds and redeploys itself every market hour from a scheduled task on my PC",
    ],
  },
  {
    name: "Bookshelf",
    url: "https://bookshelf-demo-ten.vercel.app",
    urlLabel: "bookshelf-demo-ten.vercel.app",
    demoHeight: 560,
    demos: [{ label: "My shelf", url: "https://bookshelf-demo-ten.vercel.app" }],
    stack: ["Python", "pdf.js", "Calibre", "Vercel Functions", "Vercel KV", "Vanilla JS"],
    bullets: [
      "A personal ebook library and PDF reader that remembers your page across every device",
      "Ebooks you download are picked up automatically, converted to PDF with Calibre, given a cover, and uploaded",
      "Reading progress syncs through a small serverless API, so you pick up on your phone where you left off on your laptop",
      "The demo is my real shelf, live: what I own and how far I am in each, with the books themselves kept private",
    ],
  },
];

export const skills = [
  { category: "Languages", items: ["JavaScript", "TypeScript", "SQL"] },
  { category: "Frontend", items: ["React", "Next.js", "Tailwind CSS", "Vite"] },
  { category: "Backend", items: ["Node.js", "Express", "PostgreSQL", "Firebase"] },
  { category: "APIs & AI", items: ["Claude API", "OpenRouter", "OpenAI API", "Vercel AI SDK", "Stripe API", "Google Places API"] },
  { category: "Tools", items: ["Git", "Vercel", "Supabase", "Capacitor", "Claude Code"] },
];

// One line each. The long bullets above stay as source material for the full /current page.
export const taglines: Record<string, string> = {
  Understudy: "A fully autonomous job applier. It finds roles that fit, answers every question, and submits for you.",
  Tarrow: "An AI assistant that interviews you about your goals, then works toward them with you.",
  Hearth: "My own Claude and Claude Code, rebuilt from scratch as a web app that runs on my Claude plan.",
  Deck: "Run many Claude Code agents in parallel: every project on the left, its agents as tabs on top.",
  FounderTube: "YouTube without the algorithm, inspired by Andrej Karpathy: 39,000+ videos real people recommended on Hacker News.",
  Bookshelf: "A personal ebook library and reader that remembers your page on every device.",
  "Paper Alpha": "Sixteen paper stock funds, four run by Claude, racing the S&P 500 with every trade on the record.",
  "AI Buildout Watchlist": "Live prices for every public name in Situational Awareness LP's latest letter.",
  Watcher: "An AI coach that watches your screen all day and tells you how to be more productive.",
};
