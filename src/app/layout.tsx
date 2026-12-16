import type { Metadata } from "next";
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
        {children}
        <div className="shell" style={{ paddingTop: 0 }}>
          <Disclaimer />
        </div>
      </body>
    </html>
  );
}
