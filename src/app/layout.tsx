import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SliceGuard Lab",
  description: "Learn CT windowing by catching hidden attacks. A free, browser-only practice range with synthetic scans.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
