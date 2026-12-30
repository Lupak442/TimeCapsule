import type { Metadata, Viewport } from "next";
import "./globals.css";
import { TimeCapsuleProvider } from "@/lib/store";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "27년 목표 — 만다라트 · 로드맵 · 빙고 & 연말결산",
  description:
    "PC 바탕화면 앱(27년 목표.exe)과 실시간 동기화되는 2027 신년 계획 & 연말 결산",
  manifest: "/manifest.json",
  icons: {
    icon: "/app-icon.png",
    apple: "/app-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#0f172a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="antialiased">
        <TimeCapsuleProvider>
          <AppShell>{children}</AppShell>
        </TimeCapsuleProvider>
      </body>
    </html>
  );
}
