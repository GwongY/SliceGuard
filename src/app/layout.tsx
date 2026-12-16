import type { Metadata } from "next";
import Link from "next/link";
import Disclaimer from "@/components/Disclaimer";
import "./globals.css";

export const metadata: Metadata = {
  title: "SliceGuard Lab",
  description: "Learn CT windowing by catching hidden attacks. A free, browser-only practice range with synthetic scans.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <div className="inner">
            <Link className="brand" href="/">SLICEGUARD LAB</Link>
            <nav className="site-nav" aria-label="Main">
              <Link href="/missions">Missions</Link>
              <Link href="/scan">Scan</Link>
              <Link href="/learn">Learn</Link>
              <Link href="/benchmark">Benchmark</Link>
            </nav>
          </div>
        </header>
        {children}
        <div className="shell" style={{ paddingTop: 0 }}>
          <Disclaimer />
        </div>
      </body>
    </html>
  );
}
