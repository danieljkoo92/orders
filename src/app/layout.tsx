import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Order Flow",
  description: "Premium restaurant order management for tables, rooms, kitchen, bar, and managers.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
