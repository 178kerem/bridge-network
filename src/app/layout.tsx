import type { Metadata } from "next";
import "./globals.css";
import { AppProvider } from "@/components/AppProvider";
import { LiveNotificationToast } from "@/components/LiveNotificationToast";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "Köprü Ağı (Bridge Network) — Free Live YKS Mathematics Platform",
  description:
    "GLB300 SDG 4 Project: Free live mathematics question-solving and peer-tutoring platform connecting university mentors with high school students.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" suppressHydrationWarning>
      <body className="min-h-screen antialiased">
        <AppProvider>
          <Navbar />
          <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
          <LiveNotificationToast />
        </AppProvider>
      </body>
    </html>
  );
}
