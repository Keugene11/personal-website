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
    name: "Chalk",
    url: "https://chalk-for-windows.vercel.app",
    urlLabel: "chalk-for-windows.vercel.app",
    github: "https://github.com/Keugene11/chalk-app",
    stack: ["Electron", "JavaScript", "C#", "Windows UI Automation", "Claude Code CLI"],
    bullets: [
      "Desktop assistant for Windows and Mac that sees your screen and draws the answer on it",
      "Press CTRL + Shift + D to instantly open or close Chalk, making it more efficient to ask Claude questions instead of opening a new Chrome tab",
      "Can see your screen",
      "Reversed engineered Claude's font, animations, colors, design, etc, to give it a perfect Claude feel",
    ],
  },
  {
    name: "Tenor",
    url: "https://godel-lab.vercel.app",
    urlLabel: "godel-lab.vercel.app",
    demoHeight: 560,
    demos: [{ label: "World bonds", url: "https://godel-lab.vercel.app/?w=WB" }],
    stack: ["Next.js", "React", "TypeScript", "Vercel Functions", "SEC EDGAR", "Yahoo Finance"],
    bullets: [
      "A finance terminal in the browser with global sovereign debt, Brazilian debt and mutual funds",
      "DEBT to see global sovereign debt, US 10Y to see US 10Y yield prices, FSRC for mutual funds, PRIV for private companies and startups, PERP to see perpetual futures on private companies like OpenAI, Ramp, Cognition, etc",
      "Live stock prices and improved stock graphs",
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
  Chalk: "Claude chat except on a floating window, making it extremely efficient to chat with Claude. Opens with a simple hotkey",
  Tenor: "Cloned Godel Terminal (similar to Bloomberg Terminal)",
  Understudy: "Built a fully autonomous job applier that requires no human input.",
  "Claude clone": "A 1-1 clone of Claude, including landing pages, the Claude Chat, etc, chat feature is fully functional",
  Deck: "Runs multiple Claude Code sessions in the terminal, in parallel",
  Bookshelf: "An ebook library that automatically saves the page of books I read",
  "AI Buildout Watchlist": "Live stock prices of top AI stocks listed in Situational Awareness",
};
