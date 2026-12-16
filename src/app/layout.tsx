import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SliceGuard — Synthetic DICOM Security Demo",
  description: "A security research demonstration using synthetic CT phantom data.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
