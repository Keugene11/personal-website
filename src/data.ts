export const EMAIL_B64 = "a2V1Z2VuZWxlZTExQGdtYWlsLmNvbQ==";

// Paragraphs under your name on the home page (add them from edit mode).
export const intro: string[] = [];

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
      "140 users and 8,000+ applications sent, stores 180,000 job postings strictly posted within the last 7 days",
      "Creates Workday accounts and connects with your Gmail so it can handle verification codes",
      "Applies straight from your browser through a Chrome extension. Each application costs < $0.001. Applying from the browser also helps bypass invisible captchas and makes your application look less like a bot compared to competitors like Tsenta",
      "Uses AI to automatically answer written questions",
      "Tracks every application sent along with all answers so you can see how the AI responded to each application question, written questions, etc",
      "Handles applications for Anthropic, OpenAI, Meta, Amazon, Roblox, Jane Street, HRT, Robinhood, Oracle, Adobe, LinkedIn, Scale AI, Databricks, Palantir, Anduril, JPMorgan Chase, Morgan Stanley, DoorDash, Coinbase, Reddit, Notion, Rippling, Airbnb, and more!",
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
      "Starts with an onboarding experience where the user answers questions like their values, what they hope to accomplish in the next 6 months, year, 5 years, etc",
      "Partly inspired by products like Muse and Instinct after I was disappointed about how little context they had about my life",
      "UI inspired by Claude Code in the terminal",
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
      "Offers Chrome-looking tabs so you can easily switch between sessions and a preview section on the right to see what you're building",
      "Each tab has a little icon that indicates whether it's still coding or is finished",
    ],
  },
  {
    name: "Godel Lab",
    url: "https://godel-lab.vercel.app",
    urlLabel: "godel-lab.vercel.app",
    demoHeight: 560,
    demos: [{ label: "World Bonds", url: "https://godel-lab.vercel.app/?w=WB" }],
    stack: ["Next.js 16", "React 19", "TypeScript", "Lightweight Charts", "SEC EDGAR", "Yahoo Finance"],
    bullets: [
      "Unofficial prototype of global sovereign debt, Brazilian debt and mutual funds inside a rebuilt Godel Terminal running 58 of its 89 commands on free, delayed data",
      "Adds world government bonds and debt: IMF forecasts and credit ratings for 115 countries, which Godel Terminal doesn't have yet",
      "Brazil screen with fixed, real and implied inflation curves, 30 bonds and election events marked on the chart",
      "Private company lookup with valuation, revenue and fundraising history, with sources linked",
    ],
  },
  {
    name: "Claude clone",
    url: "https://claude-clone-demo.vercel.app/chat.html",
    urlLabel: "claude-clone-demo.vercel.app",
    stack: ["Node.js", "Claude Code CLI", "Server-sent events", "Git worktrees", "Playwright", "Vanilla JS"],
    bullets: [
      "My own Claude and Claude Code in one web app, running on my Claude plan instead of an API key",
      "Was really impressed with how premium Claude felt, animations, colors, etc, so reverse engineered it and built it into a skill that can make any vibe coded project feel exactly like Claude",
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
      "Scans Hugging Face's copy of Hacker News that has over 257,000 comments with YouTube links, gives a score based on how many people talked about the video",
      "Offers 10 different feeds focusing on topics such as interviews, new founders, interesting stuff, etc, so you can find what you want",
      "Thought HackerTube was too technical so wanted to make something that would recommend videos I like. Also dissatisfied with the default AI recommendations from YouTube",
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
      "Starts automatically on bootup",
      "Notes times when you're AFK (at least 120s with no input), and automatically excludes it from screen time totals",
      "Because it automatically takes screenshots, if there's ever something important on your screen you forget like during a call, you can look through the screenshots and find it",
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
      "Mixture of traditional strategies (momentum), a Situational Awareness clone (lags 45 days due to 13F delay), fully autonomous funds, and more",
      "Other strategies include greedy call option funds on top AI stocks like ANT, SK Hynix, SHAZ, SNDK, etc, day trading strategies copied from successful traders such as Kullamagi, and other strategies I let Claude choose",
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
      "Tells me the daily movement of stocks like Anthropic, SHAZ, SK Hynix, Sandisk, Nvidia, and more",
      "Day, week, month, YTD and 1-year returns, updated every 15 seconds through Yahoo Finance",
      "Automatically opens in a Chrome window when I boot my PC cuz I have to be locked in",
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
      "rip Anna's Archive",
      "Converts non-PDF books to PDF, adds a cover, and is openable from any device",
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
  Understudy: "Built a fully autonomous job applier that requires no human input.",
  Tarrow: "An AI assistant that interviews you about your goals and gives you life advice to help you reach your goals",
  "Claude clone": "A 1-1 clone of Claude, including landing pages, the Claude Chat, etc, chat feature is fully functional",
  Deck: "Runs multiple Claude Code sessions in the terminal, in parallel",
  "Godel Lab": "An unofficial rebuild of the Godel finance terminal with bond and mutual fund screens added",
  FounderTube: "YouTube clone focused on startup and founder content, heavily inspired by Andrej Karpathy's HackerTube",
  Bookshelf: "An ebook library that automatically saves the page of books I read",
  "Paper Alpha": "Sixteen paper stock funds representing various strategies and given $100,000 to trade",
  "AI Buildout Watchlist": "Live stock prices of top AI stocks listed in Situational Awareness",
  Watcher: "Watches your screen 24/7 by taking screenshots every 30s and noting which application you're on every 3s, and lets AI analyze it, give detailed screen time information, etc.",
};
