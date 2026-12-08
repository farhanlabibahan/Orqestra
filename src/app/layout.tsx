import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Orqestra",
  description: "HR and hiring workspace for small firms",
  manifest: undefined,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
