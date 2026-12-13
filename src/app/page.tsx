import { Newsreader } from "next/font/google";
import "./plain.css";
import Plain from "@/components/plain/Plain";

const newsreader = Newsreader({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-newsreader" });

/**
 * keugenelee.com. Plain (13 Dec 2026): one serif column, picked from the site-variants lab.
 * The previous Geist home is still in src/components/site/Site.tsx (swap it back in here to restore).
 */
export default function Home() {
  return (
    <div className={newsreader.variable}>
      <Plain />
    </div>
  );
}
