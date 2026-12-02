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
      "YouTube without the algorithm: only videos that real people recommended on Hacker News",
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
    name: "Otto",
    url: "https://cluely-delta.vercel.app",
    urlLabel: "cluely-delta.vercel.app",
    github: "https://github.com/Keugene11/cluely",
    demoHeight: 560,
    demos: [
      // The real assistant, unauthenticated: type a question and the same Claude
      // model the desktop app uses (Haiku 5.5) answers in the same panel it renders. "Share a window" hands it a
      // screenshot, which is as close to the real screen-reading as a browser
      // tab is allowed to get — the iframe carries display-capture for it.
      { label: "Try Otto", url: "https://cluely-delta.vercel.app/demo" },
      { label: "Landing", url: "https://cluely-delta.vercel.app" },
    ],
    stack: ["Next.js 16", "React 19", "TypeScript", "Electron", "Claude API", "Claude Haiku 5.5", "Neon", "Whisper (transformers.js)", "Tailwind CSS", "electron-builder"],
    bullets: [
      "Always-on-top desktop copilot that sees your screen, answers questions, and does tasks in any app",
      "Walks you through a task step by step, pointing at the exact button, or clicks it for you",
      "Checks every step against a fresh screenshot before moving on",
      "On-device Whisper voice input; Electron shell with the UI served from Vercel",
    ],
  },
  {
    name: "Bookshelf",
    url: "https://bookshelf-demo-ten.vercel.app",
    urlLabel: "bookshelf-demo-ten.vercel.app",
    demoHeight: 560,
    demos: [{ label: "Read", url: "https://bookshelf-demo-ten.vercel.app" }],
    stack: ["Python", "pdf.js", "Calibre", "Vercel Functions", "Vercel KV", "Vanilla JS"],
    bullets: [
      "A personal ebook library and PDF reader that remembers your page across every device",
      "Ebooks you download are picked up automatically, converted to PDF with Calibre, given a cover, and uploaded",
      "Reading progress syncs through a small serverless API, so you pick up on your phone where you left off on your laptop",
      "This demo is stocked with public-domain books and saves your page in your browser",
    ],
  },
  {
    name: "SoundSense",
    url: "https://soundsense.vercel.app",
    urlLabel: "soundsense.vercel.app",
    github: "https://github.com/Keugene11/SoundSense",
    demoHeight: 420,
    demos: [{ label: "Try Demo", url: "https://soundsense.vercel.app" }],
    stack: ["Next.js 16", "TypeScript", "Claude API", "Claude Haiku 5.5", "Supabase", "Tailwind CSS", "YouTube Data API", "Last.fm API"],
    bullets: [
      "Enter a song you love and Claude builds a playlist around it, with the reason for every pick",
      "Matches mood and energy using Last.fm, TasteDive and ListenBrainz",
      "Every track is verified on YouTube, so it's real and plays right on the page",
    ],
  },
  {
    name: "Daily",
    url: "https://getdaily.live",
    urlLabel: "getdaily.live",
    github: "https://github.com/Keugene11/daily",
    demoHeight: 550,
    demos: [{ label: "Try Demo", url: "https://getdaily.live" }],
    stack: ["React", "Vite", "Express", "TypeScript", "Claude API", "Claude Haiku 5.5", "Supabase", "Google Places API"],
    bullets: [
      "Turns a city and a budget into a full day plan with real venues, weather and prices",
      "Calls Google Places, weather, transit and events in parallel, then Claude writes the plan",
      "Streams the plan as it's written over Server-Sent Events, with an interactive map",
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
  Deck: "Run many Claude Code agents in parallel: every project on the left, its agents as tabs on top.",
  FounderTube: "YouTube without the algorithm: 39,000+ videos real people recommended on Hacker News.",
  Bookshelf: "A personal ebook library and reader that remembers your page on every device.",
  Watcher: "An AI coach that watches your screen all day and tells you how to be more productive.",
  Otto: "A desktop copilot that sees your screen and clicks through tasks for you.",
  SoundSense: "Enter a song you love, get a playlist that fits, with the reason for every pick.",
  Daily: "Turns a city and a budget into a full day plan with real venues.",
};
