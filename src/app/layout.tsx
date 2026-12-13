import type { Metadata } from "next";
import { DM_Sans, Geist, Geist_Mono, Instrument_Serif, JetBrains_Mono } from "next/font/google";
import "./globals.css";

// Self-hosted through next/font: the @font-face is inlined, the woff2 is served
// from our own origin with a preload, and a metric-matched fallback is derived,
// so the first paint is already Geist instead of a system face that swaps later.
// Geist is variable, so the 450 display weight comes from the same file.
const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

// The /lab design pages still use these. Not preloaded, so the home page never
// downloads them.
const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans", preload: false });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-serif-display", preload: false });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono-jb", preload: false });

export const metadata: Metadata = {
  title: "Keugene Lee",
  description: "Software engineer building AI-powered products.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`h-full antialiased ${geist.variable} ${geistMono.variable} ${dmSans.variable} ${serif.variable} ${mono.variable}`}
    >
      <head>
        {/* The first embed on the page is a whole app behind an iframe. Getting
            DNS and TLS to its origin out of the way while the page itself is
            still rendering takes a couple of round trips off the time before it
            shows anything. */}
        <link rel="preconnect" href="https://understudy.live" />
        <link rel="dns-prefetch" href="https://understudy.live" />
        {/* Apply the saved theme before first paint, so a dark-mode visitor never
            sees a white flash. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("site-theme");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
